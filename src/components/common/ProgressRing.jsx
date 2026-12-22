import React from 'react'

export function ProgressRing({
  value = 0,
  size = 96,
  strokeWidth = 9,
  color = '#5368E7',
  trackColor = '#E8EAF4',
  label,
  sublabel,
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="font-bold text-[#111C45]" style={{ fontSize: size >= 90 ? '1.25rem' : '0.9rem' }}>
          {label !== undefined ? label : `${clamped}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mt-0.5">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  )
}
