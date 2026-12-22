import React from 'react'

export function StatCard({ title, value, subtitle, icon: Icon, trend, accent = 'royal', onClick }) {
  const accentStyles = {
    royal: 'bg-[#F2F0FF] text-[#5368E7]',
    navy: 'bg-[#111C45] text-white',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
  }

  return (
    <div
      onClick={onClick}
      className={`card-surface p-5 flex flex-col justify-between gap-3 ${
        onClick ? 'card-surface-hover cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="text-2xl sm:text-[26px] font-bold text-[#111C45] mt-1 tracking-tight">{value}</p>
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accentStyles[accent] || accentStyles.royal}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 truncate">{subtitle}</span>
        {trend && (
          <span
            className={`font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
              trend.positive
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {trend.label}
          </span>
        )}
      </div>
    </div>
  )
}
