import axios from 'axios'
import {
  findMatchingDomainQuestion,
  getDomainQuestions,
  normalizeTopic,
  type ConceptCheck,
  type DomainQuestion,
} from './interviewDomains.js'

export type VoiceMetricsInput = {
  active: boolean
  wordCount?: number
  durationSeconds?: number
  wordsPerMinute?: number
  speechClarity?: number
  fillerWordCount?: number
  fillerWordsFound?: string[]
  confidenceIndicator?: number
  deliveryScore?: number
}

export type EyeContactMetricsInput = {
  active: boolean
  framesAnalyzed?: number
  faceDetectedRatio?: number
  lookingAtCameraRatio?: number
  eyeContactConsistency?: number
  headStability?: number
  eyeContactScore?: number
}

export type ScorecardBreakdown = {
  technicalKnowledge: number
  answerRelevance: number
  answerAccuracy: number
  communicationSkills: number
  voiceDelivery: number
  eyeContact: number
  overallInterviewScore: number
  weights: {
    technicalKnowledge: number
    answerRelevance: number
    answerAccuracy: number
    communicationSkills: number
    voiceDelivery: number
    eyeContact: number
  }
}

export const SCORE_WEIGHTS = {
  technicalKnowledge: 0.25,
  answerRelevance: 0.2,
  answerAccuracy: 0.2,
  communicationSkills: 0.15,
  voiceDelivery: 0.1,
  eyeContact: 0.1,
} as const

export function calculateWeightedScore(scores: Omit<ScorecardBreakdown, 'overallInterviewScore' | 'weights'>): number {
  const weighted =
    scores.technicalKnowledge * SCORE_WEIGHTS.technicalKnowledge +
    scores.answerRelevance * SCORE_WEIGHTS.answerRelevance +
    scores.answerAccuracy * SCORE_WEIGHTS.answerAccuracy +
    scores.communicationSkills * SCORE_WEIGHTS.communicationSkills +
    scores.voiceDelivery * SCORE_WEIGHTS.voiceDelivery +
    scores.eyeContact * SCORE_WEIGHTS.eyeContact

  return Math.max(0, Math.min(100, Math.round(weighted)))
}

function clamp0to100(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

function parseJson(content: string | undefined, fallback: unknown) {
  if (!content) return fallback
  try {
    return JSON.parse(content)
  } catch {
    const match = content.match(/\{[\s\S]*\}|\[[\s\S]*\]/)
    if (!match) return fallback
    try {
      return JSON.parse(match[0])
    } catch {
      return fallback
    }
  }
}

async function openRouterJson<T>(system: string, payload: unknown): Promise<{ ok: true; data: T } | { ok: false }> {
  if (!process.env.OPENROUTER_API_KEY) return { ok: false }

  try {
    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: JSON.stringify(payload) },
        ],
        temperature: 0.2,
        response_format: { type: 'json_object' },
      },
      {
        timeout: 15000,
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'HTTP-Referer': process.env.CLIENT_URL || 'http://127.0.0.1:5173',
          'X-Title': 'VocaVision AI',
        },
      },
    )

    const parsed = parseJson(response.data.choices?.[0]?.message?.content, null)
    if (!parsed) return { ok: false }
    return { ok: true, data: parsed as T }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.warn('OpenRouter fallback:', error.response?.status, error.response?.data || error.message)
    } else {
      console.warn('OpenRouter fallback:', error)
    }
    return { ok: false }
  }
}

export function computeVoiceDeliveryScore(transcript: string, voiceMetrics?: VoiceMetricsInput): {
  score: number
  wpm: number
  fillerCount: number
  clarity: number
  confidenceIndicator: number
  notes: string
} {
  const words = transcript.trim().split(/\s+/).filter(Boolean)
  const fillerMatches = transcript.toLowerCase().match(/\b(um+|uh+|er+|ah+|actually|basically|literally|you know|like)\b/g) || []
  const fillerCount = voiceMetrics?.fillerWordCount ?? fillerMatches.length

  if (!voiceMetrics?.active) {
    return {
      score: 0,
      wpm: 0,
      fillerCount,
      clarity: 0,
      confidenceIndicator: 0,
      notes: 'Text submission without active microphone capture. Voice Delivery scored 0/100.',
    }
  }

  const clarity = clamp0to100(voiceMetrics.speechClarity ?? 78)
  const wpm = Math.max(0, Math.round(voiceMetrics.wordsPerMinute ?? 0))
  // Ideal speaking speed: 110-160 WPM
  let paceScore = 70
  if (wpm === 0) paceScore = 40
  else if (wpm >= 105 && wpm <= 165) paceScore = 95
  else if (wpm >= 80 && wpm < 105) paceScore = 78
  else if (wpm > 165 && wpm <= 195) paceScore = 75
  else paceScore = 52

  const fillerRatio = words.length > 0 ? fillerCount / words.length : 0
  const fillerPenalty = Math.min(35, Math.round(fillerRatio * 220))
  const continuityBonus = words.length >= 25 ? 10 : words.length >= 12 ? 5 : 0
  const deliveryScore = clamp0to100(
    (voiceMetrics.deliveryScore ?? (clarity * 0.45 + paceScore * 0.4 + Math.max(20, 90 - fillerPenalty) * 0.15)) +
      (continuityBonus - 5),
  )

  return {
    score: deliveryScore,
    wpm,
    fillerCount,
    clarity,
    confidenceIndicator: clamp0to100(voiceMetrics.confidenceIndicator ?? Math.round((clarity + paceScore) * 0.5)),
    notes: `Measured ${wpm || '--'} WPM, ${fillerCount} filler word(s), and ${clarity}% speech recognition clarity.`,
  }
}

