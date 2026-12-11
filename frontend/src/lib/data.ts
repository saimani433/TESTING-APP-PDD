import {
  BarChart3,
  BookOpenCheck,
  BrainCircuit,
  Camera,
  FileText,
  Gauge,
  GraduationCap,
  Map,
  Mic2,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Video,
} from 'lucide-react'

export const features = [
  {
    icon: BrainCircuit,
    title: 'Adaptive AI interviewer',
    text: 'Domain-focused AI questions adapt in real time with strict relevance, accuracy, and completeness grading.',
  },
  {
    icon: Camera,
    title: 'Camera eye-contact tracking',
    text: 'Track face presence, camera gaze consistency, and head stability with explicit user camera permission.',
  },
  {
    icon: Mic2,
    title: 'Real-time voice analysis',
    text: 'Measure speech clarity, speaking speed (WPM), filler words (um, uh, actually), and answer delivery.',
  },
  {
    icon: FileText,
    title: 'Weighted interview scorecards',
    text: 'Generate breakdown reports across technical knowledge, relevance, accuracy, communication, voice, and eye contact.',
  },
  {
    icon: BookOpenCheck,
    title: '700+ MCQ Question Banks',
    text: 'Practice 100 unique MCQs per domain across AI Engineering, Cyber Security, Python, Java, Full Stack, Data Science, and ML.',
  },
  {
    icon: Map,
    title: 'AI learning roadmap',
    text: 'Generate a clear preparation roadmap for Cyber Security, AI Engineering, full stack, Python, or any career goal.',
  },
]

export const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: Gauge },
  { label: 'Interview', href: '/interview', icon: Video },
  { label: 'Question Bank', href: '/question-bank', icon: BookOpenCheck },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'AI Coach', href: '/coach', icon: GraduationCap },
  { label: 'AI Roadmap', href: '/roadmap', icon: Map },
]

export const standout = [
  { icon: Sparkles, text: 'Strict relevance & accuracy grading — no free marks for off-topic answers' },
  { icon: Target, text: 'Domain interviews for Cyber Security, AI Engineering, Python, Java & more' },
  { icon: Timer, text: 'Real-time WPM, filler-word, and camera gaze consistency tracking' },
  { icon: ShieldCheck, text: 'Transparent weighted scorecards with missing key points & coaching' },
]
