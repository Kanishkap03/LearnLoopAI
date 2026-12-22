import React from 'react'
import { ArrowRight, Brain, CheckCircle2, TrendingUp, AlertCircle, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { Badge } from '../common/Badge'

export function MemoryDiffModal() {
  const { memoryDiff, setMemoryDiff, navigate } = useApp()

  if (!memoryDiff) return null

  const isImproved = memoryDiff.accuracyDelta >= 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111C45]/55 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#111C45] via-[#1B2D6E] to-[#5368E7] px-6 py-5 text-white relative">
          <button
            type="button"
            onClick={() => setMemoryDiff(null)}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Close memory update dialog"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold mb-2">
            <Brain className="w-3.5 h-3.5 text-emerald-300" />
            <span>Automatic Memory Update Complete</span>
          </div>
          <h3 className="text-xl font-bold">Long-Term Memory Updated</h3>
          <p className="text-xs text-indigo-100/85 mt-1">
            {memoryDiff.topic} • {memoryDiff.correct}/{memoryDiff.total} correct ({memoryDiff.sessionScore}%)
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Before / After Accuracy */}
          <div className="rounded-2xl bg-[#F2F0FF] border border-[#E3DEFF] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5368E7] mb-3">
              Topic Mastery Transition
            </p>
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 bg-white rounded-xl p-3 text-center border border-slate-100">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">Before</p>
                <p className="text-2xl font-bold text-slate-700 mt-0.5">{memoryDiff.accuracyBefore}%</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{memoryDiff.understandingBefore}</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#5368E7] text-white flex items-center justify-center shrink-0 shadow-sm">
                <ArrowRight className="w-4 h-4" />
              </div>
              <div className="flex-1 bg-white rounded-xl p-3 text-center border border-[#5368E7]/30 shadow-sm">
                <p className="text-[10px] font-semibold text-[#5368E7] uppercase">After</p>
                <p className="text-2xl font-bold text-[#111C45] mt-0.5">{memoryDiff.accuracyAfter}%</p>
                <p className="text-[11px] font-medium text-emerald-600 mt-0.5">
                  {memoryDiff.understandingAfter}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-center">
              <Badge variant={isImproved ? 'strong' : 'warn'}>
                <TrendingUp className="w-3 h-3" />
                {isImproved ? `+${memoryDiff.accuracyDelta}%` : `${memoryDiff.accuracyDelta}%`} mastery change saved
              </Badge>
            </div>
          </div>

          {/* Recorded mistakes / wins */}
          <div>
            <p className="text-xs font-semibold text-[#111C45] mb-2">
              What LearnLoop AI stored for your next session:
            </p>
            {memoryDiff.mistakesCaptured.length > 0 ? (
              <ul className="space-y-2">
                {memoryDiff.mistakesCaptured.map((m, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-xs bg-red-50 border border-red-100 text-red-800 rounded-xl p-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span>Recorded mistake pattern: <strong>{m}</strong></span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-2.5 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Perfect recall! Previously weak concepts were reinforced with zero errors.</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setMemoryDiff(null)
                navigate('memory')
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#F2F0FF] hover:bg-[#E3DEFF] text-[#5368E7] text-sm font-semibold transition-colors"
            >
              Inspect Memory Vault
            </button>
            <button
              type="button"
              onClick={() => setMemoryDiff(null)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Continue Learning
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
