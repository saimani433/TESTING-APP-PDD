import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  api,
  type McqBankDetail,
  type McqDomainSummary,
  type McqOptionKey,
} from '../lib/api'

const OPTION_KEYS: McqOptionKey[] = ['A', 'B', 'C', 'D']

function getFeedbackMessage(percentage: number) {
  if (percentage >= 85) return 'Outstanding mastery! You are well prepared for advanced technical assessments.'
  if (percentage >= 70) return 'Strong performance! Review the few missed explanations to close remaining edge-case gaps.'
  if (percentage >= 50) return 'Solid progress. Keep practicing the missed subtopics and retake to raise your accuracy.'
  return 'Keep building fundamentals. Study each explanation carefully and practice again.'
}

export function QuestionBankPage() {
  const [domains, setDomains] = useState<McqDomainSummary[]>([])
  const [selectedBank, setSelectedBank] = useState<McqBankDetail | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState<McqOptionKey | null>(null)
  const [showFinalSummary, setShowFinalSummary] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadDomains = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/question-bank/domains')
      setDomains(res.data || [])
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not load Question Banks.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDomains()
  }, [])

  const openDomain = async (slug: string) => {
    setLoading(true)
    setError('')
    setShowFinalSummary(false)
    try {
      const res = await api.get(`/question-bank/${slug}`)
      const bank: McqBankDetail = res.data
      setSelectedBank(bank)
      const idx = Math.min(bank.progress.currentIndex || 0, Math.max(0, bank.questions.length - 1))
      setCurrentIndex(idx)
      setSelectedOption(bank.questions[idx]?.submission?.selectedOption || null)
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to open question bank.')
    } finally {
      setLoading(false)
    }
  }

  const goToQuestion = async (newIndex: number) => {
    if (!selectedBank) return
    const bounded = Math.max(0, Math.min(selectedBank.questions.length - 1, newIndex))
    setCurrentIndex(bounded)
    setSelectedOption(selectedBank.questions[bounded]?.submission?.selectedOption || null)
    setShowFinalSummary(false)
    api.patch(`/question-bank/${selectedBank.slug}/index`, { currentIndex: bounded }).catch(() => {})
  }

  const submitAnswer = async () => {
    if (!selectedBank || !selectedOption) return
    const currentQ = selectedBank.questions[currentIndex]
    if (!currentQ) return

    setSubmitting(true)
    setError('')
    try {
      const res = await api.post(`/question-bank/${selectedBank.slug}/answer`, {
        questionId: currentQ.id,
        selectedOption,
        currentIndex,
      })

      const submission = res.data.submission
      const updatedProgress = res.data.progress

      setSelectedBank((prev) => {
        if (!prev) return prev
        const nextQuestions = prev.questions.map((q) =>
          q.id === currentQ.id ? { ...q, submission } : q,
        )
        return {
          ...prev,
          questions: nextQuestions,
          progress: {
            ...prev.progress,
            answeredCount: updatedProgress.answeredCount,
            score: updatedProgress.score,
            percentage: updatedProgress.percentage,
            completed: updatedProgress.completed,
            feedback: updatedProgress.feedback,
          },
        }
      })
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not save answer.')
    } finally {
      setSubmitting(false)
    }
  }

  const resetProgress = async () => {
    if (!selectedBank) return
    setLoading(true)
    try {
      await api.delete(`/question-bank/${selectedBank.slug}/progress`)
      await openDomain(selectedBank.slug)
    } finally {
      setLoading(false)
    }
  }

  // =========================================================================
  // VIEW 1: DOMAIN QUESTION BANK SELECTOR (7 SEPARATE BANKS, 100 MCQs EACH)
  // =========================================================================
  if (!selectedBank) {
    return (
      <div className="space-y-6">
        <section className="shine-card rounded-xl bg-ink p-5 text-white shadow-glow sm:p-8">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-mint">Question Bank • 700 Unique MCQs</p>
          <h1 className="page-title mt-2 text-3xl font-black sm:text-4xl">Master 100 curated MCQs across every core domain.</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-white/75">
            Select a Question Bank below. Each domain contains exactly 100 unique multiple-choice questions (A, B, C, D) with instant explanations, progress tracking, and saved scoring out of 100.
          </p>
        </section>

        {error && (
          <p className="rounded-xl bg-rose-500/15 p-3 text-sm font-bold text-rose-300 border border-rose-400/30">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-mint" size={32} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {domains.map((domain) => {
              const answered = domain.progress?.answeredCount || 0
              const pct = Math.round((answered / Math.max(1, domain.totalQuestions)) * 100)
              return (
                <article
                  key={domain.slug}
                  className="shine-card app-card flex flex-col justify-between rounded-xl p-5 transition hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/15 px-3 py-1 text-xs font-black text-mint">
                        <BookOpenCheck size={14} /> {domain.totalQuestions} MCQs
                      </span>
                      {domain.progress && (
                        <span className="text-xs font-black text-cyan-400">
                          Score: {domain.progress.score}/{domain.totalQuestions}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-4 text-xl font-black">{domain.name}</h2>
                    <p className="mt-2 text-xs leading-6 text-slate-600">{domain.description}</p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {domain.topicsCovered.slice(0, 6).map((t) => (
                        <span key={t} className="app-card-muted rounded-md px-2 py-0.5 text-[10px] font-bold">
                          {t}
                        </span>
                      ))}
                      {domain.topicsCovered.length > 6 && (
                        <span className="app-card-muted rounded-md px-2 py-0.5 text-[10px] font-bold">
                          +{domain.topicsCovered.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-500">
                        <span>Progress</span>
                        <span>{answered}/{domain.totalQuestions} ({pct}%)</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-mint transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <button
                      id={`open-bank-${domain.slug}`}
                      onClick={() => openDomain(domain.slug)}
                      className="neon-button flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-black cursor-pointer"
                    >
                      {answered > 0 ? 'Continue Practice' : `Start ${domain.name}`} <ArrowRight size={16} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // =========================================================================
  // VIEW 2: FINAL SCORE / SUMMARY VIEW FOR 100 MCQs
  // =========================================================================
  const totalQ = selectedBank.totalQuestions
  const answeredCount = selectedBank.progress.answeredCount
  const score = selectedBank.progress.score
  const completionPct = Math.round((answeredCount / Math.max(1, totalQ)) * 100)
  const scorePct = Math.round((score / Math.max(1, totalQ)) * 100)
  const answeredAccuracyPct = answeredCount > 0 ? Math.round((score / answeredCount) * 100) : 0

  if (showFinalSummary) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="shine-card rounded-xl bg-ink p-6 text-white shadow-glow sm:p-8">
          <button
            onClick={() => setShowFinalSummary(false)}
            className="ghost-button inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer mb-4"
          >
            <ArrowLeft size={14} /> Back to Questions
          </button>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-mint">{selectedBank.name} • Final Score</p>
              <h1 className="page-title mt-2 text-3xl font-black sm:text-4xl">MCQ Performance Summary</h1>
              <p className="mt-3 text-sm leading-7 text-white/75">
                {selectedBank.progress.feedback || getFeedbackMessage(scorePct)}
              </p>
            </div>
            <div className="rounded-xl border border-mint/30 bg-mint/15 px-6 py-4 text-center">
              <p className="text-xs font-black uppercase text-mint">Total Score</p>
              <p className="mt-1 text-4xl font-black text-white">{score}/{totalQ}</p>
              <p className="text-sm font-bold text-mint">{scorePct}%</p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="shine-card app-card rounded-xl p-5">
            <p className="text-xs font-bold uppercase text-slate-500">Questions Completed</p>
            <p className="mt-2 text-3xl font-black">{answeredCount} / {totalQ}</p>
          </div>
          <div className="shine-card app-card rounded-xl p-5">
            <p className="text-xs font-bold uppercase text-slate-500">Overall Score %</p>
            <p className="mt-2 text-3xl font-black text-mint">{scorePct}%</p>
          </div>
          <div className="shine-card app-card rounded-xl p-5">
            <p className="text-xs font-bold uppercase text-slate-500">Accuracy on Attempted</p>
            <p className="mt-2 text-3xl font-black text-cyan-400">{answeredAccuracyPct}%</p>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setShowFinalSummary(false)}
            className="neon-button inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-black cursor-pointer"
          >
            Continue Reviewing Questions
          </button>
          <button
            onClick={resetProgress}
            className="ghost-button inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-black cursor-pointer"
          >
            <RotateCcw size={16} /> Retake All {totalQ} MCQs
          </button>
          <button
            onClick={() => {
              setSelectedBank(null)
              loadDomains()
            }}
            className="ghost-button inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-black cursor-pointer"
          >
            All Question Banks
          </button>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VIEW 3: ONE-QUESTION-AT-A-TIME PRACTICE VIEW (WITH PROGRESS, PREVIOUS, NEXT)
  // =========================================================================
  const currentQ = selectedBank.questions[currentIndex]
  const submission = currentQ?.submission || null

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Bar */}
      <div className="shine-card app-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedBank(null)
                loadDomains()
              }}
              className="ghost-button inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft size={14} /> Domains
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black">{selectedBank.name}</h1>
              <p className="text-xs text-slate-500">
                Question {currentIndex + 1} of {totalQ} • Score: <span className="font-black text-mint">{score}/{totalQ} ({scorePct}%)</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFinalSummary(true)}
              className="ghost-button inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
            >
              <Award size={15} className="text-mint" /> Scorecard ({score}/{totalQ})
            </button>
            <button
              onClick={resetProgress}
              className="ghost-button inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
              title="Reset all 100 MCQ answers"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex justify-between text-xs font-bold text-slate-500">
            <span>Questions Completed: {answeredCount} / {totalQ}</span>
            <span>{completionPct}% completed</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2ee9a6] to-[#4cc9f0] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active Question Card */}
      {currentQ && (
        <div className="shine-card app-card rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-cyan/15 px-3 py-1 text-xs font-black text-cyan-400">
              Topic: {currentQ.topic}
            </span>
            <span className="text-xs font-black text-slate-500">
              MCQ #{currentQ.id} / {totalQ}
            </span>
          </div>

          <h2 className="mobile-safe-text text-xl sm:text-2xl font-black leading-snug">
            {currentQ.question}
          </h2>

          {/* 4 Options: A, B, C, D */}
          <div className="space-y-3">
            {OPTION_KEYS.map((key) => {
              const isSelected = (submission?.selectedOption ?? selectedOption) === key
              const isCorrectOption = submission?.correctOption === key
              const isWrongSelection = submission && submission.selectedOption === key && !submission.isCorrect

              let styleClass = 'border-white/15 bg-white/5 hover:bg-white/10'
              if (submission) {
                if (isCorrectOption) {
                  styleClass = 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                } else if (isWrongSelection) {
                  styleClass = 'border-rose-400 bg-rose-500/15 text-rose-300'
                } else {
                  styleClass = 'border-white/10 bg-white/[0.03] opacity-70'
                }
              } else if (isSelected) {
                styleClass = 'border-mint bg-mint/15 ring-2 ring-mint/30'
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={Boolean(submission) || submitting}
                  onClick={() => setSelectedOption(key)}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer disabled:cursor-default ${styleClass}`}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current/25 text-xs font-black">
                    {key}
                  </span>
                  <span className="flex-1 text-sm font-semibold leading-6">{currentQ.options[key]}</span>
                  {submission && isCorrectOption && <CheckCircle2 size={18} className="shrink-0 text-emerald-400 mt-0.5" />}
                  {isWrongSelection && <XCircle size={18} className="shrink-0 text-rose-400 mt-0.5" />}
                </button>
              )
            })}
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/15 p-3 text-xs font-bold text-rose-300 border border-rose-400/30">
              {error}
            </p>
          )}

          {/* Submission Action OR Correct Answer + Explanation */}
          {!submission ? (
            <div className="pt-2">
              <button
                id="submit-mcq-btn"
                type="button"
                disabled={!selectedOption || submitting}
                onClick={submitAnswer}
                className="neon-button inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-black disabled:opacity-50 cursor-pointer sm:w-auto"
              >
                {submitting ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />} Submit Answer
              </button>
            </div>
          ) : (
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                submission.isCorrect
                  ? 'border-emerald-400/40 bg-emerald-500/10'
                  : 'border-amber-400/40 bg-amber-500/10'
              }`}
            >
              <div className="flex items-center gap-2 font-black text-sm">
                {submission.isCorrect ? (
                  <>
                    <CheckCircle2 size={18} className="text-emerald-400" />
                    <span className="text-emerald-300">Correct! Option {submission.correctOption}</span>
                  </>
                ) : (
                  <>
                    <XCircle size={18} className="text-rose-400" />
                    <span className="text-rose-300">
                      Incorrect — You selected {submission.selectedOption}. Correct Answer: Option {submission.correctOption}
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm leading-6">{submission.explanation}</p>
            </div>
          )}

          {/* Previous / Next Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <button
              id="mcq-prev-btn"
              type="button"
              disabled={currentIndex === 0}
              onClick={() => goToQuestion(currentIndex - 1)}
              className="ghost-button inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-black disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={17} /> Previous
            </button>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <span>Jump to #</span>
              <input
                type="number"
                min={1}
                max={totalQ}
                value={currentIndex + 1}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  if (val >= 1 && val <= totalQ) goToQuestion(val - 1)
                }}
                className="w-16 rounded-lg border border-black/10 px-2 py-1.5 text-center text-xs font-bold outline-none"
              />
            </div>

            {currentIndex === totalQ - 1 ? (
              <button
                id="mcq-finish-btn"
                type="button"
                onClick={() => setShowFinalSummary(true)}
                className="neon-button inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-black cursor-pointer"
              >
                Finish &amp; View Score <Award size={17} />
              </button>
            ) : (
              <button
                id="mcq-next-btn"
                type="button"
                onClick={() => goToQuestion(currentIndex + 1)}
                className="neon-button inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-black cursor-pointer"
              >
                Next <ChevronRight size={17} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export { QuestionBankPage as LibraryPage }
