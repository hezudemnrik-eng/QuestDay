/**
 * Reine Render- und Parse-Funktionen für die Life-Daten im Obsidian-Vault.
 *
 *  - `QuestDay/Life/life-data.json`   alle Tracker-Daten (beidseitig, mit Lösch-Markern)
 *  - `QuestDay/Life/Notizen/*.md`     Notizen (beidseitig; neue .md-Dateien werden zu Notizen)
 *  - `QuestDay/Life/Tage/<datum>.md`  Tagebuch, Dankbarkeit, Stimmung (beidseitig) und eine
 *                                     Tracker-Zusammenfassung (nur lesend)
 *
 * Wie beim übrigen Vault gilt: gleiche Daten => byteweise gleiche Dateien.
 */
import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import { canonicalJson, compareCodeUnits, normalizeFileContent, type CanonicalValue } from '../../features/obsidianSync/canonical'
import { parseFrontmatter, readOptional, renderFrontmatter } from '../../features/obsidianSync/frontmatter'
import { MODULES } from '../modules/registry'
import type {
  HabitCheck,
  JournalEntry,
  LifeArea,
  LogEntry,
  MedalEarned,
  ModuleConfig,
  Note,
  Person,
  Supplement,
  Tombstone,
  TopGoal,
  WeeklyCheckin,
  YearPlan,
} from '../data/lifeDb'

export const LIFE_DIR = 'QuestDay/Life'
export const LIFE_DATA_PATH = `${LIFE_DIR}/life-data.json`
export const LIFE_NOTES_DIR = `${LIFE_DIR}/Notizen`
export const LIFE_DAYS_DIR = `${LIFE_DIR}/Tage`

export type LifeKind = 'lifeData' | 'lifeNote' | 'lifeDay'

const NOTE_RE = new RegExp(`^${LIFE_NOTES_DIR}/[^/]+\\.md$`)
const DAY_RE = new RegExp(`^${LIFE_DAYS_DIR}/(\\d{4}-\\d{2}-\\d{2})\\.md$`)

export function classifyLifePath(path: string): { kind: LifeKind; dateStr?: string } | null {
  if (path === LIFE_DATA_PATH) return { kind: 'lifeData' }
  const day = DAY_RE.exec(path)
  if (day) return { kind: 'lifeDay', dateStr: day[1] }
  if (NOTE_RE.test(path)) return { kind: 'lifeNote' }
  return null
}

/** Tabellen, die über life-data.json abgeglichen werden (Notizen & Tagebuch stehen im Markdown). */
export interface LifeDataTables {
  logs: LogEntry[]
  moduleConfigs: ModuleConfig[]
  habitChecks: HabitCheck[]
  people: Person[]
  supplements: Supplement[]
  topGoals: TopGoal[]
  checkins: WeeklyCheckin[]
  lifeAreas: LifeArea[]
  yearPlans: YearPlan[]
  medals: MedalEarned[]
  tombstones: Tombstone[]
}

export interface LifeSnapshot extends LifeDataTables {
  notes: Note[]
  journal: JournalEntry[]
}

export const TABLE_KEYS: Record<keyof LifeDataTables, string> = {
  logs: 'id',
  moduleConfigs: 'moduleId',
  habitChecks: 'id',
  people: 'id',
  supplements: 'id',
  topGoals: 'id',
  checkins: 'week',
  lifeAreas: 'id',
  yearPlans: 'year',
  medals: 'id',
  tombstones: 'key',
}

/** Entfernt `undefined`, damit die JSON auf jedem Gerät gleich aussieht. */
function toCanonical(value: unknown): CanonicalValue {
  if (value === undefined || value === null) return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.map(toCanonical)
  const out: Record<string, CanonicalValue> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) out[k] = toCanonical(v)
  }
  return out
}

export function renderLifeData(tables: LifeDataTables): string {
  const out: Record<string, CanonicalValue> = { format: 1 }
  for (const name of Object.keys(TABLE_KEYS) as (keyof LifeDataTables)[]) {
    const key = TABLE_KEYS[name]
    const rows = [...(tables[name] as unknown as Record<string, unknown>[])].sort((a, b) =>
      compareCodeUnits(String(a[key]), String(b[key])),
    )
    out[name] = rows.map(toCanonical)
  }
  return canonicalJson(out)
}

