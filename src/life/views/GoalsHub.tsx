import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import AppHeader from '../../components/AppHeader'
import GoalsView from '../../views/GoalsView'
import { AREAS, areaById } from '../data/areas'
import { lifeDb } from '../data/lifeDb'
import { deleteTopGoal, moveTopGoal, saveTopGoal, saveYearPlan, setAreaScore, toggleAreaFocus } from '../data/lifeRepo'
import { confetti, vibrate } from '../hooks'
import LifeWheel from './LifeWheel'
import './life-views.css'

type Tab = 'goals' | 'top' | 'wheel' | 'year'

export default function GoalsHub({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [tab, setTab] = useState<Tab>('wheel')
  const nextYear = new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear()
  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="muted small">Plan dein {nextYear}</div>
        <div className="page-title">{tab === 'wheel' ? 'Dein Lebensrad' : tab === 'top' ? `Top 10 für ${nextYear}` : tab === 'year' ? 'Jahresmotto' : 'Ziele'}</div>
      </AppHeader>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button type="button" className={tab === 'goals' ? 'active' : ''} onClick={() => setTab('goals')}>Ziele</button>
        <button type="button" className={tab === 'top' ? 'active' : ''} onClick={() => setTab('top')}>Top 10</button>
        <button type="button" className={tab === 'year' ? 'active' : ''} onClick={() => setTab('year')}>Jahr</button>
        <button type="button" className={tab === 'wheel' ? 'active' : ''} onClick={() => setTab('wheel')}>Rad</button>
      </div>
      {tab === 'goals' && <GoalsView onOpenSettings={onOpenSettings} embedded />}
      {tab === 'top' && <TopTen year={nextYear} />}
      {tab === 'wheel' && <WheelTab />}
      {tab === 'year' && <YearTab year={nextYear} />}
    </div>
  )
}

function WheelTab() {
  const areas = useLiveQuery(() => lifeDb.lifeAreas.toArray(), []) ?? []
  const scores = Object.fromEntries(areas.map((a) => [a.id, a.score]))
  const focus = new Set(areas.filter((a) => a.focus).map((a) => a.id))
  const sorted = [...AREAS].sort((a, b) => (scores[a.id] ?? 5) - (scores[b.id] ?? 5))
  return (
    <div className="widget-grid">
      <section className="glass">
        <LifeWheel scores={scores} focus={focus} onSet={(id, s) => { vibrate(); void setAreaScore(id, s) }} />
        <p className="muted small" style={{ textAlign: 'center' }}>Tippe auf einen Ring, um den Bereich von 1–10 zu bewerten.</p>
      </section>
      <section className="glass">
        <h3 className="card-title">Fokus-Bereiche</h3>
        <p className="muted small">Wähle 1–3 Bereiche, die dieses Jahr Priorität haben.</p>
        {sorted.map((a) => (
          <button key={a.id} type="button" className={`check-row${focus.has(a.id) ? ' checked' : ''}`} onClick={() => void toggleAreaFocus(a.id)}>
            <span className="hc-circle">{focus.has(a.id) ? '✓' : ''}</span>
            <span className="grow">{a.icon} {a.label}</span>
            <span className="pill">{scores[a.id] ?? 5}/10</span>
          </button>
        ))}
        {sorted[0] && <p className="small" style={{ marginTop: 10 }}>💡 Am meisten Luft nach oben: <strong>{sorted[0].label}</strong>.</p>}
      </section>
    </div>
  )
}

function TopTen({ year }: { year: number }) {
  const goals = useLiveQuery(() => lifeDb.topGoals.where('year').equals(year).sortBy('order'), [year]) ?? []
  const [title, setTitle] = useState('')
  const [area, setArea] = useState(AREAS[0].id)
  const done = goals.filter((g) => g.done).length
  return (
    <div className="widget-grid">
      <section className="glass span-all">
        <div className="row between">
          <h3 className="card-title">⭐ Top 10 für {year}</h3>
          <span className="pill soft">{done}/{goals.length} erreicht</span>
        </div>
        <div className="progress-track" style={{ margin: '10px 0' }}><div className="progress-fill" style={{ width: `${goals.length ? (done / goals.length) * 100 : 0}%` }} /></div>
        {goals.map((g, i) => (
          <div key={g.id} className={`check-row${g.done ? ' checked' : ''}`}>
            <button type="button" className="hc-circle" style={{ background: 'none', cursor: 'pointer' }} onClick={() => {
              if (!g.done) confetti()
              void saveTopGoal({ ...g, done: !g.done })
            }}>{g.done ? '✓' : i + 1}</button>
            <div className="grow">
              <div className="check-title">{g.title}</div>
              <div className="muted small">{areaById(g.area).icon} {areaById(g.area).label}</div>
            </div>
            <button type="button" className="icon-btn" onClick={() => void moveTopGoal(year, g.id, -1)} aria-label="Nach oben">↑</button>
            <button type="button" className="icon-btn" onClick={() => void moveTopGoal(year, g.id, 1)} aria-label="Nach unten">↓</button>
            <button type="button" className="icon-btn" onClick={() => void deleteTopGoal(g.id)} aria-label="Löschen">✕</button>
          </div>
        ))}
        {goals.length < 10 && (
          <form className="stack" style={{ gap: 8, marginTop: 12 }} onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            void saveTopGoal({ year, title: title.trim(), area, done: false })
            setTitle('')
          }}>
            <input className="text-input" placeholder="z. B. 3× pro Woche Pilates" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="chip-row">
              {AREAS.map((a) => (
                <button key={a.id} type="button" className={`pill${area === a.id ? ' accent' : ''}`} onClick={() => setArea(a.id)}>{a.icon} {a.label}</button>
              ))}
            </div>
            <button className="btn-accent" type="submit">Hinzufügen ({goals.length + 1}/10)</button>
          </form>
        )}
      </section>
    </div>
  )
}

function YearTab({ year }: { year: number }) {
  const plan = useLiveQuery(() => lifeDb.yearPlans.get(year), [year])
  const [word, setWord] = useState<string | null>(null)
  const [vision, setVision] = useState<string | null>(null)
  return (
    <div className="widget-grid">
      <section className="glass year-word">
        <span className="muted small">Mein Wort für {year}</span>
        <input className="year-word-input" placeholder="z. B. Balance" value={word ?? plan?.word ?? ''} onChange={(e) => setWord(e.target.value)}
          onBlur={() => word != null && void saveYearPlan(year, { word })} />
      </section>
      <section className="glass">
        <h3 className="card-title">Meine Vision</h3>
        <p className="muted small">Wie sieht dein Leben am 31.12.{year} aus? Schreib im Präsens.</p>
        <textarea className="text-input" rows={7} value={vision ?? plan?.vision ?? ''} onChange={(e) => setVision(e.target.value)}
          onBlur={() => vision != null && void saveYearPlan(year, { vision })} placeholder="Ich wache ausgeruht auf …" />
      </section>
    </div>
  )
}
