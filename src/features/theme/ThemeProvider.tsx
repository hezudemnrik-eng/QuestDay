import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_THEME, getThemeSettings, saveThemeSettings, type ThemeSettings } from '../../db/settingsStore'

interface ThemeContextValue extends ThemeSettings {
  update: (patch: Partial<ThemeSettings>) => void
  setMode: (mode: ThemeSettings['mode']) => void
  setAccent: (accent: string) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  ...DEFAULT_THEME,
  update: () => {},
  setMode: () => {},
  setAccent: () => {},
})

export function useTheme() {
  return useContext(ThemeContext)
}

function resolveMode(mode: ThemeSettings['mode']): 'dark' | 'light' {
  if (mode !== 'system') return mode
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/**
 * Setzt alle farbabhängigen CSS-Variablen. Alles Weitere (Glas-Karten, Leuchten,
 * Verläufe) wird im CSS per color-mix() aus --color-primary / --color-primary-2 berechnet,
 * damit jede Akzentfarbe ohne Sonderfälle funktioniert.
 */
function applyTheme(s: ThemeSettings) {
  const root = document.documentElement
  const mode = resolveMode(s.mode)
  root.setAttribute('data-theme-mode', mode)
  root.setAttribute('data-card-style', s.cardStyle)
  root.toggleAttribute('data-compact', s.compact)
  root.toggleAttribute('data-reduce-motion', s.reduceMotion)
  root.style.setProperty('--color-primary', s.accent)
  root.style.setProperty(
    '--color-primary-2',
    s.accent2 ?? `color-mix(in oklab, ${s.accent} 70%, ${mode === 'dark' ? '#ffffff' : '#000000'} 30%)`,
  )
  root.style.setProperty('--color-primary-light', `color-mix(in srgb, ${s.accent} 18%, transparent)`)
  root.style.setProperty('--glow', String(s.glow / 100))
  root.style.setProperty('--glow-pct', `${Math.round(s.glow * 0.45)}%`)
  root.style.fontSize = `${s.fontScale}%`
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#000000' : '#ffffff')
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(() => getThemeSettings())

  useEffect(() => {
    applyTheme(settings)
    saveThemeSettings(settings)
    if (settings.mode !== 'system') return
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    const onChange = () => applyTheme(settings)
    mq?.addEventListener('change', onChange)
    return () => mq?.removeEventListener('change', onChange)
  }, [settings])

  const update = (patch: Partial<ThemeSettings>) => setSettings((s) => ({ ...s, ...patch }))

  return (
    <ThemeContext.Provider
      value={{ ...settings, update, setMode: (mode) => update({ mode }), setAccent: (accent) => update({ accent }) }}
    >
      {children}
    </ThemeContext.Provider>
  )
}
