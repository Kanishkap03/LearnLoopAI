import React, { useEffect, useMemo, useState } from 'react'
import {
  Clock,
  CheckCircle2,
  Flame,
  TrendingUp,
  Brain,
  ArrowRight,
  Sparkles,
  Award,
  AlertTriangle,
  BookOpen,
  Play,
  Target,
  Calendar,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { useApp } from '../context/AppContext'
import { getMasteryTier } from '../data/seedData'
import {
  getOverallProgress,
  getCompletedTopicsCount,
  getPrimaryWeakTopic,
} from '../services/memoryEngine'
import {
  formatLiveClock,
  formatDate,
  buildRolling7DayActivity,
} from '../utils/dateTime'
import { StatCard } from '../components/common/StatCard'
import { ProgressRing } from '../components/common/ProgressRing'
import { Badge } from '../components/common/Badge'

function ActivityTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-[#111C45] text-white rounded-xl px-3.5 py-2.5 shadow-xl text-xs border border-white/10">
      <p className="font-bold mb-1">
        {d.fullDate || label}{d.isToday ? ' (Today)' : ''}
      </p>
      <p className="text-indigo-200">
        Study time: <span className="text-white font-semibold">{d.minutes} min</span>
      </p>
      <p className="text-indigo-200">
        Quiz accuracy: <span className="text-emerald-300 font-semibold">{d.score}%</span>
      </p>
      <p className="text-indigo-200">
        Sessions: <span className="text-white font-semibold">{d.sessions}</span>
      </p>
    </div>
  )
}

