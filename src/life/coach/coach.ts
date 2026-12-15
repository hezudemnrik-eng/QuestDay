import type { ModuleDef } from '../modules/registry'

export interface Insight {
  icon: string
  text: string
}

function avg(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
}

function fmt(n: number) {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
}

/**
 * Regelbasierter Coach: wertet die letzten 14 Tage aus und formuliert Hinweise.
 * Läuft komplett lokal – keine Daten verlassen das Gerät.
 */
export function coachInsights(def: ModuleDef, data: { date: string; value: number | null }[], goal: number | null): Insight[] {
  const out: Insight[] = []
  const last7 = data.slice(-7)
  const prev7 = data.slice(-14, -7)
  const logged7 = last7.filter((d) => d.value != null)
  const values7 = logged7.map((d) => d.value!)
  const valuesPrev = prev7.filter((d) => d.value != null).map((d) => d.value!)

  if (logged7.length === 0) {
    out.push({ icon: '👋', text: `Noch keine Einträge diese Woche. Fang klein an – ein Eintrag heute zählt.` })
  } else {
    out.push({ icon: '📅', text: `An ${logged7.length} von 7 Tagen eingetragen${logged7.length >= 6 ? ' – super konstant!' : '.'}` })
    if (def.kind !== 'streak') {
      const a = avg(values7)
      out.push({ icon: '📊', text: `Ø ${fmt(a)} ${def.unit ?? (def.kind === 'timer' ? 'Min' : '')} pro eingetragenem Tag.` })
      if (valuesPrev.length >= 3) {
        const b = avg(valuesPrev)
        const change = b === 0 ? 0 : ((a - b) / b) * 100
        if (Math.abs(change) >= 10) {
          const better = def.lowerIsBetter ? change < 0 : change > 0
          out.push({ icon: better ? '📈' : '📉', text: `${change > 0 ? '+' : ''}${Math.round(change)} % gegenüber der Vorwoche – ${better ? 'weiter so!' : 'schau, was diese Woche anders war.'}` })
        } else out.push({ icon: '➖', text: 'Stabil im Vergleich zur Vorwoche.' })
      }
      if (goal != null) {
        const hit = logged7.filter((d) => (def.lowerIsBetter ? d.value! <= goal : d.value! >= goal)).length
        out.push({ icon: '🎯', text: `${def.lowerIsBetter ? 'Limit eingehalten' : 'Ziel erreicht'} an ${hit} von 7 Tagen.` })
        if (!def.lowerIsBetter && hit === 0 && a > 0 && a < goal * 0.5) {
          out.push({ icon: '🪜', text: `Dein Ziel (${fmt(goal)}) ist gerade weit weg. Wie wäre ein Zwischenziel von ${fmt(Math.ceil(a * 1.2))}?` })
        }
        if (hit >= 6 && !def.lowerIsBetter) out.push({ icon: '🚀', text: `Du triffst dein Ziel fast immer – Zeit, es auf ${fmt(goal * 1.1)} anzuheben?` })
      }
      const best = [...logged7].sort((x, y) => (def.lowerIsBetter ? x.value! - y.value! : y.value! - x.value!))[0]
      if (best) {
        const day = new Date(best.date).toLocaleDateString('de-DE', { weekday: 'long' })
        out.push({ icon: '🏆', text: `Bester Tag: ${day} mit ${fmt(best.value!)} ${def.unit ?? ''}.` })
      }
    }
  }
  if (def.kind === 'sleep' && values7.length) {
    const short = values7.filter((v) => v < 6).length
    if (short >= 2) out.push({ icon: '⚠️', text: `${short} Nächte unter 6 Stunden. Versuch, 30 Minuten früher ins Bett zu gehen.` })
  }
  return out
}

/** Tipp des Tages – rotiert täglich, auf jedem Gerät gleich. */
export function tipOfDay(def: ModuleDef, date: string): string {
  const n = Number(date.replace(/-/g, '')) % Math.max(1, def.tips.length)
  return def.tips[n] ?? ''
}

// ——— Coach für die Daten der Fitness-App ———