export function computeEyeContactScore(eyeMetrics?: EyeContactMetricsInput): {
  score: number
  faceDetectedRatio: number
  lookingAtCameraRatio: number
  eyeContactConsistency: number
  headStability: number
  notes: string
} {
  if (!eyeMetrics?.active || !eyeMetrics.framesAnalyzed) {
    return {
      score: 0,
      faceDetectedRatio: 0,
      lookingAtCameraRatio: 0,
      eyeContactConsistency: 0,
      headStability: 0,
      notes: 'Camera inactive or permission not granted. Eye contact measured 0/100.',
    }
  }

  const faceRatio = clamp0to100(eyeMetrics.faceDetectedRatio ?? 0)
  const cameraRatio = clamp0to100(eyeMetrics.lookingAtCameraRatio ?? 0)
  const consistency = clamp0to100(eyeMetrics.eyeContactConsistency ?? 0)
  const headStability = clamp0to100(eyeMetrics.headStability ?? 0)

  const computed = clamp0to100(
    eyeMetrics.eyeContactScore ??
      (faceRatio * 0.25 + cameraRatio * 0.35 + consistency * 0.25 + headStability * 0.15),
  )

  return {
    score: computed,
    faceDetectedRatio: faceRatio,
    lookingAtCameraRatio: cameraRatio,
    eyeContactConsistency: consistency,
    headStability,
    notes: `Face detected in ${faceRatio}% of frames; camera gaze ${cameraRatio}%, consistency ${consistency}%. Visual signals measure camera orientation and do not infer personality or internal confidence.`,
  }
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'to', 'of', 'in', 'for', 'on', 'with',
  'as', 'by', 'at', 'from', 'that', 'this', 'it', 'and', 'or', 'but', 'if', 'then', 'how', 'what',
  'why', 'when', 'where', 'which', 'who', 'explain', 'describe', 'tell', 'me', 'you', 'your', 'we',
  'can', 'would', 'should', 'could', 'do', 'does', 'did', 'have', 'has', 'had', 'about', 'into',
])

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s+#.-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
}

