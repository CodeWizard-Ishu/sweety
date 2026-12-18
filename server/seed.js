import bcrypt from 'bcrypt'
import { db } from './db.js'
import { slots, today } from '../shared.js'

const email = 'demo@example.com'
const password = 'sweety-demo'
const client = await db.connect()

try {
  await client.query('BEGIN')
  await client.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING`,
    ['Aditi Rao', email, await bcrypt.hash(password, 12)]
  )
  const { rows } = await client.query('SELECT * FROM users WHERE email = $1', [email])
  const user = rows[0]
  if (!(await bcrypt.compare(password, user.password_hash))) {
    throw new Error('The demo email is already in use. No changes made.')
  }

  // Leave dinner open today so the add form is easy to try.
  const current = today()
  const day = new Date(current.slice(0, 8) + '01')
  day.setUTCMonth(day.getUTCMonth() - 1)
  const changes = [0, 9, -4, 3, -8, -3, 8, 4, 15, 5, -6, 1, -5, 7, 12, 0, 5, -4]
  while (day.toISOString().slice(0, 10) <= current) {
    const date = day.toISOString().slice(0, 10)
    const n = day.getUTCDate() - 1
    for (const [i, slot] of Object.keys(slots).entries()) {
      if (slot === 'dinner' && date === current) continue
      const value = date === current ? [96, 142, 128][i]
        : [92, 138, 126, 119][i] + changes[n % changes.length] + (n * i) % 7
      await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [user.id, date, slot, value])
    }
    day.setUTCDate(day.getUTCDate() + 1)
  }
  await client.query('COMMIT')
  console.log('Demo readings ready for ' + email)
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await db.end()
}
