import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import {
  TrendingUp,
  Clock,
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getOverallProgress, getCompletedTopicsCount } from '../services/memoryEngine'
import { getMasteryTier } from '../data/seedData'
import { buildRolling7DayActivity } from '../utils/dateTime'
import { StatCard } from '../components/common/StatCard'
import { Badge } from '../components/common/Badge'

function SimpleChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[#111C45] text-white rounded-xl px-3.5 py-2 shadow-xl text-xs border border-white/10">
      <p className="font-bold mb-1">{label}</p>
      {payload.map((entry, idx) => (
        <p key={idx} className="text-indigo-100">
          {entry.name}: <span className="text-white font-semibold">{entry.value}{suffix}</span>
        </p>
      ))}
    </div>
  )
}

export function ProgressPage() {
  const { state } = useApp()
  const [timeframe, setTimeframe] = useState('weekly') // 'weekly' | 'monthly'

  const overall = getOverallProgress(state.topics)
  const completedCount = getCompletedTopicsCount(state.topics)
  const avgImprovement = Math.round(
    state.topics.reduce((sum, t) => sum + (t.accuracy - t.previousAccuracy), 0) /
      state.topics.length
  )

  const rollingWeekly = useMemo(
    () => buildRolling7DayActivity(state.weeklyActivity, new Date()),
    [state.weeklyActivity]
  )

  const studyData =
    timeframe === 'weekly'
      ? rollingWeekly.map((d) => ({ name: d.day, minutes: d.minutes }))
      : state.monthlyActivity.map((m) => ({ name: m.period, minutes: m.minutes }))

  const quizData =
    timeframe === 'weekly'
      ? state.quizHistory.filter((q) => q.period === 'weekly').map((q) => ({ name: q.label, score: q.score }))
      : state.quizHistory.filter((q) => q.period === 'monthly').map((q) => ({ name: q.label, score: q.score }))

  const unlockedCount = state.achievements.filter((a) => a.unlocked).length

  return (
    <div className="space-y-6">
      {/* Header Controls with Weekly / Monthly Toggle */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#111C45]">Learning Analytics & Milestones</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track improvement over time as LearnLoop AI adapts to your memory profile
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 shadow-sm self-start sm:self-auto">
          {['weekly', 'monthly'].map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
                timeframe === tf
                  ? 'bg-[#5368E7] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#111C45]'
              }`}
            >
              {tf} View
            </button>
          ))}
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Overall Mastery"
          value={`${overall}%`}
          subtitle="Average across all Python topics"
          icon={TrendingUp}
          accent="royal"
          trend={{ label: `+${avgImprovement}% avg gain`, positive: true }}
        />
        <StatCard
          title="Total Study Time"
          value={`${state.student.totalStudyHours} hrs`}
          subtitle={timeframe === 'weekly' ? '184 min this week' : '601 min this month'}
          icon={Clock}
          accent="navy"
          trend={{ label: 'On target', positive: true }}
        />
        <StatCard
          title="Topic Completion"
          value={`${Math.round((completedCount / state.topics.length) * 100)}%`}
          subtitle={`${completedCount} of ${state.topics.length} topics strong`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Achievements"
          value={`${unlockedCount}/${state.achievements.length}`}
          subtitle="Milestones unlocked"
          icon={Award}
          accent="amber"
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Study Time Bar Chart */}
        <div className="card-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">
                Study Time Analytics ({timeframe === 'weekly' ? 'Weekly' : 'Monthly'})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Minutes spent in tutor & practice</p>
            </div>
            <Badge variant="lavender">
              {studyData.reduce((s, d) => s + d.minutes, 0)} min
            </Badge>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={studyData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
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
                <Tooltip content={<SimpleChartTooltip suffix=" min" />} cursor={{ fill: '#F2F0FF' }} />
                <Bar dataKey="minutes" name="Study Time" fill="#5368E7" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quiz Score History Line Chart */}
        <div className="card-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">
                Quiz Score History ({timeframe === 'weekly' ? 'Recent Quizzes' : 'Monthly Trend'})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Performance curve across adaptive assessments
              </p>
            </div>
            <Badge variant="good">
              Avg {Math.round(quizData.reduce((s, q) => s + q.score, 0) / Math.max(1, quizData.length))}%
            </Badge>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quizData} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11.5, fontWeight: 500 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  unit="%"
                />
                <Tooltip content={<SimpleChartTooltip suffix="%" />} />
                <Line
                  type="monotone"
                  dataKey="score"
                  name="Quiz Score"
                  stroke="#111C45"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#5368E7', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#111C45', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Learning Improvement Comparison + Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Improvement Delta */}
        <div className="lg:col-span-7 card-surface p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#111C45]">Learning Improvement Comparison</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Baseline score vs current memory-tracked mastery per topic
            </p>
          </div>

          <div className="space-y-4">
            {state.topics.map((t) => {
              const tier = getMasteryTier(t.accuracy)
              const delta = t.accuracy - t.previousAccuracy
              return (
                <div key={t.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111C45]">{t.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">
                        {t.previousAccuracy}% → <strong className="text-[#111C45]">{t.accuracy}%</strong>
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10.5px]">
                        <ArrowUpRight className="w-3 h-3" />
                        {delta >= 0 ? `+${delta}%` : `${delta}%`}
                      </span>
                    </div>
                  </div>
                  <div className="relative h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="absolute top-0 left-0 h-full rounded-full bg-slate-300/70"
                      style={{ width: `${t.previousAccuracy}%` }}
                    />
                    <div
                      className={`absolute top-0 left-0 h-full rounded-full ${tier.bar} transition-all duration-500`}
                      style={{ width: `${t.accuracy}%`, opacity: 0.9 }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Milestones & Achievements */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Milestones & Achievements</h3>
              <p className="text-xs text-slate-500 mt-0.5">Unlock badges as mastery grows</p>
            </div>
            <Sparkles className="w-5 h-5 text-[#5368E7]" />
          </div>

          <div className="space-y-3">
            {state.achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
                  ach.unlocked
                    ? 'bg-[#F2F0FF]/60 border-[#DDD7FF]'
                    : 'bg-slate-50/70 border-slate-200/70'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    ach.unlocked
                      ? 'bg-[#5368E7] text-white shadow-sm'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {ach.unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#111C45] truncate">{ach.title}</p>
                    <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                      {ach.date}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{ach.description}</p>
                  {!ach.unlocked && (
                    <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#5368E7] rounded-full transition-all duration-500"
                        style={{ width: `${ach.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
