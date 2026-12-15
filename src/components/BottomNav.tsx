import './BottomNav.css'
import type { View } from '../App'

export const NAV_ITEMS: { view: View; label: string; icon: string }[] = [
  { view: 'today', label: 'Heute', icon: '☀️' },
  { view: 'week', label: 'Meine Woche', icon: '🗓️' },
  { view: 'tasks', label: 'Aufgaben', icon: '✅' },
  { view: 'notes', label: 'Notizen', icon: '📝' },
  { view: 'coaches', label: 'Coaches', icon: '✦' },
  { view: 'library', label: 'Bearbeiten', icon: '🧩' },
  { view: 'goals', label: 'Ziele', icon: '🎯' },
  { view: 'me', label: 'Ich', icon: '👤' },
]

const MOBILE: View[] = ['today', 'week', 'tasks', 'goals']

interface Props {
  active: View
  onChange: (view: View) => void
  onMore: () => void
}

/** Untere Leiste auf dem Handy: vier Hauptbereiche + „Mehr". */
export default function BottomNav({ active, onChange, onMore }: Props) {
  const inMore = !MOBILE.includes(active)
  return (
    <nav className="bottom-nav">
      {NAV_ITEMS.filter((i) => MOBILE.includes(i.view)).map((item) => (
        <button key={item.view} type="button" className={`bottom-nav-item${active === item.view ? ' active' : ''}`} onClick={() => onChange(item.view)}>
          <span className="bottom-nav-icon">{item.icon}</span>
          <span>{item.view === 'week' ? 'Woche' : item.label}</span>
        </button>
      ))}
      <button type="button" className={`bottom-nav-item${inMore ? ' active' : ''}`} onClick={onMore}>
        <span className="bottom-nav-icon">☰</span>
        <span>Mehr</span>
      </button>
    </nav>
  )
}

/** Seitenleiste auf Tablet/Desktop. */
export function Sidebar({ active, onChange, name }: { active: View; onChange: (v: View) => void; name: string }) {
  return (
    <aside className="sidebar glass">
      <div className="sidebar-brand">
        <span className="sidebar-logo">✦</span>
        <div>
          <strong>{name ? `${name}s` : 'Mein'}</strong>
          <div className="muted small">Planer</div>
        </div>
      </div>
      {NAV_ITEMS.map((item) => (
        <button key={item.view} type="button" className={`sidebar-item${active === item.view ? ' active' : ''}`} onClick={() => onChange(item.view)}>
          <span className="sidebar-icon">{item.icon}</span>
          {item.label}
        </button>
      ))}
    </aside>
  )
}

export function MoreSheet({ onClose, onChange }: { onClose: () => void; onChange: (v: View) => void }) {
  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet sheet-glass more-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>Mehr</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div className="more-grid">
          {NAV_ITEMS.map((item) => (
            <button key={item.view} type="button" className="glass more-tile" onClick={() => { onChange(item.view); onClose() }}>
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
