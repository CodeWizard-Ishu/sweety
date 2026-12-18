import 'dotenv/config'
import pg from 'pg'

if (!process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL in .env before starting Sweety.')
}

// Keep DATE columns as calendar dates, without a timezone conversion.
pg.types.setTypeParser(pg.types.builtins.DATE, date => date)

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })
