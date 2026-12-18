import { Router } from 'express'
import { db } from './db.js'
import { readingError, slots } from '../shared.js'

export const readings = Router()
const fields = 'id, reading_date AS date, slot, value'
const missing = { error: 'Reading not found.' }

readings.get('/', async (req, res) => {
  const { page = '1', limit = '20' } = req.query
  if (![page, limit].every(n => typeof n === 'string' && /^[1-9]\d{0,8}$/.test(n)) || Number(limit) > 100) {
    return res.status(400).json({ error: 'Use a positive page number and a limit of 1 to 100.' })
  }
  const size = Number(limit)
  const offset = (Number(page) - 1) * size

  // Fetch one extra row to tell whether the next page exists.
  const { rows } = await db.query(
    `SELECT ${fields} FROM readings WHERE user_id = $1
     ORDER BY reading_date DESC, array_position($2::text[], slot)
     LIMIT $3 OFFSET $4`,
    [req.session.user.id, Object.keys(slots), size + 1, offset]
  )
  res.json({ page: Number(page), limit: size, hasMore: rows.length > size, readings: rows.slice(0, size) })
})

readings.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) return res.status(404).json(missing)
  next()
})

async function save(req, res) {
  const error = readingError(req.body ?? {})
  if (error) return res.status(400).json({ error })

  const userId = req.session.user.id
  const { date, slot, value } = req.body
  const id = req.params.id
  if (id) {
    const existing = await db.query('SELECT id FROM readings WHERE user_id = $1 AND id = $2', [userId, id])
    if (!existing.rowCount) return res.status(404).json(missing)
  }

  // Exclude the row being edited so a full day can still be corrected.
  const other = await db.query(
    'SELECT id FROM readings WHERE user_id = $1 AND reading_date = $2 AND id IS DISTINCT FROM $3',
    [userId, date, id ?? null]
  )
  if (other.rowCount === 4) {
    return res.status(409).json({ error: 'You can add only 4 readings per day.' })
  }

  try {
    const params = [userId, date, slot, Number(value)]
    const result = id
      ? await db.query(
          `UPDATE readings SET reading_date = $2, slot = $3, value = $4
           WHERE user_id = $1 AND id = $5 RETURNING ${fields}`, [...params, id])
      : await db.query(
          `INSERT INTO readings (user_id, reading_date, slot, value)
           VALUES ($1, $2, $3, $4) RETURNING ${fields}`, params)
    if (!result.rowCount) return res.status(404).json(missing)
    res.status(id ? 200 : 201).json(result.rows[0])
  } catch (err) {
    // The unique constraint also catches two requests arriving together.
    if (err.code !== '23505') throw err
    res.status(409).json({ error: `You already have a reading for ${slots[slot]} on this date.` })
  }
}

readings.post('/', save)
readings.put('/:id', save)
readings.delete('/:id', async (req, res) => {
  const result = await db.query('DELETE FROM readings WHERE id = $1 AND user_id = $2',
    [req.params.id, req.session.user.id])
  if (!result.rowCount) return res.status(404).json(missing)
  res.sendStatus(204)
})