export function parseLifeData(content: string): LifeDataTables | null {
  try {
    const raw = JSON.parse(content) as Record<string, unknown>
    if (raw.format !== 1) return null
    const tables = {} as Record<string, unknown[]>
    for (const name of Object.keys(TABLE_KEYS)) {
      const rows = raw[name]
      tables[name] = Array.isArray(rows) ? rows.filter((r) => r && typeof r === 'object') : []
    }
    return tables as unknown as LifeDataTables
  } catch {
    return null
  }
}

// ——— Notizen ———

export function notePath(note: Note): string {
  return note.vaultPath ?? `${LIFE_NOTES_DIR}/${note.id}.md`
}

export function renderNote(note: Note): string {
  const fm = renderFrontmatter([
    ['typ', 'questday-notiz'],
    ['id', note.id],
    ['angeheftet', note.pinned ? 'ja' : 'nein'],
    ['archiviert', note.archived ? 'ja' : 'nein'],
    ['farbe', note.color ?? 'null'],
    ['tags', note.tags.length ? note.tags.join(', ') : 'null'],
    ['erstellt', note.createdAt],
  ])
  const title = note.title.replace(/\n/g, ' ').trim() || 'Ohne Titel'
  return normalizeFileContent(`${fm}\n# ${title}\n\n${note.body}`)
}

export interface ParsedNote {
  id: string | null
  title: string
  body: string
  pinned: boolean
  archived: boolean
  color: string | null
  tags: string[]
  createdAt: string | null
}

/** Liest auch Notizen ohne Frontmatter – so werden in Obsidian angelegte Dateien übernommen. */
export function parseNote(path: string, content: string): ParsedNote {
  const text = content.replace(/\r\n?/g, '\n')
  const fm = parseFrontmatter(text)
  const fields = fm?.fields ?? {}
  let body = fm ? fm.body : text
  let title = path.slice(path.lastIndexOf('/') + 1, -3).replace(/-/g, ' ')
  const heading = /^# (.+)\n?/.exec(body)
  if (heading) {
    title = heading[1].trim()
    body = body.slice(heading[0].length).replace(/^\n/, '')
  }
  const tags = readOptional(fields, 'tags')
  return {
    id: readOptional(fields, 'id'),
    title,
    body: body.replace(/\n+$/, ''),
    pinned: fields.angeheftet === 'ja',
    archived: fields.archiviert === 'ja',
    color: readOptional(fields, 'farbe'),
    tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    createdAt: readOptional(fields, 'erstellt'),
  }
}

// ——— Tage ———

export function lifeDayPath(date: string): string {
  return `${LIFE_DAYS_DIR}/${date}.md`
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')
}

/** Tracker-Zusammenfassung eines Tages (wird beim Einlesen ignoriert). */
function trackerLines(snapshot: LifeSnapshot, date: string): string[] {
  const configs = new Map(snapshot.moduleConfigs.map((c) => [c.moduleId, c]))
  const lines: string[] = []
  for (const def of MODULES) {
    const logs = snapshot.logs.filter((l) => l.moduleId === def.id && l.date === date)
    if (logs.length === 0) continue
    const goal = configs.get(def.id)?.goal ?? def.goal ?? null
    let value: string
    if (def.kind === 'supplements') value = `${logs.length} genommen`
    else if (def.kind === 'people') value = `${logs.length} Kontakt${logs.length === 1 ? '' : 'e'}`
    else if (def.kind === 'streak') value = logs.some((l) => l.data?.reset) ? 'zurückgesetzt' : 'eingetragen'
    else if (def.kind === 'cycle') value = 'Periode'
    else if (def.kind === 'scale') {
      const last = [...logs].sort((a, b) => compareCodeUnits(a.at, b.at)).at(-1)!.value
      value = `${def.scale?.[last - 1] ?? ''} ${last}/5`.trim()
    } else if (def.kind === 'counter' || def.kind === 'glass' || def.kind === 'timer' || def.kind === 'breath') {
      const sum = logs.reduce((s, l) => s + l.value, 0)
      const unit = def.kind === 'timer' || def.kind === 'breath' ? 'Min' : (def.unit ?? '')
      value = `${formatNumber(sum)} ${unit}`.trim() + (goal != null && def.kind !== 'timer' ? ` (Ziel ${formatNumber(goal)})` : '')
    } else {
      const last = [...logs].sort((a, b) => compareCodeUnits(a.at, b.at)).at(-1)!.value
      value = `${formatNumber(last)} ${def.unit ?? ''}`.trim()
    }
    lines.push(`- ${def.icon} ${def.title}: ${value}`)
  }
  const habits = snapshot.habitChecks.filter((h) => h.date === date)
  for (const check of [...habits].sort((a, b) => compareCodeUnits(a.habitId, b.habitId))) {
    const title = configs.get(check.moduleId)?.habits.find((h) => h.id === check.habitId)?.title
    if (title) lines.push(`- [x] ${title}`)
  }
  return lines
}

