import { Router } from 'express'
import { db } from './db.js'
import { dateError, slots } from '../shared.js'

export const reports = Router()

function dateRange(date, period) {
  const first = date.slice(0, 8) + '01'
  if (period === 'daily') return [date, date]
  if (period === 'mtd') return [first, date]

  // Day zero is the last day of the preceding month, even in January.
  const previous = new Date(first)
  previous.setUTCDate(0)
  const end = previous.toISOString().slice(0, 10)
  return [end.slice(0, 8) + '01', end]
}

reports.get('/', async (req, res) => {
  const { date, period = 'daily' } = req.query
  const error = dateError(date)
  if (error) return res.status(400).json({ error })
  if (!['daily', 'mtd', 'monthly'].includes(period)) {
    return res.status(400).json({ error: 'Select a valid report period.' })
  }

  const [start, end] = dateRange(date, period)
  const { rows } = await db.query(
    `SELECT id, reading_date AS date, slot, value FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
     ORDER BY reading_date, array_position($4::text[], slot)`,
    [req.session.user.id, start, end, Object.keys(slots)]
  )

  // A report has at most 31 x 4 values. Use the same rows for the list and the summary.
  const values = rows.map(row => row.value)
  const count = values.length
  const total = values.reduce((sum, value) => sum + value, 0)
  res.json({
    start, end, count,
    highest: count ? Math.max(...values) : null,
    lowest: count ? Math.min(...values) : null,
    average: count ? Math.round(total * 10 / count) / 10 : null,
    readings: rows
  })
})
