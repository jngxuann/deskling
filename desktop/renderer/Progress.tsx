import { useState } from 'react'
import { Clock3, Trash2 } from 'lucide-react'
import { desk, reminderNames } from './bridge'
import type { Kind, Snapshot } from './bridge'
import { bestHours, compareDays, dayKey, dayStarting, minimumTime, percentage, summarize } from './progressMetrics.mjs'

const formatDay = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const formatHour = new Intl.DateTimeFormat(undefined, { hour: 'numeric' })
const minutes = (ms: number) => (ms / 60_000).toFixed(1)

export function Progress({ state }: { state: Snapshot }) {
  const [range, setRange] = useState(1)
  const [confirm, setConfirm] = useState(false)
  const now = Date.now()
  const first = dayStarting(range - 1, now)
  const records = state.posture.filter((row) => row.at >= first)
  const breaks = state.breaks.filter((row) => row.at >= first)
  const total = summarize(records)
  const hours = bestHours(records)
  const days = Array.from({ length: range }, (_, index) => dayStarting(range - 1 - index, now))
  return <>
    <div className="desk-page-heading">
      <div><h1>Progress</h1><p>Posture changes are relative to your own calibrated position.</p></div>
      <div className="desk-segment" aria-label="Date range">
        <button aria-pressed={range === 1} onClick={() => setRange(1)}>Today</button>
        <button aria-pressed={range === 7} onClick={() => setRange(7)}>Last 7 days</button>
      </div>
    </div>
    {!records.length && !breaks.length && <div className="desk-empty">
      <Clock3 aria-hidden="true" /><h2>No data for this period</h2>
      <p>Calibrate posture tracking or complete a reminder to start seeing progress.</p>
    </div>}
    {records.length > 0 && <>
      <section className="desk-card">
        <h2>Posture</h2>
        <div className="desk-stats">
          <div><strong>{total.valid >= minimumTime ? Math.round(percentage(total)) + '%' : 'Sparse'}</strong><span>Near baseline</span></div>
          <div><strong>{minutes(total.valid)} min</strong><span>Valid tracking</span></div>
          <div><strong>{total.events}</strong><span>Sustained leaning events</span></div>
        </div>
        {total.valid < minimumTime && <p>At least two valid minutes are needed to show a percentage.</p>}
        <h3>Daily trend</h3>
        {days.map((at, index) => {
          const rows = records.filter((row) => dayKey(row.at) === dayKey(at))
          const previous = index > 0 ? days[index - 1] : dayStarting(range, now)
          const comparable = compareDays(rows, state.posture.filter((row) => dayKey(row.at) === dayKey(previous)))
          const daily = summarize(rows)
          return <div key={at} className="desk-chart-row">
            <span>{formatDay.format(at)}</span>
            {daily.valid >= minimumTime
              ? <><progress value={percentage(daily)} max={100} aria-label="Daily time near baseline" /><strong>{Math.round(percentage(daily))}%</strong>
                <small>{comparable === null ? 'No comparable prior day' : `${comparable > 0 ? '+' : ''}${comparable} pts`}</small></>
              : <small>{daily.valid ? `Sparse · ${minutes(daily.valid)} min` : 'No tracking'}</small>}
          </div>
        })}
      </section>
      <section className="desk-card">
        <h2>Best time of day</h2>
        {hours.length ? <ol className="desk-hours">{hours.slice(0, 5).map((row) => {
          const at = new Date(now)
          at.setHours(row.hour, 0, 0, 0)
          return <li key={row.hour}><strong>{formatHour.format(at)}</strong><span>{Math.round(percentage(row))}% near baseline</span><small>{minutes(row.valid)} valid min</small></li>
        })}</ol> : <p>Hourly results appear once a time bucket has two valid minutes.</p>}
      </section>
    </>}
    {breaks.length > 0 && <section className="desk-card">
      <h2>Breaks</h2>
      <div className="desk-break-results">
        {(['water', 'eye', 'movement'] as Kind[]).map((kind) => {
          const rows = breaks.filter((row) => row.kind === kind)
          const completed = rows.filter((row) => row.status === 'completed')
          return <article key={kind}>
            <h3>{reminderNames[kind]}</h3>
            <p>{completed.length} completed · {rows.filter((row) => row.status === 'skipped').length} skipped · {rows.filter((row) => row.status === 'pending').length} pending</p>
            {kind === 'water' && <small>{completed.filter((row) => row.method === 'camera').length} camera-assisted · {completed.filter((row) => row.method === 'self').length} self-reported</small>}
            {kind === 'eye' && <small>{completed.filter((row) => row.method === 'camera').length} checked · {minutes(completed.filter((row) => row.method === 'camera').reduce((sum, row) => sum + (row.duration ?? 0), 0))} min estimated looking away · {completed.filter((row) => row.method === 'timed').length} timed without camera</small>}
            {kind === 'movement' && <small>{completed.length} self-reported</small>}
          </article>
        })}
      </div>
    </section>}
    {(state.breaks.length > 0 || state.posture.length > 0) && <section className="desk-clear">
      {confirm ? <>
        <p>Clear recorded progress? Current reminders will stay pending.</p>
        <button className="button primary" onClick={() => { void desk.action({ type: 'clear' }); setConfirm(false) }}>Clear history</button>
        <button className="button secondary" onClick={() => setConfirm(false)}>Cancel</button>
      </> : <button className="button secondary" onClick={() => setConfirm(true)}><Trash2 size={16} /> Clear history</button>}
    </section>}
  </>
}
