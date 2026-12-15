import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import AppHeader from '../../components/AppHeader'
import { AREAS } from '../data/areas'
import { loadConfigs, moveModule, resetModuleData, updateConfig } from '../data/lifeRepo'
import { moduleById } from '../modules/registry'
import './life-views.css'

/** „Bearbeiten": Tracker ein-/ausblenden, sortieren, zurücksetzen. */
export default function LibraryView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const configs = useLiveQuery(() => loadConfigs(), []) ?? []
  const [area, setArea] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const enabled = configs.filter((c) => c.enabled)
  const list = configs.filter((c) => {
    const def = moduleById(c.moduleId)
    if (!def) return false
    if (area && def.area !== area) return false
    return !query || `${def.title} ${def.description}`.toLowerCase().includes(query.toLowerCase())
  })
  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="page-title">Bearbeiten</div>
        <div className="muted small">{enabled.length} von {configs.length} Trackern aktiv</div>
      </AppHeader>
      <input className="text-input" placeholder="🔍 Tracker suchen" value={query} onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 10 }} />
      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button type="button" className={`pill${!area ? ' accent' : ''}`} onClick={() => setArea(null)}>Alle</button>
        {AREAS.map((a) => <button key={a.id} type="button" className={`pill${area === a.id ? ' accent' : ''}`} onClick={() => setArea(a.id)}>{a.icon} {a.label}</button>)}
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {list.map((c) => {
          const def = moduleById(c.moduleId)!
          return (
            <div key={c.moduleId} className={`glass library-row${c.enabled ? ' on' : ''}`}>
              <span className="module-icon">{def.icon}</span>
              <div className="grow">
                <strong>{def.title}</strong>
                <div className="muted small">{def.description}</div>
              </div>
              {c.enabled && !area && !query && (
                <>
                  <button type="button" className="icon-btn" onClick={() => void moveModule(c.moduleId, -1)} aria-label="Nach oben">↑</button>
                  <button type="button" className="icon-btn" onClick={() => void moveModule(c.moduleId, 1)} aria-label="Nach unten">↓</button>
                </>
              )}
              <button type="button" className="icon-btn" aria-label="Daten zurücksetzen" onClick={() => { if (confirm(`Alle Einträge von „${def.title}" löschen?`)) void resetModuleData(c.moduleId) }}>↺</button>
              <label className="switch">
                <input type="checkbox" checked={c.enabled} onChange={(e) => void updateConfig(c.moduleId, { enabled: e.target.checked })} />
                <span />
              </label>
            </div>
          )
        })}
      </div>
    </div>
  )
}
