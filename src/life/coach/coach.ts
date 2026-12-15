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
