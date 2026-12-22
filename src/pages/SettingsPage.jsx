import React, { useState } from 'react'
import {
  User,
  Sliders,
  Bell,
  Brain,
  RotateCcw,
  Download,
  Save,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Badge } from '../components/common/Badge'

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#111C45]">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-[#5368E7]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}

export function SettingsPage() {
  const { state, updateStudent, updatePreferences, resetDemoData, pushToast } = useApp()
  const [name, setName] = useState(state.student.name)
  const [email, setEmail] = useState(state.student.email)
  const [subject, setSubject] = useState(state.student.primarySubject)
  const [dailyGoal, setDailyGoal] = useState(state.student.dailyGoalMinutes)
  const [confirmReset, setConfirmReset] = useState(false)

  const handleSaveProfile = (e) => {
    e.preventDefault()
    const trimmed = name.trim() || 'Alex Morgan'
    const initials = trimmed
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    updateStudent({
      name: trimmed,
      email: email.trim() || 'alex.morgan@learnloop.edu',
      primarySubject: subject,
      dailyGoalMinutes: Number(dailyGoal) || 25,
      avatarInitials: initials,
    })
    pushToast({
      type: 'success',
      title: 'Profile saved',
      message: 'Your study profile & daily goal have been updated.',
    })
  }

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'learnloop-memory-export.json'
    a.click()
    URL.revokeObjectURL(url)
    pushToast({
      type: 'memory',
      title: 'Memory exported',
      message: 'Downloaded your learning memory graph as JSON.',
    })
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Student Profile */}
      <section className="card-surface p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Student Profile</h3>
              <p className="text-xs text-slate-500">Identity and primary learning goal</p>
            </div>
          </div>
          <Badge variant="lavender">Member since {state.student.joinedDate}</Badge>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45] focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45] focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Primary Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45] focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
            >
              <option value="Python Programming">Python Programming</option>
              <option value="Data Structures & Logic">Data Structures & Logic</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Daily Study Goal: <span className="text-[#5368E7] font-bold">{dailyGoal} minutes</span>
            </label>
            <input
              type="range"
              min={10}
              max={120}
              step={5}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full accent-[#5368E7] mt-2"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
              <span>10m</span>
              <span>25m (recommended)</span>
              <span>120m</span>
            </div>
          </div>

          <div className="sm:col-span-2 flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Save className="w-4 h-4" />
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* Learning Preferences */}
      <section className="card-surface p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#111C45]">Learning Preferences</h3>
            <p className="text-xs text-slate-500">Directly read by the AI Tutor memory engine</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Preferred Explanation Style
            </label>
            <select
              value={state.preferences.explanationStyle}
              onChange={(e) => {
                updatePreferences({ explanationStyle: e.target.value })
                pushToast({ type: 'memory', title: 'Preference updated', message: `Style set to "${e.target.value}".` })
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45]"
            >
              <option>Simple explanations</option>
              <option>Visual analogies</option>
              <option>Deep theoretical</option>
              <option>Code-first walkthroughs</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Example Style
            </label>
            <select
              value={state.preferences.examplePreference}
              onChange={(e) => updatePreferences({ examplePreference: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45]"
            >
              <option>Step-by-step examples</option>
              <option>Real-world analogies</option>
              <option>Compact code snippets</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Preferred Study Session Duration
            </label>
            <select
              value={state.preferences.preferredDurationMinutes}
              onChange={(e) => updatePreferences({ preferredDurationMinutes: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45]"
            >
              <option value={15}>15 minutes (Quick sprint)</option>
              <option value={25}>25 minutes (Pomodoro)</option>
              <option value={45}>45 minutes (Deep focus)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Learning Speed
            </label>
            <select
              value={state.preferences.learningSpeed}
              onChange={(e) => updatePreferences({ learningSpeed: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45]"
            >
              <option>Steady & visual</option>
              <option>Fast-paced</option>
              <option>Extra practice & gentle pacing</option>
            </select>
          </div>
        </div>
      </section>

      {/* Memory Settings & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card-surface p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Long-Term Memory Settings</h3>
              <p className="text-xs text-slate-500">Control how LearnLoop remembers sessions</p>
            </div>
          </div>

          <ToggleRow
            label="Enable Long-Term Memory"
            description="Retrieve past mistakes & mastery before starting any tutoring session."
            checked={state.preferences.memoryEnabled}
            onChange={(v) => {
              updatePreferences({ memoryEnabled: v })
              pushToast({
                type: 'memory',
                title: v ? 'Long-term memory enabled' : 'Long-term memory paused',
                message: v
                  ? 'Tutor will now personalize from your history.'
                  : 'Tutor switched to generic stateless mode.',
              })
            }}
          />
          <ToggleRow
            label="Auto-Update Memory After Practice"
            description="Automatically log scores, new mistakes & mastery changes post-quiz."
            checked={state.preferences.autoUpdateMemory}
            onChange={(v) => updatePreferences({ autoUpdateMemory: v })}
          />
          <ToggleRow
            label="Show Retrieved Memory Banner"
            description="Display the numbered retrieved memories strip inside AI Tutor."
            checked={state.preferences.showRetrievedStrip}
            onChange={(v) => updatePreferences({ showRetrievedStrip: v })}
          />
        </section>

        <section className="card-surface p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111C45]">Notification Preferences</h3>
              <p className="text-xs text-slate-500">Demo reminders (UI preferences only)</p>
            </div>
          </div>

          <ToggleRow
            label="Daily Study Reminders"
            description="Nudge me if my 25-minute goal isn’t finished."
            checked={state.preferences.notifications.dailyReminder}
            onChange={(v) =>
              updatePreferences({ notifications: { dailyReminder: v } })
            }
          />
          <ToggleRow
            label="Weak Topic Alerts"
            description="Highlight repeated mistake patterns on Dashboard."
            checked={state.preferences.notifications.weakTopicAlerts}
            onChange={(v) =>
              updatePreferences({ notifications: { weakTopicAlerts: v } })
            }
          />
          <ToggleRow
            label="Weekly Progress Summary"
            description="Compile weekly accuracy trends and milestones."
            checked={state.preferences.notifications.weeklySummary}
            onChange={(v) =>
              updatePreferences({ notifications: { weeklySummary: v } })
            }
          />
        </section>
      </div>

      {/* Data Controls & Security Note */}
      <section className="card-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-[#111C45]">Demo Persistence & Data Controls</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            No API keys are stored in the frontend. All demo state lives safely in browser{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">localStorage</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F0FF] hover:bg-[#E3DEFF] text-[#5368E7] text-xs font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Memory JSON
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetDemoData()
                  setName('Alex Morgan')
                  setEmail('alex.morgan@learnloop.edu')
                  setDailyGoal(25)
                  setConfirmReset(false)
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
