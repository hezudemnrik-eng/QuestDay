import { emptyOutcome, type ImportOutcome } from '../../features/obsidianSync/import/applyFiles'
import { LEGACY_SUPPLEMENT_MODULE, lifeDb, type Note } from '../data/lifeDb'
import {
  TABLE_KEYS,
  classifyLifePath,
  parseLifeData,
  parseLifeDay,
  parseNote,
  renderLifeFiles,
  type LifeDataTables,
  type LifeSnapshot,
} from './lifeVaultFormat'

export async function loadLifeSnapshot(): Promise<LifeSnapshot> {
  const [logs, moduleConfigs, habitChecks, people, supplements, topGoals, checkins, lifeAreas, yearPlans, medals, tombstones, notes, journal] =
    await Promise.all([
      lifeDb.logs.toArray(),
      lifeDb.moduleConfigs.toArray(),
      lifeDb.habitChecks.toArray(),
      lifeDb.people.toArray(),
      lifeDb.supplements.toArray(),
      lifeDb.topGoals.toArray(),
      lifeDb.checkins.toArray(),
      lifeDb.lifeAreas.toArray(),
      lifeDb.yearPlans.toArray(),
      lifeDb.medals.toArray(),
      lifeDb.tombstones.toArray(),
      lifeDb.notes.toArray(),
      lifeDb.journal.toArray(),
    ])
  return { logs, moduleConfigs, habitChecks, people, supplements, topGoals, checkins, lifeAreas, yearPlans, medals, tombstones, notes, journal }
}

export async function renderLifeVault(): Promise<Map<string, string>> {
  return renderLifeFiles(await loadLifeSnapshot())
}

export function isLifePath(path: string): boolean {
  return classifyLifePath(path) !== null
}

/** Wendet eine geänderte Life-Datei aus dem Repo an. `null` = nicht verstanden (Quarantäne). */
export async function applyLifePath(path: string, content: string): Promise<ImportOutcome | null> {
  const classified = classifyLifePath(path)
  if (!classified) return null
  if (classified.kind === 'lifeData') {
    const parsed = parseLifeData(content)
    return parsed ? mergeLifeData(parsed) : null
  }
  if (classified.kind === 'lifeNote') return applyNote(path, content)
  const parsed = parseLifeDay(content)
  if (!parsed) return null
  const outcome = emptyOutcome()
  const date = classified.dateStr!
  const existing = await lifeDb.journal.get(date)
  const same =
    existing &&
    existing.text === parsed.text &&
    existing.mood === parsed.mood &&
    existing.gratitude.join('\n') === parsed.gratitude.join('\n')
  const empty = !parsed.text && parsed.gratitude.length === 0 && parsed.mood == null
  if (!same && !(empty && !existing)) {
    await lifeDb.journal.put({ date, ...parsed, updatedAt: new Date().toISOString() })
    if (existing) outcome.updated++
    else outcome.created++
  }
  return outcome
}

/** Das Repo gewinnt: Datensätze werden übernommen, Lösch-Marker beider Seiten gelten. */
export async function mergeLifeData(remote: LifeDataTables): Promise<ImportOutcome> {
  const outcome = emptyOutcome()
  const tableNames = Object.keys(TABLE_KEYS).filter((n) => n !== 'tombstones') as (keyof LifeDataTables)[]
  await lifeDb.transaction('rw', lifeDb.tables, async () => {
    for (const t of remote.tombstones) {
      if (!t || typeof t.key !== 'string') continue
      await lifeDb.tombstones.put(t)
      const sep = t.key.indexOf(':')
      const table = t.key.slice(0, sep)
      const key = t.key.slice(sep + 1)
      if (['logs', 'habitChecks', 'notes', 'people', 'supplements', 'topGoals'].includes(table)) {
        if (await lifeDb.table(table).get(key)) {
          await lifeDb.table(table).delete(key)
          outcome.deleted++
        }
      }
    }
    const dead = new Set((await lifeDb.tombstones.toArray()).map((t) => t.key))
    for (const name of tableNames) {
      const keyField = TABLE_KEYS[name]
      const table = lifeDb.table(name)
      for (const row of remote[name] as unknown as Record<string, unknown>[]) {
        const key = row[keyField]
        if (key === undefined || key === null) continue
        // Stand eines Geräts mit älterer Version: Plan-Häkchen gehören jetzt zum Supplements-Modul.
        if (name === 'logs' && row.moduleId === LEGACY_SUPPLEMENT_MODULE) row.moduleId = 'supplements'
        if (name === 'moduleConfigs' && row.moduleId === LEGACY_SUPPLEMENT_MODULE) continue
        if (dead.has(`${name}:${String(key)}`)) continue
        const local = await table.get(key as string)
        if (!local) outcome.created++
        else if (JSON.stringify(local) !== JSON.stringify(row)) outcome.updated++
        else continue
        await table.put(row)
      }
    }
  })
  return outcome
}

async function applyNote(path: string, content: string): Promise<ImportOutcome> {
  const outcome = emptyOutcome()
  const parsed = parseNote(path, content)
  // Ohne ID (in Obsidian angelegt): stabile ID aus dem Pfad, damit jedes Gerät dieselbe vergibt.
  const id = parsed.id ?? `vault-${path.slice(path.lastIndexOf('/') + 1, -3)}`
  if (await lifeDb.tombstones.get(`notes:${id}`)) return outcome
  const existing = await lifeDb.notes.get(id)
  const note: Note = {
    id,
    title: parsed.title,
    body: parsed.body,
    pinned: parsed.pinned,
    archived: parsed.archived,
    color: parsed.color,
    tags: parsed.tags,
    createdAt: parsed.createdAt ?? existing?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    vaultPath: path,
  }
  if (existing) {
    const same =
      existing.title === note.title &&
      existing.body === note.body &&
      existing.pinned === note.pinned &&
      existing.archived === note.archived &&
      existing.color === note.color &&
      existing.tags.join(',') === note.tags.join(',') &&
      existing.vaultPath === path
    if (same) return outcome
    outcome.updated++
  } else outcome.created++
  await lifeDb.notes.put(note)
  return outcome
}