export function DashboardPage() {
  const { state, navigate, openTutorForTopic } = useApp()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const rollingWeekly = useMemo(
    () => buildRolling7DayActivity(state.weeklyActivity, now),
    [state.weeklyActivity, now.toDateString()]
  )

  const overallProgress = getOverallProgress(state.topics)
  const completedTopics = getCompletedTopicsCount(state.topics)
  const weakTopic = getPrimaryWeakTopic(state.topics)
  const latestAssessment = (state.assessments || [])[0]
  const latestSession = state.sessions[0]
  const latestQuizScore = latestAssessment?.percentage ?? latestSession?.quizScore ?? 40
  const latestQuizLabel = latestAssessment
    ? `${latestAssessment.topic} (${latestAssessment.earnedMarks}/${latestAssessment.totalMarks} marks)`
    : `${latestSession?.topic ?? 'Arrays'} (${latestSession?.correctAnswers ?? 2}/${latestSession?.questionsAnswered ?? 5})`
  const strongTopics = [...state.topics].filter((t) => t.accuracy >= 75).sort((a, b) => b.accuracy - a.accuracy)
  const weakTopics = [...state.topics].filter((t) => t.accuracy < 75).sort((a, b) => a.accuracy - b.accuracy)
  const arraysTopic = state.topics.find((t) => t.name === 'Arrays')
  const firstName = state.student.name.split(' ')[0]
  const topWeakMemory = state.weakMemories.find((w) => !w.resolved && w.topic === weakTopic?.name) || state.weakMemories.find((w) => !w.resolved)

  const isArraysStillWeak = (arraysTopic?.accuracy ?? 0) < 75 && weakTopic?.name === 'Arrays'
  const memoryInsightText = isArraysStillWeak
    ? 'I remember that you struggled with array indexing in your previous session. Let’s practise that concept again.'
    : topWeakMemory
    ? `I remember you missed "${topWeakMemory.concept}" in ${topWeakMemory.topic} (${weakTopic?.accuracy ?? 50}% accuracy). Let’s strengthen that together next.`
    : `Great progress! Your ${weakTopic.name} mastery is now at ${weakTopic.accuracy}%. Let’s keep reinforcing it to lock in long-term retention.`

  return (
    <div className="space-y-6">
      {/* Welcome & Hero Memory Insight Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#111C45] via-[#1A2B68] to-[#5368E7] text-white p-6 sm:p-8 shadow-xl shadow-[#111C45]/15">
        {/* Decorative radial glow */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#7D8CF8]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 w-64 h-64 rounded-full bg-indigo-400/15 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-semibold border border-white/15">
                <Brain className="w-3.5 h-3.5 text-emerald-300" />
                <span>Long-Term Memory Insight</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-200 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse-soft" />
                4 memories retrieved
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-indigo-100 text-xs font-medium tabular-nums"
                data-testid="live-dashboard-clock"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-200" />
                {formatLiveClock(now)}
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Welcome back, {firstName}
              </h2>
              <p className="text-indigo-100/80 text-sm mt-1">
                {state.student.primarySubject} • Daily Goal:{' '}
                <strong className="text-white">
                  {state.student.todayMinutesCompleted}/{state.student.dailyGoalMinutes} min
                </strong>{' '}
                completed today
              </p>
            </div>

            {/* Prominent Memory Quote Card */}
            <div className="rounded-2xl bg-[#F2F0FF] text-[#111C45] p-4 sm:p-5 border border-white/60 shadow-lg flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#5368E7] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#5368E7]/25">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5368E7]">
                  AI Tutor Remembers
                </p>
                <p className="text-sm sm:text-[15px] font-semibold text-[#111C45] mt-0.5 leading-snug">
                  “{memoryInsightText}”
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Stored accuracy: <strong className={weakTopic.accuracy < 55 ? 'text-red-600' : 'text-amber-600'}>{weakTopic.accuracy}%</strong> on {weakTopic.name} •{' '}
                  {topWeakMemory ? (
                    <>Repeated mistake: <em>{topWeakMemory.mistake}</em></>
                  ) : (
                    <>Uploaded materials synced: <strong>{state.materials.length}</strong></>
                  )}
                </p>
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openTutorForTopic(isArraysStillWeak ? 'Arrays' : weakTopic.name)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#111C45] hover:bg-[#F2F0FF] text-sm font-bold shadow-lg transition-all hover:-translate-y-0.5"
              >
                <Play className="w-4 h-4 fill-[#5368E7] text-[#5368E7]" />
                <span>Continue Learning</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openTutorForTopic(isArraysStillWeak ? 'Arrays' : weakTopic.name, { startPractice: true })}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-sm font-semibold transition-colors"
              >
                <Target className="w-4 h-4" />
                <span>Quick 5-Q Practice</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('memory')}
                className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl text-indigo-100 hover:text-white hover:bg-white/10 text-sm font-medium transition-colors"
              >
                <span>View Memory Vault</span>
              </button>
            </div>
          </div>

          {/* Right Overall Progress Ring */}
          <div className="xl:col-span-4 flex justify-start xl:justify-end">
            <div className="w-full xl:w-auto xl:min-w-[260px] rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 flex items-center xl:flex-col gap-5 text-left xl:text-center">
              <div className="bg-white rounded-full p-2 shadow-lg shrink-0">
                <ProgressRing
                  value={overallProgress}
                  size={112}
                  strokeWidth={10}
                  color="#5368E7"
                  trackColor="#E8EAF4"
                  sublabel="Mastery"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                  Overall Learning Progress
                </p>
                <p className="text-lg font-bold text-white">
                  {completedTopics} of {state.topics.length} Topics Strong
                </p>
                <p className="text-xs text-indigo-100/80 leading-relaxed">
                  Raising <strong className="text-white">Arrays</strong> to 75% boosts your overall score to{' '}
                  <strong className="text-emerald-300">
                    {Math.round(
                      (state.topics.reduce((s, t) => s + (t.name === 'Arrays' ? 75 : t.accuracy), 0)) /
                        state.topics.length
                    )}
                    %
                  </strong>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Study Hours"
          value={`${state.student.totalStudyHours} hrs`}
          subtitle={`${state.sessions.length} adaptive sessions logged`}
          icon={Clock}
          accent="royal"
          trend={{ label: '+2.4h this week', positive: true }}
          onClick={() => navigate('progress')}
        />
        <StatCard
          title="Completed Topics"
          value={`${completedTopics}/${state.topics.length}`}
          subtitle={strongTopics.slice(0, 3).map((t) => t.name).join(', ') || 'Keep practicing!'}
          icon={CheckCircle2}
          accent="emerald"
          trend={{ label: `${Math.round((completedTopics / Math.max(1, state.topics.length)) * 100)}% done`, positive: true }}
          onClick={() => navigate('weak-topics')}
        />
        <StatCard
          title="Learning Streak"
          value={`${state.student.streakDays} Days`}
          subtitle={`Personal best: ${state.student.bestStreak} days`}
          icon={Flame}
          accent="amber"
          trend={{ label: 'Keep going!', positive: true }}
          onClick={() => navigate('progress')}
        />
        <StatCard
          title="Latest Quiz Score"
          value={`${latestQuizScore}%`}
          subtitle={latestQuizLabel}
          icon={TrendingUp}
          accent={latestQuizScore < 60 ? 'red' : 'royal'}
          trend={{
            label: latestQuizScore < 60 ? 'Needs review' : 'On track',
            positive: latestQuizScore >= 60,
          }}
          onClick={() => navigate('assessments')}
        />
      </section>

      {/* Middle Row: Weekly Activity Chart + Recommended Next Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Learning Activity */}
        <div className="lg:col-span-8 card-surface p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Weekly Learning Activity</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily minutes studied & adaptive tutor engagement
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5368E7]" />
                Minutes studied
              </span>
              <Badge variant="lavender">
                {state.weeklyActivity.reduce((s, d) => s + d.minutes, 0)} min total
              </Badge>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rollingWeekly} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5368E7" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#5368E7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  unit="m"
                />
                <Tooltip content={<ActivityTooltip />} />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  stroke="#5368E7"
                  strokeWidth={3}
                  fill="url(#weeklyFill)"
                  activeDot={{ r: 6, fill: '#111C45', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recommended Next Learning Activity */}
        <div className="lg:col-span-4 card-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="lavender" dot>
                AI Next Step
              </Badge>
              <span className="text-[11px] font-medium text-slate-400">~15 min</span>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#111C45]">
                Revise {weakTopic.name}: Zero-Based Indexing
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Your <strong>{weakTopic.name}</strong> performance is currently{' '}
                <strong className="text-red-600">{weakTopic.accuracy}%</strong>. Spend 10 minutes
                reviewing index positions, followed by 5 short practice questions.
              </p>
            </div>

            <div className="rounded-xl bg-[#F6F7FB] border border-slate-200/70 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs text-[#111C45]">
                <span className="w-5 h-5 rounded-full bg-[#5368E7] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>Visual index-vs-position walkthrough (5 min)</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[#111C45]">
                <span className="w-5 h-5 rounded-full bg-[#5368E7] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Safe last-element rule: <code className="font-mono text-[11px] bg-white px-1 rounded">arr[-1]</code> (3 min)</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[#111C45]">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>5-question adaptive check & auto memory update</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => openTutorForTopic(weakTopic.name)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <span>Start Recommended Session</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('recommendations')}
              className="w-full py-2 px-4 rounded-xl bg-[#F2F0FF] hover:bg-[#E4E0FF] text-[#5368E7] text-xs font-semibold transition-colors"
            >
              Open Full Study Planner
            </button>
          </div>
        </div>
      </section>

      {/* Bottom Row: Strong & Weak Subjects + Recent Sessions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Strong & Weak Topics */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Strong & Weak Topics</h3>
              <p className="text-xs text-slate-500 mt-0.5">{state.student.primarySubject}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('weak-topics')}
              className="text-xs font-semibold text-[#5368E7] hover:underline"
            >
              Full analysis
            </button>
          </div>

          {/* Strong */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2.5">
              <Award className="w-3.5 h-3.5" />
              <span>Strong Topics</span>
            </div>
            <div className="space-y-2.5">
              {strongTopics.map((t) => {
                const tier = getMasteryTier(t.accuracy)
                return (
                  <div key={t.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111C45]">{t.name}</span>
                      <span className={`font-bold ${tier.text}`}>{t.accuracy}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tier.bar} transition-all duration-500`}
                        style={{ width: `${t.accuracy}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Weak */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-600 mb-2.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Needs Focus</span>
            </div>
            <div className="space-y-2.5">
              {weakTopics.map((t) => {
                const tier = getMasteryTier(t.accuracy)
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[#111C45]">{t.name}</span>
                        <span className={`font-bold ${tier.text}`}>{t.accuracy}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${tier.bar} transition-all duration-500`}
                          style={{ width: `${t.accuracy}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTutorForTopic(t.name, { startPractice: true })}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#5368E7] text-[11px] font-semibold text-[#5368E7] shrink-0 transition-colors"
                    >
                      Practise
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Recent Study Sessions */}
        <div className="lg:col-span-7 card-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Recent Study Sessions</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every session feeds LearnLoop’s long-term memory graph
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('memory')}
              className="text-xs font-semibold text-[#5368E7] hover:underline"
            >
              See history
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Topic</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Date</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Quiz</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.sessions.slice(0, 5).map((sess) => {
                  const tier = getMasteryTier(sess.quizScore)
                  const variant =
                    tier.key === 'strong'
                      ? 'strong'
                      : tier.key === 'good'
                      ? 'good'
                      : tier.key === 'needs_improvement'
                      ? 'warn'
                      : 'weak'

                  return (
                    <tr key={sess.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111C45] truncate">{sess.topic}</p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                              {sess.mode}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-500 hidden sm:table-cell whitespace-nowrap">
                        {formatDate(sess.isoTimestamp || sess.date)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium whitespace-nowrap">
                        {sess.durationMinutes} min
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={variant} dot>
                          {sess.quizScore}%
                        </Badge>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openTutorForTopic(sess.topic)}
                          className="text-xs font-semibold text-[#5368E7] hover:text-[#111C45] transition-colors whitespace-nowrap"
                        >
                          Resume →
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
