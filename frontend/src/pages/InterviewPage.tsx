import {
  AlertTriangle,
  Bot,
  CameraOff,
  CheckCircle2,
  Eye,
  Headphones,
  History,
  Loader2,
  Mic,
  MicOff,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  UserRound,
  Volume2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  api,
  type Answer,
  type EyeContactMetricsPayload,
  type FinalReportAnalysis,
  type Interview,
  type InterviewDomain,
  type Question,
  type VoiceMetricsPayload,
} from '../lib/api'

type SpeechRecognitionResultLike = {
  isFinal: boolean
  0: { transcript: string; confidence?: number }
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: SpeechRecognitionResultLike[]
}

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onend: (() => void) | null
  onerror: ((event?: { error?: string }) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
    FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
      detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>
    }
  }
}

type Step = 'setup' | 'active' | 'complete'

type ChatMessage = {
  id: string
  speaker: 'assistant' | 'student'
  text: string
  meta?: string
}

const DEFAULT_DOMAINS: InterviewDomain[] = [
  {
    id: 'cyber-security',
    topic: 'Cyber Security',
    defaultTitle: 'Cyber Security Interview',
    description: 'OWASP Top 10, SQLi/XSS/CSRF, TLS handshake, Zero Trust, IAM, and incident response.',
    contextPlaceholder: 'SOC workflows, OWASP Top 10, network defense, TLS/PKI, authentication hardening, incident response.',
  },
  {
    id: 'ai-engineering',
    topic: 'AI Engineering',
    defaultTitle: 'AI Engineering Interview',
    description: 'LLMs, RAG pipelines, embeddings, prompt safety, evaluations, and inference latency.',
    contextPlaceholder: 'LLM orchestration, RAG retrieval, prompt injection defense, vector search, evaluation metrics.',
  },
  {
    id: 'python-developer',
    topic: 'Python Developer',
    defaultTitle: 'Python Developer Interview',
    description: 'Python GIL, async/await, generators, decorators, FastAPI/Django, and pytest.',
    contextPlaceholder: 'AsyncIO, FastAPI/Django, OOP, decorators, generators, SQLAlchemy, unit testing.',
  },
  {
    id: 'java-developer',
    topic: 'Java Developer',
    defaultTitle: 'Java Developer Interview',
    description: 'JVM memory, GC, concurrency, Virtual Threads, Spring Boot, and JPA optimization.',
    contextPlaceholder: 'JVM memory model, concurrency, Spring Boot, JPA/Hibernate, microservices, REST APIs.',
  },
  {
    id: 'full-stack-developer',
    topic: 'Full Stack Developer',
    defaultTitle: 'Full Stack Developer Interview',
    description: 'React, TypeScript, Node/Express, PostgreSQL indexing, CORS, and secure sessions.',
    contextPlaceholder: 'React TypeScript, REST APIs, PostgreSQL indexing, JWT sessions, error handling, deployment.',
  },
  {
    id: 'data-science',
    topic: 'Data Science',
    defaultTitle: 'Data Science Interview',
    description: 'A/B testing, hypothesis tests, imbalanced data metrics, data leakage, and SQL analytics.',
    contextPlaceholder: 'Hypothesis testing, A/B experimentation, regression, feature selection, data cleaning.',
  },
  {
    id: 'machine-learning',
    topic: 'Machine Learning',
    defaultTitle: 'Machine Learning Interview',
    description: 'Bias-variance tradeoff, XGBoost vs Random Forest, Transformers, and model drift.',
    contextPlaceholder: 'Gradient descent, overfitting prevention, cross-validation, XGBoost, neural networks, model drift.',
  },
]

const TOTAL_QUESTIONS = 5
const FILLER_REGEX = /\b(um+|uh+|er+|ah+|actually|basically|literally|you know|like)\b/gi

function analyzeSkinCentroidFromCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): { faceDetected: boolean; centered: boolean; cx: number; cy: number } {
  const frame = ctx.getImageData(0, 0, w, h).data
  let count = 0
  let sumX = 0
  let sumY = 0

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4
      const r = frame[idx]
      const g = frame[idx + 1]
      const b = frame[idx + 2]
      // Broad YCbCr-inspired & RGB skin/face presence heuristic across skin tones
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
      const isFaceRegion =
        r > 45 &&
        g > 30 &&
        b > 20 &&
        maxC - minC > 10 &&
        cr >= 132 &&
        cr <= 178 &&
        cb >= 75 &&
        cb <= 132
      if (isFaceRegion) {
        count += 1
        sumX += x
        sumY += y
      }
    }
  }

  const sampledTotal = (w / 2) * (h / 2)
  const coverage = count / sampledTotal
  const faceDetected = coverage >= 0.035 && coverage <= 0.72
  if (!faceDetected || count === 0) {
    return { faceDetected: false, centered: false, cx: 0.5, cy: 0.5 }
  }

  const cx = sumX / count / w
  const cy = sumY / count / h
  const centered = cx >= 0.28 && cx <= 0.72 && cy >= 0.2 && cy <= 0.75
  return { faceDetected: true, centered, cx, cy }
}

