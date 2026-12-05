export const minimumTime = 120_000

export function dayKey(value) {
  const date = new Date(value)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
}
export function dayStarting(daysAgo, now) {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  return date.getTime()
}

export function summarize(records) {
  return records.reduce((sum, row) => ({
    valid: sum.valid + row.valid, near: sum.near + row.near, events: sum.events + row.events,
  }), { valid: 0, near: 0, events: 0 })
}
export const percentage = (sum) => sum.valid ? sum.near / sum.valid * 100 : 0

export function compareDays(today, yesterday) {
  const usable = new Set(today.map(({ id }) => id).filter((id) => yesterday.some((row) => row.id === id)))
  const first = summarize(today.filter(({ id }) => usable.has(id)))
  const second = summarize(yesterday.filter(({ id }) => usable.has(id)))
  return first.valid >= minimumTime && second.valid >= minimumTime
    ? Math.round(percentage(first) - percentage(second)) : null
}

export function bestHours(records) {
  const buckets = new Map()
  for (const row of records) {
    const hour = new Date(row.at).getHours()
    if (!buckets.has(hour)) buckets.set(hour, [])
    buckets.get(hour).push(row)
  }
  return [...buckets.entries()].map(([hour, rows]) => ({ hour, ...summarize(rows) }))
    .filter((row) => row.valid >= minimumTime)
    .sort((a, b) => percentage(b) - percentage(a) || b.valid - a.valid)
}
