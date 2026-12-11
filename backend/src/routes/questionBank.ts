import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db/pool.js'
import { QUESTION_BANK_DOMAINS, getDomainBank, type McqOptionKey } from '../data/questionBanks/index.js'
import { requireAuth, type AuthRequest } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

type SavedAnswerEntry = {
  selectedOption: McqOptionKey
  correctOption: McqOptionKey
  isCorrect: boolean
  explanation: string
}

// GET /api/question-bank/domains - list all 7 domains + user progress summary
router.get('/domains', async (req: AuthRequest, res) => {
  const progressRows = await query<{
    domain: string
    answers: Record<string, SavedAnswerEntry>
    current_index: number
    score: number
    total_questions: number
    completed: boolean
    updated_at: string
  }>('SELECT domain, answers, current_index, score, total_questions, completed, updated_at FROM mcq_progress WHERE user_id = $1', [
    req.user?.id,
  ])

  const progressByDomain = new Map(progressRows.rows.map((r) => [r.domain, r]))

  const domains = QUESTION_BANK_DOMAINS.map((bank) => {
    const prog = progressByDomain.get(bank.slug)
    const answeredCount = prog?.answers ? Object.keys(prog.answers).length : 0
    return {
      slug: bank.slug,
      name: bank.name,
      description: bank.description,
      topicsCovered: bank.topicsCovered,
      totalQuestions: bank.questions.length,
      progress: prog
        ? {
            answeredCount,
            currentIndex: prog.current_index,
            score: prog.score,
            totalQuestions: prog.total_questions,
            percentage: Math.round((prog.score / Math.max(1, bank.questions.length)) * 100),
            completed: prog.completed,
            updatedAt: prog.updated_at,
          }
        : null,
    }
  })

  res.json(domains)
})

// GET /api/question-bank/:domain - fetch all 100 unique MCQs (safe public view + saved user answers)
router.get('/:domain', async (req: AuthRequest, res) => {
  const domain = String(req.params.domain || '')
  const bank = getDomainBank(domain)
  if (!bank) {
    return res.status(404).json({ message: 'Question bank domain not found' })
  }

  const progRes = await query<{
    answers: Record<string, SavedAnswerEntry>
    current_index: number
    score: number
    completed: boolean
  }>('SELECT answers, current_index, score, completed FROM mcq_progress WHERE user_id = $1 AND domain = $2', [
    req.user?.id,
    bank.slug,
  ])

  const prog = progRes.rows[0]
  const savedAnswers = prog?.answers || {}

  // Send questions cleanly without exposing answer key for unanswered questions;
  // for already-answered questions, include their verified answer & explanation.
  const questions = bank.questions.map((q) => {
    const saved = savedAnswers[String(q.id)]
    return {
      id: q.id,
      topic: q.topic,
      question: q.question,
      options: q.options,
      submission: saved || null,
    }
  })

  res.json({
    slug: bank.slug,
    name: bank.name,
    description: bank.description,
    topicsCovered: bank.topicsCovered,
    totalQuestions: bank.questions.length,
    questions,
    progress: {
      answers: savedAnswers,
      answeredCount: Object.keys(savedAnswers).length,
      currentIndex: prog?.current_index || 0,
      score: prog?.score || 0,
      percentage: Math.round(((prog?.score || 0) / Math.max(1, bank.questions.length)) * 100),
      completed: Boolean(prog?.completed),
    },
  })
})

const submitAnswerSchema = z.object({
  questionId: z.number().int().min(1).max(100),
  selectedOption: z.enum(['A', 'B', 'C', 'D']),
  currentIndex: z.number().int().min(0).max(99).optional(),
})