export function InterviewPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const finalTranscriptRef = useRef('')
  const shouldKeepListeningRef = useRef(false)
  const restartTimerRef = useRef<number | null>(null)
  const lastListenStartRef = useRef(0)
  const speakingRef = useRef(false)
  const loadingRef = useRef(false)

  // Real-time audio / voice tracking refs
  const voiceStartMsRef = useRef<number | null>(null)
  const voiceDurationAccumRef = useRef(0)
  const confidenceSamplesRef = useRef<number[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const audioStreamRef = useRef<MediaStream | null>(null)

  // Real-time eye contact tracking refs
  const eyeTrackerRef = useRef({
    framesAnalyzed: 0,
    faceFrames: 0,
    centeredFrames: 0,
    consistentStreakFrames: 0,
    lastCentered: false,
    prevCx: 0.5,
    prevCy: 0.5,
    stableHeadFrames: 0,
  })

  const [step, setStep] = useState<Step>('setup')
  const [domains, setDomains] = useState<InterviewDomain[]>(DEFAULT_DOMAINS)
  const [historyList, setHistoryList] = useState<Interview[]>([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Camera & Mic Hardware States
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [micActive, setMicActive] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [micError, setMicError] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState('')
  const [speechSupported] = useState(() => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))

  // Live Eye Contact & Voice Snapshots for UI
  const [liveEyeStats, setLiveEyeStats] = useState({
    framesAnalyzed: 0,
    faceDetectedRatio: 0,
    lookingAtCameraRatio: 0,
    eyeContactConsistency: 0,
    headStability: 0,
    eyeContactScore: 0,
  })

  // Interview Session Data
  const [interview, setInterview] = useState<Interview | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [answerText, setAnswerText] = useState('')
  const [latestFeedback, setLatestFeedback] = useState<Answer['feedback'] | null>(null)
  const [report, setReport] = useState<FinalReportAnalysis | null>(null)

  const [setup, setSetup] = useState({
    title: 'Cyber Security Interview',
    topic: 'Cyber Security',
    difficulty: 'intermediate',
    jobDescription: DEFAULT_DOMAINS[0].contextPlaceholder,
  })

  useEffect(() => {
    api
      .get('/interviews/domains')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) setDomains(res.data)
      })
      .catch(() => {})

    api
      .get('/interviews')
      .then((res) => {
        if (Array.isArray(res.data)) setHistoryList(res.data)
      })
      .catch(() => {})
  }, [step])

  const answeredCount = answers.length
  const questionNumber = Math.min(answeredCount + 1, TOTAL_QUESTIONS)
  const progress = Math.round((answeredCount / TOTAL_QUESTIONS) * 100)
  const liveTranscript = `${answerText}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim()
  const canSubmit = liveTranscript.length >= 2 && Boolean(currentQuestion) && !loading

  const liveVoiceMetrics = useMemo<VoiceMetricsPayload>(() => {
    const words = liveTranscript.split(/\s+/).filter(Boolean)
    const fillers = liveTranscript.match(FILLER_REGEX) || []
    const activeMs =
      voiceDurationAccumRef.current + (voiceStartMsRef.current ? Date.now() - voiceStartMsRef.current : 0)
    const durationSeconds = Math.max(1, Math.round(activeMs / 1000))
    const hasSpoken = micActive || voiceDurationAccumRef.current > 0 || confidenceSamplesRef.current.length > 0
    const wpm = hasSpoken && words.length > 0 ? Math.min(260, Math.round((words.length / durationSeconds) * 60)) : 0
    const avgClarity = confidenceSamplesRef.current.length
      ? Math.round(
          (confidenceSamplesRef.current.reduce((s, c) => s + c, 0) / confidenceSamplesRef.current.length) * 100,
        )
      : hasSpoken
      ? 78
      : 0

    let paceScore = 0
    if (hasSpoken && wpm > 0) {
      if (wpm >= 105 && wpm <= 165) paceScore = 94
      else if (wpm >= 80 && wpm < 105) paceScore = 78
      else if (wpm > 165 && wpm <= 195) paceScore = 74
      else paceScore = 54
    }

    const fillerPenalty = words.length > 0 ? Math.min(35, Math.round((fillers.length / words.length) * 200)) : 0
    const deliveryScore = hasSpoken
      ? Math.max(20, Math.min(98, Math.round(avgClarity * 0.45 + paceScore * 0.4 + Math.max(20, 90 - fillerPenalty) * 0.15)))
      : 0

    return {
      active: hasSpoken,
      wordCount: words.length,
      durationSeconds,
      wordsPerMinute: wpm,
      speechClarity: avgClarity,
      fillerWordCount: fillers.length,
      fillerWordsFound: Array.from(new Set(fillers.map((f) => f.toLowerCase()))),
      confidenceIndicator: hasSpoken ? Math.round((avgClarity + paceScore) * 0.5) : 0,
      deliveryScore,
    }
  }, [liveTranscript, micActive, listening])

  const averageScore = useMemo(() => {
    if (!answers.length) return 0
    return Math.round(answers.reduce((sum, answer) => sum + Number(answer.nlp_score || 0), 0) / answers.length)
  }, [answers])

  useEffect(() => {
    speakingRef.current = speaking
  }, [speaking])

  useEffect(() => {
    loadingRef.current = loading
  }, [loading])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, latestFeedback])

  const stopCameraAndMic = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null
    stream?.getTracks().forEach((track) => track.stop())
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraActive(false)

    audioStreamRef.current?.getTracks().forEach((track) => track.stop())
    audioStreamRef.current = null
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {})
    }
    audioContextRef.current = null
    setMicActive(false)
    setMicLevel(0)
  }

  const requestCameraPermission = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser context. Ensure HTTPS or localhost.')
      setCameraActive(false)
      return
    }
    try {
      setCameraError('')
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setCameraActive(true)
    } catch (err: any) {
      setCameraActive(false)
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission denied. Allow camera access in browser settings to score Eye Contact.')
      } else if (err?.name === 'NotFoundError') {
        setCameraError('No camera hardware detected. Eye Contact will remain inactive (0/100).')
      } else {
        setCameraError('Could not access camera (' + (err?.message || 'device busy') + '). You can continue by text.')
      }
    }
  }

  const requestMicMonitorPermission = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone API unavailable. You can still type your answers in the text box.')
      setMicActive(false)
      return false
    }
    try {
      setMicError('')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      audioStreamRef.current = stream
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        const ctx = new AudioCtx()
        audioContextRef.current = ctx
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        const buf = new Uint8Array(analyser.frequencyBinCount)

        const sampleVolume = () => {
          if (!audioStreamRef.current) return
          analyser.getByteFrequencyData(buf)
          const avg = buf.reduce((s, v) => s + v, 0) / buf.length
          setMicLevel(Math.min(100, Math.round((avg / 90) * 100)))
          window.requestAnimationFrame(sampleVolume)
        }
        sampleVolume()
      }
      setMicActive(true)
      return true
    } catch (err: any) {
      setMicActive(false)
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setMicError('Microphone permission denied. Please allow mic access or type your answer below.')
      } else if (err?.name === 'NotFoundError') {
        setMicError('No microphone found. Use the text box below to submit answers.')
      } else {
        setMicError('Microphone error: ' + (err?.message || 'unable to capture audio'))
      }
      return false
    }
  }

  // Real camera frame analysis loop (FaceDetector + Canvas region/stability)
  useEffect(() => {
    if (step !== 'active' || !cameraActive) return

    let detector: InstanceType<NonNullable<typeof window.FaceDetector>> | null = null
    if (window.FaceDetector) {
      try {
        detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 })
      } catch {
        detector = null
      }
    }

    const intervalId = window.setInterval(async () => {
      const video = videoRef.current
      if (!video || video.readyState < 2 || video.videoWidth === 0) return

      let canvas = canvasRef.current
      if (!canvas) {
        canvas = document.createElement('canvas')
        canvas.width = 160
        canvas.height = 120
        canvasRef.current = canvas
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      let faceDetected = false
      let centered = false
      let cx = 0.5
      let cy = 0.5

      if (detector) {
        try {
          const faces = await detector.detect(canvas)
          if (faces.length > 0) {
            const box = faces[0].boundingBox
            cx = (box.x + box.width / 2) / canvas.width
            cy = (box.y + box.height / 2) / canvas.height
            faceDetected = true
            centered = cx >= 0.25 && cx <= 0.75 && cy >= 0.18 && cy <= 0.78
          }
        } catch {
          const fallback = analyzeSkinCentroidFromCanvas(ctx, canvas.width, canvas.height)
          faceDetected = fallback.faceDetected
          centered = fallback.centered
          cx = fallback.cx
          cy = fallback.cy
        }
      } else {
        const fallback = analyzeSkinCentroidFromCanvas(ctx, canvas.width, canvas.height)
        faceDetected = fallback.faceDetected
        centered = fallback.centered
        cx = fallback.cx
        cy = fallback.cy
      }

      const tracker = eyeTrackerRef.current
      tracker.framesAnalyzed += 1
      if (faceDetected) tracker.faceFrames += 1
      if (centered) {
        tracker.centeredFrames += 1
        if (tracker.lastCentered) tracker.consistentStreakFrames += 1
      }
      const deltaMove = Math.hypot(cx - tracker.prevCx, cy - tracker.prevCy)
      if (faceDetected && deltaMove < 0.08) {
        tracker.stableHeadFrames += 1
      }
      tracker.lastCentered = centered
      tracker.prevCx = cx
      tracker.prevCy = cy

      const frames = Math.max(1, tracker.framesAnalyzed)
      const faceRatio = Math.round((tracker.faceFrames / frames) * 100)
      const cameraRatio = Math.round((tracker.centeredFrames / frames) * 100)
      const consistency = tracker.centeredFrames > 0 ? Math.round((tracker.consistentStreakFrames / tracker.centeredFrames) * 100) : 0
      const headStability = tracker.faceFrames > 0 ? Math.round((tracker.stableHeadFrames / tracker.faceFrames) * 100) : 0
      const eyeScore = Math.round(faceRatio * 0.25 + cameraRatio * 0.35 + consistency * 0.25 + headStability * 0.15)

      setLiveEyeStats({
        framesAnalyzed: tracker.framesAnalyzed,
        faceDetectedRatio: faceRatio,
        lookingAtCameraRatio: cameraRatio,
        eyeContactConsistency: consistency,
        headStability,
        eyeContactScore: eyeScore,
      })
    }, 500)

    return () => window.clearInterval(intervalId)
  }, [step, cameraActive])

  // Request camera/mic permissions when active session begins & clean up on exit
  useEffect(() => {
    if (step !== 'active') return

    requestCameraPermission()
    requestMicMonitorPermission()

    return () => {
      stopCameraAndMic()
      window.speechSynthesis?.cancel()
      shouldKeepListeningRef.current = false
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
      recognitionRef.current?.abort()
    }
  }, [step])

  // Setup Web Speech API recognizer
  useEffect(() => {
    if (step !== 'active') return
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) return

    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'
    recognition.onresult = (event) => {
      let interim = ''
      let finalText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) {
          finalText += `${result[0].transcript} `
          if (typeof result[0].confidence === 'number' && result[0].confidence > 0) {
            confidenceSamplesRef.current.push(result[0].confidence)
          }
        } else {
          interim += result[0].transcript
        }
      }
      if (finalText) {
        finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalText}`.trim()
        setAnswerText(finalTranscriptRef.current)
      }
      setInterimTranscript(interim)
    }
    recognition.onend = () => {
      const endedTooFast = Date.now() - lastListenStartRef.current < 1800
      if (!shouldKeepListeningRef.current || speakingRef.current || loadingRef.current) {
        if (voiceStartMsRef.current) {
          voiceDurationAccumRef.current += Date.now() - voiceStartMsRef.current
          voiceStartMsRef.current = null
        }
        setListening(false)
        return
      }

      setListening(true)
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = window.setTimeout(() => {
        if (!shouldKeepListeningRef.current || !recognitionRef.current || speakingRef.current || loadingRef.current) return
        try {
          lastListenStartRef.current = Date.now()
          recognitionRef.current.start()
        } catch {
          setListening(true)
        }
      }, endedTooFast ? 900 : 450)
    }
    recognition.onerror = (event) => {
      const recoverable = !event?.error || ['no-speech', 'aborted', 'network'].includes(event.error)
      if (!recoverable) {
        shouldKeepListeningRef.current = false
        setListening(false)
        if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
          setMicError('Microphone permission blocked. Allow mic access or type your answer in the text area below.')
        } else if (event?.error === 'audio-capture') {
          setMicError('Microphone capture failed. Close other apps using the mic or answer by text.')
        }
      }
    }
    recognitionRef.current = recognition

    return () => {
      shouldKeepListeningRef.current = false
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
      recognition.abort()
      recognitionRef.current = null
    }
  }, [step])

  const speak = (text: string) => {
    if (!window.speechSynthesis || !text) return
    shouldKeepListeningRef.current = false
    if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
    recognitionRef.current?.stop()
    setListening(false)
    setSpeaking(true)
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.96
    utterance.pitch = 1
    utterance.volume = 1
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  const startListening = async () => {
    if (!speechSupported || !recognitionRef.current || speaking || !currentQuestion) return
    if (!micActive) {
      const ok = await requestMicMonitorPermission()
      if (!ok) return
    }
    setInterimTranscript('')
    finalTranscriptRef.current = answerText
    shouldKeepListeningRef.current = true
    if (!voiceStartMsRef.current) voiceStartMsRef.current = Date.now()
    if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
    try {
      lastListenStartRef.current = Date.now()
      recognitionRef.current.start()
      setListening(true)
    } catch {
      setListening(true)
    }
  }

  const stopListening = () => {
    shouldKeepListeningRef.current = false
    if (voiceStartMsRef.current) {
      voiceDurationAccumRef.current += Date.now() - voiceStartMsRef.current
      voiceStartMsRef.current = null
    }
    if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current)
    recognitionRef.current?.stop()
    setListening(false)
  }

  const resetCurrentAnswer = () => {
    stopListening()
    finalTranscriptRef.current = ''
    voiceDurationAccumRef.current = 0
    confidenceSamplesRef.current = []
    setAnswerText('')
    setInterimTranscript('')
  }

  const resetEyeStatsForQuestion = () => {
    eyeTrackerRef.current = {
      framesAnalyzed: 0,
      faceFrames: 0,
      centeredFrames: 0,
      consistentStreakFrames: 0,
      lastCentered: false,
      prevCx: 0.5,
      prevCy: 0.5,
      stableHeadFrames: 0,
    }
    setLiveEyeStats({
      framesAnalyzed: 0,
      faceDetectedRatio: 0,
      lookingAtCameraRatio: 0,
      eyeContactConsistency: 0,
      headStability: 0,
      eyeContactScore: 0,
    })
  }

  const launchInterview = async (params: {
    title: string
    topic: string
    difficulty: string
    jobDescription: string
  }) => {
    setErrorMsg('')
    setLoading(true)
    setLatestFeedback(null)
    setReport(null)
    resetEyeStatsForQuestion()
    try {
      const res = await api.post('/interviews', {
        title: params.title,
        topic: params.topic,
        difficulty: params.difficulty,
        jobDescription: params.jobDescription,
        questionCount: 1,
      })
      const created: Interview = res.data
      const firstQuestion = created.questions?.[0]
      const opening = `Welcome to your ${created.title} (${created.topic}). I will ask ${TOTAL_QUESTIONS} questions one at a time and evaluate technical accuracy, relevance, completeness, voice delivery, and eye contact.`
      const firstQuestionText =
        firstQuestion?.question || `Explain a core architectural or technical challenge in ${created.topic}.`

      setInterview(created)
      setCurrentQuestion(firstQuestion)
      setAnswers([])
      setAnswerText('')
      finalTranscriptRef.current = ''
      voiceDurationAccumRef.current = 0
      confidenceSamplesRef.current = []
      setInterimTranscript('')
      setMessages([
        {
          id: 'welcome',
          speaker: 'assistant',
          text: opening,
          meta: `${created.topic} Session Started`,
        },
        {
          id: firstQuestion?.id || 'q1',
          speaker: 'assistant',
          text: firstQuestionText,
          meta: `Question 1/${TOTAL_QUESTIONS}`,
        },
      ])
      setStep('active')
      window.setTimeout(() => speak(`${opening} Question 1. ${firstQuestionText}`), 350)
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to start interview session. Check backend connectivity.')
    } finally {
      setLoading(false)
    }
  }

  const createInterview = (event: FormEvent) => {
    event.preventDefault()
    launchInterview(setup)
  }

  const submitAnswer = async () => {
    if (!interview || !currentQuestion || !canSubmit) return
    const submittedText = liveTranscript.trim()
    stopListening()
    setErrorMsg('')
    setLoading(true)
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${answeredCount + 1}`,
        speaker: 'student',
        text: submittedText,
        meta: `Your Answer ${answeredCount + 1}/${TOTAL_QUESTIONS}`,
      },
    ])
    setAnswerText('')
    finalTranscriptRef.current = ''
    setInterimTranscript('')

    const eyePayload: EyeContactMetricsPayload = cameraActive
      ? {
          active: true,
          framesAnalyzed: liveEyeStats.framesAnalyzed,
          faceDetectedRatio: liveEyeStats.faceDetectedRatio,
          lookingAtCameraRatio: liveEyeStats.lookingAtCameraRatio,
          eyeContactConsistency: liveEyeStats.eyeContactConsistency,
          headStability: liveEyeStats.headStability,
          eyeContactScore: liveEyeStats.eyeContactScore,
        }
      : { active: false, framesAnalyzed: 0 }

    try {
      const analysisRes = await api.post('/interviews/analyze-answer', {
        interviewId: interview.id,
        topic: interview.topic,
        sessionTitle: interview.title,
        question: currentQuestion.question,
        idealSignals: currentQuestion.idealSignals || [],
        expectedConcepts: currentQuestion.expectedConcepts || [],
        transcript: submittedText,
        voiceMetrics: liveVoiceMetrics,
        eyeContactMetrics: eyePayload,
      })

      const savedAnswer: Answer = analysisRes.data.answer
      setAnswers((prev) => [...prev, savedAnswer])
      setLatestFeedback(savedAnswer.feedback)

      // Reset per-question tracking counters cleanly for next question
      voiceDurationAccumRef.current = 0
      confidenceSamplesRef.current = []
      resetEyeStatsForQuestion()

      const nextAnsweredCount = answeredCount + 1
      const verdict = savedAnswer.feedback?.aiResult?.verdict || 'Evaluated'
      const feedbackText =
        savedAnswer.feedback?.aiResult?.coaching || 'Answer evaluated. Preparing the next question.'

      if (nextAnsweredCount >= TOTAL_QUESTIONS) {
        const closeText = `Evaluation (${verdict}, Score: ${savedAnswer.nlp_score}/100): ${feedbackText} All ${TOTAL_QUESTIONS} questions are complete. Click "View Final Scorecard" to generate your detailed weighted report.`
        setMessages((prev) => [
          ...prev,
          {
            id: 'assistant-ready-report',
            speaker: 'assistant',
            text: closeText,
            meta: 'Interview Complete',
          },
        ])
        setCurrentQuestion(null)
        speak(closeText)
        return
      }

      const nextRes = await api.post(`/interviews/${interview.id}/next-question`)
      const nextQuestion: Question = nextRes.data.question
      setInterview((prev) => (prev ? { ...prev, questions: nextRes.data.questions } : prev))
      setCurrentQuestion(nextQuestion)
      setMessages((prev) => [
        ...prev,
        {
          id: `coach-${nextAnsweredCount}`,
          speaker: 'assistant',
          text: `${verdict} (${savedAnswer.nlp_score}/100) — ${feedbackText}`,
          meta: `AI Evaluation for Answer ${nextAnsweredCount}`,
        },
        {
          id: nextQuestion.id || `q-${nextAnsweredCount + 1}`,
          speaker: 'assistant',
          text: nextQuestion.question,
          meta: `Question ${nextAnsweredCount + 1}/${TOTAL_QUESTIONS}`,
        },
      ])
      speak(`${feedbackText} Next question. ${nextQuestion.question}`)
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to evaluate answer. Please retry.')
    } finally {
      setLoading(false)
    }
  }

  const completeInterview = async () => {
    if (!interview) return
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await api.post(`/interviews/${interview.id}/complete`)
      setReport(res.data.analysis)
      stopCameraAndMic()
      setStep('complete')
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Could not generate final report.')
    } finally {
      setLoading(false)
    }
  }

  // =========================================================================
  // 1. INTERVIEW DASHBOARD (SETUP + DOMAIN LAUNCHER + SESSION HISTORY)
  // =========================================================================
  if (step === 'setup') {
    return (
      <div className="space-y-6">
        <section className="shine-card rounded-xl bg-ink p-5 text-white shadow-glow sm:p-8">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-mint">AI Mock Interview Dashboard</p>
          <h1 className="page-title mt-2 text-3xl font-black sm:text-4xl">Choose a domain or start a custom interview session.</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-white/75">
            Select an interview domain below for instant launch, or customize your Session Title and Topic. Every answer is strictly evaluated for technical accuracy, relevance, completeness, clarity, voice delivery, and camera eye contact.
          </p>
        </section>

        {/* Quick-Launch Domain Cards */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black">Quick-Start Domain Interviews</h2>
            <span className="text-xs font-bold text-slate-500">Click any domain to start immediately</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {domains.map((domain) => (
              <div
                key={domain.id}
                className={`shine-card app-card flex flex-col justify-between rounded-xl p-4 transition hover:-translate-y-0.5 ${
                  setup.topic === domain.topic ? 'ring-2 ring-mint/60' : ''
                }`}
              >
                <div>
                  <span className="inline-block rounded-full bg-mint/15 px-2.5 py-0.5 text-[11px] font-black text-mint">
                    {domain.topic}
                  </span>
                  <h3 className="mt-3 text-lg font-black">{domain.defaultTitle}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-600">{domain.description}</p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setSetup({
                        title: domain.defaultTitle,
                        topic: domain.topic,
                        difficulty: setup.difficulty,
                        jobDescription: domain.contextPlaceholder,
                      })
                      launchInterview({
                        title: domain.defaultTitle,
                        topic: domain.topic,
                        difficulty: setup.difficulty,
                        jobDescription: domain.contextPlaceholder,
                      })
                    }}
                    className="neon-button flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    <Play size={14} /> Start {domain.defaultTitle}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Custom Session Configuration + Session History */}
        <section className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <form onSubmit={createInterview} className="shine-card app-card rounded-xl p-5 sm:p-6">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-coral">Custom Session Setup</p>
            <h2 className="mt-1 text-2xl font-black">Configure Session Title &amp; Topic</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm font-bold text-slate-700">Session Title</span>
                <input
                  id="session-title-input"
                  className="mt-1.5 w-full rounded-lg border border-black/10 px-4 py-3 outline-none"
                  value={setup.title}
                  onChange={(e) => setSetup({ ...setup, title: e.target.value })}
                  placeholder="e.g. Cyber Security Interview"
                  required
                />
              </label>

              <label className="block">
                <span className="text-sm font-bold text-slate-700">Interview Topic / Domain</span>
                <select
                  id="topic-select"
                  className="mt-1.5 w-full rounded-lg border border-black/10 px-4 py-3 outline-none"
                  value={setup.topic}
                  onChange={(e) => {
                    const chosen = domains.find((d) => d.topic === e.target.value)
                    setSetup({
                      ...setup,
                      topic: e.target.value,
                      title: chosen ? chosen.defaultTitle : `${e.target.value} Interview`,
                      jobDescription: chosen ? chosen.contextPlaceholder : setup.jobDescription,
                    })
                  }}
                >
                  {domains.map((d) => (
                    <option key={d.id} value={d.topic}>
                      {d.topic}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-bold text-slate-700">Difficulty</span>
                <select
                  className="mt-1.5 w-full rounded-lg border border-black/10 px-4 py-3 outline-none"
                  value={setup.difficulty}
                  onChange={(e) => setSetup({ ...setup, difficulty: e.target.value })}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="senior">Senior</option>
                </select>
              </label>
            </div>

            <label className="mt-4 block">
              <span className="text-sm font-bold text-slate-700">Focus Areas / Context</span>
              <textarea
                className="mt-1.5 min-h-28 w-full rounded-lg border border-black/10 px-4 py-3 outline-none"
                value={setup.jobDescription}
                onChange={(e) => setSetup({ ...setup, jobDescription: e.target.value })}
              />
            </label>

            {errorMsg && (
              <p className="mt-3 rounded-lg bg-rose-500/15 p-3 text-xs font-bold text-rose-300 border border-rose-400/30">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="neon-button mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-black disabled:opacity-60 cursor-pointer sm:w-auto"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />} Start AI Interview
            </button>
          </form>

          {/* Session History & Score Tracking */}
          <div className="shine-card app-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-mint">History &amp; Scores</p>
                <h2 className="mt-1 text-2xl font-black">Past Interview Sessions</h2>
              </div>
              <History size={20} className="text-mint" />
            </div>

            <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto no-scrollbar">
              {historyList.length === 0 ? (
                <p className="rounded-lg app-card-muted p-6 text-center text-sm text-slate-500">
                  No interview sessions yet. Click any domain above to start your first AI interview.
                </p>
              ) : (
                historyList.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="app-card-muted flex items-center justify-between gap-3 rounded-lg p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-black text-sm">{item.title}</p>
                      <p className="text-xs text-slate-500">
                        {item.topic || item.target_role} • {item.difficulty} • {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="rounded-md bg-mint/15 px-2.5 py-1 text-xs font-black text-mint">
                        {Math.round(Number(item.overall_score || 0))}/100
                      </span>
                      <span className="text-[11px] font-bold uppercase text-slate-500">{item.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    )
  }

  // =========================================================================
  // 2. FINAL WEIGHTED SCORECARD & REPORT
  // =========================================================================
  if (step === 'complete') {
    const scorecard = report?.scorecard
    const metrics = [
      { label: 'Technical Knowledge', score: scorecard?.technicalKnowledge ?? 0, weight: '25%', color: 'bg-mint' },
      { label: 'Answer Relevance', score: scorecard?.answerRelevance ?? 0, weight: '20%', color: 'bg-cyan' },
      { label: 'Answer Accuracy', score: scorecard?.answerAccuracy ?? 0, weight: '20%', color: 'bg-emerald-400' },
      { label: 'Communication Skills', score: scorecard?.communicationSkills ?? 0, weight: '15%', color: 'bg-amber' },
      { label: 'Voice Delivery', score: scorecard?.voiceDelivery ?? 0, weight: '10%', color: 'bg-sky-400' },
      { label: 'Eye Contact', score: scorecard?.eyeContact ?? 0, weight: '10%', color: 'bg-coral' },
    ]
    const finalOverall = scorecard?.overallInterviewScore ?? report?.roleFitScore ?? averageScore

    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="shine-card rounded-xl bg-ink p-6 text-white shadow-glow sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-mint">
                {report?.topic || interview?.topic} • Weighted Interview Scorecard
              </p>
              <h1 className="page-title mt-2 text-3xl font-black sm:text-4xl">
                {report?.decision || 'Interview Complete'}
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-white/75">{report?.summary}</p>
            </div>
            <div className="rounded-xl border border-mint/30 bg-mint/15 px-6 py-4 text-center">
              <p className="text-xs font-black uppercase tracking-wider text-mint">Overall Interview Score</p>
              <p className="mt-1 text-4xl font-black text-white sm:text-5xl">{finalOverall}/100</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => setStep('setup')}
              className="neon-button inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-black cursor-pointer"
            >
              <RotateCcw size={16} /> Back to Interview Dashboard
            </button>
          </div>
        </section>

        {/* 6 Detailed Score Bars */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map((m) => (
            <div key={m.label} className="shine-card app-card rounded-xl p-5">
              <div className="flex items-center justify-between text-sm font-black">
                <span>{m.label}</span>
                <span className="text-xs text-slate-500">Weight {m.weight}</span>
              </div>
              <p className="mt-2 text-3xl font-black">
                {m.score}
                <span className="text-base text-slate-500">/100</span>
              </p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className={`h-full rounded-full ${m.color}`} style={{ width: `${Math.max(2, m.score)}%` }} />
              </div>
            </div>
          ))}
        </section>

        {/* Correct / Incorrect / Missing Key Points / Suggestions */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="shine-card app-card rounded-xl p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-emerald-400">
              <CheckCircle2 size={19} /> Correct Points Covered
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(report?.correctAnswers || []).map((item) => (
                <li key={item} className="app-card-muted rounded-lg p-3 font-semibold">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="shine-card app-card rounded-xl p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-rose-400">
              <ShieldAlert size={19} /> Incorrect or Off-Topic Points
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {report?.incorrectAnswers && report.incorrectAnswers.length > 0 ? (
                report.incorrectAnswers.map((item) => (
                  <li key={item} className="rounded-lg border border-rose-400/25 bg-rose-500/10 p-3 font-semibold">
                    {item}
                  </li>
                ))
              ) : (
                <li className="app-card-muted rounded-lg p-3 text-slate-500">No major factual/off-topic errors flagged.</li>
              )}
            </ul>
          </div>

          <div className="shine-card app-card rounded-xl p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-amber-400">
              <AlertTriangle size={19} /> Missing Key Points
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {report?.missingKeyPoints && report.missingKeyPoints.length > 0 ? (
                report.missingKeyPoints.map((item) => (
                  <li key={item} className="app-card-muted rounded-lg p-3 font-semibold">
                    {item}
                  </li>
                ))
              ) : (
                <li className="app-card-muted rounded-lg p-3 text-slate-500">All major rubric points covered.</li>
              )}
            </ul>
          </div>

          <div className="shine-card app-card rounded-xl p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-cyan-400">
              <Sparkles size={19} /> Suggestions for Improvement
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(report?.suggestions || []).map((item) => (
                <li key={item} className="app-card-muted rounded-lg p-3 font-semibold">
                  {item}
                </li>
              ))}
            </ul>
            {report?.recommendation && (
              <p className="mt-4 rounded-lg border border-mint/30 bg-mint/10 p-3 text-xs font-bold text-mint">
                Panel Recommendation: {report.recommendation}
              </p>
            )}
          </div>
        </section>

        {/* Per-Question Breakdown */}
        {report?.questionBreakdown && report.questionBreakdown.length > 0 && (
          <section className="shine-card app-card rounded-xl p-5 sm:p-6">
            <h2 className="text-xl font-black">Question-by-Question Evaluation Report</h2>
            <div className="mt-4 space-y-4">
              {report.questionBreakdown.map((qb) => (
                <div key={qb.questionNumber} className="app-card-muted rounded-xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-mint">
                      Question {qb.questionNumber} • {qb.verdict}
                    </span>
                    <span className="rounded-md bg-mint/20 px-2.5 py-1 text-xs font-black text-mint">
                      {qb.score}/100
                    </span>
                  </div>
                  <p className="mt-2 font-bold">{qb.question}</p>
                  <p className="mt-2 text-xs text-slate-500">Your Answer: &ldquo;{qb.transcript}&rdquo;</p>
                  {qb.coaching && <p className="mt-2 text-xs font-semibold text-cyan-400">Coach Note: {qb.coaching}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  // =========================================================================
  // 3. LIVE INTERVIEW ROOM (CAMERA + MIC + VOICE/EYE ANALYTICS + TEXT/VOICE INPUT)
  // =========================================================================
  return (
    <div className="grid gap-4 sm:gap-6 xl:grid-cols-[0.76fr_1.24fr]">
      {/* Left Panel: Camera + Real-Time Voice & Eye Contact Metrics */}
      <section className="shine-card overflow-hidden rounded-xl bg-ink text-white shadow-glow flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 p-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-mint">{interview?.topic}</p>
            <h1 className="mt-0.5 text-xl font-black">{interview?.title}</h1>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-200">
            <Radio size={14} /> Question {questionNumber}/{TOTAL_QUESTIONS}
          </span>
        </div>

        {/* Camera Feed */}
        <div className="relative bg-[#060d19] p-3">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-[240px] w-full rounded-lg object-cover sm:h-[300px]"
          />
          {!cameraActive && (
            <div className="absolute inset-3 flex flex-col items-center justify-center gap-3 rounded-lg border border-amber-400/30 bg-black/80 p-4 text-center">
              <CameraOff size={28} className="text-amber-300" />
              <p className="text-xs font-bold text-amber-200 max-w-xs">
                {cameraError || 'Camera is currently off. Grant camera permission for real-time eye contact analysis.'}
              </p>
              <button
                type="button"
                onClick={requestCameraPermission}
                className="neon-button rounded-lg px-4 py-2 text-xs font-black cursor-pointer"
              >
                Enable Camera
              </button>
            </div>
          )}
          {cameraActive && (
            <div className="pointer-events-none absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-xs font-black text-white backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Camera Tracking Active ({liveEyeStats.framesAnalyzed} frames)
            </div>
          )}
        </div>

        {/* Live Voice Analysis + Eye Contact Analysis Cards */}
        <div className="grid gap-3 p-4 sm:grid-cols-2 border-t border-white/10">
          {/* Voice Analysis Card */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                <Mic size={14} /> Voice Analysis
              </span>
              <span className="text-sm font-black text-mint">
                {liveVoiceMetrics.active ? `${liveVoiceMetrics.deliveryScore}/100` : 'Mic Idle'}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Speed</p>
                <p className="font-bold">{liveVoiceMetrics.wordsPerMinute || 0} WPM</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Fillers</p>
                <p className="font-bold">{liveVoiceMetrics.fillerWordCount || 0}</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Clarity</p>
                <p className="font-bold">{liveVoiceMetrics.speechClarity || 0}%</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Mic Volume</p>
                <div className="mt-1 h-1.5 w-full rounded bg-white/15 overflow-hidden">
                  <div className="h-full bg-mint transition-all" style={{ width: `${micLevel}%` }} />
                </div>
              </div>
            </div>
            {micError && <p className="mt-2 text-[11px] font-semibold text-amber-300">{micError}</p>}
          </div>

          {/* Eye Contact Card */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-mint">
                <Eye size={14} /> Eye Contact
              </span>
              <span className="text-sm font-black text-mint">
                {cameraActive ? `${liveEyeStats.eyeContactScore}/100` : 'Cam Off'}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Face Detected</p>
                <p className="font-bold">{liveEyeStats.faceDetectedRatio}%</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Camera Gaze</p>
                <p className="font-bold">{liveEyeStats.lookingAtCameraRatio}%</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Consistency</p>
                <p className="font-bold">{liveEyeStats.eyeContactConsistency}%</p>
              </div>
              <div className="rounded bg-black/25 p-2">
                <p className="text-white/50">Head Stability</p>
                <p className="font-bold">{liveEyeStats.headStability}%</p>
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-white/50">
              Measures camera gaze/presence only — never claims personality or emotional detection.
            </p>
          </div>
        </div>

        {/* Bottom Status & Finish Action */}
        <div className="mt-auto border-t border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-white/70">
            Progress: <span className="text-mint">{progress}%</span> • Avg Score:{' '}
            <span className="text-mint">{averageScore ? `${averageScore}/100` : '--'}</span>
          </div>
          {answeredCount >= TOTAL_QUESTIONS ? (
            <button
              onClick={completeInterview}
              disabled={loading}
              className="neon-button inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-black cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />} View Final Scorecard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                stopCameraAndMic()
                setStep('setup')
              }}
              className="ghost-button rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
            >
              Exit Session
            </button>
          )}
        </div>
      </section>

      {/* Right Panel: AI Interview Room + Voice/Text Answer Box + Live Feedback */}
      <section className="shine-card app-card flex min-h-[600px] flex-col rounded-xl">
        <div className="border-b border-white/10 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-coral">Real-Time AI Evaluation</p>
            <h2 className="mt-0.5 text-xl font-black">Answer by Voice or Text — One Question at a Time</h2>
          </div>
          <span className="rounded-full bg-mint/15 px-3 py-1 text-xs font-black text-mint">
            {speaking ? 'AI Speaking' : listening ? 'Listening...' : 'Ready'}
          </span>
        </div>

        {/* Chat History */}
        <div className="no-scrollbar max-h-[280px] flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${message.speaker === 'student' ? 'justify-end' : 'justify-start'}`}
            >
              {message.speaker === 'assistant' && (
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink text-mint">
                  <Bot size={18} />
                </span>
              )}
              <div
                className={`mobile-safe-text max-w-[85%] rounded-xl p-3.5 text-sm ${
                  message.speaker === 'assistant'
                    ? 'app-card-muted border border-white/10'
                    : 'bg-mint/15 border border-mint/30'
                }`}
              >
                {message.meta && (
                  <p className="mb-1 text-[11px] font-black uppercase tracking-wider text-mint">{message.meta}</p>
                )}
                <p className="leading-6">{message.text}</p>
              </div>
              {message.speaker === 'student' && (
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint/20 text-mint">
                  <UserRound size={18} />
                </span>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink text-mint">
                <Bot size={18} />
              </span>
              <div className="app-card-muted rounded-xl p-3 flex items-center gap-2 text-xs font-bold">
                <Loader2 className="animate-spin text-mint" size={16} /> Evaluating your answer against rubric...
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Instant Evaluation Scorecard Banner for Latest Answer */}
        {latestFeedback?.aiResult && (
          <div className="mx-4 mb-3 rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black uppercase tracking-wider text-cyan-300">
                Last Answer: {latestFeedback.aiResult.verdict || 'Evaluated'} ({latestFeedback.aiResult.score}/100)
              </span>
              <span className="font-bold text-mint">{latestFeedback.aiResult.hiringSignal}</span>
            </div>
            {latestFeedback.aiResult.scorecard && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px]">
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Tech</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.technicalKnowledge}</p>
                </div>
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Relev</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.answerRelevance}</p>
                </div>
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Accur</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.answerAccuracy}</p>
                </div>
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Comm</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.communicationSkills}</p>
                </div>
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Voice</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.voiceDelivery}</p>
                </div>
                <div className="rounded bg-black/20 p-1.5 text-center">
                  <p className="text-white/50">Eye</p>
                  <p className="font-black">{latestFeedback.aiResult.scorecard.eyeContact}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Voice Controls + Editable Text Answer Input */}
        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => currentQuestion && speak(currentQuestion.question)}
              disabled={!currentQuestion || speaking}
              className="ghost-button inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-black disabled:opacity-50 cursor-pointer"
            >
              <Volume2 size={16} /> Repeat Question
            </button>
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              disabled={!speechSupported || speaking || !currentQuestion}
              className="neon-button inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-black disabled:opacity-50 cursor-pointer"
            >
              {listening ? <Square size={15} /> : micActive ? <Mic size={16} /> : <MicOff size={16} />}
              {listening ? 'Stop Mic' : 'Answer by Voice'}
            </button>
            <button
              type="button"
              onClick={resetCurrentAnswer}
              disabled={loading || !liveTranscript}
              className="ghost-button inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-black disabled:opacity-50 cursor-pointer"
            >
              <Headphones size={16} /> Clear Answer
            </button>
          </div>

          {!speechSupported && (
            <p className="rounded-lg bg-amber-500/15 p-2.5 text-xs font-bold text-amber-300 border border-amber-400/30">
              Speech recognition is not supported in this browser; type your answer in the text box below.
            </p>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Your Answer (Voice transcript appears here automatically — or type/edit directly):
            </label>
            <textarea
              id="interview-answer-textarea"
              className="min-h-28 w-full rounded-xl border border-black/10 p-3.5 text-sm outline-none"
              value={answerText}
              onChange={(e) => {
                setAnswerText(e.target.value)
                finalTranscriptRef.current = e.target.value
              }}
              placeholder={
                currentQuestion
                  ? 'Speak into your microphone or type your answer here...'
                  : 'All 5 questions completed. Click View Final Scorecard.'
              }
              disabled={!currentQuestion || loading}
            />
            {interimTranscript && (
              <p className="mt-1 text-xs italic text-mint">Hearing: {interimTranscript}</p>
            )}
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-rose-500/15 p-2.5 text-xs font-bold text-rose-300 border border-rose-400/30">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Evaluated on technical accuracy, relevance, completeness, voice &amp; eye contact.
            </span>
            {answeredCount >= TOTAL_QUESTIONS ? (
              <button
                onClick={completeInterview}
                disabled={loading}
                className="neon-button inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-black cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 className="animate-spin" size={17} /> : <CheckCircle2 size={17} />} View Final Scorecard
              </button>
            ) : (
              <button
                id="submit-answer-btn"
                onClick={submitAnswer}
                disabled={!canSubmit}
                className="neon-button inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-black disabled:opacity-50 cursor-pointer sm:w-auto"
              >
                {loading ? <Loader2 className="animate-spin" size={17} /> : <Send size={17} />} Submit Answer &amp; Evaluate
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