async function fitnessInsights(def: ModuleDef, date: string): Promise<Insight[]> {
  const { addDays, format, parseISO, differenceInCalendarDays } = await import('date-fns')
  const iso = (d: Date) => format(d, 'yyyy-MM-dd')
  const data = await import('../vault/fitnessData')
  const out: Insight[] = []
  const from7 = iso(addDays(parseISO(date), -6))
  const from14 = iso(addDays(parseISO(date), -13))

  if (def.kind === 'fitnessNutrition') {
    const days = await data.nutritionRange(from7, date)
    if (!days.length) return [{ icon: '👋', text: 'Diese Woche noch keine Ernährungs-Logs aus der Fitness-App.' }]
    const kcal = days.filter((d) => d.kcal != null).map((d) => d.kcal!)
    const goal = days.at(-1)!.goalKcal
    const prot = days.filter((d) => d.protein != null).map((d) => d.protein!)
    const goalP = days.at(-1)!.goalProtein
    out.push({ icon: '📅', text: `${days.length} von 7 Tagen geloggt.` })
    out.push({ icon: '🔥', text: `Ø ${fmt(avg(kcal))} kcal${goal ? ` bei einem Ziel von ${fmt(goal)} (${avg(kcal) > goal ? '+' : ''}${fmt(avg(kcal) - goal)})` : ''}.` })
    if (goal) {
      const hit = kcal.filter((k) => Math.abs(k - goal) <= goal * 0.1).length
      out.push({ icon: '🎯', text: `${hit} von ${kcal.length} Tagen im Zielkorridor ±10 %.` })
    }
    if (goalP && prot.length) {
      const pAvg = avg(prot)
      out.push({ icon: '🥩', text: `Ø ${fmt(pAvg)} g Protein (${Math.round((pAvg / goalP) * 100)} % vom Ziel).${pAvg < goalP * 0.85 ? ' Ein Shake oder Skyr am Abend schließt die Lücke.' : ''}` })
    }
  }

  if (def.kind === 'fitnessTraining') {
    const all = await data.allTrainings()
    if (!all.length) return [{ icon: '👋', text: 'Noch keine Trainings aus der Fitness-App.' }]
    const last7 = all.filter((t) => t.date >= from7 && t.date <= date).length
    const prev7 = all.filter((t) => t.date >= from14 && t.date < from7).length
    out.push({ icon: '📅', text: `${last7} Training${last7 === 1 ? '' : 's'} in den letzten 7 Tagen (davor ${prev7}).` })
    const last = all.filter((t) => t.date <= date).at(-1)
    if (last) {
      const gap = differenceInCalendarDays(parseISO(date), parseISO(last.date))
      if (gap >= 4) out.push({ icon: '⏰', text: `Letztes Training vor ${gap} Tagen (${last.plan ?? 'ohne Plan'}).` })
      // Übung für Übung gegen das letzte Mal derselben Übung
      let up = 0
      let down = 0
      const ups: string[] = []
      for (const e of last.exercises) {
        const prev = [...all].reverse().find((t) => t.date < last.date && t.exercises.some((x) => x.name === e.name))
        const a = data.topSet(e)
        const b = prev ? data.topSet(prev.exercises.find((x) => x.name === e.name)!) : null
        if (!a || !b) continue
        const delta = (a.kg ?? 0) - (b.kg ?? 0) || (a.reps ?? 0) - (b.reps ?? 0)
        if (delta > 0) { up++; ups.push(e.name) } else if (delta < 0) down++
      }
      if (up + down > 0) out.push({ icon: '📈', text: `Letzte Einheit: ${up} Übung${up === 1 ? '' : 'en'} gesteigert, ${down} schwächer${ups.length ? ` – stark bei ${ups.slice(0, 2).join(', ')}` : ''}.` })
    }
  }

  if (def.kind === 'fitnessWeight') {
    const rows = (await data.weightRows()).filter((r) => r.weight != null && r.date <= date)
    if (rows.length < 2) return [{ icon: '👋', text: 'Noch zu wenige Gewichtseinträge für einen Trend.' }]
    const w7 = rows.filter((r) => r.date >= from7).map((r) => r.weight!)
    const wPrev = rows.filter((r) => r.date >= from14 && r.date < from7).map((r) => r.weight!)
    if (w7.length && wPrev.length) {
      const diff = avg(w7) - avg(wPrev)
      out.push({ icon: diff <= 0 ? '📉' : '📈', text: `Wochenschnitt ${fmt(avg(w7))} kg (${diff > 0 ? '+' : ''}${diff.toFixed(2).replace('.', ',')} kg zur Vorwoche).` })
    }
    const ath = await data.athlete()
    const target = ath?.zielgewicht_kg ? Number(ath.zielgewicht_kg) : null
    if (target && w7.length) {
      const rest = avg(w7) - target
      const first = rows.find((r) => r.date >= iso(addDays(parseISO(date), -28)))
      const rate = first ? (first.weight! - rows.at(-1)!.weight!) / 4 : 0
      out.push({ icon: '🎯', text: rest <= 0 ? `Zielgewicht ${fmt(target)} kg erreicht!` : `Noch ${rest.toFixed(1).replace('.', ',')} kg bis ${fmt(target)} kg${rate > 0.05 ? ` – bei aktuellem Tempo in ca. ${Math.ceil(rest / rate)} Wochen` : ''}.` })
    }
    const bf = rows.filter((r) => r.bodyFat != null)
    if (bf.length >= 2) out.push({ icon: '🧬', text: `KFA ${fmt(bf.at(-1)!.bodyFat!)} % (vorher ${fmt(bf.at(-2)!.bodyFat!)} %).` })
  }

  if (def.kind === 'fitnessSupplements') {
    const plan = await data.supplementPlan()
    const hist = await data.fitnessHistory(def.kind, date, 7)
    const days = hist.filter((h) => (h.value ?? 0) > 0).length
    out.push({ icon: '💊', text: `${plan.length} Supplemente im Plan, an ${days} von 7 Tagen abgehakt.` })
  }
  return out
}

/** Hinweise für ein Modul – Fitness-Module aus dem Vault, alle anderen aus den eigenen Einträgen. */
export async function insightsFor(def: ModuleDef, config: { goal: number | null }, date: string): Promise<Insight[]> {
  if (def.kind.startsWith('fitness')) return fitnessInsights(def, date)
  const { history } = await import('../data/lifeRepo')
  return coachInsights(def, await history(def.id, date, 14), config.goal)
}
