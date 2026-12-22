/**
 * LearnLoop AI — Centralized Date & Time Utilities
 *
 * Uses dynamic JavaScript Date objects, ISO 8601 strings for storage/API,
 * and consistent Asia/Kolkata (IST) display formatting across all pages.
 * Historical pre-formatted strings are preserved as-is if unparseable.
 */

export const APP_TIMEZONE = 'Asia/Kolkata'
export const APP_LOCALE = 'en-IN'

export function nowISO() {
  return new Date().toISOString()
}

function toValidDate(input) {
  if (!input) return null
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input
  }
  const parsed = new Date(input)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDate(input, options = {}) {
  const date = toValidDate(input)
  if (!date) return typeof input === 'string' ? input : ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: options.timeZone || APP_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function formatTime(input, options = {}) {
  const date = toValidDate(input)
  if (!date) return typeof input === 'string' ? input : ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: options.timeZone || APP_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

export function formatDateTime(input, options = {}) {
  const date = toValidDate(input)
  if (!date) return typeof input === 'string' ? input : ''
  return `${formatDate(date, options)} • ${formatTime(date, options)}`
}

export function formatLiveClock(date = new Date(), timeZone = APP_TIMEZONE) {
  const safe = toValidDate(date) || new Date()
  const weekdayDate = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(safe)
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(safe)
  const tzLabel = timeZone === 'Asia/Kolkata' ? 'IST' : timeZone
  return `${weekdayDate} • ${clock} ${tzLabel}`
}

export function getISODateKey(date = new Date(), timeZone = APP_TIMEZONE) {
  const safe = toValidDate(date) || new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(safe)
  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const d = parts.find((p) => p.type === 'day')?.value
  return `${y}-${m}-${d}`
}

export function getWeekdayShort(date = new Date(), timeZone = APP_TIMEZONE) {
  const safe = toValidDate(date) || new Date()
  return new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(safe)
}

/**
 * Maps an array of up to 7 activity points onto the real rolling 7-day calendar
 * ending on `referenceDate` in Asia/Kolkata, preserving existing historical metrics.
 */
export function buildRolling7DayActivity(existingActivity = [], referenceDate = new Date(), timeZone = APP_TIMEZONE) {
  const today = toValidDate(referenceDate) || new Date()
  const byDateKey = new Map()
  existingActivity.forEach((item) => {
    if (item?.dateISO) byDateKey.set(item.dateISO, item)
  })

  const days = []
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today.getTime() - offset * 24 * 60 * 60 * 1000)
    const dateISO = getISODateKey(d, timeZone)
    const dayShort = getWeekdayShort(d, timeZone)
    const shortDate = new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
    }).format(d)

    // Preserve matched date entry first, otherwise reuse positional metric from demo seed
    const fallbackIdx = 6 - offset
    const existing = byDateKey.get(dateISO) || (!existingActivity[fallbackIdx]?.dateISO ? existingActivity[fallbackIdx] : null)

    days.push({
      dateISO,
      day: `${dayShort} ${shortDate.split(' ')[1]}`,
      dayShort,
      fullDate: formatDate(d, { timeZone }),
      minutes: existing?.minutes ?? 0,
      score: existing?.score ?? 0,
      sessions: existing?.sessions ?? 0,
      isToday: offset === 0,
    })
  }
  return days
}

/**
 * Adds study minutes/score to today's actual calendar bucket (instead of hardcoded Sunday).
 */
export function addMinutesToTodayActivity(
  existingActivity = [],
  durationMinutes = 0,
  sessionScore = 0,
  referenceDate = new Date(),
  timeZone = APP_TIMEZONE
) {
  const rolling = buildRolling7DayActivity(existingActivity, referenceDate, timeZone)
  const todayKey = getISODateKey(referenceDate, timeZone)
  return rolling.map((entry) =>
    entry.dateISO === todayKey
      ? {
          ...entry,
          minutes: entry.minutes + durationMinutes,
          score: sessionScore,
          sessions: entry.sessions + 1,
        }
      : entry
  )
}
