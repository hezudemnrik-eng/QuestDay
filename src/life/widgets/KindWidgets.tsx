import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import type { ModuleDef } from '../modules/registry'
import { MEDAL_STEPS } from '../modules/registry'
import { lifeDb, type ModuleConfig } from '../data/lifeDb'
import {
  addLog,
  awardMedalsIfNew,
  dayValue,
  deleteLog,
  iso,
  markContacted,
  nextMedal,
  resetStreak,
  saveJournal,
  savePerson,
  saveSupplement,
  setDayValue,
  startStreak,
  streakDays,
  toggleSupplementTaken,
  undoLastLog,
  parseDoctorNote,
  deletePerson,
  deleteSupplement,
} from '../data/lifeRepo'
import { confetti, useDayLogs, useHoldRepeat, useNow, vibrate } from '../hooks'
import Gauge from './Gauge'
import { planKey, supplementPlan } from '../vault/fitnessData'

export interface WidgetProps {
  def: ModuleDef
  config: ModuleConfig
  date: string
}

function fmt(n: number, decimals = 0) {
  return n.toLocaleString('de-DE', { maximumFractionDigits: decimals, minimumFractionDigits: 0 })
}

function goalReached(def: ModuleDef, before: number, after: number, goal: number | null) {
  if (goal == null || def.lowerIsBetter) return
  if (before < goal && after >= goal) {
    vibrate(40)
    confetti()
  }
}

