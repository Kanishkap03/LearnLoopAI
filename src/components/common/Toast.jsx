import React from 'react'
import { Brain, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useApp()

  if (!toasts.length) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
          memory: <Brain className="w-5 h-5 text-[#5368E7] shrink-0" />,
          info: <Info className="w-5 h-5 text-sky-500 shrink-0" />,
        }
        const borderMap = {
          success: 'border-emerald-200 bg-white',
          memory: 'border-[#D9D4FF] bg-white',
          info: 'border-slate-200 bg-white',
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-in rounded-xl border shadow-lg p-3.5 flex items-start gap-3 ${
              borderMap[toast.type] || borderMap.info
            }`}
          >
            <div className="mt-0.5">{iconMap[toast.type] || iconMap.info}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#111C45]">{toast.title}</p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
