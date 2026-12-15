import { db } from '../../db/db'
import { lifeDb } from './lifeDb'

/** Komplettes Backup beider Datenbanken als JSON-Datei. */
export async function exportBackup() {
  const dump: Record<string, Record<string, unknown[]>> = { core: {}, life: {} }
  for (const t of db.tables) dump.core[t.name] = await t.toArray()
  for (const t of lifeDb.tables) dump.life[t.name] = await t.toArray()
  const blob = new Blob([JSON.stringify({ app: 'questday', version: 2, exportedAt: new Date().toISOString(), ...dump }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `questday-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Stellt ein Backup wieder her (ersetzt alle lokalen Daten). */
export async function importBackup(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as { app?: string; core?: Record<string, unknown[]>; life?: Record<string, unknown[]> }
  if (data.app !== 'questday') throw new Error('Keine QuestDay-Sicherung.')
  let count = 0
  for (const [dbx, part] of [[db, data.core], [lifeDb, data.life]] as const) {
    if (!part) continue
    for (const t of dbx.tables) {
      const rows = part[t.name]
      if (!Array.isArray(rows)) continue
      await t.clear()
      await t.bulkPut(rows as never[])
      count += rows.length
    }
  }
  return count
}

export function exportCsv(rows: { moduleId: string; date: string; value: number; at: string }[]) {
  const csv = ['modul;datum;wert;zeit', ...rows.map((r) => `${r.moduleId};${r.date};${String(r.value).replace('.', ',')};${r.at}`)].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `tracker-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
