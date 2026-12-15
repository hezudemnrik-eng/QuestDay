import { useState, type ReactNode } from 'react'
import type { ModuleDef } from '../modules/registry'
import type { ModuleConfig } from '../data/lifeDb'
import { STATUS_LABEL, dayValue, progressOf, statusOf, toggleHabit, updateConfig } from '../data/lifeRepo'
import { uid } from '../data/lifeDb'
import { useDayLogs, useHabitChecks, useHistory, vibrate } from '../hooks'
import { insightsFor, tipOfDay } from '../coach/coach'
import { useLiveQuery } from 'dexie-react-hooks'
import Sparkline from './Sparkline'
import { FitnessSupplementsWidget, NutritionWidget, TrainingWidget, WeightWidget } from './FitnessWidgets'
import {
  BreathWidget,
  CounterWidget,
  CycleWidget,
  GlassWidget,
  GratitudeWidget,
  PeopleWidget,
  ScaleWidget,
  SleepWidget,
  StreakWidget,
  SupplementsWidget,
  TimerWidget,
  ValueWidget,
  type WidgetProps,
} from './KindWidgets'
import './widgets.css'

const BODY: Record<ModuleDef['kind'], (p: WidgetProps) => ReactNode> = {
  counter: CounterWidget,
  glass: GlassWidget,
  sleep: SleepWidget,
  streak: StreakWidget,
  scale: ScaleWidget,
  value: ValueWidget,
  timer: TimerWidget,
  breath: BreathWidget,
  supplements: SupplementsWidget,
  people: PeopleWidget,
  cycle: CycleWidget,
  gratitude: GratitudeWidget,
  fitnessNutrition: NutritionWidget,
  fitnessTraining: TrainingWidget,
  fitnessWeight: WeightWidget,
  fitnessSupplements: FitnessSupplementsWidget,
}

interface Props {
  def: ModuleDef
  config: ModuleConfig
  date: string
}

