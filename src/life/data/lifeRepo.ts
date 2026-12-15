import { addDays, format, parseISO, differenceInCalendarDays, startOfWeek } from 'date-fns'
import { triggerAutoSync } from '../../features/obsidianSync/syncScheduler'
import { asciiSlug } from '../../features/obsidianSync/canonical'
import { MODULES, MEDAL_STEPS, moduleById, type ModuleDef } from '../modules/registry'
import { fitnessHistory } from '../vault/fitnessData'
import {
  lifeDb,
  uid,
  type JournalEntry,
  type LogEntry,
  type ModuleConfig,
  type Note,
  type Person,
  type Supplement,
  type TopGoal,
} from './lifeDb'

export const NOTES_VAULT_DIR = 'QuestDay/Life/Notizen'

export function iso(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

export function today(): string {
  return iso(new Date())
}

export function weekStartOf(date: string): string {
  return iso(startOfWeek(parseISO(date), { weekStartsOn: 1 }))
}

function changed() {
  triggerAutoSync()
}

/** Löscht einen Datensatz und hinterlässt einen Lösch-Marker für den Vault-Abgleich. */
async function removeTracked(table: 'logs' | 'habitChecks' | 'notes' | 'people' | 'supplements' | 'topGoals', key: string) {
  await lifeDb.transaction('rw', lifeDb.table(table), lifeDb.tombstones, async () => {
    await lifeDb.table(table).delete(key)
    await lifeDb.tombstones.put({ key: `${table}:${key}`, at: new Date().toISOString() })
  })
  changed()
}

// ——— Modul-Konfiguration ———

export function defaultConfig(def: ModuleDef, order: number): ModuleConfig {
  return {
    moduleId: def.id,
    enabled: def.defaultEnabled === true,
    order,
    goal: def.goal ?? null,
    size: 'full',
    habits: (def.habits ?? []).map((title, i) => ({ id: `${def.id}-h${i}`, title })),
    streakStart: null,
    bestStreak: 0,
  }
}

/** Liefert die Konfiguration aller Module, fehlende mit Standardwerten ergänzt. */
export async function loadConfigs(): Promise<ModuleConfig[]> {
  const stored = new Map((await lifeDb.moduleConfigs.toArray()).map((c) => [c.moduleId, c]))
  return MODULES.map((def, i) => stored.get(def.id) ?? defaultConfig(def, i)).sort((a, b) => a.order - b.order)
}

export async function saveConfig(config: ModuleConfig) {
  await lifeDb.moduleConfigs.put(config)
  changed()
}

export async function updateConfig(moduleId: string, patch: Partial<ModuleConfig>) {
  const configs = await loadConfigs()
  const current = configs.find((c) => c.moduleId === moduleId)
  if (!current) return
  await saveConfig({ ...current, ...patch })
}

export async function moveModule(moduleId: string, direction: -1 | 1) {
  const configs = await loadConfigs()
  const index = configs.findIndex((c) => c.moduleId === moduleId)
  const target = index + direction
  if (index < 0 || target < 0 || target >= configs.length) return
  const reordered = [...configs]
  ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
  await lifeDb.moduleConfigs.bulkPut(reordered.map((c, i) => ({ ...c, order: i })))
  changed()
}

export async function resetModuleData(moduleId: string) {
  const logs = await lifeDb.logs.where('moduleId').equals(moduleId).primaryKeys()
  for (const id of logs) await removeTracked('logs', id)
  const checks = await lifeDb.habitChecks.where('moduleId').equals(moduleId).primaryKeys()
  for (const id of checks) await removeTracked('habitChecks', id)
}

// ——— Logs ———

export async function addLog(moduleId: string, date: string, value: number, data?: LogEntry['data'], note?: string) {
  const entry: LogEntry = { id: uid(), moduleId, date, value, at: new Date().toISOString(), data, note }
  await lifeDb.logs.add(entry)
  changed()
  return entry
}

/** Ersetzt alle Logs eines Tages durch einen Wert (für Schlaf, Stimmung, Gewicht …). */
export async function setDayValue(moduleId: string, date: string, value: number, data?: LogEntry['data']) {
  const existing = await lifeDb.logs.where('[moduleId+date]').equals([moduleId, date]).toArray()
  for (const e of existing) await removeTracked('logs', e.id)
  return addLog(moduleId, date, value, data)
}

export async function undoLastLog(moduleId: string, date: string) {
  const entries = await lifeDb.logs.where('[moduleId+date]').equals([moduleId, date]).sortBy('at')
  const last = entries.at(-1)
  if (last) await removeTracked('logs', last.id)
}

export async function deleteLog(id: string) {
  await removeTracked('logs', id)
}

export function logsFor(moduleId: string, date: string) {
  return lifeDb.logs.where('[moduleId+date]').equals([moduleId, date]).sortBy('at')
}

/** Tageswert eines Moduls: Summe bei Zählern, sonst letzter Wert. */
export function dayValue(def: ModuleDef, logs: LogEntry[]): number | null {
  if (logs.length === 0) return null
  if (def.kind === 'counter' || def.kind === 'glass' || def.kind === 'timer' || def.kind === 'breath') {
    return logs.reduce((sum, l) => sum + l.value, 0)
  }
  return [...logs].sort((a, b) => a.at.localeCompare(b.at)).at(-1)!.value
}

/** Werte der letzten n Tage (ältester zuerst). */
export async function history(moduleId: string, endDate: string, days: number): Promise<{ date: string; value: number | null }[]> {
  const def = moduleById(moduleId)
  if (!def) return []
  if (def.kind.startsWith('fitness')) return fitnessHistory(def.kind, endDate, days)
  const start = iso(addDays(parseISO(endDate), -(days - 1)))
  const logs = await lifeDb.logs.where('moduleId').equals(moduleId).filter((l) => l.date >= start && l.date <= endDate).toArray()
  const byDate = new Map<string, LogEntry[]>()
  for (const l of logs) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l])
  return Array.from({ length: days }, (_, i) => {
    const date = iso(addDays(parseISO(start), i))
    return { date, value: dayValue(def, byDate.get(date) ?? []) }
  })
}

