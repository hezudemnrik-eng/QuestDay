/**
 * Lesende Parser für die Dateien, die die Fitness-App in den Vault schreibt.
 * QuestDay schreibt diese Dateien nie – die Fitness-App ist dort die Autorität.
 */
import { parseFrontmatter } from '../../features/obsidianSync/frontmatter'

/** Ordner/Dateien, die QuestDay nur liest. */
const EXCLUDED_PREFIXES = ['QuestDay/', '99-Archiv/', '.trash/', '.obsidian/', '.github/', 'scripts/', 'App/']

export function isExternalPath(path: string): boolean {
  if (!path.toLowerCase().endsWith('.md')) return false
  if (EXCLUDED_PREFIXES.some((p) => path.startsWith(p))) return false
  if (path === 'README.md' || path === 'CLAUDE.md') return false
  return !path.split('/').some((part) => part.startsWith('.'))
}

function num(v: string | undefined): number | null {
  if (v == null) return null
  const n = Number(v.trim().replace(',', '.'))
  return v.trim() !== '' && Number.isFinite(n) ? n : null
}

export interface FoodItem {
  name: string
  grams: number | null
  kcal: number | null
  checked: boolean | null
}

export interface Meal {
  name: string
  items: FoodItem[]
}

export interface NutritionDay {
  date: string
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  goalKcal: number | null
  goalProtein: number | null
  goalCarbs: number | null
  goalFat: number | null
  meals: Meal[]
}

export interface TrainingSet {
  done: boolean
  reps: number | null
  kg: number | null
}

export interface Exercise {
  name: string
  technique: number | null
  sets: TrainingSet[]
}

export interface TrainingDay {
  date: string
  plan: string | null
  start: string | null
  end: string | null
  minutes: number | null
  exercises: Exercise[]
}

export interface WeightRow {
  date: string
  weight: number | null
  bodyFat: number | null
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  waist: number | null
  arm: number | null
  chest: number | null
  leg: number | null
  note: string
}

export interface SupplementPlanItem {
  plan: string
  name: string
  dose: string
  time: string
}

export type ParsedExternal =
  | { kind: 'nutrition'; data: NutritionDay }
  | { kind: 'training'; data: TrainingDay }
  | { kind: 'weight'; data: WeightRow[] }
  | { kind: 'supplements'; data: SupplementPlanItem[] }
  | { kind: 'athlete'; data: Record<string, string> }
  | { kind: 'document'; data: null }

export interface ExternalDoc {
  path: string
  sha: string
  typ: string
  /** yyyy-MM-dd, wenn die Datei zu einem Tag gehört. */
  date: string | null
  title: string
  fields: Record<string, string>
  body: string
  parsed: ParsedExternal
}

/** „- [x] Reis (roh) – 100g (349 kcal)" bzw. ohne Checkbox. */
const FOOD_RE = /^-\s+(?:\[([ xX])\]\s+)?(.+?)\s+[–-]\s+([\d.,]+)\s*g\s*(?:\((\d+(?:[.,]\d+)?)\s*kcal\))?\s*$/

export function parseMeals(body: string): Meal[] {
  const meals: Meal[] = []
  let current: Meal | null = null
  for (const line of body.split('\n')) {
    const heading = /^#{2,4}\s+(.+)$/.exec(line)
    if (heading) {
      current = { name: heading[1].trim(), items: [] }
      meals.push(current)
      continue
    }
    const m = FOOD_RE.exec(line.trim())
    if (m && current) {
      current.items.push({ name: m[2].trim(), grams: num(m[3]), kcal: num(m[4]), checked: m[1] == null ? null : m[1] !== ' ' })
    }
  }
  return meals.filter((meal) => meal.items.length > 0)
}

export function parseNutrition(date: string, fields: Record<string, string>, body: string): NutritionDay {
  return {
    date,
    kcal: num(fields.kalorien),
    protein: num(fields.protein_g),
    carbs: num(fields.kohlenhydrate_g),
    fat: num(fields.fett_g),
    goalKcal: num(fields.ziel_kalorien),
    goalProtein: num(fields.ziel_protein_g),
    goalCarbs: num(fields.ziel_kohlenhydrate_g),
    goalFat: num(fields.ziel_fett_g),
    meals: parseMeals(body),
  }
}

/** „- [x] Satz 1 · 7 Wdh. · 80 kg" */
const SET_RE = /^-\s+\[([ xX])\]\s+Satz\s+\d+(?:\s*·\s*([\d.,]+)\s*Wdh\.?)?(?:\s*·\s*([\d.,]+)\s*kg)?/

export function parseTraining(date: string, fields: Record<string, string>, body: string): TrainingDay {
  const exercises: Exercise[] = []
  let current: Exercise | null = null
  for (const raw of body.split('\n')) {
    const line = raw.trim()
    const heading = /^#{2,4}\s+(.+)$/.exec(line)
    if (heading) {
      current = { name: heading[1].trim(), technique: null, sets: [] }
      exercises.push(current)
      continue
    }
    if (!current) continue
    const tech = /^_?Technik:\s*(\d+)\s*\/\s*5_?$/.exec(line)
    if (tech) {
      current.technique = Number(tech[1])
      continue
    }
    const s = SET_RE.exec(line)
    if (s) current.sets.push({ done: s[1] !== ' ', reps: num(s[2]), kg: num(s[3]) })
  }
  return {
    date,
    plan: fields.plan ?? null,
    start: fields.start ?? null,
    end: fields.ende ?? null,
    minutes: num(fields.dauer_min),
    exercises: exercises.filter((e) => e.sets.length > 0),
  }
}

