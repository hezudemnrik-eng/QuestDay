export type ThemeMode = 'dark' | 'light' | 'system'
export type CardStyle = 'glass' | 'flat'

export interface ThemeSettings {
  mode: ThemeMode
  /** Akzentfarbe als Hex, frei wählbar. */
  accent: string
  /** Optionale zweite Farbe für den Verlauf; null = automatisch aus der Akzentfarbe abgeleitet. */
  accent2: string | null
  /** Glas-Karten (transluzent, Verlauf) oder flache Karten. */
  cardStyle: CardStyle
  /** Stärke des farbigen Hintergrund-Leuchtens, 0–100. */
  glow: number
  /** Schriftgröße in Prozent (90–125). */
  fontScale: number
  /** Kompaktere Abstände. */
  compact: boolean
  /** Animationen reduzieren. */
  reduceMotion: boolean
  /** Name für die Begrüßung. */
  profileName: string
}

const STORAGE_KEY = 'todo-theme'

export const DEFAULT_ACCENT = '#7c6cff'
export const DEFAULT_THEME: ThemeSettings = {
  mode: 'dark',
  accent: DEFAULT_ACCENT,
  accent2: null,
  cardStyle: 'glass',
  glow: 60,
  fontScale: 100,
  compact: false,
  reduceMotion: false,
  profileName: '',
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export function getThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_THEME }
    const p = JSON.parse(raw) as Partial<ThemeSettings>
    return {
      mode: p.mode === 'light' || p.mode === 'system' ? p.mode : 'dark',
      accent: typeof p.accent === 'string' && p.accent ? p.accent : DEFAULT_ACCENT,
      accent2: typeof p.accent2 === 'string' && p.accent2 ? p.accent2 : null,
      cardStyle: p.cardStyle === 'flat' ? 'flat' : 'glass',
      glow: clamp(p.glow, 0, 100, DEFAULT_THEME.glow),
      fontScale: clamp(p.fontScale, 85, 130, 100),
      compact: p.compact === true,
      reduceMotion: p.reduceMotion === true,
      profileName: typeof p.profileName === 'string' ? p.profileName : '',
    }
  } catch {
    return { ...DEFAULT_THEME }
  }
}

export function saveThemeSettings(settings: ThemeSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}