// POST /api/question-bank/:domain/answer - grade 1 MCQ server-side, persist progress & score in Postgres
router.post('/:domain/answer', async (req: AuthRequest, res) => {
  const domain = String(req.params.domain || '')
  const bank = getDomainBank(domain)
  if (!bank) {
    return res.status(404).json({ message: 'Question bank domain not found' })
  }

  const input = submitAnswerSchema.parse(req.body)
  const question = bank.questions.find((q) => q.id === input.questionId)
  if (!question) {
    return res.status(404).json({ message: 'Question not found in bank' })
  }

  const existingRes = await query<{ answers: Record<string, SavedAnswerEntry>; current_index: number }>(
    'SELECT answers, current_index FROM mcq_progress WHERE user_id = $1 AND domain = $2',
    [req.user?.id, bank.slug],
  )

  const answers: Record<string, SavedAnswerEntry> = { ...(existingRes.rows[0]?.answers || {}) }
  const isCorrect = input.selectedOption === question.correctOption

  answers[String(question.id)] = {
    selectedOption: input.selectedOption,
    correctOption: question.correctOption,
    isCorrect,
    explanation: question.explanation,
  }

  const score = Object.values(answers).filter((entry) => entry.isCorrect).length
  const answeredCount = Object.keys(answers).length
  const totalQuestions = bank.questions.length
  const completed = answeredCount >= totalQuestions
  const nextIndex = input.currentIndex ?? existingRes.rows[0]?.current_index ?? 0

  await query(
    `INSERT INTO mcq_progress (user_id, domain, answers, current_index, score, total_questions, completed, updated_at)
     VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, now())
     ON CONFLICT (user_id, domain)
     DO UPDATE SET
       answers = excluded.answers,
       current_index = excluded.current_index,
       score = excluded.score,
       total_questions = excluded.total_questions,
       completed = excluded.completed,
       updated_at = now()`,
    [req.user?.id, bank.slug, JSON.stringify(answers), nextIndex, score, totalQuestions, completed],
  )

  const percentage = Math.round((score / totalQuestions) * 100)
  const feedback =
    percentage >= 85
      ? 'Excellent mastery! Ready for senior-level technical screening.'
      : percentage >= 70
      ? 'Strong grasp of core concepts. Review missed explanations to sharpen edge cases.'
      : percentage >= 50
      ? 'Fair foundation. Focus on the topics you missed and practice again.'
      : 'Needs deeper fundamentals review. Read each explanation carefully and retry.'

  res.json({
    ok: true,
    questionId: question.id,
    submission: answers[String(question.id)],
    progress: {
      answeredCount,
      currentIndex: nextIndex,
      score,
      totalQuestions,
      percentage,
      completed,
      feedback,
    },
  })
})

// PATCH /api/question-bank/:domain/index - persist current question position on Previous/Next
router.patch('/:domain/index', async (req: AuthRequest, res) => {
  const domain = String(req.params.domain || '')
  const bank = getDomainBank(domain)
  if (!bank) return res.status(404).json({ message: 'Question bank domain not found' })

  const { currentIndex } = z.object({ currentIndex: z.number().int().min(0).max(99) }).parse(req.body)

  await query(
    `INSERT INTO mcq_progress (user_id, domain, answers, current_index, score, total_questions, completed, updated_at)
     VALUES ($1, $2, '{}'::jsonb, $3, 0, $4, false, now())
     ON CONFLICT (user_id, domain)
     DO UPDATE SET current_index = excluded.current_index, updated_at = now()`,
    [req.user?.id, bank.slug, currentIndex, bank.questions.length],
  )

  res.json({ ok: true, currentIndex })
})

// DELETE /api/question-bank/:domain/progress - reset progress to retake the 100 MCQs
router.delete('/:domain/progress', async (req: AuthRequest, res) => {
  const domain = String(req.params.domain || '')
  const bank = getDomainBank(domain)
  if (!bank) return res.status(404).json({ message: 'Question bank domain not found' })

  await query('DELETE FROM mcq_progress WHERE user_id = $1 AND domain = $2', [req.user?.id, bank.slug])
  res.json({ ok: true })
})

export { router as questionBankRouter }
