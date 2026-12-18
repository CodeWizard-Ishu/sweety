import { readFile } from 'node:fs/promises'
import { db } from './db.js'

try {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await db.query(sql)
  console.log('Sweety tables are ready.')
} finally {
  await db.end()
}
