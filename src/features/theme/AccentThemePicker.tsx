import './AccentThemePicker.css'
import { useTheme } from './ThemeProvider'

/** Voreinstellungen – bewusst ohne Pink als Standard; jede Farbe ist frei wählbar. */
const ACCENT_PRESETS: { name: string; accent: string; accent2: string | null }[] = [
  { name: 'Lavendel', accent: '#7c6cff', accent2: null },
  { name: 'Ozean', accent: '#2563eb', accent2: '#22d3ee' },
  { name: 'Smaragd', accent: '#059669', accent2: '#a3e635' },
  { name: 'Sonnenuntergang', accent: '#f97316', accent2: '#facc15' },
  { name: 'Koralle', accent: '#ef4444', accent2: '#fb923c' },
  { name: 'Petrol', accent: '#0d9488', accent2: '#38bdf8' },
  { name: 'Aubergine', accent: '#7e22ce', accent2: '#6366f1' },
  { name: 'Graphit', accent: '#64748b', accent2: '#cbd5e1' },
  { name: 'Gold', accent: '#ca8a04', accent2: '#fde68a' },
  { name: 'Rosé', accent: '#db2777', accent2: '#f0abfc' },
]

export default function AccentThemePicker() {
  const t = useTheme()

  return (
    <div className="accent-theme">
      <div className="field">
        <label>Modus</label>
        <div className="mode-toggle">
          {(['dark', 'light', 'system'] as const).map((m) => (
            <button key={m} type="button" className={t.mode === m ? 'active' : ''} onClick={() => t.update({ mode: m })}>
              {m === 'dark' ? 'Dunkel' : m === 'light' ? 'Hell' : 'System'}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Akzentfarbe</label>
        <div className="accent-swatches">
          {ACCENT_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              className={`accent-swatch${t.accent.toLowerCase() === p.accent ? ' active' : ''}`}
              style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2 ?? p.accent})` }}
              onClick={() => t.update({ accent: p.accent, accent2: p.accent2 })}
              aria-label={`Akzentfarbe ${p.name}`}
              title={p.name}
            />
          ))}
          <label className="accent-swatch accent-custom" style={{ background: t.accent }} title="Eigene Farbe">
            <input type="color" value={t.accent} onChange={(e) => t.update({ accent: e.target.value })} />
            <span>+</span>
          </label>
        </div>
      </div>

      <div className="field">
        <div className="field-label-row">
          <label>Verlaufsfarbe</label>
          {t.accent2 && <button type="button" className="field-clear" onClick={() => t.update({ accent2: null })}>Automatisch</button>}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <label className="accent-swatch accent-custom" style={{ background: t.accent2 ?? 'var(--color-primary-2)' }}>
            <input type="color" value={t.accent2 ?? t.accent} onChange={(e) => t.update({ accent2: e.target.value })} />
            <span>+</span>
          </label>
          <div className="theme-preview">
            <span className="pill accent">Vorschau</span>
            <span className="pill soft">Auf dem Weg</span>
          </div>
        </div>
      </div>

      <div className="field">
        <label>Karten-Stil</label>
        <div className="mode-toggle">
          <button type="button" className={t.cardStyle === 'glass' ? 'active' : ''} onClick={() => t.update({ cardStyle: 'glass' })}>Glas</button>
          <button type="button" className={t.cardStyle === 'flat' ? 'active' : ''} onClick={() => t.update({ cardStyle: 'flat' })}>Flach</button>
        </div>
      </div>

      <div className="field">
        <label>Farbiges Leuchten im Hintergrund: {t.glow} %</label>
        <input type="range" min={0} max={100} value={t.glow} onChange={(e) => t.update({ glow: Number(e.target.value) })} />
      </div>

      <div className="field">
        <label>Schriftgröße: {t.fontScale} %</label>
        <input type="range" min={85} max={125} step={5} value={t.fontScale} onChange={(e) => t.update({ fontScale: Number(e.target.value) })} />
      </div>

      <div className="field">
        <label className="theme-check"><input type="checkbox" checked={t.compact} onChange={(e) => t.update({ compact: e.target.checked })} /> Kompakte Abstände</label>
        <label className="theme-check"><input type="checkbox" checked={t.reduceMotion} onChange={(e) => t.update({ reduceMotion: e.target.checked })} /> Animationen reduzieren</label>
      </div>
    </div>
  )
}
