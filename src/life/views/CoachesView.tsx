import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { View } from '../../App'
import AppHeader from '../../components/AppHeader'
import { AREAS } from '../data/areas'
import { history, loadConfigs, today } from '../data/lifeRepo'
import { MODULES, moduleById } from '../modules/registry'
import { coachInsights, tipOfDay } from '../coach/coach'
import './life-views.css'

const COACH_NAMES: Record<string, string> = {
  sleep: 'Schlaf-Coach', food: 'Ernährungs-Coach', body: 'Fitness-Coach', mind: 'Achtsamkeits-Coach',
  love: 'Beziehungs-Coach', money: 'Finanz-Coach', work: 'Fokus-Coach', growth: 'Lern-Coach',
}

/** Ein Coach je Lebensbereich – wertet alle aktiven Tracker des Bereichs aus. */
export default function CoachesView({ onOpenSettings, onNavigate }: { onOpenSettings: () => void; onNavigate: (v: View) => void }) {
  const [area, setArea] = useState<string | null>(null)
  const date = today()
  const configs = useLiveQuery(() => loadConfigs(), []) ?? []
  const enabled = configs.filter((c) => c.enabled)
  const report = useLiveQuery(async () => {
    const out: { moduleId: string; insights: ReturnType<typeof coachInsights> }[] = []
    for (const c of enabled) {
      const def = moduleById(c.moduleId)
      if (!def || (area && def.area !== area)) continue
      out.push({ moduleId: c.moduleId, insights: coachInsights(def, await history(c.moduleId, date, 14), c.goal) })
    }
    return out
  }, [area, enabled.map((c) => c.moduleId + c.goal).join()])

  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="page-title">Coaches</div>
        <div className="muted small">Persönliche Auswertungen – komplett offline auf deinem Gerät.</div>
      </AppHeader>
      <div className="coach-grid">
        {AREAS.map((a) => {
          const count = enabled.filter((c) => moduleById(c.moduleId)?.area === a.id).length
          return (
            <button key={a.id} type="button" className={`glass coach-tile${area === a.id ? ' active' : ''}`} onClick={() => setArea(area === a.id ? null : a.id)}>
              <span className="coach-avatar">{a.icon}</span>
              <strong>{COACH_NAMES[a.id]}</strong>
              <span className="muted small">{count} Tracker</span>
            </button>
          )
        })}
      </div>
      <div className="widget-grid" style={{ marginTop: 16 }}>
        {report?.length === 0 && (
          <div className="glass span-all">
            <p>Für diesen Bereich ist noch kein Tracker aktiv.</p>
            <button type="button" className="btn-accent" onClick={() => onNavigate('library')}>Tracker aktivieren</button>
          </div>
        )}
        {report?.map((r) => {
          const def = moduleById(r.moduleId)!
          return (
            <section key={r.moduleId} className="glass">
              <div className="module-head"><span className="module-icon">{def.icon}</span><h3>{def.title}</h3></div>
              {r.insights.map((i, n) => <div key={n} className="coach-line"><span>{i.icon}</span><span>{i.text}</span></div>)}
              <div className="coach-line"><span>💡</span><span>{tipOfDay(def, date)}</span></div>
            </section>
          )
        })}
      </div>
      <p className="muted small" style={{ marginTop: 16 }}>{MODULES.length} Tracker verfügbar · Hinweise ersetzen keinen ärztlichen Rat.</p>
    </div>
  )
}
