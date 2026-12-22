import React from 'react'

export function Badge({ children, variant = 'lavender', className = '', dot = false }) {
  const styles = {
    lavender: 'bg-[#F2F0FF] text-[#5368E7] border-[#E3DEFF]',
    navy: 'bg-[#111C45] text-white border-[#111C45]',
    strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    good: 'bg-indigo-50 text-[#5368E7] border-indigo-200',
    warn: 'bg-amber-50 text-amber-700 border-amber-200',
    weak: 'bg-red-50 text-red-700 border-red-200',
    neutral: 'bg-slate-100 text-slate-600 border-slate-200',
    simulated: 'bg-violet-50 text-violet-700 border-violet-200',
  }

  const dotColors = {
    lavender: 'bg-[#5368E7]',
    navy: 'bg-white',
    strong: 'bg-emerald-500',
    good: 'bg-[#5368E7]',
    warn: 'bg-amber-500',
    weak: 'bg-red-500',
    neutral: 'bg-slate-400',
    simulated: 'bg-violet-500',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        styles[variant] || styles.lavender
      } ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant] || dotColors.lavender}`} />}
      {children}
    </span>
  )
}