/** Liest Markdown-Tabellen: erste Zeile Kopf, zweite Trenner. */
export function parseTables(body: string): { header: string[]; rows: string[][] }[] {
  const tables: { header: string[]; rows: string[][] }[] = []
  const lines = body.split('\n')
  const cells = (line: string) =>
    line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].trim().startsWith('|') && /^\|?\s*:?-{3,}/.test(lines[i + 1].trim())) {
      const header = cells(lines[i])
      const rows: string[][] = []
      let j = i + 2
      while (j < lines.length && lines[j].trim().startsWith('|')) rows.push(cells(lines[j++]))
      tables.push({ header, rows })
      i = j - 1
    }
  }
  return tables
}

export function parseWeight(body: string): WeightRow[] {
  const table = parseTables(body).find((t) => t.header[0]?.toLowerCase() === 'datum')
  if (!table) return []
  const col = (name: string) => table.header.findIndex((h) => h.toLowerCase().startsWith(name.toLowerCase()))
  const idx = {
    weight: col('Gewicht'), bodyFat: col('KFA'), kcal: col('kcal'), protein: col('Protein'), carbs: col('KH'), fat: col('Fett'),
    waist: col('Bauch'), arm: col('Arm'), chest: col('Brust'), leg: col('Bein'), note: col('Notiz'),
  }
  const at = (row: string[], i: number) => (i >= 0 ? row[i] : undefined)
  return table.rows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0] ?? ''))
    .map((r) => ({
      date: r[0],
      weight: num(at(r, idx.weight)), bodyFat: num(at(r, idx.bodyFat)), kcal: num(at(r, idx.kcal)),
      protein: num(at(r, idx.protein)), carbs: num(at(r, idx.carbs)), fat: num(at(r, idx.fat)),
      waist: num(at(r, idx.waist)), arm: num(at(r, idx.arm)), chest: num(at(r, idx.chest)), leg: num(at(r, idx.leg)),
      note: at(r, idx.note) ?? '',
    }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** „- **Omega-3** – 3 Kapseln, Morgens" unter „## Plan: Basis". */
export function parseSupplementPlan(body: string): SupplementPlanItem[] {
  const items: SupplementPlanItem[] = []
  let plan = ''
  for (const raw of body.split('\n')) {
    const line = raw.trim()
    const h = /^#{2,3}\s+(?:Plan:\s*)?(.+)$/.exec(line)
    if (h) {
      plan = h[1].trim()
      continue
    }
    const m = /^-\s+\*\*(.+?)\*\*\s*[–-]\s*(.+)$/.exec(line)
    if (m) {
      const rest = m[2]
      const comma = rest.lastIndexOf(',')
      items.push({ plan, name: m[1].trim(), dose: comma >= 0 ? rest.slice(0, comma).trim() : rest.trim(), time: comma >= 0 ? rest.slice(comma + 1).trim() : '' })
    }
  }
  return items
}

function titleOf(path: string, fields: Record<string, string>, body: string): string {
  const h1 = /^#\s+(.+)$/m.exec(body)
  if (fields.name) return fields.name
  if (h1) return h1[1].trim()
  return path.slice(path.lastIndexOf('/') + 1, -3).replace(/[-_]/g, ' ')
}

export function parseExternal(path: string, sha: string, content: string): ExternalDoc {
  const text = content.replace(/\r\n?/g, '\n')
  const fm = parseFrontmatter(text)
  const fields = fm?.fields ?? {}
  const body = fm ? fm.body : text
  const typ = (fields.typ ?? '').toLowerCase()
  const fileDate = /(\d{4}-\d{2}-\d{2})/.exec(path.slice(path.lastIndexOf('/') + 1))?.[1] ?? null
  const date = /^\d{4}-\d{2}-\d{2}$/.test(fields.datum ?? '') ? fields.datum : fileDate
  let parsed: ParsedExternal = { kind: 'document', data: null }
  if (typ === 'ernaehrung' && date) parsed = { kind: 'nutrition', data: parseNutrition(date, fields, body) }
  else if (typ === 'training' && date) parsed = { kind: 'training', data: parseTraining(date, fields, body) }
  else if (typ === 'gewicht') parsed = { kind: 'weight', data: parseWeight(body) }
  else if (typ === 'supplemente') parsed = { kind: 'supplements', data: parseSupplementPlan(body) }
  else if (typ === 'athlet') parsed = { kind: 'athlete', data: fields }
  return { path, sha, typ: typ || 'notiz', date, title: titleOf(path, fields, body), fields, body, parsed }
}

/** Anzeigename je Dateityp für die Vault-Ablage. */
export const TYP_LABEL: Record<string, string> = {
  ernaehrung: 'Ernährungs-Logs',
  training: 'Trainings',
  gewicht: 'Gewicht',
  supplemente: 'Supplemente',
  athlet: 'Athlet',
  trainingsplaene: 'Trainingspläne',
  ernaehrungsplan: 'Ernährungsplan',
  rezept: 'Rezepte',
  auswertung: 'Auswertungen',
  bericht: 'Berichte',
  fragebogen: 'Fragebögen',
  lebensmittel: 'Lebensmittel',
  'lebensmittel-neu': 'Lebensmittel',
  uebungen: 'Übungen',
  'supplement-datenbank': 'Supplemente',
  todo: 'Sonstiges',
  notiz: 'Sonstiges',
}