export function lifeDayDates(snapshot: LifeSnapshot): string[] {
  const dates = new Set<string>()
  for (const j of snapshot.journal) if (j.text.trim() || j.gratitude.length || j.mood != null) dates.add(j.date)
  for (const l of snapshot.logs) dates.add(l.date)
  for (const h of snapshot.habitChecks) dates.add(h.date)
  return [...dates].sort(compareCodeUnits)
}

export function renderLifeDay(snapshot: LifeSnapshot, date: string): string {
  const entry = snapshot.journal.find((j) => j.date === date)
  const fm = renderFrontmatter([
    ['typ', 'questday-tagebuch'],
    ['datum', date],
    ['stimmung', entry?.mood != null ? String(entry.mood) : 'null'],
  ])
  const heading = format(parseISO(date), 'EEEE, d. MMMM yyyy', { locale: de })
  const gratitude = (entry?.gratitude ?? []).map((g) => `- ${g.replace(/\n/g, ' ')}`).join('\n')
  const tracker = trackerLines(snapshot, date)
  return normalizeFileContent(
    [
      fm,
      `# ${heading}`,
      '',
      '## Dankbarkeit',
      gratitude,
      '',
      '## Tagebuch',
      (entry?.text ?? '').replace(/\n+$/, ''),
      '',
      '## Tracker',
      '> Wird von der App erzeugt – Änderungen hier werden überschrieben.',
      ...tracker,
    ].join('\n'),
  )
}

export interface ParsedLifeDay {
  mood: number | null
  gratitude: string[]
  text: string
}

export function parseLifeDay(content: string): ParsedLifeDay | null {
  const fm = parseFrontmatter(content.replace(/\r\n?/g, '\n'))
  if (!fm || fm.fields.typ !== 'questday-tagebuch') return null
  const moodRaw = readOptional(fm.fields, 'stimmung')
  const mood = moodRaw != null && /^[1-5]$/.test(moodRaw) ? Number(moodRaw) : null
  const body = fm.body
  const gIdx = body.indexOf('## Dankbarkeit')
  const tIdx = body.indexOf('## Tagebuch')
  const trIdx = body.lastIndexOf('## Tracker')
  const gratitudeBlock = gIdx >= 0 ? body.slice(gIdx + 14, tIdx >= 0 ? tIdx : undefined) : ''
  const gratitude = gratitudeBlock
    .split('\n')
    .map((l) => /^\s*[-*]\s+(.+)$/.exec(l)?.[1]?.trim())
    .filter((g): g is string => !!g)
  const text = tIdx >= 0 ? body.slice(tIdx + 11, trIdx > tIdx ? trIdx : undefined).replace(/^\n/, '').replace(/\n+$/, '') : ''
  return { mood, gratitude, text }
}

export function renderLifeFiles(snapshot: LifeSnapshot): Map<string, string> {
  const files = new Map<string, string>()
  const { notes, journal, ...tables } = snapshot
  void journal
  files.set(LIFE_DATA_PATH, renderLifeData(tables))
  for (const note of notes) files.set(notePath(note), renderNote(note))
  for (const date of lifeDayDates(snapshot)) files.set(lifeDayPath(date), renderLifeDay(snapshot, date))
  return files
}