/** Fortschritt 0..1 eines Tageswerts gegen das Ziel; null = nicht messbar. */
export function progressOf(def: ModuleDef, goal: number | null, value: number | null): number | null {
  if (def.kind === 'scale') {
    if (value == null) return 0
    return def.lowerIsBetter ? (5 - value) / 4 : (value - 1) / 4
  }
  if (def.kind === 'sleep') return value == null ? 0 : Math.min(1, value / (goal ?? 8))
  if (def.kind === 'timer') return value == null ? 0 : Math.min(1, value / (def.minutes ?? 10))
  if (goal == null || goal <= 0) return null
  if (def.lowerIsBetter) return value == null ? 1 : value <= goal ? 1 : Math.max(0, 1 - (value - goal) / goal)
  return value == null ? 0 : Math.min(1, value / goal)
}

export type Status = 'start' | 'getting-there' | 'on-track' | 'done' | 'over'

export function statusOf(def: ModuleDef, progress: number | null, value: number | null, goal: number | null): Status {
  if (def.lowerIsBetter && goal != null && value != null && value > goal) return 'over'
  if (progress == null) return value == null ? 'start' : 'on-track'
  if (progress >= 1) return 'done'
  if (progress >= 0.6) return 'on-track'
  if (progress > 0) return 'getting-there'
  return 'start'
}

export const STATUS_LABEL: Record<Status, string> = {
  start: 'Los geht\'s',
  'getting-there': 'Auf dem Weg',
  'on-track': 'Gut dabei',
  done: 'Geschafft',
  over: 'Über dem Limit',
}

// ——— Gewohnheiten ———

export async function toggleHabit(moduleId: string, habitId: string, date: string) {
  const existing = await lifeDb.habitChecks.where('[habitId+date]').equals([habitId, date]).first()
  if (existing) await removeTracked('habitChecks', existing.id)
  else {
    await lifeDb.habitChecks.add({ id: uid(), moduleId, habitId, date })
    changed()
  }
}

// ——— Streaks ———

export function streakDays(start: string | null | undefined, date: string): number {
  if (!start) return 0
  return Math.max(0, differenceInCalendarDays(parseISO(date), parseISO(start)) + 1)
}

export function nextMedal(days: number): number | null {
  return MEDAL_STEPS.find((s) => s > days) ?? null
}

export async function startStreak(moduleId: string, date: string) {
  await updateConfig(moduleId, { streakStart: date })
}

export async function resetStreak(moduleId: string, date: string) {
  const config = (await loadConfigs()).find((c) => c.moduleId === moduleId)
  if (!config) return
  const days = streakDays(config.streakStart, date) - 1
  await saveConfig({ ...config, streakStart: date, bestStreak: Math.max(config.bestStreak ?? 0, days) })
  await addLog(moduleId, date, 0, { reset: true }, 'Streak zurückgesetzt')
}

export async function awardMedalsIfNew(moduleId: string, days: number, date: string) {
  for (const step of MEDAL_STEPS.filter((s) => s <= days)) {
    const id = `${moduleId}:${step}`
    if (!(await lifeDb.medals.get(id))) {
      await lifeDb.medals.put({ id, moduleId, label: `${step} ${step === 1 ? 'Tag' : 'Tage'}`, date })
      changed()
    }
  }
}

// ——— Notizen ———

export async function saveNote(input: Partial<Note> & { title: string }) {
  const now = new Date().toISOString()
  const existing = input.id ? await lifeDb.notes.get(input.id) : undefined
  const id = existing?.id ?? uid()
  const note: Note = {
    id,
    title: input.title,
    body: input.body ?? existing?.body ?? '',
    color: input.color !== undefined ? input.color : (existing?.color ?? null),
    pinned: input.pinned ?? existing?.pinned ?? false,
    tags: input.tags ?? existing?.tags ?? [],
    archived: input.archived ?? existing?.archived ?? false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    vaultPath: existing?.vaultPath ?? `${NOTES_VAULT_DIR}/${asciiSlug(input.title || 'notiz')}-${id.slice(0, 8)}.md`,
  }
  await lifeDb.notes.put(note)
  changed()
  return note
}

