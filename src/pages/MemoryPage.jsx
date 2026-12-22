import React, { useMemo, useState } from 'react'
import {
  Brain,
  History,
  AlertTriangle,
  Sliders,
  SearchCheck,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowRight,
  Database,
  Play,
  Sparkles,
  BookOpen,
  FileText,
  ClipboardCheck,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getMasteryTier } from '../data/seedData'
import { retrieveMemoriesForTopic } from '../services/memoryEngine'
import { formatDate, formatDateTime } from '../utils/dateTime'
import { MemoryWorkflow } from '../components/memory/MemoryWorkflow'
import { Badge } from '../components/common/Badge'

const STAGE_EXPLAINERS = {
  previous: {
    title: '01 • Previous Session Capture',
    text: 'Every quiz attempt, tutor question, and hesitation point from Alex’s Python sessions is parsed into structured signals (topic, score, duration, wrong answers).',
  },
  storage: {
    title: '02 • Persistent Long-Term Memory Storage',
    text: 'Signals persist across browser reloads in localStorage (mirrored by SQLite + vector-ready embeddings in the FastAPI backend) so no progress is ever lost.',
  },
  retrieval: {
    title: '03 • Context-Aware Memory Retrieval',
    text: 'When a new tutoring session begins, LearnLoop AI ranks and fetches the most relevant past mistakes, accuracy scores, and explanation preferences.',
  },
  tutoring: {
    title: '04 • Personalised AI Tutoring',
    text: 'Retrieved memories are injected into the tutor prompt so explanations immediately address repeated errors (like zero-based indexing) using Alex’s preferred style.',
  },
  update: {
    title: '05 • Automatic Post-Practice Memory Update',
    text: 'After every quiz, accuracy recalculates automatically, new mistake patterns are logged, resolved errors are marked mastered, and dashboards refresh immediately.',
  },
}

