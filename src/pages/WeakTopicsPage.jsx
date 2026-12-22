import React, { useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts'
import { AlertTriangle, Award, ArrowRight, Target, Flame } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getMasteryTier } from '../data/seedData'
import { formatDate } from '../utils/dateTime'
import { Badge } from '../components/common/Badge'

function BarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const t = payload[0].payload
  const tier = getMasteryTier(t.accuracy)
  return (
    <div className="bg-[#111C45] text-white rounded-xl px-3.5 py-2.5 shadow-xl text-xs border border-white/10">
      <p className="font-bold">{t.name}</p>
      <p className="text-indigo-200 mt-1">
        Accuracy: <span className="text-white font-bold">{t.accuracy}%</span> ({tier.label})
      </p>
      <p className="text-indigo-200">
        Previous: <span className="text-white">{t.previousAccuracy}%</span>
      </p>
      <p className="text-indigo-200">
        Difficulty: <span className="text-white">{t.difficulty}</span>
      </p>
    </div>
  )
}

export function WeakTopicsPage() {
  const { state, openTutorForTopic } = useApp()
  const [filter, setFilter] = useState('all') // 'all' | 'weak' | 'strong'

  const sortedTopics = [...state.topics].sort((a, b) => a.accuracy - b.accuracy)
  const filteredTopics = sortedTopics.filter((t) => {
    if (filter === 'weak') return t.accuracy < 75
    if (filter === 'strong') return t.accuracy >= 75
    return true
  })

  const assessedTopics = state.topics.filter((t) => !t.untested)
  const strongCount = assessedTopics.filter((t) => t.accuracy >= 85).length
  const goodCount = assessedTopics.filter((t) => t.accuracy >= 70 && t.accuracy < 85).length
  const improveCount = assessedTopics.filter((t) => t.accuracy >= 55 && t.accuracy < 70).length
  const weakCount = assessedTopics.filter((t) => t.accuracy < 55).length

  const radarData = assessedTopics.map((t) => ({
    topic: t.name.replace('Conditional Statements', 'Conditionals'),
    current: t.accuracy,
    previous: t.previousAccuracy,
  }))

  return (
    <div className="space-y-6">
      {/* Legend / Tier Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 border-l-4 border-l-emerald-500">
          <p className="text-xs font-semibold text-slate-500">Strong (85–100%)</p>
          <p className="text-2xl font-bold text-[#111C45] mt-1">{strongCount} Topics</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">Maintain with quick recaps</p>
        </div>
        <div className="card-surface p-4 border-l-4 border-l-[#5368E7]">
          <p className="text-xs font-semibold text-slate-500">Good (70–84%)</p>
          <p className="text-2xl font-bold text-[#111C45] mt-1">{goodCount} Topics</p>
          <p className="text-[11px] text-[#5368E7] font-semibold mt-0.5">Close to mastery</p>
        </div>
        <div className="card-surface p-4 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-slate-500">Needs Improvement (55–69%)</p>
          <p className="text-2xl font-bold text-[#111C45] mt-1">{improveCount} Topics</p>
          <p className="text-[11px] text-amber-600 font-semibold mt-0.5">Schedule targeted drills</p>
        </div>
        <div className="card-surface p-4 border-l-4 border-l-red-500">
          <p className="text-xs font-semibold text-slate-500">Weak (&lt; 55%)</p>
          <p className="text-2xl font-bold text-[#111C45] mt-1">{weakCount} Topics</p>
          <p className="text-[11px] text-red-600 font-semibold mt-0.5">Top revision priority</p>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Topic-wise Accuracy Bar Chart */}
        <div className="lg:col-span-7 card-surface p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Topic-Wise Accuracy Breakdown</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Colour-coded by mastery tier across {state.student.primarySubject}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Strong</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#5368E7]" />Good</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />Improve</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" />Weak</span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sortedTopics}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#111C45', fontSize: 12, fontWeight: 600 }}
                />
                <Tooltip content={<BarTooltip />} cursor={{ fill: '#F2F0FF' }} />
                <Bar dataKey="accuracy" radius={[0, 8, 8, 0]} barSize={26}>
                  {sortedTopics.map((entry) => (
                    <Cell key={entry.id} fill={getMasteryTier(entry.accuracy).color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Before vs Current Radar Chart */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6">
          <div className="mb-3">
            <h3 className="text-base font-bold text-[#111C45]">Competency Radar</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Current accuracy vs previous baseline
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis
                  dataKey="topic"
                  tick={{ fill: '#111C45', fontSize: 11, fontWeight: 600 }}
                />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Radar
                  name="Previous"
                  dataKey="previous"
                  stroke="#94A3B8"
                  fill="#94A3B8"
                  fillOpacity={0.18}
                />
                <Radar
                  name="Current"
                  dataKey="current"
                  stroke="#5368E7"
                  fill="#5368E7"
                  fillOpacity={0.32}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#111C45]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#5368E7]" /> Current
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Previous
            </span>
          </div>
        </div>
      </section>

      {/* Filter & Revision Priority Cards */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#111C45]">Revision Priorities & Actions</h3>
            <p className="text-xs text-slate-500">
              Click <strong>Practise Now</strong> to launch the AI tutor pre-loaded with that topic’s memory
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
            {[
              { id: 'all', label: 'All Topics' },
              { id: 'weak', label: 'Needs Focus' },
              { id: 'strong', label: 'Strong' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filter === item.id
                    ? 'bg-[#5368E7] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#111C45]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTopics.map((topic) => {
            const tier = getMasteryTier(topic.accuracy)
            const delta = topic.accuracy - topic.previousAccuracy
            const isPriority = topic.accuracy < 60
            const badgeVariant =
              tier.key === 'strong'
                ? 'strong'
                : tier.key === 'good'
                ? 'good'
                : tier.key === 'needs_improvement'
                ? 'warn'
                : 'weak'

            return (
              <div
                key={topic.id}
                className={`card-surface card-surface-hover p-5 flex flex-col justify-between gap-4 ${
                  isPriority ? 'ring-1 ring-red-200' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-bold text-[#111C45]">{topic.name}</h4>
                        {isPriority && <Flame className="w-4 h-4 text-red-500" />}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Difficulty: <strong className="text-slate-700">{topic.difficulty}</strong> • Last studied {formatDate(topic.lastStudiedISO || topic.lastStudied)}
                        {topic.sourceMaterial ? (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#F2F0FF] text-[#5368E7] text-[10px] font-semibold">
                            {topic.sourceMaterial.slice(0, 22)}{topic.sourceMaterial.length > 22 ? '…' : ''}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <Badge variant={topic.untested ? 'neutral' : badgeVariant} dot>
                      {topic.untested ? 'Not Assessed' : tier.label}
                    </Badge>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">Accuracy</span>
                      <span className="flex items-center gap-1.5">
                        {!topic.untested && (
                          <span className={`text-[11px] font-semibold ${delta >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                            {delta >= 0 ? `+${delta}%` : `${delta}%`}
                          </span>
                        )}
                        <span className="font-bold text-[#111C45]">
                          {topic.untested ? 'Pending' : `${topic.accuracy}%`}
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${topic.untested ? 'bg-slate-300' : tier.bar} transition-all duration-500`}
                        style={{ width: `${topic.untested ? 12 : topic.accuracy}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{topic.summary}</p>

                  {topic.commonMistakes.length > 0 ? (
                    <div className="rounded-xl bg-red-50/70 border border-red-100 p-3 space-y-1">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-red-700 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Tracked Mistakes
                      </p>
                      <ul className="text-[11.5px] text-red-900 space-y-0.5 list-disc list-inside">
                        {topic.commonMistakes.slice(0, 2).map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-[11.5px] text-emerald-800 flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Zero repeated mistakes in recent sessions.</span>
                    </div>
                  )}

                  <div className="flex items-start gap-2 text-xs text-slate-600">
                    <Target className="w-3.5 h-3.5 text-[#5368E7] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#111C45]">Recommended:</strong> {topic.nextAction}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openTutorForTopic(topic.name, { startPractice: true })}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                      topic.accuracy < 75
                        ? 'bg-[#5368E7] hover:bg-[#4256D4] text-white shadow-sm'
                        : 'bg-[#F2F0FF] hover:bg-[#E3DEFF] text-[#5368E7]'
                    }`}
                  >
                    <span>Practise Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openTutorForTopic(topic.name)}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    Revise
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
