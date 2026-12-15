import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { differenceInCalendarDays, format, parseISO, addDays } from 'date-fns'
import { de } from 'date-fns/locale'
import { addLog, deleteLog, iso, weekStartOf } from '../data/lifeRepo'
import { useDayLogs, vibrate } from '../hooks'
import { allTrainings, doneSets, nutritionOn, supplementPlan, topSet, weightRows } from '../vault/fitnessData'
import type { WidgetProps } from './KindWidgets'

function fmt(n: number | null | undefined, d = 0) {
  return n == null ? '–' : n.toLocaleString('de-DE', { maximumFractionDigits: d })
}

function NoData({ what }: { what: string }) {
  return <p className="muted small">Noch keine {what} aus der Fitness-App. Sie kommen über den Obsidian-Sync (Einstellungen → Synchronisierung).</p>
}

function MacroBar({ label, value, goal, unit }: { label: string; value: number | null; goal: number | null; unit: string }) {
  const pct = goal ? Math.min(100, ((value ?? 0) / goal) * 100) : 0
  const over = goal != null && value != null && value > goal * 1.1
  return (
    <div className="macro">
      <div className="row between small"><span>{label}</span><span className="muted">{fmt(value)} / {fmt(goal)} {unit}</span></div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%`, background: over ? 'var(--color-warning)' : undefined }} /></div>
    </div>
  )
}

export function NutritionWidget({ date }: WidgetProps) {
  const day = useLiveQuery(() => nutritionOn(date), [date])
  const [open, setOpen] = useState(false)
  if (day === undefined) return null
  if (!day) return <NoData what="Ernährungsdaten für diesen Tag" />
  const diff = day.kcal != null && day.goalKcal != null ? day.kcal - day.goalKcal : null
  const pct = day.goalKcal ? Math.min(1, (day.kcal ?? 0) / day.goalKcal) : 0
  return (
    <div>
      <div className="row" style={{ gap: 16 }}>
        <div className="timer-ring" style={{ ['--p' as string]: `${pct * 360}deg` }}>
          <span style={{ fontSize: 18, textAlign: 'center' }}>{fmt(day.kcal)}<br /><small className="muted" style={{ fontSize: 11 }}>kcal</small></span>
        </div>
        <div className="grow stack" style={{ gap: 8 }}>
          <div className="small">Ziel {fmt(day.goalKcal)} kcal {diff != null && <span className={`pill ${Math.abs(diff) <= (day.goalKcal ?? 0) * 0.1 ? 'done' : 'soft'}`}>{diff > 0 ? '+' : ''}{fmt(diff)}</span>}</div>
          <MacroBar label="Protein" value={day.protein} goal={day.goalProtein} unit="g" />
          <MacroBar label="Kohlenhydrate" value={day.carbs} goal={day.goalCarbs} unit="g" />
          <MacroBar label="Fett" value={day.fat} goal={day.goalFat} unit="g" />
        </div>
      </div>
      <button type="button" className="done-toggle" onClick={() => setOpen((o) => !o)}>{open ? '⌄' : '›'} Mahlzeiten ({day.meals.length})</button>
      {open && day.meals.map((m) => (
        <div key={m.name} className="meal">
          <div className="row between small"><strong>{m.name}</strong><span className="muted">{fmt(m.items.reduce((s, i) => s + (i.kcal ?? 0), 0))} kcal</span></div>
          {m.items.map((i, n) => (
            <div key={n} className="row between small muted"><span>{i.name} · {fmt(i.grams)} g</span><span>{fmt(i.kcal)} kcal</span></div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function TrainingWidget({ date }: WidgetProps) {
  const trainings = useLiveQuery(() => allTrainings(), [])
  const [open, setOpen] = useState(false)
  if (!trainings) return null
  if (trainings.length === 0) return <NoData what="Trainings" />
  const today = trainings.find((t) => t.date === date)
  const before = trainings.filter((t) => t.date < date)
  const last = today ?? before.at(-1)
  const week = weekStartOf(date)
  const thisWeek = trainings.filter((t) => t.date >= week && t.date <= iso(addDays(parseISO(week), 6))).length
  if (!last) return <NoData what="Trainings vor diesem Tag" />
  const prevSame = (name: string) => [...trainings].reverse().find((t) => t.date < last.date && t.exercises.some((e) => e.name === name))
  return (
    <div>
      <div className="row wrap" style={{ gap: 8, marginBottom: 10 }}>
        <span className="pill accent">{today ? 'Heute' : `Zuletzt ${format(parseISO(last.date), 'EEE d. MMM', { locale: de })}`}</span>
        {last.plan && <span className="pill soft">{last.plan}</span>}
        <span className="pill">{thisWeek}× diese Woche</span>
        {!today && <span className="muted small">vor {differenceInCalendarDays(parseISO(date), parseISO(last.date))} Tagen</span>}
      </div>
      <div className="small">{last.exercises.length} Übungen · {doneSets(last)} Sätze erledigt</div>
      <button type="button" className="done-toggle" onClick={() => setOpen((o) => !o)}>{open ? '⌄' : '›'} Übungen im Vergleich</button>
      {open && last.exercises.map((e) => {
        const top = topSet(e)
        const prevT = prevSame(e.name)
        const prevTop = prevT ? topSet(prevT.exercises.find((x) => x.name === e.name)!) : null
        const delta = top && prevTop ? (top.kg ?? 0) - (prevTop.kg ?? 0) || (top.reps ?? 0) - (prevTop.reps ?? 0) : null
        return (
          <div key={e.name} className="meal">
            <div className="row between small">
              <strong>{e.name}</strong>
              {delta != null && <span className={`pill ${delta > 0 ? 'done' : delta < 0 ? 'over' : ''}`}>{delta > 0 ? '▲' : delta < 0 ? '▼' : '＝'}</span>}
            </div>
            <div className="muted small">
              {e.sets.map((s) => `${s.done ? '' : '○ '}${fmt(s.reps)}×${fmt(s.kg, 1)}`).join(' · ')}
              {e.technique != null && ` · Technik ${e.technique}/5`}
            </div>
            {prevTop && <div className="muted small">Davor ({format(parseISO(prevT!.date), 'd.M.')}): {fmt(prevTop.reps)}×{fmt(prevTop.kg, 1)} kg</div>}
          </div>
        )
      })}
    </div>
  )
}

export function WeightWidget({ date }: WidgetProps) {
  const rows = useLiveQuery(() => weightRows(), [])
  if (!rows) return null
  const withWeight = rows.filter((r) => r.weight != null && r.date <= date)
  if (withWeight.length === 0) return <NoData what="Gewichtsdaten" />
  const last = withWeight.at(-1)!
  const weekAgo = [...withWeight].reverse().find((r) => r.date <= iso(addDays(parseISO(last.date), -7)))
  const monthAgo = [...withWeight].reverse().find((r) => r.date <= iso(addDays(parseISO(last.date), -30)))
  const avg7 = withWeight.filter((r) => r.date > iso(addDays(parseISO(last.date), -7))).map((r) => r.weight!)
  const recent = withWeight.slice(-30)
  const min = Math.min(...recent.map((r) => r.weight!))
  const max = Math.max(...recent.map((r) => r.weight!))
  const pts = recent.map((r, i) => `${(i / Math.max(1, recent.length - 1)) * 100},${40 - ((r.weight! - min) / Math.max(0.1, max - min)) * 36 - 2}`).join(' ')
  const d = (a?: { weight: number | null }) => (a?.weight != null ? last.weight! - a.weight : null)
  return (
    <div>
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <span className="big-number">{fmt(last.weight, 1)}</span><span className="muted">kg</span>
        {last.bodyFat != null && <span className="pill soft">KFA {fmt(last.bodyFat, 1)} %</span>}
      </div>
      <div className="muted small">Stand {format(parseISO(last.date), 'd. MMMM', { locale: de })} · Ø 7 Tage {fmt(avg7.reduce((a, b) => a + b, 0) / avg7.length, 1)} kg</div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="weight-line"><polyline points={pts} fill="none" stroke="url(#gauge-grad)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /><defs><linearGradient id="gauge-grad"><stop offset="0" stopColor="var(--color-primary-2)" /><stop offset="1" stopColor="var(--color-primary)" /></linearGradient></defs></svg>
      <div className="row wrap" style={{ gap: 8 }}>
        {d(weekAgo) != null && <span className="pill">7 T: {d(weekAgo)! > 0 ? '+' : ''}{fmt(d(weekAgo), 1)} kg</span>}
        {d(monthAgo) != null && <span className="pill">30 T: {d(monthAgo)! > 0 ? '+' : ''}{fmt(d(monthAgo), 1)} kg</span>}
        {last.waist != null && <span className="pill">Bauch {fmt(last.waist, 1)} cm</span>}
      </div>
    </div>
  )
}

export function FitnessSupplementsWidget({ def, date }: WidgetProps) {
  const plan = useLiveQuery(() => supplementPlan(), []) ?? []
  const logs = useDayLogs(def.id, date)
  if (plan.length === 0) return <NoData what="Supplement-Pläne" />
  const order = ['Morgens', 'Mittags', 'Vor dem Training', 'Nach dem Training', 'Abends', 'Vor dem Schlafen']
  const groups = [...new Set(plan.map((p) => p.time || 'Sonstige'))].sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99)
  const key = (p: (typeof plan)[number]) => `${p.name}|${p.dose}|${p.time}`
  return (
    <div>
      <div className="muted small" style={{ marginBottom: 6 }}>{logs.length}/{plan.length} genommen</div>
      {groups.map((g) => (
        <div key={g}>
          <div className="small" style={{ fontWeight: 700, marginTop: 8 }}>{g}</div>
          {plan.filter((p) => (p.time || 'Sonstige') === g).map((p) => {
            const taken = logs.find((l) => l.data?.key === key(p))
            return (
              <button key={key(p)} type="button" className={`check-row${taken ? ' checked' : ''}`} onClick={() => {
                vibrate()
                if (taken) void deleteLog(taken.id)
                else void addLog(def.id, date, 1, { key: key(p), name: p.name, time: format(new Date(), 'HH:mm') })
              }}>
                <span className="hc-circle">{taken ? '✓' : ''}</span>
                <span className="grow"><span className="check-title">{p.name}</span> <span className="muted small">{p.dose}</span></span>
                {taken && <span className="muted small">{String(taken.data?.time ?? '')}</span>}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
