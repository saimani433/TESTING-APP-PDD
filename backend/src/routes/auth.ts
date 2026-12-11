import bcrypt from 'bcryptjs'
import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { query } from '../db/pool.js'
import { requireAuth, type AuthRequest } from '../middleware/auth.js'

const router = Router()

// Strict .com email validation regex
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/i

const signupSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(EMAIL_REGEX, 'Please enter a valid email format ending with .com (e.g. name@gmail.com)'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Please re-enter your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and Re-enter Password do not match.',
    path: ['confirmPassword'],
  })

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(EMAIL_REGEX, 'Please enter a valid email format ending with .com (e.g. name@gmail.com)'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

function createToken(user: { id: string; email: string }) {
  return jwt.sign(user, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' })
}

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const input = signupSchema.parse(req.body)
  const cleanEmail = input.email.trim().toLowerCase()

  const existing = await query<{ id: string }>('SELECT id FROM users WHERE email = $1', [cleanEmail])
  if (existing.rows[0]) {
    return res.status(409).json({
      message: 'An account with this email already exists. Please login instead.',
    })
  }

  const displayName = cleanEmail.split('@')[0]
  const passwordHash = await bcrypt.hash(input.password, 12)

  const result = await query<{ id: string; email: string; name: string; role: string }>(
    `INSERT INTO users (name, email, password_hash, auth_provider, email_verified)
     VALUES ($1, $2, $3, 'local', true)
     RETURNING id, email, name, role`,
    [displayName, cleanEmail, passwordHash],
  )
  const user = result.rows[0]

  res.status(201).json({
    ok: true,
    user,
    token: createToken({ id: user.id, email: user.email }),
  })
})

// POST /api/auth/login (Only allows exact signed-up email & password)
router.post('/login', async (req, res) => {
  const input = loginSchema.parse(req.body)
  const cleanEmail = input.email.trim().toLowerCase()

  const result = await query<{
    id: string
    email: string
    name: string
    role: string
    password_hash: string | null
  }>('SELECT id, email, name, role, password_hash FROM users WHERE email = $1', [cleanEmail])

  const user = result.rows[0]
  if (!user || !user.password_hash || !(await bcrypt.compare(input.password, user.password_hash))) {
    return res.status(401).json({
      message: 'Invalid email or password. Please enter the exact email and password you signed up with.',
    })
  }

  res.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    token: createToken({ id: user.id, email: user.email }),
  })
})

// GET /api/auth/me
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const result = await query<{ id: string; email: string; name: string; role: string; created_at: string }>(
    'SELECT id, email, name, role, created_at FROM users WHERE id = $1',
    [req.user?.id],
  )
  const user = result.rows[0]
  if (!user) {
    return res.status(404).json({ message: 'User not found' })
  }
  res.json(user)
})

export { router as authRouter }
