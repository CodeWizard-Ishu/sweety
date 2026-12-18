import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import bcrypt from 'bcrypt'
import { db } from '../db.js'
import { app } from '../app.js'

const schema = 'test_' + process.pid + '_' + Date.now()
let server, url

before(async () => {
  // Every connection in this process uses a fresh schema, including the session store.
  process.env.PGOPTIONS = '-c search_path=' + schema
  await db.query('CREATE SCHEMA ' + schema)
  const { rows } = await db.query('SELECT current_schema() AS name')
  assert.equal(rows[0].name, schema)
  await db.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api'
})

after(async () => {
  server?.close()
  await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
  await db.end()
})

async function request(path, method = 'GET', body, cookie = '') {
  const response = await fetch(url + path, {
    method,
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify(body)
  })
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0]
  }
}

const account = { name: 'Sam', email: 'Sam@example.com', password: 'some-password' }

test('registration hashes the password and treats email addresses as case insensitive', async () => {
  const result = await request('/auth/register', 'POST', account)
  assert.equal(result.status, 201)
  assert.deepEqual(Object.keys(result.data).sort(), ['email', 'id', 'name'])
  const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [result.data.id])
  assert.ok(await bcrypt.compare(account.password, rows[0].password_hash))
  const duplicate = await request('/auth/register', 'POST', { ...account, email: 'sam@example.com' })
  assert.equal(duplicate.status, 409)
})

test('login creates a session and logout invalidates the same cookie', async () => {
  const login = { ...account, email: 'login@example.com' }
  await request('/auth/register', 'POST', login)
  const bad = await request('/auth/login', 'POST', { ...login, password: 'wrong' })
  assert.equal(bad.status, 401)
  const { cookie, status } = await request('/auth/login', 'POST', login)
  assert.equal(status, 200)
  assert.equal((await request('/auth/me', 'GET', undefined, cookie)).data.name, 'Sam')
  assert.equal((await request('/auth/logout', 'POST', {}, cookie)).status, 204)
  assert.equal((await request('/readings', 'GET', undefined, cookie)).status, 401)
})

async function makeUser(name) {
  const user = { ...account, name, email: name + '@example.com' }
  const { cookie } = await request('/auth/register', 'POST', user)
  return (path, method, body) => request(path, method, body, cookie)
}

const sample = { date: '2024-02-29', slot: 'fasting', value: 108 }

test('rejects blank, fractional and out-of-range values, bad slots and invalid dates', async () => {
  const api = await makeUser('validation')
  for (const value of [undefined, null, ' ', 39, 600.5, 601, 92.2, '10e1', [100], true]) {
    const response = await api('/readings', 'POST', { ...sample, value })
    assert.equal(response.status, 400, String(value))
  }
  for (const date of ['2025-02-29', '2099-01-01', '2024-02-30', 'bad']) {
    assert.equal((await api('/readings', 'POST', { ...sample, date })).status, 400)
  }
  assert.equal((await api('/readings', 'POST', { ...sample, slot: 'snack' })).status, 400)
  assert.deepEqual((await api('/readings')).data.readings, [])
})

test('concurrent saves only fill a slot once', async () => {
  const api = await makeUser('concurrent')
  const results = await Promise.all([api('/readings', 'POST', sample), api('/readings', 'POST', sample)])
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409])
  assert.match(results.find(r => r.status === 409).data.error, /Morning/)
})

test('a full day rejects a fifth reading, but allows edits and deletion', async () => {
  const api = await makeUser('full')
  const first = await api('/readings', 'POST', { ...sample, value: 40 })
  assert.equal(first.status, 201)
  for (const slot of ['lunch', 'breakfast', 'dinner']) {
    assert.equal((await api('/readings', 'POST', { ...sample, slot })).status, 201)
  }
  const extra = await api('/readings', 'POST', sample)
  assert.equal(extra.status, 409)
  assert.match(extra.data.error, /only 4/)
  const path = '/readings/' + first.data.id
  assert.equal((await api(path, 'PUT', { ...sample, slot: 'lunch' })).status, 409)
  assert.equal((await api(path, 'PUT', { ...sample, value: 600 })).data.value, 600)
  assert.equal((await api(path, 'DELETE')).status, 204)
  assert.equal((await api('/readings')).data.readings.length, 3)
  assert.equal((await api('/readings', 'POST', sample)).status, 201)
})

test('the owner is taken from the session, even when another user knows the id', async () => {
  const owner = await makeUser('owner')
  const other = await makeUser('other')
  const saved = await owner('/readings', 'POST', sample)
  const path = '/readings/' + saved.data.id
  assert.deepEqual((await other('/readings')).data.readings, [])
  assert.equal((await other(path, 'PUT', { ...sample, value: 199 })).status, 404)
  assert.equal((await other(path, 'DELETE')).status, 404)
  assert.equal((await other('/readings', 'POST', sample)).status, 201)
  assert.deepEqual((await owner('/readings')).data.readings, [saved.data])
})

test('daily and month-to-date reports include the selected date and exclude later dates', async () => {
  const api = await makeUser('reports')
  const other = await makeUser('outsider')
  await other('/readings', 'POST', { ...sample, date: '2024-03-15', value: 550 })
  const add = (date, slot, value) => api('/readings', 'POST', { date, slot, value })
  await add('2024-02-29', 'lunch', 202)
  await add('2024-03-01', 'fasting', 86)
  await add('2024-03-15', 'dinner', 120)
  await add('2024-03-15', 'breakfast', 131)
  await add('2024-03-16', 'fasting', 52)
  const daily = (await api('/reports?date=2024-03-15')).data
  assert.equal(daily.average, 125.5)
  assert.deepEqual(daily.readings.map(r => r.slot), ['breakfast', 'dinner'])
  const mtd = (await api('/reports?period=mtd&date=2024-03-15')).data
  assert.deepEqual([mtd.start, mtd.end, mtd.count], ['2024-03-01', '2024-03-15', 3])
  assert.deepEqual([mtd.lowest, mtd.highest, mtd.average], [86, 131, 112.3])
  const february = (await api('/reports?period=monthly&date=2024-03-15')).data
  assert.deepEqual([february.start, february.end, february.count], ['2024-02-01', '2024-02-29', 1])
})

test('previous month crosses years and an empty report has no invented zero values', async () => {
  const api = await makeUser('empty')
  const result = await api('/reports?date=2025-01-01&period=monthly')
  assert.deepEqual(result.data, {
    start: '2024-12-01', end: '2024-12-31', count: 0,
    highest: null, lowest: null, average: null, readings: []
  })
  assert.equal((await api('/reports?date=2099-12-31')).status, 400)
  assert.equal((await api('/reports?date=2024-10-01&period=weekly')).status, 400)
})

test('history pages start with the most recent date and keep meal order within each day', async () => {
  const api = await makeUser('history')
  await api('/readings', 'POST', { ...sample, slot: 'dinner' })
  await api('/readings', 'POST', sample)
  await api('/readings', 'POST', { ...sample, date: '2024-03-01', slot: 'lunch' })
  const first = await api('/readings?page=1&limit=2')
  assert.deepEqual(first.data.readings.map(row => row.slot), ['lunch', 'fasting'])
  assert.equal(first.data.hasMore, true)
  const second = await api('/readings?page=2&limit=2')
  assert.deepEqual(second.data.readings.map(row => row.slot), ['dinner'])
  assert.equal(second.data.hasMore, false)
  for (const query of ['page=0', 'page=-1', 'limit=101', 'limit=2.3', 'page=1&page=2']) {
    assert.equal((await api('/readings?' + query)).status, 400)
  }
})