export function MemoryPage() {
  const { state, openTutorForTopic, resolveWeakMemory, navigate } = useApp()
  const [selectedStage, setSelectedStage] = useState('retrieval')
  const [simulateTopic, setSimulateTopic] = useState('Arrays')
  const [activeTab, setActiveTab] = useState('all') // 'all' | 'history' | 'weak' | 'preferences'

  const simulatedRetrieval = useMemo(
    () => retrieveMemoriesForTopic(state, simulateTopic),
    [state, simulateTopic]
  )

  const unresolvedWeak = state.weakMemories.filter((w) => !w.resolved)
  const resolvedWeak = state.weakMemories.filter((w) => w.resolved)

  return (
    <div className="space-y-6">
      {/* Header Banner + 5-Stage Visual Workflow */}
      <section className="card-surface p-5 sm:p-7 space-y-5 bg-gradient-to-br from-white via-white to-[#F2F0FF]/70">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="lavender" dot>
                Core Innovation
              </Badge>
              <Badge variant="neutral">
                <Database className="w-3 h-3" />
                Persistent • RAG/Vector-Ready
              </Badge>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111C45] tracking-tight">
              How LearnLoop AI Remembers & Adapts
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Unlike stateless chatbots that reset every time, LearnLoop AI maintains a living student
              memory graph connecting past mistakes, quiz accuracy, and learning preferences directly
              into future tutoring sessions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openTutorForTopic('Arrays', { startPractice: true })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Test Live Memory Update</span>
            </button>
          </div>
        </div>

        <MemoryWorkflow activeStage={selectedStage} onSelectStage={setSelectedStage} />

        {/* Stage Inspector */}
        <div className="rounded-2xl bg-[#111C45] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#95A6FF] uppercase tracking-wider">
              {STAGE_EXPLAINERS[selectedStage].title}
            </p>
            <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
              {STAGE_EXPLAINERS[selectedStage].text}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-mono bg-white/10 px-3 py-1.5 rounded-lg text-emerald-300 border border-white/10">
            localStorage ↔ SQLite Ready
          </span>
        </div>
      </section>

      {/* D. Live Memory Retrieval Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center shrink-0">
                <SearchCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111C45]">
                  Memory Retrieval Inspector
                </h3>
                <p className="text-xs text-slate-500">
                  Preview the exact memories fetched when starting a tutoring session
                </p>
              </div>
            </div>
            <select
              value={simulateTopic}
              onChange={(e) => setSimulateTopic(e.target.value)}
              className="text-xs font-semibold text-[#5368E7] bg-[#F2F0FF] border border-[#DDD7FF] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
              aria-label="Simulate memory retrieval for topic"
            >
              {state.topics.map((t) => (
                <option key={t.id} value={t.name}>
                  Simulate: {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl bg-[#F6F7FB] border border-slate-200/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200">
              <span className="font-bold text-[#111C45]">
                Retrieved memories for “{simulateTopic}”:
              </span>
              <Badge variant={simulatedRetrieval.enabled ? 'strong' : 'warn'}>
                {simulatedRetrieval.enabled
                  ? `${simulatedRetrieval.items.length} matches`
                  : 'Memory Paused'}
              </Badge>
            </div>

            {simulatedRetrieval.enabled ? (
              simulatedRetrieval.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#5368E7] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-[#111C45]">
                        <span className="font-bold">{item.label}:</span>{' '}
                        <span className="text-slate-700">{item.value}</span>
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        source: {item.source}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold font-mono text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {Math.round(item.relevance * 100)}%
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-xs text-slate-500">
                Long-term memory is turned off in Settings.{' '}
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="text-[#5368E7] font-semibold underline"
                >
                  Enable it
                </button>{' '}
                to see adaptive retrieval.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Scores simulate vector similarity matching (cosine similarity) for future RAG integration.
            </p>
            <button
              type="button"
              onClick={() => openTutorForTopic(simulateTopic)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5368E7] hover:text-[#111C45]"
            >
              <span>Launch Tutor with these memories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* E. Automatic Memory Update Live Log */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111C45]">Automatic Memory Update Log</h3>
                <p className="text-xs text-slate-500">Every quiz updates this timeline live</p>
              </div>
            </div>
            <Badge variant="strong">{state.memoryUpdateLog.length}</Badge>
          </div>

          <div className="flex-1 space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {state.memoryUpdateLog.map((log) => (
              <div
                key={log.id}
                className="relative pl-4 border-l-2 border-[#DCD6FF] pb-1"
              >
                <span
                  className={`absolute -left-[5px] top-1.5 w-2 h-2 rounded-full ${
                    log.type === 'mistake_recorded'
                      ? 'bg-red-500'
                      : log.type === 'topic_mastered'
                      ? 'bg-emerald-500'
                      : 'bg-[#5368E7]'
                  }`}
                />
                <div className="rounded-xl bg-[#F6F7FB] border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111C45]">{log.topic}</span>
                    <span className="text-[10.5px] font-semibold text-[#5368E7] bg-[#F2F0FF] px-2 py-0.5 rounded-full">
                      {log.delta}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{log.detail}</p>
                  <p className="text-[10px] text-slate-400 mt-1.5">{formatDateTime(log.isoTimestamp || log.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filter Tabs for Memory Sections */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All Memory Sections' },
          { id: 'history', label: 'A. Learning History' },
          { id: 'weak', label: `B. Weak Topic Memory (${unresolvedWeak.length})` },
          { id: 'preferences', label: 'C. Learning Preferences' },
          { id: 'materials', label: `D. Uploaded Materials (${state.materials.length})` },
          { id: 'assessments', label: `E. Assessments (${state.assessments.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${
              activeTab === tab.id
                ? 'bg-[#111C45] text-white border-[#111C45] shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-[#5368E7]/40 hover:text-[#111C45]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Extended Memory: Uploaded Material Topics, Assessments & Previous Recommendations */}
      {(activeTab === 'all' || activeTab === 'materials' || activeTab === 'assessments') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {(activeTab === 'all' || activeTab === 'materials') && (
            <section className={`${activeTab === 'materials' ? 'lg:col-span-12' : 'lg:col-span-4'} card-surface p-5 sm:p-6 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center shrink-0">
                    <FileText className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111C45]">Uploaded Material Topics</h3>
                    <p className="text-[11px] text-slate-500">{state.materials.length} document(s) indexed</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('materials')}
                  className="text-[11px] font-semibold text-[#5368E7] hover:underline"
                >
                  Manage
                </button>
              </div>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {state.materials.map((mat) => (
                  <div key={mat.id} className="rounded-xl bg-[#FAFBFD] border border-slate-200/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#111C45] truncate">{mat.fileName}</p>
                      <Badge variant="lavender">{mat.fileType}</Badge>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {mat.chapters.length} chapters • {mat.concepts.length} key concepts
                    </p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {mat.topics.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => openTutorForTopic(t)}
                          className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 hover:border-[#5368E7] text-[#5368E7]"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'assessments') && (
            <section className={`${activeTab === 'assessments' ? 'lg:col-span-12' : 'lg:col-span-4'} card-surface p-5 sm:p-6 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111C45]">Assessment Memory</h3>
                    <p className="text-[11px] text-slate-500">{state.assessments.length} evaluated attempt(s)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('assessments')}
                  className="text-[11px] font-semibold text-[#5368E7] hover:underline"
                >
                  Open
                </button>
              </div>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {state.assessments.map((a) => (
                  <div key={a.id} className="rounded-xl bg-[#FAFBFD] border border-slate-200/70 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#111C45] truncate">{a.topic}</p>
                      <Badge variant={a.percentage >= 75 ? 'strong' : a.percentage >= 55 ? 'warn' : 'weak'}>
                        {a.percentage}%
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{a.title}</p>
                    <p className="text-[10.5px] text-slate-400">
                      {a.earnedMarks}/{a.totalMarks} marks • {a.wrongCount} incorrect • {formatDateTime(a.isoTimestamp || a.completedAt)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'all' && (
            <section className="lg:col-span-4 card-surface p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111C45]">Saved Recommendations</h3>
                    <p className="text-[11px] text-slate-500">
                      {(state.recommendations || []).filter((r) => r.completed).length}/{(state.recommendations || []).length} completed
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('recommendations')}
                  className="text-[11px] font-semibold text-[#5368E7] hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {(state.recommendations || []).slice(0, 4).map((rec) => (
                  <div
                    key={rec.id}
                    className={`rounded-xl border p-3 ${
                      rec.completed
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-[#FAFBFD] border-slate-200/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-xs font-bold truncate ${rec.completed ? 'line-through text-slate-400' : 'text-[#111C45]'}`}>
                        {rec.title}
                      </p>
                      {rec.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-1">{rec.source}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* B. Weak Topic Memory */}
      {(activeTab === 'all' || activeTab === 'weak') && (
        <section className="card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111C45]">B. Weak Topic Memory</h3>
                <p className="text-xs text-slate-500">
                  Repeated mistakes, incorrect examples & current understanding level
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="weak">{unresolvedWeak.length} active</Badge>
              <Badge variant="strong">{resolvedWeak.length} resolved</Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.weakMemories.map((wm) => (
              <div
                key={wm.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  wm.resolved
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : wm.severity === 'high'
                    ? 'bg-red-50/40 border-red-200'
                    : 'bg-amber-50/40 border-amber-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={wm.resolved ? 'strong' : wm.severity === 'high' ? 'weak' : 'warn'}>
                        {wm.topic}
                      </Badge>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {wm.resolved ? 'Resolved' : `${wm.occurrences}x repeated`}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">
                      {wm.understandingLevel}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-[#111C45]">{wm.concept}</h4>
                    <p className="text-xs text-slate-700 mt-0.5">{wm.mistake}</p>
                  </div>

                  <div className="rounded-lg bg-white/90 border border-slate-200/70 px-3 py-2 font-mono text-[11px] text-slate-700">
                    {wm.incorrectExample}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={() => resolveWeakMemory(wm.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 ${wm.resolved ? 'text-emerald-600' : ''}`} />
                    <span>{wm.resolved ? 'Mark Active Again' : 'Mark Resolved'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTutorForTopic(wm.topic, { startPractice: true })}
                    className="px-3 py-1.5 rounded-lg bg-[#5368E7] hover:bg-[#4256D4] text-white text-[11px] font-semibold transition-colors"
                  >
                    Practise Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* A. Previous Learning History & C. Learning Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {(activeTab === 'all' || activeTab === 'history') && (
          <section
            className={`${
              activeTab === 'history' ? 'lg:col-span-12' : 'lg:col-span-8'
            } card-surface p-5 sm:p-6 space-y-4`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111C45]">A. Previous Learning History</h3>
                <p className="text-xs text-slate-500">
                  Stored subjects, completed topics, quiz scores & session duration
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {state.sessions.map((sess) => {
                const tier = getMasteryTier(sess.quizScore)
                return (
                  <div
                    key={sess.id}
                    className="rounded-xl border border-slate-200/70 bg-[#FAFBFD] hover:bg-white hover:border-[#5368E7]/30 p-3.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#5368E7] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#111C45]">{sess.topic}</span>
                          <span className="text-[11px] text-slate-400">• {sess.subject}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {sess.summary}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {sess.durationMinutes} min
                          </span>
                          <span>{formatDate(sess.isoTimestamp || sess.date)}</span>
                          <span>{sess.correctAnswers}/{sess.questionsAnswered} correct</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <Badge
                        variant={
                          tier.key === 'strong'
                            ? 'strong'
                            : tier.key === 'good'
                            ? 'good'
                            : tier.key === 'needs_improvement'
                            ? 'warn'
                            : 'weak'
                        }
                      >
                        {sess.quizScore}% Score
                      </Badge>
                      <button
                        type="button"
                        onClick={() => openTutorForTopic(sess.topic)}
                        className="text-[11px] font-semibold text-[#5368E7] hover:underline"
                      >
                        Revisit topic →
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'preferences') && (
          <section
            className={`${
              activeTab === 'preferences' ? 'lg:col-span-12' : 'lg:col-span-4'
            } card-surface p-5 sm:p-6 space-y-4`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#111C45]">C. Learning Preferences</h3>
                  <p className="text-xs text-slate-500">Shapes every AI prompt</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="text-xs font-semibold text-[#5368E7] hover:underline"
              >
                Edit
              </button>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Explanation Style', value: state.preferences.explanationStyle },
                { label: 'Example Format', value: state.preferences.examplePreference },
                { label: 'Practice Format', value: state.preferences.practiceStyle },
                {
                  label: 'Preferred Session Length',
                  value: `${state.preferences.preferredDurationMinutes} minutes`,
                },
                { label: 'Learning Speed', value: state.preferences.learningSpeed },
              ].map((pref) => (
                <div
                  key={pref.label}
                  className="rounded-xl bg-[#F6F7FB] border border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs text-slate-500">{pref.label}</span>
                  <span className="text-xs font-bold text-[#111C45] text-right">{pref.value}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#F2F0FF] border border-[#E3DEFF] p-3.5 text-xs text-[#111C45] flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#5368E7] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Active adaptation:</strong> Tutor responses automatically use{' '}
                <em>{state.preferences.explanationStyle.toLowerCase()}</em> and short{' '}
                <em>{state.preferences.preferredDurationMinutes}-min</em> revision drills.
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