// ——— Zähler ———
export function CounterWidget({ def, config, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const value = dayValue(def, logs) ?? 0
  const step = def.step ?? 1
  const goal = config.goal
  const add = (v: number) => {
    vibrate()
    goalReached(def, value, value + v, goal)
    void addLog(def.id, date, v)
  }
  const plus = useHoldRepeat(() => add(step))
  const minus = useHoldRepeat(() => {
    if (value > 0) void addLog(def.id, date, -Math.min(step, value))
  })
  const pct = goal ? Math.min(100, (value / goal) * 100) : 0
  return (
    <div className="counter">
      <div className="row between">
        <button type="button" className="btn-round" aria-label="Weniger" {...minus}>−</button>
        <div className="counter-center">
          <div className="big-number">{fmt(value, def.decimals ?? 0)}</div>
          <div className="muted small">{def.unit} {date === iso(new Date()) ? 'heute' : ''}</div>
        </div>
        <button type="button" className="btn-round accent" aria-label="Mehr" {...plus}>+</button>
      </div>
      {goal != null && (
        <>
          <div className="progress-track" style={{ marginTop: 14 }}>
            <div className="progress-fill" style={{ width: `${pct}%`, background: def.lowerIsBetter && value > goal ? 'var(--color-danger)' : undefined }} />
          </div>
          <div className="muted small" style={{ marginTop: 6 }}>
            {def.lowerIsBetter ? 'Limit' : 'Ziel'} {fmt(goal, def.decimals ?? 0)} {def.unit} · Halten zum Beschleunigen
          </div>
        </>
      )}
      {(def.quick?.length ?? 0) > 0 && (
        <div className="row wrap" style={{ marginTop: 10 }}>
          {def.quick!.map((q) => (
            <button key={q.label} type="button" className="pill" onClick={() => add(q.value)}>{q.label}</button>
          ))}
          <button type="button" className="pill" onClick={() => void undoLastLog(def.id, date)}>↺ Rückgängig</button>
        </div>
      )}
    </div>
  )
}

// ——— Wasserglas ———
export function GlassWidget({ def, config, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const value = dayValue(def, logs) ?? 0
  const goal = config.goal ?? 6
  const fill = Math.min(1, value / goal)
  const add = (v: number) => {
    vibrate()
    goalReached(def, value, value + v, goal)
    void addLog(def.id, date, v)
  }
  return (
    <div className="row" style={{ alignItems: 'stretch', gap: 16 }}>
      <svg viewBox="0 0 100 130" className="water-glass" aria-hidden="true">
        <defs>
          <clipPath id={`glass-${def.id}`}>
            <path d="M12 8 L88 8 L80 122 Q79 126 74 126 L26 126 Q21 126 20 122 Z" />
          </clipPath>
          <linearGradient id={`water-${def.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--color-primary-2)" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d="M12 8 L88 8 L80 122 Q79 126 74 126 L26 126 Q21 126 20 122 Z" fill="color-mix(in srgb, var(--color-primary) 25%, transparent)" stroke="rgba(255,255,255,.55)" strokeWidth="2" />
        <g clipPath={`url(#glass-${def.id})`}>
          <rect className="water-level" x="0" y={126 - 118 * fill} width="100" height="130" fill={`url(#water-${def.id})`} />
        </g>
        <path d="M22 16 L27 110" stroke="rgba(255,255,255,.5)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="grow">
        <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
          <span className="big-number">{fmt(value)}</span>
          <span className="muted">von {goal} Gläsern</span>
        </div>
        <div className="muted small">{fmt(value * 0.25, 2)} l von {fmt(goal * 0.25, 2)} l</div>
        <div className="glass-dots">
          {Array.from({ length: goal }, (_, i) => <span key={i} className={i < value ? 'on' : ''} />)}
        </div>
        <div className="row wrap" style={{ marginTop: 10 }}>
          {(def.quick ?? [{ label: '+ Glas', value: 1 }]).map((q) => (
            <button key={q.label} type="button" className="pill accent" onClick={() => add(q.value)}>{q.label}</button>
          ))}
          <button type="button" className="pill" onClick={() => void undoLastLog(def.id, date)}>↺ Rückgängig</button>
        </div>
      </div>
    </div>
  )
}

// ——— Schlaf ———
function hoursBetween(from: string, to: string) {
  const [fh, fm] = from.split(':').map(Number)
  const [th, tm] = to.split(':').map(Number)
  let mins = th * 60 + tm - (fh * 60 + fm)
  if (mins <= 0) mins += 24 * 60
  return Math.round((mins / 60) * 10) / 10
}

export function SleepWidget({ def, config, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const last = logs.at(-1)
  const value = last?.value ?? 0
  const goal = config.goal ?? 8
  const [exact, setExact] = useState(false)
  const [from, setFrom] = useState(String(last?.data?.from ?? '23:00'))
  const [to, setTo] = useState(String(last?.data?.to ?? '07:00'))
  const quality = value === 0 ? '–' : value < 5 ? 'schlecht' : value < 6.5 ? 'okay' : value < goal ? 'gut' : 'super'
  const set = (h: number, data?: Record<string, string>) => {
    vibrate()
    void setDayValue(def.id, date, Math.max(0, Math.min(14, Math.round(h * 2) / 2)), data)
  }
  const hours = Math.floor(value)
  const mins = Math.round((value - hours) * 60)
  return (
    <div>
      <Gauge value={value} max={10} label={value ? `${hours}:${String(mins).padStart(2, '0')}` : '–'} unit={value ? 'h' : undefined} />
      <div className="row between">
        <span className="muted small">
          {last?.data?.from ? `${last.data.from} bis ${last.data.to} · ${quality}` : `Ziel: ${goal} h · ${quality}`}
        </span>
        <button type="button" className="link-btn" onClick={() => setExact((v) => !v)}>Genaue Zeiten</button>
      </div>
      {exact ? (
        <div className="row" style={{ marginTop: 8 }}>
          <input className="text-input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Ins Bett" />
          <input className="text-input" type="time" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Aufgestanden" />
          <button type="button" className="btn-accent" onClick={() => set(hoursBetween(from, to), { from, to })}>OK</button>
        </div>
      ) : (
        <div className="row" style={{ marginTop: 8, justifyContent: 'center' }}>
          <button type="button" className="btn-round" onClick={() => set((value || goal) - 0.5)}>−</button>
          <input type="range" min={0} max={12} step={0.5} value={value} onChange={(e) => set(Number(e.target.value))} className="grow" aria-label="Schlafstunden" />
          <button type="button" className="btn-round accent" onClick={() => set((value || goal - 1) + 0.5)}>+</button>
        </div>
      )}
    </div>
  )
}

// ——— Streak ———
export function StreakWidget({ def, config, date }: WidgetProps) {
  const days = streakDays(config.streakStart, date)
  const next = nextMedal(days)
  useEffect(() => {
    if (days > 0) void awardMedalsIfNew(def.id, days, date)
  }, [days, def.id, date])
  if (!config.streakStart) {
    return (
      <div className="stack" style={{ alignItems: 'flex-start' }}>
        <span className="muted">Noch nicht gestartet.</span>
        <button type="button" className="btn-accent" onClick={() => void startStreak(def.id, date)}>Heute starten</button>
      </div>
    )
  }
  return (
    <div>
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <span className="big-number">{days}</span>
        <span className="muted">{days === 1 ? 'Tag' : 'Tage'} am Stück</span>
      </div>
      {next && (
        <>
          <div className="muted small" style={{ margin: '6px 0' }}>Nächste Medaille in {next - days} {next - days === 1 ? 'Tag' : 'Tagen'}</div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${(days / next) * 100}%` }} /></div>
        </>
      )}
      <div className="row wrap" style={{ marginTop: 12, gap: 8 }}>
        {MEDAL_STEPS.slice(0, 6).map((s) => (
          <span key={s} className={`medal${days >= s ? ' earned' : ''}`}>{s}<small>T</small></span>
        ))}
      </div>
      <div className="row between" style={{ marginTop: 10 }}>
        <span className="muted small">Rekord: {Math.max(config.bestStreak ?? 0, days)} Tage</span>
        <button type="button" className="link-btn" onClick={() => { if (confirm('Streak zurücksetzen?')) void resetStreak(def.id, date) }}>Rückfall</button>
      </div>
    </div>
  )
}

// ——— Skala ———
export function ScaleWidget({ def, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const value = logs.at(-1)?.value ?? null
  return (
    <div className="scale-row">
      {(def.scale ?? ['1', '2', '3', '4', '5']).map((label, i) => (
        <button key={i} type="button" className={`scale-btn${value === i + 1 ? ' active pop' : ''}`}
          onClick={() => { vibrate(); void setDayValue(def.id, date, i + 1) }} aria-label={`${i + 1} von 5`}>
          {label}
        </button>
      ))}
    </div>
  )
}

// ——— Einzelwert ———
export function ValueWidget({ def, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const value = logs.at(-1)?.value ?? null
  const prev = useLiveQuery(
    () => lifeDb.logs.where('moduleId').equals(def.id).filter((l) => l.date < date).sortBy('date').then((l) => l.at(-1)?.value ?? null),
    [def.id, date],
  )
  const [draft, setDraft] = useState('')
  const diff = value != null && prev != null ? value - prev : null
  return (
    <div>
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <span className="big-number">{value != null ? fmt(value, def.decimals ?? 0) : '–'}</span>
        <span className="muted">{def.unit}</span>
        {diff != null && diff !== 0 && <span className="pill soft">{diff > 0 ? '▲' : '▼'} {fmt(Math.abs(diff), def.decimals ?? 0)}</span>}
      </div>
      <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
        e.preventDefault()
        const n = Number(draft.replace(',', '.'))
        if (Number.isFinite(n) && draft) void setDayValue(def.id, date, n).then(() => setDraft(''))
      }}>
        <input className="text-input" inputMode="decimal" placeholder={`Neuer Wert (${def.unit})`} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn-accent" type="submit">Speichern</button>
      </form>
    </div>
  )
}

// ——— Timer ———
const TIMER_KEY = 'life-timers'
function readTimers(): Record<string, { start: number; minutes: number }> {
  try {
    return JSON.parse(localStorage.getItem(TIMER_KEY) ?? '{}')
  } catch {
    return {}
  }
}
function writeTimers(t: Record<string, { start: number; minutes: number }>) {
  localStorage.setItem(TIMER_KEY, JSON.stringify(t))
}

export function TimerWidget({ def, date }: WidgetProps) {
  const logs = useDayLogs(def.id, date)
  const total = dayValue(def, logs) ?? 0
  const [running, setRunning] = useState<{ start: number; minutes: number } | null>(() => readTimers()[def.id] ?? null)
  const [minutes, setMinutes] = useState(def.minutes ?? 25)
  const now = useNow(running ? 1000 : 60000)
  const elapsed = running ? (now - running.start) / 60000 : 0
  const remaining = running ? Math.max(0, running.minutes - elapsed) : minutes
  const finish = (mins: number) => {
    const t = readTimers()
    delete t[def.id]
    writeTimers(t)
    setRunning(null)
    if (mins >= 1) void addLog(def.id, date, Math.round(mins))
  }
  useEffect(() => {
    if (running && remaining <= 0) {
      vibrate(200)
      confetti()
      finish(running.minutes)
      if ('Notification' in window && Notification.permission === 'granted') new Notification(`${def.title} beendet`, { body: `${running.minutes} Minuten geschafft.` })
    }
  })
  const start = () => {
    const t = readTimers()
    t[def.id] = { start: Date.now(), minutes }
    writeTimers(t)
    setRunning(t[def.id])
  }
  const mm = Math.floor(remaining)
  const ss = Math.floor((remaining - mm) * 60)
  const big = minutes >= 120 || (running?.minutes ?? 0) >= 120
  const label = big ? `${Math.floor(remaining / 60)}:${String(Math.floor(remaining % 60)).padStart(2, '0')} h` : `${mm}:${String(ss).padStart(2, '0')}`
  const ratio = running ? 1 - remaining / running.minutes : 0
  return (
    <div className="row" style={{ gap: 16 }}>
      <div className="timer-ring" style={{ ['--p' as string]: `${ratio * 360}deg` }}>
        <span>{label}</span>
      </div>
      <div className="grow stack" style={{ gap: 8 }}>
        <span className="muted small">Heute: {fmt(total)} Min · {logs.length} Session{logs.length === 1 ? '' : 's'}</span>
        {running ? (
          <div className="row wrap">
            <button type="button" className="btn-ghost" onClick={() => finish(elapsed)}>Beenden & speichern</button>
            <button type="button" className="pill" onClick={() => finish(0)}>Abbrechen</button>
          </div>
        ) : (
          <>
            <div className="row wrap">
              {(def.minutes && def.minutes >= 120 ? [12 * 60, 14 * 60, 16 * 60, 18 * 60] : [5, 10, 25, 45]).map((m) => (
                <button key={m} type="button" className={`pill${minutes === m ? ' accent' : ''}`} onClick={() => setMinutes(m)}>
                  {m >= 120 ? `${m / 60} h` : `${m} Min`}
                </button>
              ))}
            </div>
            <button type="button" className="btn-accent" onClick={start}>Starten</button>
          </>
        )}
      </div>
    </div>
  )
}

// ——— Atemübung ———
const PATTERNS = {
  box: { name: 'Box 4-4-4-4', phases: [['Einatmen', 4], ['Halten', 4], ['Ausatmen', 4], ['Halten', 4]] as [string, number][] },
  relax: { name: '4-7-8', phases: [['Einatmen', 4], ['Halten', 7], ['Ausatmen', 8]] as [string, number][] },
  calm: { name: 'Ruhig 5-5', phases: [['Einatmen', 5], ['Ausatmen', 5]] as [string, number][] },
}
export function BreathWidget({ def, date }: WidgetProps) {
  const [pattern, setPattern] = useState<keyof typeof PATTERNS>('box')
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const now = useNow(startedAt ? 200 : 60000)
  const logs = useDayLogs(def.id, date)
  const phases = PATTERNS[pattern].phases
  const cycle = phases.reduce((s, p) => s + p[1], 0)
  const t = startedAt ? ((now - startedAt) / 1000) % cycle : 0
  let acc = 0
  let phase = phases[0]
  let into = 0
  for (const p of phases) {
    if (t < acc + p[1]) { phase = p; into = t - acc; break }
    acc += p[1]
  }
  const scale = !startedAt ? 0.6 : phase[0] === 'Einatmen' ? 0.6 + 0.4 * (into / phase[1]) : phase[0] === 'Ausatmen' ? 1 - 0.4 * (into / phase[1]) : acc === 0 ? 0.6 : (phases.findIndex((p) => p === phase) > 1 ? 0.6 : 1)
  const stop = () => {
    if (startedAt) {
      const mins = (Date.now() - startedAt) / 60000
      if (mins >= 0.5) void addLog(def.id, date, Math.max(1, Math.round(mins)))
    }
    setStartedAt(null)
  }
  return (
    <div className="row" style={{ gap: 16 }}>
      <div className="breath-orb" style={{ transform: `scale(${scale})` }}>
        <span>{startedAt ? phase[0] : 'Bereit'}</span>
      </div>
      <div className="grow stack" style={{ gap: 8 }}>
        <div className="row wrap">
          {(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((k) => (
            <button key={k} type="button" className={`pill${pattern === k ? ' accent' : ''}`} onClick={() => setPattern(k)}>{PATTERNS[k].name}</button>
          ))}
        </div>
        {startedAt ? <button className="btn-ghost" type="button" onClick={stop}>Fertig</button> : <button className="btn-accent" type="button" onClick={() => setStartedAt(Date.now())}>Starten</button>}
        <span className="muted small">Heute {logs.reduce((s, l) => s + l.value, 0)} Min</span>
      </div>
    </div>
  )
}

// ——— Supplements ———
const SLOT_ORDER = ['Morgens', 'Mittags', 'Vor dem Training', 'Nach dem Training', 'Abends', 'Vor dem Schlafen', 'Sonstige']

/** Uhrzeit (HH:mm) der eigenen Supplements in dieselben Zeitfenster wie der Plan der Fitness-App. */
function slotOf(time: string): string {
  if (SLOT_ORDER.includes(time)) return time
  const m = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!m) return time.trim() || 'Sonstige'
  const h = Number(m[1])
  if (h < 11) return 'Morgens'
  if (h < 15) return 'Mittags'
  if (h < 21) return 'Abends'
  return 'Vor dem Schlafen'
}

interface SuppItem {
  key: string
  name: string
  dose: string
  slot: string
  time: string | null
  color: string | null
  ownId: string | null
}

/** Eigene Supplements und der Plan der Fitness-App (Vault, nur lesen) in einer Liste. */
export function SupplementsWidget({ def, date }: WidgetProps) {
  const own = useLiveQuery(() => lifeDb.supplements.orderBy('order').toArray(), []) ?? []
  const plan = useLiveQuery(() => supplementPlan(), []) ?? []
  const logs = useDayLogs(def.id, date)
  const [adding, setAdding] = useState<'none' | 'manual' | 'doctor'>('none')
  const [name, setName] = useState('')
  const [time, setTime] = useState('08:00')
  const [dose, setDose] = useState('')
  const [doctorText, setDoctorText] = useState('')
  const colors = ['#f5a3c7', '#a5b4fc', '#fcd34d', '#86efac', '#fda4af', '#93c5fd']

  const ownItems: SuppItem[] = own.map((s) => ({ key: s.id, name: s.name, dose: s.dose, slot: slotOf(s.time), time: s.time, color: s.color, ownId: s.id }))
  const ownKeys = new Set(ownItems.map((i) => `${i.name.toLowerCase()}|${i.slot}`))
  const planItems: SuppItem[] = plan
    .map((p) => ({ key: planKey(p), name: p.name, dose: p.dose, slot: slotOf(p.time), time: null, color: null, ownId: null }))
    .filter((i) => !ownKeys.has(`${i.name.toLowerCase()}|${i.slot}`))
  const items = [...planItems, ...ownItems]
  const rank = (slot: string) => (SLOT_ORDER.indexOf(slot) + 99) % 99
  const slots = [...new Set(items.map((i) => i.slot))].sort((a, b) => rank(a) - rank(b))
  const takenLog = (i: SuppItem) => logs.find((l) => (i.ownId ? l.data?.supplementId === i.ownId : l.data?.key === i.key))
  const takenCount = items.filter((i) => takenLog(i)).length

  const toggle = (i: SuppItem) => {
    vibrate()
    if (i.ownId) return void toggleSupplementTaken(i.ownId, date)
    const taken = takenLog(i)
    if (taken) void deleteLog(taken.id)
    else void addLog(def.id, date, 1, { key: i.key, name: i.name, time: format(new Date(), 'HH:mm') })
  }

  return (
    <div>
      <div className="row" style={{ gap: 12 }}>
        <button type="button" className="link-btn" onClick={() => setAdding(adding === 'doctor' ? 'none' : 'doctor')}>📋 Aus Arztnotiz übernehmen</button>
        <button type="button" className="link-btn" onClick={() => setAdding(adding === 'manual' ? 'none' : 'manual')}>＋ Hinzufügen</button>
      </div>
      {adding === 'manual' && (
        <form className="stack" style={{ gap: 8, margin: '8px 0' }} onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          void saveSupplement({ name: name.trim(), time, dose, color: colors[own.length % colors.length], fromDoctor: false })
          setName(''); setDose(''); setAdding('none')
        }}>
          <input className="text-input" placeholder="Name, z. B. Vitamin D" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="row">
            <input className="text-input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            <input className="text-input" placeholder="Dosis" value={dose} onChange={(e) => setDose(e.target.value)} />
          </div>
          <button className="btn-accent" type="submit">Speichern</button>
        </form>
      )}
      {adding === 'doctor' && (
        <div className="stack" style={{ gap: 8, margin: '8px 0' }}>
          <textarea className="text-input" placeholder={'Text aus dem Arztbrief einfügen, z. B.\nVitamin D 1000 IE morgens\nMagnesium 300 mg abends'} value={doctorText} onChange={(e) => setDoctorText(e.target.value)} />
          <button type="button" className="btn-accent" onClick={async () => {
            const parsed = parseDoctorNote(doctorText)
            for (const [n, it] of parsed.entries()) await saveSupplement({ ...it, color: colors[(own.length + n) % colors.length], fromDoctor: true })
            setDoctorText(''); setAdding('none')
          }}>Übernehmen ({parseDoctorNote(doctorText).length})</button>
        </div>
      )}
      {items.length === 0 && adding === 'none' && (
        <p className="muted small">Noch keine Supplements. Lege eigene an – der Plan der Fitness-App erscheint hier automatisch über den Obsidian-Sync.</p>
      )}
      {items.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>{takenCount}/{items.length} genommen</div>}
      {slots.map((slot) => (
        <div key={slot}>
          <div className="small" style={{ fontWeight: 700, marginTop: 8 }}>{slot}</div>
          {items.filter((i) => i.slot === slot).map((i) => {
            const taken = takenLog(i)
            return (
              <button key={i.key} type="button" className={`check-row${taken ? ' checked' : ''}`} onClick={() => toggle(i)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (i.ownId && confirm(`${i.name} löschen?`)) void deleteSupplement(i.ownId)
                }}>
                <span className="hc-circle">{taken ? '✓' : ''}</span>
                <span className="grow">
                  {i.color && <span className="supp-dot" style={{ background: i.color }} />}
                  <span className="check-title">{i.name}</span> <span className="muted small">{[i.dose, i.time].filter(Boolean).join(' · ')}</span>
                  {!i.ownId && <span className="vault-badge" title="Aus dem Supplement-Plan der Fitness-App – ändern in der Fitness-App">Plan</span>}
                </span>
                {taken && <span className="muted small">{String(taken.data?.time ?? '')}</span>}
              </button>
            )
          })}
        </div>
      ))}
      {own.length > 0 && <p className="muted small" style={{ marginTop: 6 }}>Eigene Einträge: lange drücken zum Löschen</p>}
    </div>
  )
}

// ——— Menschen ———
export function PeopleWidget({ date }: WidgetProps) {
  const people = useLiveQuery(() => lifeDb.people.toArray(), []) ?? []
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [every, setEvery] = useState(7)
  const [birthday, setBirthday] = useState('')
  const overdue = (p: (typeof people)[number]) => (p.lastContact ? differenceInCalendarDays(parseISO(date), parseISO(p.lastContact)) - p.everyDays : 1)
  const sorted = [...people].sort((a, b) => overdue(b) - overdue(a))
  const upcomingBirthday = (b: string | null) => {
    if (!b) return null
    const [, m, d] = b.split('-').map(Number)
    const base = parseISO(date)
    let next = new Date(base.getFullYear(), m - 1, d)
    if (next < base) next = new Date(base.getFullYear() + 1, m - 1, d)
    return differenceInCalendarDays(next, base)
  }
  return (
    <div>
      {sorted.map((p) => {
        const o = overdue(p)
        const bday = upcomingBirthday(p.birthday)
        return (
          <div key={p.id} className="check-row" style={{ cursor: 'default' }}>
            <span className="person-avatar">{p.emoji || p.name.slice(0, 1)}</span>
            <div className="grow">
              <div>{p.name}</div>
              <div className="muted small">
                {p.lastContact ? `Zuletzt ${format(parseISO(p.lastContact), 'd. MMM', { locale: de })}` : 'Noch kein Kontakt eingetragen'}
                {o > 0 && ' · fällig'}
                {bday != null && bday <= 14 && ` · 🎂 ${bday === 0 ? 'heute!' : `in ${bday} T.`}`}
              </div>
            </div>
            <button type="button" className={`pill${o > 0 ? ' accent' : ''}`} onClick={() => { vibrate(); void markContacted(p.id, date) }}>📞 Erledigt</button>
            <button type="button" className="link-btn" aria-label="Löschen" onClick={() => { if (confirm(`${p.name} entfernen?`)) void deletePerson(p.id) }}>✕</button>
          </div>
        )
      })}
      {adding ? (
        <form className="stack" style={{ gap: 8, marginTop: 8 }} onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          void savePerson({ name: name.trim(), emoji: '', everyDays: every, lastContact: null, birthday: birthday || null, notes: '' })
          setName(''); setBirthday(''); setAdding(false)
        }}>
          <input className="text-input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="row">
            <label className="muted small grow">Alle
              <select className="text-input" value={every} onChange={(e) => setEvery(Number(e.target.value))}>
                {[1, 3, 7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} Tage</option>)}
              </select>
            </label>
            <label className="muted small grow">Geburtstag
              <input className="text-input" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
            </label>
          </div>
          <button className="btn-accent" type="submit">Hinzufügen</button>
        </form>
      ) : (
        <button type="button" className="link-btn" style={{ marginTop: 6 }} onClick={() => setAdding(true)}>＋ Person hinzufügen</button>
      )}
    </div>
  )
}

// ——— Zyklus ———
export function CycleWidget({ def, date }: WidgetProps) {
  const starts = useLiveQuery(
    () => lifeDb.logs.where('moduleId').equals(def.id).sortBy('date').then((l) => l.filter((x) => x.data?.start)),
    [def.id],
  ) ?? []
  const lengths = starts.slice(1).map((s, i) => differenceInCalendarDays(parseISO(s.date), parseISO(starts[i].date))).filter((n) => n > 15 && n < 60)
  const avg = lengths.length ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length) : 28
  const last = starts.at(-1)
  const day = last ? differenceInCalendarDays(parseISO(date), parseISO(last.date)) + 1 : null
  const next = last ? addDays(parseISO(last.date), avg) : null
  return (
    <div>
      {last ? (
        <>
          <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
            <span className="big-number">{day}</span><span className="muted">. Zyklustag</span>
          </div>
          <div className="muted small" style={{ margin: '4px 0 10px' }}>
            Nächste Periode ca. {format(next!, 'd. MMMM', { locale: de })} · Ø {avg} Tage
          </div>
          <div className="cycle-bar">
            {Array.from({ length: avg }, (_, i) => <span key={i} className={i + 1 === day ? 'now' : i < 5 ? 'period' : i >= avg / 2 - 3 && i <= avg / 2 + 1 ? 'fertile' : ''} />)}
          </div>
        </>
      ) : (
        <p className="muted">Trage den ersten Tag deiner Periode ein.</p>
      )}
      <div className="row" style={{ marginTop: 10 }}>
        <button type="button" className="btn-accent" onClick={() => void addLog(def.id, date, 1, { start: true })}>Periode startet heute</button>
        {last && last.date === date && <button type="button" className="pill" onClick={() => void deleteLog(last.id)}>↺</button>}
      </div>
    </div>
  )
}

// ——— Dankbarkeit ———
export function GratitudeWidget({ date }: WidgetProps) {
  const entry = useLiveQuery(() => lifeDb.journal.get(date), [date])
  const [draft, setDraft] = useState('')
  const items = entry?.gratitude ?? []
  return (
    <div>
      {items.map((g, i) => (
        <div key={i} className="check-row checked" style={{ cursor: 'default' }}>
          <span className="hc-circle">✓</span>
          <span className="grow">{g}</span>
          <button type="button" className="link-btn" onClick={() => void saveJournal(date, { gratitude: items.filter((_, j) => j !== i) })}>✕</button>
        </div>
      ))}
      {items.length < 3 && (
        <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          void saveJournal(date, { gratitude: [...items, draft.trim()] })
          setDraft('')
        }}>
          <input className="text-input" placeholder={`Dankbar für … (${items.length + 1}/3)`} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="btn-accent" type="submit">+</button>
        </form>
      )}
    </div>
  )
}
