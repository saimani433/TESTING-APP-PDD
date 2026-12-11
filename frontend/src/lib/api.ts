import axios from 'axios'

const resolvedBaseUrl =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1' &&
  (!import.meta.env.VITE_API_URL || import.meta.env.VITE_API_URL.includes('localhost'))
    ? '/api'
    : import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api'

export const api = axios.create({
  baseURL: resolvedBaseUrl,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vocavision_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export type ConceptCheck = {
  label: string
  terms: string[]
}

export type Question = {
  id: string
  type: string
  question: string
  evaluationFocus: string
  idealSignals: string[]
  expectedConcepts?: ConceptCheck[]
  idealAnswerSummary?: string
}

export type InterviewDomain = {
  id: string
  topic: string
  defaultTitle: string
  description: string
  contextPlaceholder: string
}

export type VoiceMetricsPayload = {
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

export type EyeContactMetricsPayload = {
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

export type Interview = {
  id: string
  title: string
  topic: string
  target_role?: string
  job_description: string
  difficulty: string
  questions: Question[]
  status: string
  overall_score: number
  answered_count?: number
  created_at: string
}

export type Answer = {
  id: string
  question: string
  transcript: string
  nlp_score: number
  cv_score: number
  feedback: {
    aiResult?: {
      score: number
      verdict?: string
      isRelevant?: boolean
      evaluationSource?: string
      scorecard?: ScorecardBreakdown
      correctPoints?: string[]
      incorrectPoints?: string[]
      missingKeyPoints?: string[]
      suggestions?: string[]
      communicationSkills?: AnalysisGroup
      technicalKnowledge?: AnalysisGroup
      confidenceBehavior?: AnalysisGroup
      overallEvaluation?: OverallEvaluation
      strengths: string[]
      risks: string[]
      coaching: string
      hiringSignal: string
    }
    voiceAnalysis?: {
      score: number
      wpm: number
      fillerCount: number
      clarity: number
      confidenceIndicator: number
      notes: string
    }
    eyeContactAnalysis?: {
      score: number
      faceDetectedRatio: number
      lookingAtCameraRatio: number
      eyeContactConsistency: number
      headStability: number
      notes: string
    }
  }
}

export type FinalReportAnalysis = {
  topic?: string
  sessionTitle?: string
  decision?: string
  summary?: string
  recommendation?: string
  roleFitScore?: number
  scorecard?: ScorecardBreakdown
  correctAnswers?: string[]
  incorrectAnswers?: string[]
  missingKeyPoints?: string[]
  suggestions?: string[]
  strengths?: string[]
  risks?: string[]
  questionBreakdown?: Array<{
    questionNumber: number
    question: string
    transcript: string
    verdict: string
    score: number
    correctPoints: string[]
    incorrectPoints: string[]
    missingKeyPoints: string[]
    coaching: string
  }>
  communicationSkills?: AnalysisGroup
  technicalKnowledge?: AnalysisGroup
  confidenceBehavior?: AnalysisGroup
  overallEvaluation?: OverallEvaluation
}

export type Report = {
  id: string
  title: string
  topic?: string
  target_role: string
  overall_score: number
  summary: string
  strengths: string[]
  risks: string[]
  recommendation: string
  created_at: string
  analysis?: FinalReportAnalysis
}

export type AnalysisGroup = {
  grammarAccuracy?: number
  vocabularyUsage?: number
  fluency?: number
  answerRelevance?: number
  technicalKeywordMatching?: number
  conceptUnderstanding?: number
  problemSolvingAbility?: number
  responseCorrectness?: number
  eyeContact?: number
  facialExpressions?: number
  speakingConfidence?: number
  bodyPosture?: number
  notes?: string
}

export type OverallEvaluation = {
  interviewScore?: number
  strengthsIdentification?: string[]
  weaknessDetection?: string[]
  improvementRecommendations?: string[]
}

export type McqOptionKey = 'A' | 'B' | 'C' | 'D'

export type McqDomainSummary = {
  slug: string
  name: string
  description: string
  topicsCovered: string[]
  totalQuestions: number
  progress: {
    answeredCount: number
    currentIndex: number
    score: number
    totalQuestions: number
    percentage: number
    completed: boolean
    updatedAt: string
  } | null
}

export type McqSubmission = {
  selectedOption: McqOptionKey
  correctOption: McqOptionKey
  isCorrect: boolean
  explanation: string
}

export type McqQuestionItem = {
  id: number
  topic: string
  question: string
  options: Record<McqOptionKey, string>
  submission: McqSubmission | null
}

export type McqBankDetail = {
  slug: string
  name: string
  description: string
  topicsCovered: string[]
  totalQuestions: number
  questions: McqQuestionItem[]
  progress: {
    answers: Record<string, McqSubmission>
    answeredCount: number
    currentIndex: number
    score: number
    percentage: number
    completed: boolean
    feedback?: string
  }
}
