import Dexie, { type Table } from 'dexie'

/** Ein Messwert eines Moduls an einem Tag (Wasser-Glas, Seiten, Schlafstunden …). */
export interface LogEntry {
  id: string
  moduleId: string
  /** yyyy-MM-dd */
  date: string
  value: number
  /** ISO-Zeitstempel der Eingabe. */
  at: string
  note?: string
  /** Frei für modulspezifische Zusatzdaten (z. B. Schlaf von/bis). */
  data?: Record<string, string | number | boolean>
}

/** Nutzer-Einstellungen pro Modul. */
export interface ModuleConfig {
  moduleId: string
  enabled: boolean
  order: number
  goal: number | null
  size: 'full' | 'compact'
  /** Eigene Gewohnheiten unter dem Modul (z. B. „Kein Koffein nach 14 Uhr"). */
  habits: { id: string; title: string }[]
  /** Startdatum für Streak-Module. */
  streakStart?: string | null
  /** Bester Streak in Tagen. */
  bestStreak?: number
}

export interface HabitCheck {
  id: string
  moduleId: string
  habitId: string
  date: string
}

export interface Note {
  id: string
  title: string
  body: string
  color: string | null
  pinned: boolean
  tags: string[]
  createdAt: string
  updatedAt: string
  archived: boolean
  /** Fester Pfad im Obsidian-Vault, beim Anlegen vergeben (Umbenennen erzeugt keine Dublette). */
  vaultPath?: string
}

export interface Person {
  id: string
  name: string
  emoji: string
  /** Wunsch-Rhythmus in Tagen. */
  everyDays: number
  lastContact: string | null
  birthday: string | null
  notes: string
}

export interface Supplement {
  id: string
  name: string
  time: string
  dose: string
  color: string
  fromDoctor: boolean
  order: number
}

export interface TopGoal {
  id: string
  year: number
  title: string
  area: string
  done: boolean
  order: number
}

export interface JournalEntry {
  /** yyyy-MM-dd */
  date: string
  text: string
  gratitude: string[]
  mood: number | null
  updatedAt: string
}

export interface WeeklyCheckin {
  /** Montag der Woche, yyyy-MM-dd */
  week: string
  rating: number
  wins: string
  lessons: string
  nextFocus: string
  createdAt: string
}

export interface LifeArea {
  id: string
  score: number
  focus: boolean
  updatedAt: string
}

export interface YearPlan {
  year: number
  word: string
  vision: string
}

export interface MedalEarned {
  id: string
  moduleId: string
  label: string
  date: string
}

/** Lösch-Marker, damit Gelöschtes beim Vault-Abgleich nicht von anderen Geräten zurückkommt. */
export interface Tombstone {
  /** "<tabelle>:<schlüssel>" */
  key: string
  at: string
}

export type { ExternalDoc } from '../vault/fitnessFormat'
import type { ExternalDoc } from '../vault/fitnessFormat'

class LifeDB extends Dexie {
  logs!: Table<LogEntry, string>
  moduleConfigs!: Table<ModuleConfig, string>
  habitChecks!: Table<HabitCheck, string>
  notes!: Table<Note, string>
  people!: Table<Person, string>
  supplements!: Table<Supplement, string>
  topGoals!: Table<TopGoal, string>
  journal!: Table<JournalEntry, string>
  checkins!: Table<WeeklyCheckin, string>
  lifeAreas!: Table<LifeArea, string>
  yearPlans!: Table<YearPlan, number>
  medals!: Table<MedalEarned, string>
  tombstones!: Table<Tombstone, string>
  /** Nur gelesen: Dateien der Fitness-App aus dem Vault (Ernährung, Training, Gewicht …). */
  vaultDocs!: Table<ExternalDoc, string>

  constructor() {
    // Eigene Datenbank, damit der Obsidian-Sync der Aufgaben/Ziele unberührt bleibt.
    super('questday-life')
    this.version(1).stores({
      logs: 'id, moduleId, date, [moduleId+date]',
      moduleConfigs: 'moduleId, order',
      habitChecks: 'id, moduleId, date, [moduleId+date], [habitId+date]',
      notes: 'id, pinned, updatedAt, archived',
      people: 'id, name',
      supplements: 'id, order',
      topGoals: 'id, year, order',
      journal: 'date',
      checkins: 'week',
      lifeAreas: 'id',
      yearPlans: 'year',
      medals: 'id, moduleId, date',
    })
    this.version(2).stores({ tombstones: 'key' })
    this.version(3).stores({ vaultDocs: 'path, typ, date, [typ+date]' })
    // Supplement-Plan und Supplements sind ein Modul: Häkchen des alten Plan-Moduls übernehmen.
    this.version(4).stores({}).upgrade(async (tx) => {
      await tx.table('logs').where('moduleId').equals(LEGACY_SUPPLEMENT_MODULE).modify({ moduleId: 'supplements' })
      await tx.table('moduleConfigs').delete(LEGACY_SUPPLEMENT_MODULE)
    })
  }
}

/** Früheres eigenes Modul für den Supplement-Plan der Fitness-App. */
export const LEGACY_SUPPLEMENT_MODULE = 'fit-supplements'

export const lifeDb = new LifeDB()

export function uid(): string {
  return crypto.randomUUID()
}
