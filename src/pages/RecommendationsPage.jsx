import React, { useState } from 'react'
import {
  Sparkles,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  ArrowRight,
  Target,
  Brain,
  Play,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getPrimaryWeakTopic } from '../services/memoryEngine'
import { getMasteryTier } from '../data/seedData'
import { Badge } from '../components/common/Badge'
import { ProgressRing } from '../components/common/ProgressRing'

export function RecommendationsPage() {
  const {
    state,
    navigate,
    openTutorForTopic,
    toggleRecommendationCompleted,
    togglePlannerTask,
    addPlannerTask,
    deletePlannerTask,
  } = useApp()
  const [recFilter, setRecFilter] = useState('all') // 'all' | 'active' | 'completed'
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskTopic, setNewTaskTopic] = useState('Arrays')
  const [newTaskDuration, setNewTaskDuration] = useState(15)
  const [newTaskTime, setNewTaskTime] = useState('07:00 PM')

  const weakTopic = getPrimaryWeakTopic(state.topics)
  const recommendations = state.recommendations || []
  const filteredRecs = recommendations.filter((r) => {
    if (recFilter === 'active') return !r.completed
    if (recFilter === 'completed') return r.completed
    return true
  })
  const completedRecCount = recommendations.filter((r) => r.completed).length
  const goalPercent = Math.min(
    100,
    Math.round((state.student.todayMinutesCompleted / Math.max(1, state.student.dailyGoalMinutes)) * 100)
  )
  const completedPlanCount = state.plannerTasks.filter((t) => t.completed).length

  const handleAddTask = (e) => {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    addPlannerTask({
      title: newTaskTitle.trim(),
      topic: newTaskTopic,
      duration: Number(newTaskDuration) || 15,
      time: newTaskTime || '07:00 PM',
      type: 'Practice',
    })
    setNewTaskTitle('')
    setShowAddForm(false)
  }

  return (
    <div className="space-y-6">
      {/* Primary AI Recommendation Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-[#F2F0FF] via-white to-[#EEF1FF] border border-[#DDD7FF] p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="lavender" dot>
              AI Priority Recommendation
            </Badge>
            <Badge variant="simulated">
              <Sparkles className="w-3 h-3" /> Adapted from Memory
            </Badge>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111C45] leading-snug">
            “Your {weakTopic.name.toLowerCase()} performance is currently{' '}
            <span className="text-red-600">{weakTopic.accuracy}%</span>. We recommend spending 10
            minutes revising array indexing, followed by 5 practice questions.”
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Tailored to Alex’s preferred <strong>{state.preferences.preferredDurationMinutes}-minute</strong>{' '}
            study blocks and <strong>{state.preferences.explanationStyle.toLowerCase()}</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openTutorForTopic(weakTopic.name)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Start 10-Min Revision</span>
            </button>
            <button
              type="button"
              onClick={() => openTutorForTopic(weakTopic.name, { startPractice: true })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#5368E7] text-[#111C45] text-sm font-semibold transition-colors"
            >
              <span>Jump to 5 Questions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Study Goal Ring */}
        <div className="bg-white rounded-2xl border border-[#E3DEFF] p-5 flex items-center gap-5 shrink-0 shadow-sm">
          <ProgressRing
            value={goalPercent}
            size={96}
            strokeWidth={9}
            color={goalPercent >= 100 ? '#10B981' : '#5368E7'}
            sublabel="Daily Goal"
          />
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Today’s Progress
            </p>
            <p className="text-xl font-bold text-[#111C45]">
              {state.student.todayMinutesCompleted} / {state.student.dailyGoalMinutes} min
            </p>
            <p className="text-xs text-slate-500">
              {completedPlanCount}/{state.plannerTasks.length} planner tasks done
            </p>
          </div>
        </div>
      </section>

      {/* Main Grid: Recommended Learning Sequence + Visual Daily Study Planner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dynamic Personalised Recommendations */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Personalised Recommendations</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generated from real assessments, weak topics & mistakes ({completedRecCount}/{recommendations.length} done)
              </p>
            </div>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            {[
              { id: 'all', label: `All (${recommendations.length})` },
              { id: 'active', label: `Active (${recommendations.length - completedRecCount})` },
              { id: 'completed', label: `Completed (${completedRecCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRecFilter(f.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  recFilter === f.id ? 'bg-white text-[#111C45] shadow-sm' : 'text-slate-500'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredRecs.map((rec) => {
              const tier = rec.accuracy !== null ? getMasteryTier(rec.accuracy) : null
              return (
                <div
                  key={rec.id}
                  className={`rounded-2xl border p-4 transition-all space-y-2.5 ${
                    rec.completed
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-[#FAFBFD] border-slate-200/80 hover:bg-white hover:border-[#5368E7]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          rec.completed
                            ? 'strong'
                            : rec.priority === 'high'
                            ? 'weak'
                            : rec.priority === 'medium'
                            ? 'warn'
                            : 'lavender'
                        }
                      >
                        {rec.category}
                      </Badge>
                      {tier && (
                        <span className={`text-[11px] font-bold ${tier.text}`}>
                          {rec.accuracy}%
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" /> {rec.estimatedMinutes}m
                    </span>
                  </div>

                  <div>
                    <h4
                      className={`text-sm font-bold leading-snug ${
                        rec.completed ? 'line-through text-slate-400' : 'text-[#111C45]'
                      }`}
                    >
                      {rec.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {rec.description}
                    </p>
                    <p className="text-[10.5px] text-slate-400 mt-1">Source: {rec.source}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                    <button
                      type="button"
                      onClick={() => toggleRecommendationCompleted(rec.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
                    >
                      {rec.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300" />
                      )}
                      <span>{rec.completed ? 'Completed' : 'Mark Completed'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (rec.actionType === 'materials') {
                          navigate('materials')
                        } else {
                          openTutorForTopic(rec.topic, {
                            startPractice: rec.actionType === 'practice',
                          })
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#5368E7] hover:bg-[#4256D4] text-white text-[11px] font-semibold transition-colors shrink-0"
                    >
                      {rec.actionType === 'materials'
                        ? 'Open Notes'
                        : rec.actionType === 'practice'
                        ? 'Practise'
                        : 'Start Tutor'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: Visual Daily Study Planner */}
        <div className="lg:col-span-7 card-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111C45]">Visual Daily Study Planner</h3>
                <p className="text-xs text-slate-500">
                  Interactive timeline synced with your daily goal
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111C45] hover:bg-[#1E2E68] text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Study Block
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddTask}
              className="rounded-2xl bg-[#F2F0FF] border border-[#DDD7FF] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 animate-fade-in"
            >
              <input
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Study block title (e.g., Slicing practice)"
                className="sm:col-span-5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
              />
              <select
                value={newTaskTopic}
                onChange={(e) => setNewTaskTopic(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none"
              >
                {state.topics.map((t) => (
                  <option key={t.id} value={t.name}>{t.name}</option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={90}
                value={newTaskDuration}
                onChange={(e) => setNewTaskDuration(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none"
                placeholder="Min"
              />
              <input
                type="text"
                value={newTaskTime}
                onChange={(e) => setNewTaskTime(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none"
                placeholder="Time"
              />
              <div className="sm:col-span-12 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white/60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#5368E7] text-white text-xs font-semibold hover:bg-[#4256D4]"
                >
                  Save Block
                </button>
              </div>
            </form>
          )}

          {/* Timeline Blocks */}
          <div className="space-y-3">
            {state.plannerTasks.map((task) => (
              <div
                key={task.id}
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 transition-all ${
                  task.completed
                    ? 'bg-emerald-50/40 border-emerald-200/80'
                    : 'bg-white border-slate-200/80 hover:border-[#5368E7]/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => togglePlannerTask(task.id)}
                  className="shrink-0 text-left flex items-center gap-3"
                  aria-label={`Mark ${task.title} ${task.completed ? 'incomplete' : 'complete'}`}
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300 hover:text-[#5368E7]" />
                  )}
                  <span className="text-xs font-mono font-semibold text-[#5368E7] w-[72px]">
                    {task.time}
                  </span>
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-bold ${
                        task.completed ? 'line-through text-slate-400' : 'text-[#111C45]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <Badge variant={task.completed ? 'strong' : 'lavender'}>
                      {task.type}
                    </Badge>
                  </div>
                  <p className="text-[11.5px] text-slate-500 mt-1 flex items-center gap-1.5">
                    <Brain className="w-3 h-3 text-[#5368E7] shrink-0" />
                    <span className="truncate">{task.aiReason}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <span className="text-xs font-semibold text-slate-500">{task.duration} min</span>
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() =>
                        openTutorForTopic(task.topic, {
                          startPractice: task.type === 'Practice',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#5368E7] hover:bg-[#4256D4] text-white text-[11px] font-semibold transition-colors"
                    >
                      Launch
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deletePlannerTask(task.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    aria-label="Remove study block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Suggested Practice Exercises Strip */}
          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#5368E7]" />
              Suggested Practice Exercises
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { title: 'Zero-Index Drill', topic: 'Arrays', count: '5 Qs' },
                { title: 'Safe Last Element', topic: 'Arrays', count: '3 Qs' },
                { title: 'range() Boundaries', topic: 'Loops', count: '3 Qs' },
              ].map((ex) => (
                <button
                  key={ex.title}
                  type="button"
                  onClick={() => openTutorForTopic(ex.topic, { startPractice: true })}
                  className="text-left rounded-xl bg-[#F6F7FB] hover:bg-[#F2F0FF] border border-slate-200/70 hover:border-[#5368E7]/40 p-3 transition-all"
                >
                  <p className="text-xs font-bold text-[#111C45]">{ex.title}</p>
                  <p className="text-[11px] text-[#5368E7] font-semibold mt-0.5">
                    {ex.topic} • {ex.count} →
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
