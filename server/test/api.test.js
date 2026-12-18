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
  const bad = await request('/auth/login', 'POST', { ...account, password: 'wrong' })
  assert.equal(bad.status, 401)
  const { cookie, status } = await request('/auth/login', 'POST', account)
  assert.equal(status, 200)
  assert.equal((await request('/auth/me', 'GET', undefined, cookie)).data.name, 'Sam')
  assert.equal((await request('/auth/logout', 'POST', {}, cookie)).status, 204)
  assert.equal((await request('/readings', 'GET', undefined, cookie)).status, 401)
})
