import { Router } from 'express'
import bcrypt from 'bcrypt'
import { db } from './db.js'

export const auth = Router()

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  return { email, password }
}

function signIn(req, res, next, user, status) {
  req.session.regenerate(error => {
    if (error) return next(error)
    req.session.user = { id: user.id, name: user.name, email: user.email }
    res.status(status).json(req.session.user)
  })
}

auth.post('/register', async (req, res, next) => {
  const { email, password } = credentials(req.body)
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 80) {
    return res.status(400).json({ error: 'Enter a name of up to 80 characters.' })
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' })
  }
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Use at least 8 characters and at most 72 bytes for your password.' })
  }

  const hash = await bcrypt.hash(password, 12)
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [name, email, hash]
  )
  if (!rows.length) {
    return res.status(409).json({ error: 'That email is already registered. Try logging in.' })
  }
  signIn(req, res, next, rows[0], 201)
})

auth.post('/login', async (req, res, next) => {
  const { email, password } = credentials(req.body)
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email])
  const user = rows[0]
  if (!user || Buffer.byteLength(password) > 72 || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' })
  }
  signIn(req, res, next, user, 200)
})

auth.get('/me', (req, res) => res.json(req.session.user ?? null))

auth.post('/logout', (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error)
    res.clearCookie('sweety.sid').sendStatus(204)
  })
})

export function requireUser(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Please log in to continue.' })
  next()
}