export function deleteNote(id: string) {
  return removeTracked('notes', id)
}

// ——— Menschen ———

export async function savePerson(p: Omit<Person, 'id'> & { id?: string }) {
  await lifeDb.people.put({ ...p, id: p.id ?? uid() })
  changed()
}
export function deletePerson(id: string) {
  return removeTracked('people', id)
}
export async function markContacted(id: string, date: string) {
  await lifeDb.people.update(id, { lastContact: date })
  await addLog('people', date, 1, { personId: id })
}

// ——— Supplements ———

export async function saveSupplement(s: Omit<Supplement, 'id' | 'order'> & { id?: string; order?: number }) {
  const count = await lifeDb.supplements.count()
  await lifeDb.supplements.put({ ...s, id: s.id ?? uid(), order: s.order ?? count })
  changed()
}
export function deleteSupplement(id: string) {
  return removeTracked('supplements', id)
}
export async function toggleSupplementTaken(supplementId: string, date: string) {
  const logs = await logsFor('supplements', date)
  const taken = logs.find((l) => l.data?.supplementId === supplementId)
  if (taken) await removeTracked('logs', taken.id)
  else await addLog('supplements', date, 1, { supplementId, time: format(new Date(), 'HH:mm') })
}

/** Liest Supplements aus freiem Text (z. B. Arztbrief): „Vitamin D 1000 IE morgens". */
export function parseDoctorNote(text: string): { name: string; dose: string; time: string }[] {
  const timeWords: Record<string, string> = { morgens: '08:00', früh: '08:00', mittags: '12:30', abends: '19:00', nachts: '22:00', 'zur nacht': '22:00' }
  return text
    .split(/\n|;|,(?![^(]*\))/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      let time = '08:00'
      const lower = line.toLowerCase()
      const clock = /(\d{1,2})[:.](\d{2})/.exec(line)
      if (clock) time = `${clock[1].padStart(2, '0')}:${clock[2]}`
      else for (const [w, t] of Object.entries(timeWords)) if (lower.includes(w)) time = t
      const doseMatch = /(\d+[.,]?\d*\s?(mg|µg|mcg|ie|i\.e\.|g|ml|tabl\w*|kps\w*|tropfen))/i.exec(line)
      const dose = doseMatch ? doseMatch[1] : ''
      const name = line
        .replace(doseMatch?.[1] ?? '', '')
        .replace(/(\d{1,2})[:.](\d{2})/, '')
        .replace(/\b(morgens|früh|mittags|abends|nachts|zur nacht|täglich|1x|2x|uhr)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
      return { name: name || line, dose, time }
    })
}

// ——— Top-Ziele ———

export async function saveTopGoal(g: Omit<TopGoal, 'id' | 'order'> & { id?: string; order?: number }) {
  const count = await lifeDb.topGoals.where('year').equals(g.year).count()
  await lifeDb.topGoals.put({ ...g, id: g.id ?? uid(), order: g.order ?? count })
  changed()
}
export function deleteTopGoal(id: string) {
  return removeTracked('topGoals', id)
}
export async function moveTopGoal(year: number, id: string, direction: -1 | 1) {
  const list = await lifeDb.topGoals.where('year').equals(year).sortBy('order')
  const i = list.findIndex((g) => g.id === id)
  const j = i + direction
  if (i < 0 || j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
  await lifeDb.topGoals.bulkPut(list.map((g, order) => ({ ...g, order })))
  changed()
}

// ——— Tagebuch, Check-in, Life Wheel, Jahr ———

export async function saveJournal(date: string, patch: Partial<Omit<JournalEntry, 'date'>>) {
  const existing = await lifeDb.journal.get(date)
  await lifeDb.journal.put({
    date,
    text: patch.text ?? existing?.text ?? '',
    gratitude: patch.gratitude ?? existing?.gratitude ?? [],
    mood: patch.mood !== undefined ? patch.mood : (existing?.mood ?? null),
    updatedAt: new Date().toISOString(),
  })
  changed()
}

export async function saveCheckin(week: string, data: { rating: number; wins: string; lessons: string; nextFocus: string }) {
  await lifeDb.checkins.put({ week, ...data, createdAt: new Date().toISOString() })
  changed()
}

export async function setAreaScore(id: string, score: number) {
  const existing = await lifeDb.lifeAreas.get(id)
  await lifeDb.lifeAreas.put({ id, score, focus: existing?.focus ?? false, updatedAt: new Date().toISOString() })
  changed()
}

export async function toggleAreaFocus(id: string) {
  const existing = await lifeDb.lifeAreas.get(id)
  await lifeDb.lifeAreas.put({ id, score: existing?.score ?? 5, focus: !existing?.focus, updatedAt: new Date().toISOString() })
  changed()
}

export async function saveYearPlan(year: number, patch: { word?: string; vision?: string }) {
  const existing = await lifeDb.yearPlans.get(year)
  await lifeDb.yearPlans.put({ year, word: patch.word ?? existing?.word ?? '', vision: patch.vision ?? existing?.vision ?? '' })
  changed()
}