export default function ModuleCard({ def, config, date }: Props) {
  const [panel, setPanel] = useState<'none' | 'coach' | 'history' | 'settings'>('none')
  const [showDone, setShowDone] = useState(false)
  const [newHabit, setNewHabit] = useState('')
  const logs = useDayLogs(def.id, date)
  const checks = useHabitChecks(def.id, date)
  const hist = useHistory(def.id, date, panel === 'coach' ? 14 : 7)
  const insights = useLiveQuery(() => (panel === 'coach' ? insightsFor(def, config, date) : Promise.resolve([])), [panel, def.id, config.goal, date])
  const value = dayValue(def, logs)
  const progress = progressOf(def, config.goal, value)
  const status = statusOf(def, progress, value, config.goal)
  const Body = BODY[def.kind]
  const checkedIds = new Set(checks.map((c) => c.habitId))
  const open = config.habits.filter((h) => !checkedIds.has(h.id))
  const done = config.habits.filter((h) => checkedIds.has(h.id))
  const fromVault = def.kind.startsWith('fitness')
  const showStatus = !fromVault && !['supplements', 'people', 'cycle', 'streak', 'breath'].includes(def.kind)
  const compact = config.size === 'compact'

  return (
    <section className={`glass module-card kind-${def.kind}${compact ? ' compact' : ''}`}>
      <header className="module-head">
        <span className="module-icon">{def.icon}</span>
        <h3 className="grow">{def.title}{fromVault && <span className="vault-badge" title="Aus der Fitness-App über den Obsidian-Vault">Vault</span>}</h3>
        <button type="button" className="pill accent" onClick={() => setPanel(panel === 'coach' ? 'none' : 'coach')}>✦ Coach</button>
        <button type="button" className="icon-btn" aria-label="Verlauf" onClick={() => setPanel(panel === 'history' ? 'none' : 'history')}>📈</button>
        <button type="button" className="icon-btn" aria-label="Moduleinstellungen" onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}>⋯</button>
      </header>
      {showStatus && (
        <div className="row wrap" style={{ marginBottom: 12, gap: 8 }}>
          <span className={`pill ${status === 'done' ? 'done' : status === 'over' ? 'over' : ''}`}>↗ {STATUS_LABEL[status]}</span>
          {config.goal != null && def.kind !== 'scale' && def.kind !== 'timer' && (
            <span className="muted small">{def.lowerIsBetter ? 'Limit' : 'Ziel'}: {config.goal} {def.unit}</span>
          )}
        </div>
      )}

      {panel === 'coach' && (
        <div className="glass inner coach-panel">
          <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>✦ {def.title}-Coach</div>
          {(insights ?? []).map((i, n) => (
            <div key={n} className="coach-line"><span>{i.icon}</span><span>{i.text}</span></div>
          ))}
          <div className="coach-line"><span>💡</span><span>{tipOfDay(def, date)}</span></div>
        </div>
      )}
      {panel === 'history' && hist && (
        <div className="glass inner" style={{ marginBottom: 12 }}>
          <Sparkline data={hist} goal={config.goal} />
        </div>
      )}
      {panel === 'settings' && (
        <div className="glass inner stack" style={{ gap: 10, marginBottom: 12 }}>
          {def.goal !== undefined && (
            <label className="row between small">
              <span>{def.lowerIsBetter ? 'Tageslimit' : 'Tagesziel'} ({def.unit})</span>
              <input className="text-input" style={{ width: 110 }} type="number" inputMode="decimal" value={config.goal ?? ''}
                onChange={(e) => void updateConfig(def.id, { goal: e.target.value === '' ? null : Number(e.target.value) })} />
            </label>
          )}
          <div className="row between small">
            <span>Größe</span>
            <div className="seg">
              <button type="button" className={!compact ? 'active' : ''} onClick={() => void updateConfig(def.id, { size: 'full' })}>Voll</button>
              <button type="button" className={compact ? 'active' : ''} onClick={() => void updateConfig(def.id, { size: 'compact' })}>Kompakt</button>
            </div>
          </div>
          <form className="row" onSubmit={(e) => {
            e.preventDefault()
            if (!newHabit.trim()) return
            void updateConfig(def.id, { habits: [...config.habits, { id: uid(), title: newHabit.trim() }] })
            setNewHabit('')
          }}>
            <input className="text-input" placeholder="Neue Gewohnheit" value={newHabit} onChange={(e) => setNewHabit(e.target.value)} />
            <button className="btn-accent" type="submit">+</button>
          </form>
          {config.habits.map((h) => (
            <div key={h.id} className="row between small">
              <span>{h.title}</span>
              <button type="button" className="link-btn" onClick={() => void updateConfig(def.id, { habits: config.habits.filter((x) => x.id !== h.id) })}>Entfernen</button>
            </div>
          ))}
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => void updateConfig(def.id, { enabled: false })}>Modul ausblenden</button>
        </div>
      )}

      {!compact && <Body def={def} config={config} date={date} />}
      {compact && value != null && <div className="big-number" style={{ fontSize: 28 }}>{value} <span className="muted small">{def.unit}</span></div>}

      {!compact && config.habits.length > 0 && (
        <div className="habit-list">
          {open.map((h) => (
            <button key={h.id} type="button" className="check-row" onClick={() => { vibrate(); void toggleHabit(def.id, h.id, date) }}>
              <span className="hc-circle" />
              <span className="check-title">{h.title}</span>
            </button>
          ))}
          {done.length > 0 && (
            <button type="button" className="done-toggle" onClick={() => setShowDone((v) => !v)}>
              {showDone ? '⌄' : '›'} Erledigt ({done.length})
            </button>
          )}
          {showDone && done.map((h) => (
            <button key={h.id} type="button" className="check-row checked" onClick={() => void toggleHabit(def.id, h.id, date)}>
              <span className="hc-circle">✓</span>
              <span className="check-title">{h.title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
