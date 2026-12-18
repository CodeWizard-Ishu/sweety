import express from 'express'
import session from 'express-session'
import connectPg from 'connect-pg-simple'
import { db } from './db.js'
import { auth, requireUser } from './auth.js'
import { readings } from './readings.js'
import { reports } from './reports.js'

if (!process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET in .env')

export const app = express()
const PgStore = connectPg(session)

app.use(express.static('client/dist'))
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json({ limit: '8kb' }))
app.use(session({
  name: 'sweety.sid',
  secret: process.env.SESSION_SECRET,
  store: new PgStore({ pool: db }),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', secure: 'auto', maxAge: 24 * 60 * 60 * 1000 }
}))

app.use('/api/auth', auth)
app.use('/api', requireUser)
app.use('/api/readings', readings)
app.use('/api/reports', reports)

app.use((req, res) => res.status(404).json({ error: 'Page not found.' }))
app.use((error, req, res, next) => {
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ error: 'Invalid request body.' })
  }
  console.error(error.message)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})
