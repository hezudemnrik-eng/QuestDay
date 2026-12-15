import { addDays, format, parseISO } from 'date-fns'
import { lifeDb } from '../data/lifeDb'
import type { NutritionDay, SupplementPlanItem, TrainingDay, WeightRow } from './fitnessFormat'

function iso(d: Date) {
  return format(d, 'yyyy-MM-dd')
}

export async function nutritionOn(date: string): Promise<NutritionDay | null> {
  const doc = await lifeDb.vaultDocs.where('[typ+date]').equals(['ernaehrung', date]).first()
  return doc?.parsed.kind === 'nutrition' ? doc.parsed.data : null
}

export async function nutritionRange(from: string, to: string): Promise<NutritionDay[]> {
  const docs = await lifeDb.vaultDocs.where('[typ+date]').between(['ernaehrung', from], ['ernaehrung', to], true, true).toArray()
  return docs.flatMap((d) => (d.parsed.kind === 'nutrition' ? [d.parsed.data] : []))
}

export async function trainingsRange(from: string, to: string): Promise<TrainingDay[]> {
  const docs = await lifeDb.vaultDocs.where('[typ+date]').between(['training', from], ['training', to], true, true).toArray()
  return docs.flatMap((d) => (d.parsed.kind === 'training' ? [d.parsed.data] : []))
}

export async function allTrainings(): Promise<TrainingDay[]> {
  const docs = await lifeDb.vaultDocs.where('typ').equals('training').toArray()
  return docs.flatMap((d) => (d.parsed.kind === 'training' ? [d.parsed.data] : [])).sort((a, b) => (a.date < b.date ? -1 : 1))
}

export async function weightRows(): Promise<WeightRow[]> {
  const doc = await lifeDb.vaultDocs.where('typ').equals('gewicht').first()
  return doc?.parsed.kind === 'weight' ? doc.parsed.data : []
}

export async function supplementPlan(): Promise<SupplementPlanItem[]> {
  const doc = await lifeDb.vaultDocs.where('typ').equals('supplemente').first()
  return doc?.parsed.kind === 'supplements' ? doc.parsed.data : []
}

export async function athlete(): Promise<Record<string, string> | null> {
  const doc = await lifeDb.vaultDocs.where('typ').equals('athlet').first()
  return doc?.parsed.kind === 'athlete' ? doc.parsed.data : null
}

export function doneSets(t: TrainingDay): number {
  return t.exercises.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0)
}

/** Bester erledigter Satz einer Übung (höchstes Gewicht, dann Wiederholungen). */
export function topSet(e: TrainingDay['exercises'][number]) {
  return e.sets.filter((s) => s.done).sort((a, b) => (b.kg ?? 0) - (a.kg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0] ?? null
}

/** Tageswerte der letzten n Tage für Verlauf & Coach. */
export async function fitnessHistory(kind: string, endDate: string, days: number): Promise<{ date: string; value: number | null }[]> {
  const start = iso(addDays(parseISO(endDate), -(days - 1)))
  const dates = Array.from({ length: days }, (_, i) => iso(addDays(parseISO(start), i)))
  let byDate = new Map<string, number>()
  if (kind === 'fitnessNutrition') byDate = new Map((await nutritionRange(start, endDate)).filter((n) => n.kcal != null).map((n) => [n.date, n.kcal!]))
  if (kind === 'fitnessTraining') byDate = new Map((await trainingsRange(start, endDate)).map((t) => [t.date, doneSets(t)]))
  if (kind === 'fitnessWeight') byDate = new Map((await weightRows()).filter((r) => r.weight != null).map((r) => [r.date, r.weight!]))
  if (kind === 'fitnessSupplements') {
    const logs = await lifeDb.logs.where('moduleId').equals('fit-supplements').filter((l) => l.date >= start && l.date <= endDate).toArray()
    for (const l of logs) byDate.set(l.date, (byDate.get(l.date) ?? 0) + 1)
  }
  return dates.map((date) => ({ date, value: byDate.get(date) ?? null }))
}
