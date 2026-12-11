import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db/pool.js'
import { requireAuth, type AuthRequest } from '../middleware/auth.js'
import { INTERVIEW_DOMAINS, normalizeTopic } from '../services/interviewDomains.js'
import {
  analyzeAnswer,
  buildInterviewReport,
  generateInterviewQuestions,
  generateNextQuestion,
} from '../services/openrouter.js'

const router = Router()
router.use(requireAuth)

const interviewSchema = z.object({
  title: z.string().trim().min(3, 'Session title must be at least 3 characters'),
  topic: z.string().trim().min(2, 'Please select an interview topic or domain'),
  jobDescription: z.string().default(''),
  difficulty: z.string().default('intermediate'),
  questionCount: z.number().int().min(1).max(10).default(1),
})

const answerSchema = z.object({
  interviewId: z.string().uuid(),
  topic: z.string().optional(),
  sessionTitle: z.string().optional(),
  question: z.string().min(3),
  transcript: z.string().min(1, 'Answer cannot be empty'),
  idealSignals: z.array(z.string()).optional(),
  expectedConcepts: z
    .array(
      z.object({
        label: z.string(),
        terms: z.array(z.string()),
      }),
    )
    .optional(),
  voiceMetrics: z
    .object({
      active: z.boolean(),
      wordCount: z.number().optional(),
      durationSeconds: z.number().optional(),
      wordsPerMinute: z.number().optional(),
      speechClarity: z.number().optional(),
      fillerWordCount: z.number().optional(),
      fillerWordsFound: z.array(z.string()).optional(),
      confidenceIndicator: z.number().optional(),
      deliveryScore: z.number().optional(),
    })
    .optional(),
  eyeContactMetrics: z
    .object({
      active: z.boolean(),
      framesAnalyzed: z.number().optional(),
      faceDetectedRatio: z.number().optional(),
      lookingAtCameraRatio: z.number().optional(),
      eyeContactConsistency: z.number().optional(),
      headStability: z.number().optional(),
      eyeContactScore: z.number().optional(),
    })
    .optional(),
})

router.get('/domains', (_req, res) => {
  res.json(INTERVIEW_DOMAINS)
})

router.get('/', async (req: AuthRequest, res) => {
  const result = await query(
    `select i.*,
      coalesce(nullif(i.topic, ''), i.target_role) as topic,
      coalesce(count(a.id), 0)::int as answered_count
     from interviews i
     left join interview_answers a on a.interview_id = i.id
     where i.user_id = $1
     group by i.id
     order by i.created_at desc
     limit 25`,
    [req.user?.id],
  )
  res.json(result.rows)
})

router.post('/', async (req: AuthRequest, res) => {
  const input = interviewSchema.parse(req.body)
  const canonicalTopic = normalizeTopic(input.topic, input.title)
  const generated = await generateInterviewQuestions({
    sessionTitle: input.title,
    topic: canonicalTopic,
    difficulty: input.difficulty,
    jobDescription: input.jobDescription,
    count: input.questionCount,
  })
  const result = await query(
    `insert into interviews (user_id, title, topic, target_role, job_description, difficulty, questions, status)
     values ($1, $2, $3, $3, $4, $5, $6, 'in_progress') returning *`,
    [req.user?.id, input.title, canonicalTopic, input.jobDescription, input.difficulty, JSON.stringify(generated.questions)],
  )
  res.status(201).json(result.rows[0])
})

router.post('/generate-questions', async (req, res) => {
  const input = z
    .object({
      topic: z.string().min(2),
      sessionTitle: z.string().optional(),
      jobDescription: z.string().default(''),
      difficulty: z.string().default('intermediate'),
      questionCount: z.number().int().min(1).max(10).default(5),
    })
    .parse(req.body)

  const generated = await generateInterviewQuestions({
    sessionTitle: input.sessionTitle || `${input.topic} Interview`,
    topic: input.topic,
    difficulty: input.difficulty,
    jobDescription: input.jobDescription,
    count: input.questionCount,
  })
  res.json(generated)
})

router.get('/:id', async (req: AuthRequest, res) => {
  const interview = await query(
    'select *, coalesce(nullif(topic, \'\'), target_role) as topic from interviews where id = $1 and user_id = $2',
    [req.params.id, req.user?.id],
  )
  if (!interview.rows[0]) return res.status(404).json({ message: 'Interview not found' })

  const answers = await query(
    'select * from interview_answers where interview_id = $1 order by created_at asc',
    [req.params.id],
  )
  res.json({ interview: interview.rows[0], answers: answers.rows })
})