function isNonAnswerOrGibberish(transcript: string): string | null {
  const clean = transcript.trim().toLowerCase()
  const words = clean.split(/\s+/).filter(Boolean)

  if (words.length < 5) {
    return 'Answer is far too short (fewer than 5 words) to demonstrate understanding.'
  }

  const nonAnswerPatterns = [
    /\b(i\s+don'?t\s+know|no\s+idea|not\s+sure|skip\s+this|pass\s+question|nothing\s+to\s+say|cannot\s+answer)\b/i,
  ]
  if (words.length < 18 && nonAnswerPatterns.some((rx) => rx.test(clean))) {
    return 'Candidate explicitly stated they do not know or skipped the question.'
  }

  // Detect repetitive spam like "test test test test"
  const uniqueWords = new Set(words)
  if (words.length >= 8 && uniqueWords.size / words.length < 0.3) {
    return 'Answer contains excessive repetition without meaningful technical explanation.'
  }

  // Detect gibberish (too many words lacking vowels or absurd char runs)
  const gibberishWords = words.filter((w) => w.length >= 6 && !/[aeiouy]/.test(w))
  if (gibberishWords.length >= Math.max(2, Math.floor(words.length * 0.4))) {
    return 'Answer contains unintelligible or non-meaningful text.'
  }

  return null
}

function evaluateStrictlyByRubric(payload: {
  topic: string
  question: string
  transcript: string
  expectedConcepts?: ConceptCheck[]
  idealSignals?: string[]
  voiceMetrics?: VoiceMetricsInput
  eyeContactMetrics?: EyeContactMetricsInput
}) {
  const transcript = payload.transcript.trim()
  const lower = transcript.toLowerCase()
  const matchedDomainQ = findMatchingDomainQuestion(payload.topic, payload.question)
  const expectedConcepts =
    payload.expectedConcepts && payload.expectedConcepts.length > 0
      ? payload.expectedConcepts
      : matchedDomainQ?.expectedConcepts || []

  const voice = computeVoiceDeliveryScore(transcript, payload.voiceMetrics)
  const eye = computeEyeContactScore(payload.eyeContactMetrics)

  const nonAnswerReason = isNonAnswerOrGibberish(transcript)

  const questionTokens = new Set(tokenize(payload.question))
  const answerTokens = tokenize(transcript)
  const uniqueAnswerTokens = new Set(answerTokens)

  // Check if user literally copy-pasted / echoed the question without adding substance
  const overlapWithQuestion = answerTokens.filter((t) => questionTokens.has(t)).length
  const novelTokens = answerTokens.filter((t) => !questionTokens.has(t))
  const isQuestionEcho = answerTokens.length > 0 && overlapWithQuestion / answerTokens.length > 0.65 && novelTokens.length < 6

  // Check concept matches
  const matchedConcepts: string[] = []
  const missedConcepts: string[] = []

  for (const concept of expectedConcepts) {
    const hit = concept.terms.some((term) => lower.includes(term.toLowerCase()))
    if (hit) matchedConcepts.push(concept.label)
    else missedConcepts.push(concept.label)
  }

  // Domain vocabulary check if question had no predefined concepts (e.g., custom OpenRouter follow-up)
  const domainKeywordsMap: Record<string, string[]> = {
    'Cyber Security': ['security', 'attack', 'encrypt', 'tls', 'xss', 'csrf', 'sql', 'auth', 'token', 'hash', 'firewall', 'zero trust', 'vulnerability', 'patch', 'iam', 'rbac', 'log', 'siem', 'exploit', 'certificate'],
    'AI Engineering': ['llm', 'rag', 'embedding', 'vector', 'prompt', 'token', 'model', 'context', 'hallucination', 'retrieval', 'fine-tun', 'latency', 'cache', 'guardrail', 'eval', 'agent', 'inference'],
    'Python Developer': ['python', 'gil', 'async', 'await', 'multiprocessing', 'thread', 'generator', 'yield', 'decorator', 'pytest', 'fixture', 'fastapi', 'django', 'list', 'dict', 'memory', 'exception'],
    'Java Developer': ['java', 'jvm', 'heap', 'stack', 'gc', 'thread', 'synchronized', 'volatile', 'hashmap', 'concurrenthashmap', 'spring', 'jpa', 'hibernate', 'transaction', 'interface', 'stream'],
    'Full Stack Developer': ['react', 'state', 'api', 'http', 'database', 'sql', 'postgres', 'index', 'auth', 'jwt', 'cookie', 'cors', 'cache', 'redis', 'typescript', 'node', 'express', 'component'],
    'Data Science': ['data', 'feature', 'test', 'p-value', 'hypothesis', 'distribution', 'metric', 'precision', 'recall', 'f1', 'auc', 'leakage', 'imbalance', 'regression', 'correlation', 'sample', 'variance'],
    'Machine Learning': ['model', 'train', 'validation', 'bias', 'variance', 'overfit', 'underfit', 'regularization', 'gradient', 'tree', 'boosting', 'random forest', 'attention', 'transformer', 'drift', 'loss'],
  }
  const canonicalTopic = normalizeTopic(payload.topic)
  const domainTerms = domainKeywordsMap[canonicalTopic] || []
  const domainHits = domainTerms.filter((t) => lower.includes(t))

  let answerRelevance = 0
  let answerAccuracy = 0
  let technicalKnowledge = 0
  let communicationSkills = 0
  const incorrectPoints: string[] = []

  if (nonAnswerReason) {
    answerRelevance = 8
    answerAccuracy = 5
    technicalKnowledge = 5
    communicationSkills = 20
    incorrectPoints.push(nonAnswerReason)
  } else if (isQuestionEcho) {
    answerRelevance = 22
    answerAccuracy = 10
    technicalKnowledge = 10
    communicationSkills = 35
    incorrectPoints.push('Response mainly repeats the question without providing technical reasoning or an actual answer.')
  } else {
    const conceptRatio = expectedConcepts.length > 0 ? matchedConcepts.length / expectedConcepts.length : 0
    const domainRatio = Math.min(1, domainHits.length / 4)
    const lengthFactor = Math.min(1, answerTokens.length / 35)

    if (expectedConcepts.length > 0) {
      if (matchedConcepts.length === 0 && domainHits.length === 0) {
        // Off-topic / unrelated answer
        answerRelevance = Math.min(24, 10 + Math.min(10, Math.round(overlapWithQuestion * 3)))
        answerAccuracy = 12
        technicalKnowledge = 10
        incorrectPoints.push(
          `Answer appears unrelated or off-topic for this ${canonicalTopic} question — none of the expected technical concepts were addressed.`,
        )
      } else {
        answerRelevance = clamp0to100(25 + conceptRatio * 55 + domainRatio * 20)
        answerAccuracy = clamp0to100(20 + conceptRatio * 68 + (novelTokens.length >= 15 ? 10 : 0))
        technicalKnowledge = clamp0to100(18 + conceptRatio * 64 + domainRatio * 18)
      }
    } else {
      if (domainHits.length === 0 && overlapWithQuestion === 0) {
        answerRelevance = 18
        answerAccuracy = 12
        technicalKnowledge = 10
        incorrectPoints.push(`Answer lacks ${canonicalTopic} terminology or direct relevance to the prompt.`)
      } else {
        answerRelevance = clamp0to100(30 + domainRatio * 45 + lengthFactor * 20)
        answerAccuracy = clamp0to100(25 + domainRatio * 50 + lengthFactor * 18)
        technicalKnowledge = clamp0to100(22 + domainRatio * 52 + lengthFactor * 20)
      }
    }

    // Communication evaluation from sentence count, diversity, filler words, length
    const sentenceCount = transcript.split(/[.!?]+/).filter((s) => s.trim().length > 4).length
    const diversity = answerTokens.length > 0 ? uniqueAnswerTokens.size / answerTokens.length : 0
    const fillerPenalty = Math.min(25, voice.fillerCount * 5)
    communicationSkills = clamp0to100(
      35 + Math.min(25, lengthFactor * 25) + Math.min(20, sentenceCount * 6) + Math.min(20, diversity * 22) - fillerPenalty,
    )

    if (answerRelevance < 40 && incorrectPoints.length === 0) {
      incorrectPoints.push('Answer does not directly address the core technical mechanism asked in the question.')
    } else if (missedConcepts.length > 0 && conceptRatio < 0.5) {
      incorrectPoints.push(`Incomplete technical explanation: omitted ${missedConcepts.length} core requirement(s).`)
    }
  }

  const isRelevant = answerRelevance >= 45
  const overallScore = calculateWeightedScore({
    technicalKnowledge,
    answerRelevance,
    answerAccuracy,
    communicationSkills,
    voiceDelivery: voice.score,
    eyeContact: eye.score,
  })

  const verdict =
    !isRelevant || overallScore < 35
      ? 'Incorrect / Off-topic'
      : technicalKnowledge >= 72 && answerAccuracy >= 72
      ? 'Correct'
      : 'Partially Correct'

  const correctPoints =
    matchedConcepts.length > 0
      ? matchedConcepts
      : isRelevant && domainHits.length > 0
      ? [`Relevant ${canonicalTopic} concepts mentioned: ${domainHits.slice(0, 4).join(', ')}`]
      : []

  const missingKeyPoints =
    missedConcepts.length > 0
      ? missedConcepts
      : payload.idealSignals && !isRelevant
      ? payload.idealSignals
      : []

  const suggestions: string[] = []
  if (!isRelevant) {
    suggestions.push(`Directly answer the ${canonicalTopic} question instead of unrelated remarks.`)
  }
  if (missingKeyPoints.length > 0) {
    suggestions.push(`Cover missing concepts: ${missingKeyPoints.slice(0, 3).join('; ')}.`)
  }
  if (voice.fillerCount > 2) {
    suggestions.push(`Reduce filler words (${voice.fillerCount} detected, e.g. um, uh, actually).`)
  }
  if (answerTokens.length < 25) {
    suggestions.push('Provide concrete mechanisms, architecture steps, or production examples rather than brief summaries.')
  }
  if (!payload.voiceMetrics?.active || !payload.eyeContactMetrics?.active) {
    suggestions.push('Enable microphone and camera permissions so Voice Delivery and Eye Contact metrics can be evaluated.')
  }

  const coaching =
    verdict === 'Incorrect / Off-topic'
      ? `Your answer was marked ${verdict} (${answerRelevance}/100 relevance). Focus directly on: ${missingKeyPoints.slice(0, 2).join(' and ') || 'the exact question asked'}.`
      : verdict === 'Partially Correct'
      ? `Partially on track, but missing key points: ${missingKeyPoints.slice(0, 2).join('; ') || 'deeper technical justification'}.`
      : 'Strong, relevant technical explanation covering the core concepts clearly.'

  return {
    score: overallScore,
    verdict,
    isRelevant,
    evaluationSource: 'rubric-nlp',
    scorecard: {
      technicalKnowledge,
      answerRelevance,
      answerAccuracy,
      communicationSkills,
      voiceDelivery: voice.score,
      eyeContact: eye.score,
      overallInterviewScore: overallScore,
      weights: SCORE_WEIGHTS,
    } satisfies ScorecardBreakdown,
    voiceAnalysis: voice,
    eyeContactAnalysis: eye,
    correctPoints,
    incorrectPoints,
    missingKeyPoints,
    suggestions,
    strengths: correctPoints.length > 0 ? correctPoints : ['Attempted response'],
    risks: [...incorrectPoints, ...missingKeyPoints.slice(0, 3)],
    coaching,
    hiringSignal:
      overallScore >= 80 ? 'Strong Pass' : overallScore >= 62 ? 'Promising' : overallScore >= 40 ? 'Needs Improvement' : 'Below Bar',
    communicationSkills: {
      grammarAccuracy: communicationSkills,
      vocabularyUsage: clamp0to100(communicationSkills - 4),
      fluency: voice.score > 0 ? voice.score : communicationSkills,
      answerRelevance,
      notes: `Relevance scored ${answerRelevance}/100. ${voice.notes}`,
    },
    technicalKnowledge: {
      technicalKeywordMatching: technicalKnowledge,
      conceptUnderstanding: answerAccuracy,
      problemSolvingAbility: clamp0to100((technicalKnowledge + answerAccuracy) / 2),
      responseCorrectness: answerAccuracy,
      notes: matchedDomainQ
        ? `Expected focus: ${matchedDomainQ.idealAnswerSummary}`
        : `Evaluated strictly against ${canonicalTopic} rubric.`,
    },
    confidenceBehavior: {
      eyeContact: eye.score,
      facialExpressions: eye.headStability,
      speakingConfidence: voice.confidenceIndicator,
      bodyPosture: eye.faceDetectedRatio,
      notes: eye.notes,
    },
    overallEvaluation: {
      interviewScore: overallScore,
      strengthsIdentification: correctPoints,
      weaknessDetection: incorrectPoints.length > 0 ? incorrectPoints : missingKeyPoints.slice(0, 2),
      improvementRecommendations: suggestions,
    },
  }
}

export async function generateInterviewQuestions(payload: {
  sessionTitle: string
  topic: string
  difficulty: string
  jobDescription?: string
  count?: number
}): Promise<{ questions: DomainQuestion[] }> {
  const count = payload.count || 1
  const canonicalTopic = normalizeTopic(payload.topic, payload.sessionTitle)
  const curatedPool = getDomainQuestions(canonicalTopic)

  const aiRes = await openRouterJson<{ questions?: DomainQuestion[] }>(
    `You are a senior technical interviewer specializing in ${canonicalTopic}. Generate exactly ${count} focused interview question(s) matching difficulty "${payload.difficulty}" and context "${payload.jobDescription || canonicalTopic}". Return strict JSON: {"questions":[{"id":"q1","type":"technical|behavioral|system-design|project","question":"...","evaluationFocus":"...","idealSignals":["..."],"expectedConcepts":[{"label":"...","terms":["keyword1","keyword2"]}],"idealAnswerSummary":"..."}]}.`,
    payload,
  )

  if (aiRes.ok && Array.isArray(aiRes.data.questions) && aiRes.data.questions.length > 0) {
    return { questions: aiRes.data.questions.slice(0, count) }
  }

  return { questions: curatedPool.slice(0, count) }
}

export async function generateNextQuestion(payload: {
  topic: string
  sessionTitle: string
  difficulty: string
  jobDescription?: string
  questionNumber: number
  askedQuestions: string[]
  previousAnswer: string
  previousFeedback?: unknown
}): Promise<DomainQuestion> {
  const canonicalTopic = normalizeTopic(payload.topic, payload.sessionTitle)
  const curatedPool = getDomainQuestions(canonicalTopic)

  const aiRes = await openRouterJson<DomainQuestion>(
    `You are conducting a live ${canonicalTopic} interview (${payload.difficulty}). Ask question #${payload.questionNumber} based strictly on ${canonicalTopic}, adapting to the candidate's previous answer without repeating any question in askedQuestions. Return strict JSON: {"id":"q${payload.questionNumber}","type":"technical|system-design|project|behavioral|follow-up","question":"...","evaluationFocus":"...","idealSignals":["..."],"expectedConcepts":[{"label":"...","terms":["..."]}],"idealAnswerSummary":"..."}.`,
    payload,
  )

  if (aiRes.ok && aiRes.data?.question && !payload.askedQuestions.includes(aiRes.data.question)) {
    return { ...aiRes.data, id: aiRes.data.id || `q${payload.questionNumber}` }
  }

  const unused = curatedPool.find((q) => !payload.askedQuestions.includes(q.question))
  return (
    unused || {
      id: `q${payload.questionNumber}`,
      type: 'follow-up',
      question: `In ${canonicalTopic}, explain a critical production failure or security/performance bottleneck you would mitigate and the exact steps you would take.`,
      evaluationFocus: `${canonicalTopic} practical depth, root-cause diagnosis, and concrete mitigation`,
      idealSignals: ['Root cause analysis', 'Concrete technical mitigation', 'Verification & monitoring'],
      expectedConcepts: [
        { label: 'Clear diagnosis / root cause identification', terms: ['root cause', 'diagnos', 'log', 'metric', 'trace', 'identify'] },
        { label: 'Concrete technical mitigation', terms: ['fix', 'mitigat', 'prevent', 'isolate', 'cache', 'index', 'encrypt', 'validate'] },
        { label: 'Verification & monitoring', terms: ['test', 'monitor', 'alert', 'verify'] },
      ],
      idealAnswerSummary: `Identify root cause with observability, implement targeted ${canonicalTopic} remediation, and verify with tests and alerts.`,
    }
  )
}

export async function analyzeAnswer(payload: {
  topic: string
  sessionTitle?: string
  question: string
  transcript: string
  expectedConcepts?: ConceptCheck[]
  idealSignals?: string[]
  voiceMetrics?: VoiceMetricsInput
  eyeContactMetrics?: EyeContactMetricsInput
}) {
  const canonicalTopic = normalizeTopic(payload.topic, payload.sessionTitle)
  const rubricBaseline = evaluateStrictlyByRubric(payload)
  const voice = rubricBaseline.voiceAnalysis
  const eye = rubricBaseline.eyeContactAnalysis

  // Fast-guard: if transcript is an explicit non-answer or gibberish, do not let LLM over-score it
  if (isNonAnswerOrGibberish(payload.transcript)) {
    return rubricBaseline
  }

  const aiRes = await openRouterJson<{
    technicalKnowledge?: number
    answerRelevance?: number
    answerAccuracy?: number
    communicationSkills?: number
    isRelevant?: boolean
    verdict?: string
    correctPoints?: string[]
    incorrectPoints?: string[]
    missingKeyPoints?: string[]
    suggestions?: string[]
    coaching?: string
    hiringSignal?: string
  }>(
    `You are a strict ${canonicalTopic} interviewer. Evaluate ONLY the candidate's actual answer to the question.
RULES:
1. Check whether the answer is genuinely relevant to the question and technically accurate.
2. If the answer is irrelevant, off-topic, nonsensical, factually wrong, or just repeats the question, give LOW scores (0-25 for answerRelevance, answerAccuracy, technicalKnowledge) and clearly explain why in incorrectPoints.
3. NEVER award full marks or generous default marks for incomplete, vague, or incorrect answers.
4. Return strict JSON:
{
  "technicalKnowledge": number 0-100,
  "answerRelevance": number 0-100,
  "answerAccuracy": number 0-100,
  "communicationSkills": number 0-100,
  "isRelevant": boolean,
  "verdict": "Correct" | "Partially Correct" | "Incorrect / Off-topic",
  "correctPoints": string[],
  "incorrectPoints": string[],
  "missingKeyPoints": string[],
  "suggestions": string[],
  "coaching": string,
  "hiringSignal": string
}`,
    {
      topic: canonicalTopic,
      question: payload.question,
      expectedSignals: payload.idealSignals || [],
      candidateAnswer: payload.transcript,
      voiceMetricsSummary: voice.notes,
      eyeContactSummary: eye.notes,
    },
  )

  if (!aiRes.ok || typeof aiRes.data.answerRelevance !== 'number') {
    return rubricBaseline
  }

  // Anti-hallucination safety clamp: if the AI says irrelevant or relevance < 35, cap technical/accuracy strictly
  const relevance = clamp0to100(aiRes.data.answerRelevance)
  let accuracy = clamp0to100(aiRes.data.answerAccuracy ?? relevance)
  let tech = clamp0to100(aiRes.data.technicalKnowledge ?? accuracy)
  const comm = clamp0to100(aiRes.data.communicationSkills ?? rubricBaseline.scorecard.communicationSkills)

  if (aiRes.data.isRelevant === false || relevance < 35) {
    accuracy = Math.min(accuracy, 25)
    tech = Math.min(tech, 25)
  }

  const overallScore = calculateWeightedScore({
    technicalKnowledge: tech,
    answerRelevance: relevance,
    answerAccuracy: accuracy,
    communicationSkills: comm,
    voiceDelivery: voice.score,
    eyeContact: eye.score,
  })

  const correctPoints = Array.isArray(aiRes.data.correctPoints) ? aiRes.data.correctPoints : rubricBaseline.correctPoints
  const incorrectPoints = Array.isArray(aiRes.data.incorrectPoints) ? aiRes.data.incorrectPoints : rubricBaseline.incorrectPoints
  const missingKeyPoints = Array.isArray(aiRes.data.missingKeyPoints) ? aiRes.data.missingKeyPoints : rubricBaseline.missingKeyPoints
  const suggestions = Array.isArray(aiRes.data.suggestions) ? aiRes.data.suggestions : rubricBaseline.suggestions
  const verdict = aiRes.data.verdict || (relevance < 40 ? 'Incorrect / Off-topic' : overallScore >= 75 ? 'Correct' : 'Partially Correct')

  return {
    score: overallScore,
    verdict,
    isRelevant: aiRes.data.isRelevant ?? relevance >= 45,
    evaluationSource: 'openrouter-ai',
    scorecard: {
      technicalKnowledge: tech,
      answerRelevance: relevance,
      answerAccuracy: accuracy,
      communicationSkills: comm,
      voiceDelivery: voice.score,
      eyeContact: eye.score,
      overallInterviewScore: overallScore,
      weights: SCORE_WEIGHTS,
    } satisfies ScorecardBreakdown,
    voiceAnalysis: voice,
    eyeContactAnalysis: eye,
    correctPoints,
    incorrectPoints,
    missingKeyPoints,
    suggestions,
    strengths: correctPoints,
    risks: [...incorrectPoints, ...missingKeyPoints],
    coaching: aiRes.data.coaching || rubricBaseline.coaching,
    hiringSignal:
      aiRes.data.hiringSignal ||
      (overallScore >= 80 ? 'Strong Pass' : overallScore >= 62 ? 'Promising' : overallScore >= 40 ? 'Needs Improvement' : 'Below Bar'),
    communicationSkills: {
      grammarAccuracy: comm,
      vocabularyUsage: clamp0to100(comm - 3),
      fluency: voice.score > 0 ? voice.score : comm,
      answerRelevance: relevance,
      notes: `${voice.notes}`,
    },
    technicalKnowledge: {
      technicalKeywordMatching: tech,
      conceptUnderstanding: accuracy,
      problemSolvingAbility: clamp0to100((tech + accuracy) / 2),
      responseCorrectness: accuracy,
      notes: aiRes.data.coaching || '',
    },
    confidenceBehavior: {
      eyeContact: eye.score,
      facialExpressions: eye.headStability,
      speakingConfidence: voice.confidenceIndicator,
      bodyPosture: eye.faceDetectedRatio,
      notes: eye.notes,
    },
    overallEvaluation: {
      interviewScore: overallScore,
      strengthsIdentification: correctPoints,
      weaknessDetection: incorrectPoints.length > 0 ? incorrectPoints : missingKeyPoints,
      improvementRecommendations: suggestions,
    },
  }
}

export async function buildInterviewReport(payload: {
  topic: string
  sessionTitle: string
  answers: Array<{ question: string; transcript: string; nlp_score: number; cv_score: number; feedback: any }>
}) {
  const count = Math.max(1, payload.answers.length)

  const avg = (getter: (f: any, row: any) => number) =>
    Math.round(payload.answers.reduce((sum, row) => sum + Number(getter(row.feedback?.aiResult, row) || 0), 0) / count)

  const technicalKnowledge = avg((a, r) => a?.scorecard?.technicalKnowledge ?? a?.technicalKnowledge?.conceptUnderstanding ?? r.nlp_score)
  const answerRelevance = avg((a) => a?.scorecard?.answerRelevance ?? a?.communicationSkills?.answerRelevance ?? 0)
  const answerAccuracy = avg((a) => a?.scorecard?.answerAccuracy ?? a?.technicalKnowledge?.responseCorrectness ?? 0)
  const communicationSkills = avg((a) => a?.scorecard?.communicationSkills ?? a?.communicationSkills?.grammarAccuracy ?? 0)
  const voiceDelivery = avg((a) => a?.scorecard?.voiceDelivery ?? a?.voiceAnalysis?.score ?? 0)
  const eyeContact = avg((a, r) => a?.scorecard?.eyeContact ?? a?.eyeContactAnalysis?.score ?? r.cv_score ?? 0)

  const overallInterviewScore = calculateWeightedScore({
    technicalKnowledge,
    answerRelevance,
    answerAccuracy,
    communicationSkills,
    voiceDelivery,
    eyeContact,
  })

  const correctAnswers = Array.from(
    new Set(
      payload.answers.flatMap((a) =>
        (a.feedback?.aiResult?.correctPoints || []).map((p: string) => p),
      ),
    ),
  )
  const incorrectAnswers = Array.from(
    new Set(
      payload.answers.flatMap((a) =>
        (a.feedback?.aiResult?.incorrectPoints || []).map((p: string) => p),
      ),
    ),
  )
  const missingKeyPoints = Array.from(
    new Set(
      payload.answers.flatMap((a) =>
        (a.feedback?.aiResult?.missingKeyPoints || []).map((p: string) => p),
      ),
    ),
  )
  const suggestions = Array.from(
    new Set(
      payload.answers.flatMap((a) =>
        (a.feedback?.aiResult?.suggestions || []).map((p: string) => p),
      ),
    ),
  )

  const questionBreakdown = payload.answers.map((a, idx) => ({
    questionNumber: idx + 1,
    question: a.question,
    transcript: a.transcript,
    verdict: a.feedback?.aiResult?.verdict || 'Evaluated',
    score: a.feedback?.aiResult?.score ?? Number(a.nlp_score || 0),
    correctPoints: a.feedback?.aiResult?.correctPoints || [],
    incorrectPoints: a.feedback?.aiResult?.incorrectPoints || [],
    missingKeyPoints: a.feedback?.aiResult?.missingKeyPoints || [],
    coaching: a.feedback?.aiResult?.coaching || '',
  }))

  const canonicalTopic = normalizeTopic(payload.topic, payload.sessionTitle)
  const decision =
    overallInterviewScore >= 82
      ? 'Strong shortlist'
      : overallInterviewScore >= 65
      ? 'Shortlist'
      : overallInterviewScore >= 45
      ? 'Needs practice'
      : 'Reject'

  let summary = `Completed ${payload.answers.length}-question ${canonicalTopic} interview ("${payload.sessionTitle}") with a weighted overall score of ${overallInterviewScore}/100. Technical Knowledge: ${technicalKnowledge}/100, Answer Relevance: ${answerRelevance}/100, Answer Accuracy: ${answerAccuracy}/100, Communication: ${communicationSkills}/100, Voice Delivery: ${voiceDelivery}/100, Eye Contact: ${eyeContact}/100.`
  let recommendation =
    overallInterviewScore >= 75
      ? `Strong ${canonicalTopic} performance. Focus on refining missing details before live interviews.`
      : overallInterviewScore >= 50
      ? `Moderate ${canonicalTopic} foundation. Practice missing key concepts and structured examples.`
      : `Low readiness for ${canonicalTopic}. Review fundamental concepts, ensure answers stay strictly relevant to the question, and practice with the Question Bank.`

  const aiSummaryRes = await openRouterJson<{ summary?: string; recommendation?: string }>(
    `You are a hiring panel lead summarizing a ${canonicalTopic} interview based strictly on the real scores and question breakdown provided. Never inflate scores or praise poor answers. Return strict JSON: {"summary":"...","recommendation":"..."}.`,
    {
      topic: canonicalTopic,
      sessionTitle: payload.sessionTitle,
      overallInterviewScore,
      scores: { technicalKnowledge, answerRelevance, answerAccuracy, communicationSkills, voiceDelivery, eyeContact },
      questionBreakdown,
    },
  )

  if (aiSummaryRes.ok && aiSummaryRes.data.summary) {
    summary = aiSummaryRes.data.summary
    if (aiSummaryRes.data.recommendation) recommendation = aiSummaryRes.data.recommendation
  }

  return {
    topic: canonicalTopic,
    sessionTitle: payload.sessionTitle,
    summary,
    recommendation,
    decision,
    roleFitScore: overallInterviewScore,
    scorecard: {
      technicalKnowledge,
      answerRelevance,
      answerAccuracy,
      communicationSkills,
      voiceDelivery,
      eyeContact,
      overallInterviewScore,
      weights: SCORE_WEIGHTS,
    } satisfies ScorecardBreakdown,
    correctAnswers: correctAnswers.length ? correctAnswers : ['No fully accurate technical points recorded.'],
    incorrectAnswers,
    missingKeyPoints,
    suggestions: suggestions.length ? suggestions : ['Review core concepts and practice concise structured answers.'],
    strengths: correctAnswers.length ? correctAnswers.slice(0, 6) : ['Completed the session'],
    risks: [...incorrectAnswers.slice(0, 4), ...missingKeyPoints.slice(0, 4)],
    questionBreakdown,
    communicationSkills: {
      grammarAccuracy: communicationSkills,
      vocabularyUsage: clamp0to100(communicationSkills - 2),
      fluency: voiceDelivery,
      answerRelevance,
      notes: `Average Answer Relevance: ${answerRelevance}/100. Average Voice Delivery: ${voiceDelivery}/100.`,
    },
    technicalKnowledge: {
      technicalKeywordMatching: technicalKnowledge,
      conceptUnderstanding: answerAccuracy,
      problemSolvingAbility: clamp0to100((technicalKnowledge + answerAccuracy) / 2),
      responseCorrectness: answerAccuracy,
      notes: `Technical Knowledge: ${technicalKnowledge}/100, Answer Accuracy: ${answerAccuracy}/100.`,
    },
    confidenceBehavior: {
      eyeContact,
      facialExpressions: eyeContact,
      speakingConfidence: voiceDelivery,
      bodyPosture: eyeContact,
      notes: 'Eye contact & voice delivery reflect measured camera orientation and audio speech indicators, not personality or internal confidence.',
    },
    overallEvaluation: {
      interviewScore: overallInterviewScore,
      strengthsIdentification: correctAnswers.slice(0, 5),
      weaknessDetection: [...incorrectAnswers.slice(0, 3), ...missingKeyPoints.slice(0, 3)],
      improvementRecommendations: suggestions.slice(0, 5),
    },
  }
}

function parseTimelineToWeeks(timeline: string) {
  const text = timeline.toLowerCase()
  const value = Number(text.match(/\d+/)?.[0] || 8)

  if (text.includes('day')) return Math.max(1, Math.ceil(value / 7))
  if (text.includes('month')) return Math.max(1, value * 4)
  if (text.includes('year')) return Math.max(1, value * 52)
  return Math.max(1, value)
}

function buildRoadmapFallback(payload: {
  goal: string
  currentLevel: string
  timeline: string
  hoursPerWeek: number
}) {
  const totalWeeks = parseTimelineToWeeks(payload.timeline)
  const visibleWeeks = Math.min(totalWeeks, 24)
  const phaseCount = totalWeeks <= 4 ? totalWeeks : totalWeeks <= 12 ? 4 : 6
  const phaseLength = Math.max(1, Math.ceil(totalWeeks / phaseCount))
  const focusCycle = [
    'Foundation and prerequisites',
    'Core concepts and guided practice',
    'Hands-on project building',
    'Advanced implementation and production skills',
    'Portfolio polish and documentation',
    'Interview preparation and revision',
  ]

  const phases = Array.from({ length: phaseCount }, (_, index) => {
    const startWeek = index * phaseLength + 1
    const endWeek = Math.min((index + 1) * phaseLength, totalWeeks)
    const focus = focusCycle[index] || `Focused practice ${index + 1}`

    return {
      phase: `Phase ${index + 1}: ${focus}`,
      duration: `Week ${startWeek}${endWeek > startWeek ? `-${endWeek}` : ''}`,
      goal: `Move from ${payload.currentLevel} toward ${payload.goal} through ${focus.toLowerCase()}.`,
      topics: [
        `${payload.goal} fundamentals`,
        'Practical implementation patterns',
        'Common mistakes and debugging',
        'Real-world use cases',
      ],
      projects: [
        index === phaseCount - 1 ? `Capstone ${payload.goal} project` : `${payload.goal} mini project ${index + 1}`,
        'Document learnings and decisions',
      ],
      resources: ['Official documentation', 'High-quality project tutorials', 'Practice problems', 'Mock interview notes'],
      checkpoints: [
        `Complete week ${startWeek}${endWeek > startWeek ? `-${endWeek}` : ''} tasks`,
        'Explain concepts without notes',
        'Push work to GitHub or portfolio',
      ],
    }
  })

  const weeklyPlan = Array.from({ length: visibleWeeks }, (_, index) => ({
    week: `Week ${index + 1}`,
    focus: focusCycle[Math.min(Math.floor((index / visibleWeeks) * focusCycle.length), focusCycle.length - 1)],
    tasks: [
      `Study ${payload.goal} for ${Math.max(1, Math.floor(payload.hoursPerWeek * 0.35))} hours`,
      `Build or improve one ${payload.goal} feature`,
      'Write notes and revise weak areas',
      index >= visibleWeeks - 3 ? 'Practice interview explanation' : 'Complete one checkpoint',
    ],
  }))

  return {
    title: `${payload.goal} Roadmap`,
    overview: `A ${payload.timeline} preparation route for ${payload.goal}, designed for ${payload.currentLevel} with about ${payload.hoursPerWeek} hours per week.`,
    roadmapScore: 90,
    phases,
    weeklyPlan,
    milestones: [
      `Finish all ${totalWeeks} weeks of planned learning`,
      'Build at least 2 strong portfolio projects',
      'Prepare project explanations for interviews',
      'Complete mock interviews and revise weak areas',
    ],
    mistakesToAvoid: ['Learning without building', 'Skipping documentation', 'Ignoring fundamentals', 'Not revising weak topics weekly'],
    finalProject: `Build and deploy a complete ${payload.goal} capstone project with documentation, tests, and interview-ready architecture notes.`,
    interviewPrep: ['Explain every project architecture', 'Prepare common questions', 'Practice tradeoff explanations', 'Review mistakes from mock interviews'],
  }
}

export async function generateRoadmap(payload: {
  goal: string
  currentLevel: string
  timeline: string
  hoursPerWeek: number
}) {
  const dynamicFallback = buildRoadmapFallback(payload)
  const aiRes = await openRouterJson(
    `You are an expert career mentor. Generate a clear ideal preparation roadmap for the exact requested timeline: ${payload.timeline}. Return strict JSON with: title string, overview string, roadmapScore number 0-100, phases array of {"phase":"...","duration":"...","goal":"...","topics":["..."],"projects":["..."],"resources":["..."],"checkpoints":["..."]}, weeklyPlan array of {"week":"...","focus":"...","tasks":["..."]}, milestones string[], mistakesToAvoid string[], finalProject string, interviewPrep string[].`,
    payload,
  )
  return aiRes.ok ? aiRes.data : dynamicFallback
}
