import React from 'react'
import {
  History,
  Database,
  SearchCheck,
  Sparkles,
  RefreshCw,
  ArrowRight,
  ChevronRight,
} from 'lucide-react'

const WORKFLOW_STEPS = [
  {
    id: 'previous',
    step: '01',
    title: 'Previous Session',
    subtitle: 'Captures student answers, quiz accuracy & hesitation points.',
    icon: History,
    accent: 'from-[#111C45] to-[#263878]',
    light: 'bg-slate-50 text-[#111C45] border-slate-200',
  },
  {
    id: 'storage',
    step: '02',
    title: 'Memory Storage',
    subtitle: 'Persists mistakes, weak concepts & preferences in long-term store.',
    icon: Database,
    accent: 'from-[#3D52D5] to-[#5368E7]',
    light: 'bg-[#F2F0FF] text-[#5368E7] border-[#E3DEFF]',
  },
  {
    id: 'retrieval',
    step: '03',
    title: 'Memory Retrieval',
    subtitle: 'Fetches relevant past struggles when a new topic opens.',
    icon: SearchCheck,
    accent: 'from-[#5368E7] to-[#7484F5]',
    light: 'bg-indigo-50 text-[#5368E7] border-indigo-200',
  },
  {
    id: 'tutoring',
    step: '04',
    title: 'Personalised Tutoring',
    subtitle: 'Adapts tone, examples & questions to fix recurring errors.',
    icon: Sparkles,
    accent: 'from-[#6366F1] to-[#8B5CF6]',
    light: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'update',
    step: '05',
    title: 'Memory Update',
    subtitle: 'Re-scores accuracy, logs new mistakes & closes the loop.',
    icon: RefreshCw,
    accent: 'from-emerald-500 to-teal-500',
    light: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
]

export function MemoryWorkflow({ activeStage = null, onSelectStage, compact = false }) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 md:gap-2 relative items-stretch">
        {WORKFLOW_STEPS.map((stage, idx) => {
          const Icon = stage.icon
          const isSelected = activeStage === stage.id

          return (
            <div key={stage.id} className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => onSelectStage?.(stage.id)}
                className={`flex-1 text-left rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#F2F0FF] border-[#5368E7] ring-2 ring-[#5368E7]/20 shadow-md'
                    : 'bg-white border-slate-200/80 hover:border-[#5368E7]/50 hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stage.accent} text-white flex items-center justify-center shadow-sm`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-400 font-mono">
                      STEP {stage.step}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#111C45] leading-snug">
                    {stage.title}
                  </h4>
                  {!compact && (
                    <p className="text-[11.5px] text-slate-500 mt-1.5 leading-relaxed">
                      {stage.subtitle}
                    </p>
                  )}
                </div>
                {onSelectStage && (
                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#5368E7]">
                    <span>{isSelected ? 'Viewing stage' : 'Inspect'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </button>

              {idx < WORKFLOW_STEPS.length - 1 && (
                <div className="hidden md:flex items-center justify-center shrink-0 text-[#5368E7]/60">
                  <ArrowRight className="w-4 h-4" />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
