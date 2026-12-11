import { Download, FileText, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AnalysisGrid } from '../components/AnalysisGrid'
import { api, type Report } from '../lib/api'

export function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([])

  useEffect(() => {
    api.get('/reports').then((res) => setReports(res.data || []))
  }, [])

  const data = useMemo(
    () =>
      reports.slice(0, 8).map((report) => ({
        area: (report.topic || report.title || 'Session').split(' ')[0],
        score: Math.round(Number(report.overall_score || 0)),
      })),
    [reports],
  )

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="shine-card rounded-xl bg-ink p-5 text-white shadow-glow sm:p-8">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-mint">Saved Candidate Analytics</p>
        <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="page-title text-3xl font-black">Interview Performance Reports</h1>
            <p className="mt-2 max-w-2xl text-white/70">
              Detailed weighted scorecards stored in Neon PostgreSQL with Technical Knowledge, Relevance, Accuracy, Communication, Voice Delivery, Eye Contact, and improvement recommendations.
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="neon-button inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-black sm:w-auto cursor-pointer"
          >
            <Download size={18} /> Print / PDF
          </button>
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="shine-card app-card rounded-xl p-4 sm:p-5">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Report Scores</p>
          <div className="mt-5 h-80 min-w-0">
            {data.length ? (
              <ResponsiveContainer width="100%" height={300} minWidth={0}>
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                  <XAxis dataKey="area" tickLine={false} axisLine={false} stroke="#64748b" />
                  <YAxis tickLine={false} axisLine={false} stroke="#64748b" domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#2ee9a6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="app-card-muted grid h-full place-items-center rounded-lg p-6 text-center text-sm font-bold text-slate-500">
                Complete an interview to create your first weighted scorecard report.
              </div>
            )}
          </div>
        </div>

        <div className="shine-card app-card overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-white/10 p-5">
            <h2 className="text-xl font-black">Generated Scorecards</h2>
            <TrendingUp size={20} className="text-mint" />
          </div>
          <div className="divide-y divide-white/10">
            {reports.length === 0 && (
              <p className="p-6 text-sm font-bold text-slate-500">
                No reports yet. Finish an interview and the final AI scorecard will appear here.
              </p>
            )}
            {reports.map((report) => {
              const sc = report.analysis?.scorecard
              return (
                <article key={report.id} className="p-5 space-y-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <h3 className="mobile-safe-text text-lg font-black">{report.title}</h3>
                      <p className="mt-1 text-xs font-bold text-slate-500">
                        {report.topic || report.target_role} • {new Date(report.created_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="rounded-md bg-mint/15 px-3 py-1 text-sm font-black text-mint">
                      {Math.round(Number(report.overall_score || 0))}/100
                    </span>
                  </div>

                  {sc && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Technical Knowledge</span>
                        <span className="font-black text-mint">{sc.technicalKnowledge}/100</span>
                      </div>
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Answer Relevance</span>
                        <span className="font-black text-mint">{sc.answerRelevance}/100</span>
                      </div>
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Answer Accuracy</span>
                        <span className="font-black text-mint">{sc.answerAccuracy}/100</span>
                      </div>
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Communication</span>
                        <span className="font-black text-mint">{sc.communicationSkills}/100</span>
                      </div>
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Voice Delivery</span>
                        <span className="font-black text-mint">{sc.voiceDelivery}/100</span>
                      </div>
                      <div className="app-card-muted rounded-lg p-2.5">
                        <span className="text-slate-500 block">Eye Contact</span>
                        <span className="font-black text-mint">{sc.eyeContact}/100</span>
                      </div>
                    </div>
                  )}

                  <p className="text-sm leading-6 text-slate-600">{report.summary}</p>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.12em] text-emerald-400">Correct Points</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {report.strengths?.map((item) => (
                          <span key={item} className="app-card-muted rounded-md px-2 py-1 text-xs font-semibold">
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.12em] text-rose-400">Gaps / Incorrect</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {report.risks?.map((item) => (
                          <span key={item} className="app-card-muted rounded-md px-2 py-1 text-xs font-semibold">
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="mobile-safe-text app-card-muted inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold">
                    <FileText size={14} className="text-mint shrink-0" /> {report.recommendation}
                  </p>

                  {report.analysis && (
                    <AnalysisGrid
                      communicationSkills={report.analysis.communicationSkills}
                      technicalKnowledge={report.analysis.technicalKnowledge}
                      confidenceBehavior={report.analysis.confidenceBehavior}
                      overallEvaluation={report.analysis.overallEvaluation}
                    />
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
