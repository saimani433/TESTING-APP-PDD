import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { ZodError } from 'zod'
import { authRouter } from './routes/auth.js'
import { interviewsRouter } from './routes/interviews.js'
import { reportsRouter } from './routes/reports.js'
import { careerRouter } from './routes/career.js'
import { questionBankRouter } from './routes/questionBank.js'
import { query } from './db/pool.js'

const app = express()
const port = Number(process.env.PORT || 5000)

const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((value) => value.trim().replace(/\/$/, ''))
  .filter(Boolean)

const allowedOrigins = new Set([
  ...configuredOrigins,
  'https://saimani433.github.io',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5188',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5188',
])

app.use(cors({
  origin(origin, callback) {
    const normalized = origin ? origin.replace(/\/$/, '') : ''
    if (!origin || allowedOrigins.has(normalized)) {
      callback(null, true)
      return
    }
    callback(new Error(`CORS blocked origin: ${origin}`))
  },
  credentials: true,
}))
app.use(express.json({ limit: '10mb' }))

app.get('/health', async (_req, res) => {
  try {
    const dbCheck = await query<{ now: string }>('SELECT now()')
    res.json({
      ok: true,
      service: 'vocavision-api',
      database: 'connected',
      dbTime: dbCheck.rows[0]?.now,
    })
  } catch (error: any) {
    res.status(500).json({
      ok: false,
      service: 'vocavision-api',
      database: 'disconnected',
      error: error?.message || 'Database error',
    })
  }
})

app.use('/api/auth', authRouter)
app.use('/api/interviews', interviewsRouter)
app.use('/api/reports', reportsRouter)
app.use('/api/career', careerRouter)
app.use('/api/question-bank', questionBankRouter)

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) {
    const firstMessage = err.issues[0]?.message || 'Validation failed'
    return res.status(400).json({ message: firstMessage, issues: err.issues })
  }
  console.error(err)
  res.status(500).json({ message: 'Something went wrong' })
})

app.listen(port, () => {
  console.log(`VocaVision API running on http://localhost:${port}`)
})
