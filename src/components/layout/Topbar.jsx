import React from 'react'
import { Brain, Flame, Menu, Sparkles } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { Badge } from '../common/Badge'

const PAGE_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Your adaptive learning snapshot powered by long-term memory',
  },
  materials: {
    title: 'Study Materials',
    subtitle: 'Upload PDF, DOCX & PPTX notes, extract chapters & generate grounded questions',
  },
  assessments: {
    title: 'Practice & Assessments',
    subtitle: 'Interactive quizzes, AI-assisted evaluation & assessment history',
  },
  tutor: {
    title: 'AI Study Tutor',
    subtitle: 'Personalized explanations & practice adapted from your past sessions',
  },
  memory: {
    title: 'My Learning Memory',
    subtitle: 'Inspect stored history, repeated mistakes, retrieval & live updates',
  },
  'weak-topics': {
    title: 'Weak Topic Analysis',
    subtitle: 'Pinpoint concept gaps, mastery tiers & revision priorities',
  },
  recommendations: {
    title: 'Study Recommendations',
    subtitle: 'AI-sequenced revision roadmap & interactive daily study planner',
  },
  progress: {
    title: 'Progress Tracking',
    subtitle: 'Weekly & monthly growth, quiz trends, milestones & achievements',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Profile, learning preferences, memory controls & demo data',
  },
}

export function Topbar() {
  const { activePage, setMobileMenuOpen, navigate, state, openTutorForTopic, tutorBackendStatus } = useApp()
  const meta = PAGE_META[activePage] || PAGE_META.dashboard

  return (
    <header className="sticky top-0 z-20 bg-[#F6F7FB]/85 backdrop-blur-md border-b border-slate-200/70">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-[#111C45] hover:bg-slate-50 shadow-sm"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#111C45] tracking-tight truncate">
              {meta.title}
            </h1>
            <p className="hidden sm:block text-xs text-slate-500 truncate mt-0.5">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Memory Status Pill */}
          <button
            type="button"
            onClick={() => navigate('memory')}
            className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F2F0FF] hover:bg-[#E7E3FF] border border-[#DDD7FF] text-xs font-semibold text-[#5368E7] transition-colors"
          >
            <Brain className="w-3.5 h-3.5" />
            <span>
              {state.preferences.memoryEnabled ? 'Long-Term Memory: ON' : 'Memory: Paused'}
            </span>
          </button>

          {/* Streak Pill */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-700">
            <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <span>{state.student.streakDays}d Streak</span>
          </div>

          {/* Quick Tutor CTA */}
          {activePage !== 'tutor' && (
            <button
              type="button"
              onClick={() => openTutorForTopic('Arrays')}
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI Tutor</span>
            </button>
          )}

          {/* Profile */}
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="flex items-center gap-2.5 pl-1 pr-2.5 py-1 rounded-full bg-white border border-slate-200/80 hover:border-[#5368E7]/40 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#111C45] to-[#5368E7] text-white text-xs font-bold flex items-center justify-center">
              {state.student.avatarInitials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-[#111C45]">{state.student.name}</p>
              <p className="text-[10px] text-slate-500">{state.student.primarySubject}</p>
            </div>
          </button>
        </div>
      </div>

      {/* Live AI Mode notice strip on AI pages */}
      {(activePage === 'tutor' || activePage === 'materials' || activePage === 'assessments') && (
        <div className="bg-[#F2F0FF]/90 border-t border-[#E3DEFF] px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-2 text-[11px] text-[#111C45]">
          {activePage === 'tutor' && tutorBackendStatus?.mode === 'real' ? (
            <>
              <Badge variant="strong" dot>
                Real Gemini AI Mode
              </Badge>
              <span className="truncate">
                Connected to FastAPI + {tutorBackendStatus.model || 'Gemini'} with server-side API key and long-term memory retrieval.
              </span>
            </>
          ) : (
            <>
              <Badge variant="simulated" dot>
                Simulated AI Mode
              </Badge>
              <span className="truncate">
                {activePage === 'materials'
                  ? 'PDF/DOCX/PPTX extraction runs locally in-browser; question generation uses grounded simulated AI (FastAPI + LLM ready).'
                  : activePage === 'assessments'
                  ? 'Objective questions are auto-graded; short-answer & descriptive responses use simulated AI rubric scoring.'
                  : 'FastAPI Gemini backend not connected — using local simulated tutor. Start FastAPI with backend/.env for Real AI Mode.'}
              </span>
            </>
          )}
        </div>
      )}
    </header>
  )
}