router.post('/analyze-answer', async (req: AuthRequest, res) => {
  const input = answerSchema.parse(req.body)

  const interviewCheck = await query<{ id: string; title: string; topic: string; target_role: string }>(
    'select id, title, coalesce(nullif(topic, \'\'), target_role) as topic, target_role from interviews where id = $1 and user_id = $2',
    [input.interviewId, req.user?.id],
  )
  const interviewRow = interviewCheck.rows[0]
  if (!interviewRow) {
    return res.status(404).json({ message: 'Interview session not found.' })
  }

  const resolvedTopic = normalizeTopic(input.topic || interviewRow.topic, input.sessionTitle || interviewRow.title)
  const aiResult = await analyzeAnswer({
    topic: resolvedTopic,
    sessionTitle: input.sessionTitle || interviewRow.title,
    question: input.question,
    transcript: input.transcript,
    expectedConcepts: input.expectedConcepts,
    idealSignals: input.idealSignals,
    voiceMetrics: input.voiceMetrics,
    eyeContactMetrics: input.eyeContactMetrics,
  })

  const cvScore = Number(aiResult.eyeContactAnalysis?.score ?? 0)
  const overallScore = Number(aiResult.score ?? 0)

  const result = await query(
    `insert into interview_answers (interview_id, question, transcript, nlp_score, cv_score, feedback)
     values ($1, $2, $3, $4, $5, $6) returning *`,
    [
      input.interviewId,
      input.question,
      input.transcript,
      overallScore,
      cvScore,
      JSON.stringify({
        aiResult,
        voiceAnalysis: aiResult.voiceAnalysis,
        eyeContactAnalysis: aiResult.eyeContactAnalysis,
      }),
    ],
  )

  const aggregate = await query<{ avg_score: string }>(
    `select avg(nlp_score)::numeric(10,2) as avg_score
     from interview_answers
     where interview_id = $1`,
    [input.interviewId],
  )
  await query('update interviews set overall_score = $1, status = $2 where id = $3', [
    Number(aggregate.rows[0]?.avg_score || 0),
    'in_progress',
    input.interviewId,
  ])

  res.status(201).json({
    answer: result.rows[0],
    aiResult,
    voiceAnalysis: aiResult.voiceAnalysis,
    eyeContactAnalysis: aiResult.eyeContactAnalysis,
  })
})

router.post('/:id/next-question', async (req: AuthRequest, res) => {
  const interviewResult = await query<{
    id: string
    title: string
    topic: string
    difficulty: string
    job_description: string
    questions: Array<{ question: string }>
  }>(
    `select id, title, coalesce(nullif(topic, ''), target_role) as topic, difficulty, job_description, questions
     from interviews where id = $1 and user_id = $2`,
    [req.params.id, req.user?.id],
  )
  const interview = interviewResult.rows[0]
  if (!interview) return res.status(404).json({ message: 'Interview not found' })

  const answers = await query<{
    transcript: string
    feedback: unknown
  }>('select transcript, feedback from interview_answers where interview_id = $1 order by created_at asc', [req.params.id])

  const previous = answers.rows[answers.rows.length - 1]
  const existingQuestions = Array.isArray(interview.questions) ? interview.questions : []
  const nextQuestion = await generateNextQuestion({
    topic: interview.topic,
    sessionTitle: interview.title,
    difficulty: interview.difficulty,
    jobDescription: interview.job_description,
    questionNumber: existingQuestions.length + 1,
    askedQuestions: existingQuestions.map((item) => item.question),
    previousAnswer: previous?.transcript || '',
    previousFeedback: previous?.feedback,
  })

  const updatedQuestions = [...existingQuestions, nextQuestion]
  await query('update interviews set questions = $1 where id = $2', [JSON.stringify(updatedQuestions), req.params.id])

  res.json({ question: nextQuestion, questions: updatedQuestions })
})

router.post('/:id/complete', async (req: AuthRequest, res) => {
  const interviewResult = await query<{ id: string; title: string; topic: string }>(
    `select id, title, coalesce(nullif(topic, ''), target_role) as topic
     from interviews where id = $1 and user_id = $2`,
    [req.params.id, req.user?.id],
  )
  const interview = interviewResult.rows[0]
  if (!interview) return res.status(404).json({ message: 'Interview not found' })

  const answers = await query<{
    question: string
    transcript: string
    nlp_score: number
    cv_score: number
    feedback: unknown
  }>('select question, transcript, nlp_score, cv_score, feedback from interview_answers where interview_id = $1 order by created_at asc', [req.params.id])

  const report = await buildInterviewReport({
    topic: interview.topic,
    sessionTitle: interview.title,
    answers: answers.rows,
  })

  const saved = await query(
    `insert into reports (interview_id, summary, strengths, risks, recommendation, analysis)
     values ($1, $2, $3, $4, $5, $6) returning *`,
    [
      req.params.id,
      report.summary,
      JSON.stringify(report.correctAnswers || report.strengths || []),
      JSON.stringify([...(report.incorrectAnswers || []), ...(report.missingKeyPoints || [])]),
      report.recommendation || report.decision || 'Review recommended',
      JSON.stringify(report),
    ],
  )

  await query('update interviews set status = $1, completed_at = now(), overall_score = $2 where id = $3', [
    'completed',
    Number(report.scorecard?.overallInterviewScore ?? report.roleFitScore ?? 0),
    req.params.id,
  ])

  res.json({ report: saved.rows[0], analysis: report })
})

export { router as interviewsRouter }
