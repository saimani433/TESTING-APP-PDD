import { ArrowUpRight, BookOpenCheck, Bot, PlayCircle, Target } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type Interview, type McqDomainSummary, type Report } from '../lib/api'

export function DashboardPage() {
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [mcqDomains, setMcqDomains] = useState<McqDomainSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/interviews').catch(() => ({ data: [] })),
      api.get('/reports').catch(() => ({ data: [] })),
      api.get('/question-bank/domains').catch(() => ({ data: [] })),
    ])
      .then(([interviewRes, reportRes, mcqRes]) => {
        setInterviews(interviewRes.data || [])
        setReports(reportRes.data || [])
        setMcqDomains(mcqRes.data || [])
      })
      .finally(() => setLoading(false))
  }, [])

  const chartData = useMemo(
    () =>
      interviews
        .slice()
        .reverse()
        .map((item, index) => ({
          day: `Round ${index + 1}`,
          score: Number(item.overall_score || 0),
        })),
    [interviews],
  )

  const completed = interviews.filter((item) => item.status === 'completed').length
  const average = interviews.length
    ? Math.round(interviews.reduce((sum, item) => sum + Number(item.overall_score || 0), 0) / interviews.length)
    : 0

  const mcqAnsweredTotal = mcqDomains.reduce((sum, d) => sum + (d.progress?.answeredCount || 0), 0)
  const mcqCorrectTotal = mcqDomains.reduce((sum, d) => sum + (d.progress?.score || 0), 0)

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="shine-card rounded-xl bg-ink p-5 text-white shadow-glow sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-mint">Interview workspace</p>
              <h1 className="page-title mt-3 max-w-2xl text-3xl font-black sm:text-4xl">
                Launch domain AI interviews and practice 700+ curated MCQs.
              </h1>
              <p className="mt-3 max-w-2xl leading-7 text-white/70">
                Real-time rubric evaluation, voice &amp; camera tracking, weighted scorecards, and persistent PostgreSQL progress tracking.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/interview"
                className="neon-button inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-black"
              >
                <PlayCircle size={18} /> New Interview
              </Link>
              <Link
                to="/question-bank"
                className="ghost-button inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-black"
              >
                <BookOpenCheck size={18} /> Question Bank
              </Link>
            </div>
          </div>
        </div>
        <div className="shine-card app-card rounded-xl p-5 sm:p-6">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">System status</p>
          <div className="mt-5 flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-xl bg-mint/15 text-mint">
              <Bot size={28} />
            </span>
            <div>
              <p className="text-2xl font-black">{loading ? 'Syncing...' : 'API Connected'}</p>
              <p className="text-sm text-slate-500">Neon PostgreSQL • AI Evaluator</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total Interviews', interviews.length, 'bg-mint'],
          ['Completed Reports', reports.length || completed, 'bg-cyan'],
          ['Avg Interview Score', `${average}/100`, 'bg-coral'],
          ['MCQs Completed', `${mcqAnsweredTotal} (${mcqCorrectTotal} right)`, 'bg-amber'],
        ].map(([label, value, color]) => (
          <article key={String(label)} className="shine-card app-card rounded-xl p-4 sm:p-5">
            <div className={`h-2 w-12 rounded-full ${color}`} />
            <p className="mt-5 text-sm font-bold text-slate-500">{label}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-black">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="shine-card app-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Score History</p>
              <h2 className="mt-1 text-2xl font-black">Performance Progression Across Sessions</h2>
            </div>
            <span className="rounded-full bg-mint/15 px-3 py-1 text-xs font-black text-mint">Live DB</span>
          </div>
          <div className="mt-6 h-72 min-w-0">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280} minWidth={0}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                  <XAxis dataKey="day" stroke="#64748b" />
                  <YAxis stroke="#64748b" domain={[0, 100]} />
                  <Tooltip />
                  <Area type="monotone" dataKey="score" stroke="#2ee9a6" strokeWidth={3} fillOpacity={1} fill="url(#scoreGlow)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="app-card-muted grid h-full place-items-center rounded-xl p-6 text-center text-sm text-slate-500">
                Complete your first AI interview to track score progression over time.
              </div>
            )}
          </div>
        </div>

        {/* Question Bank Quick Progress */}
        <div className="shine-card app-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Question Bank</p>
              <h2 className="mt-1 text-2xl font-black">100-MCQ Domains</h2>
            </div>
            <Link to="/question-bank" className="text-xs font-black text-mint hover:underline">
              Open All &rarr;
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {mcqDomains.slice(0, 5).map((domain) => {
              const answered = domain.progress?.answeredCount || 0
              const pct = Math.round((answered / Math.max(1, domain.totalQuestions)) * 100)
              return (
                <Link
                  key={domain.slug}
                  to="/question-bank"
                  className="app-card-muted block rounded-xl p-3.5 transition hover:border-mint/40"
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span>{domain.name}</span>
                    <span className="text-mint">
                      {domain.progress ? `${domain.progress.score}/${domain.totalQuestions}` : `0/${domain.totalQuestions}`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-mint" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="shine-card app-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Session History</p>
            <h2 className="mt-1 text-2xl font-black">Recent Interview Sessions</h2>
          </div>
          <Link to="/reports" className="inline-flex items-center gap-2 text-sm font-black text-mint hover:underline">
            View Detailed Scorecards <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="mt-6 divide-y divide-white/10 overflow-x-auto">
          {interviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No interviews logged yet. Start an interview session to populate live telemetry.
            </p>
          ) : (
            interviews.slice(0, 6).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="flex items-center gap-4">
                  <span className="app-card-muted grid h-11 w-11 place-items-center rounded-lg text-mint">
                    <Target size={20} />
                  </span>
                  <div>
                    <p className="font-black">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.topic || item.target_role} • {item.difficulty} • {new Date(item.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500">Score</p>
                    <p className="text-lg font-black text-mint">{Math.round(Number(item.overall_score || 0))}/100</p>
                  </div>
                  <span className="rounded-full bg-mint/15 px-3 py-1 text-xs font-bold text-mint">
                    {item.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
