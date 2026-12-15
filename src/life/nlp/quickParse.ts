import { addDays, format, nextDay, parseISO, type Day } from 'date-fns'

/**
 * Versteht Eingaben wie
 *   „Zahnarzt Di 16 Uhr", „Pilates jeden Mo Mi 8 Uhr", „Mamas Geburtstag 20. Dez",
 *   „morgen 14:30 Meeting", „täglich 7 Uhr Vitamine", „Steuer bis Freitag"
 * und liefert die passende Aufgabenart.
 */
export type QuickResult =
  | { kind: 'appointment'; title: string; date: string; time: string; endTime: string | null }
  | { kind: 'oneoff'; title: string; date: string | null; time: string | null }
  | { kind: 'recurring'; title: string; frequency: 'daily' | 'weekly'; weekdays: number[]; time: string | null }

const WEEKDAYS: [RegExp, number][] = [
  [/^(so|son|sonntag|sonntags|sun|sunday)$/, 0],
  [/^(mo|mon|montag|montags|monday)$/, 1],
  [/^(di|die|dienstag|dienstags|tue|tues|tuesday)$/, 2],
  [/^(mi|mit|mittwoch|mittwochs|wed|wednesday)$/, 3],
  [/^(do|don|donnerstag|donnerstags|thu|thursday)$/, 4],
  [/^(fr|fre|freitag|freitags|fri|friday)$/, 5],
  [/^(sa|sam|samstag|samstags|sat|saturday)$/, 6],
]

const MONTHS: [RegExp, number][] = [
  [/^jan/, 0], [/^feb/, 1], [/^(mär|mar|maer)/, 2], [/^apr/, 3], [/^(mai|may)/, 4], [/^jun/, 5],
  [/^jul/, 6], [/^aug/, 7], [/^sep/, 8], [/^(okt|oct)/, 9], [/^nov/, 10], [/^(dez|dec)/, 11],
]

function weekdayOf(token: string): number | null {
  const t = token.toLowerCase().replace(/[.,]$/, '')
  for (const [re, n] of WEEKDAYS) if (re.test(t)) return n
  return null
}

function monthOf(token: string): number | null {
  const t = token.toLowerCase().replace(/[.,]$/, '')
  if (t.length < 3) return null
  for (const [re, n] of MONTHS) if (re.test(t)) return n
  return null
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function iso(d: Date) {
  return format(d, 'yyyy-MM-dd')
}

export function quickParse(input: string, now: Date = new Date()): QuickResult {
  const tokens = input.trim().split(/\s+/).filter(Boolean)
  const used = new Set<number>()
  const take = (i: number) => used.add(i)
  const base = parseISO(iso(now))

  let time: string | null = null
  let endTime: string | null = null
  let date: Date | null = null
  const weekdays: number[] = []
  let recurring = false
  let daily = false

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i]
    const t = raw.toLowerCase().replace(/[,]$/, '')

    // Uhrzeit: 16:30, 16.30 Uhr, 16 Uhr, 4pm, um 8, 8h, 9-10 Uhr
    let m = /^(\d{1,2})[:.](\d{2})(?:-(\d{1,2})(?:[:.](\d{2}))?)?$/.exec(t)
    if (m && Number(m[1]) < 24 && !/^\d{1,2}\.\d{2}\.$/.test(t)) {
      // „20.12" ist ein Datum, kein Uhrzeit – nur werten, wenn Minuten < 60 und kein Datumskontext folgt
      const next = tokens[i + 1]?.toLowerCase()
      if (Number(m[2]) < 60 && !(next && monthOf(next) != null)) {
        time = `${pad(Number(m[1]))}:${m[2]}`
        if (m[3]) endTime = `${pad(Number(m[3]))}:${m[4] ?? '00'}`
        take(i)
        if (tokens[i + 1]?.toLowerCase() === 'uhr') take(i + 1)
        if (tokens[i - 1]?.toLowerCase() === 'um') take(i - 1)
        continue
      }
    }
    m = /^(\d{1,2})(?:-(\d{1,2}))?(am|pm|h)?$/.exec(t)
    if (m && (m[3] || tokens[i + 1]?.toLowerCase() === 'uhr' || tokens[i - 1]?.toLowerCase() === 'um')) {
      let h = Number(m[1])
      if (m[3] === 'pm' && h < 12) h += 12
      if (m[3] === 'am' && h === 12) h = 0
      if (h < 24) {
        time = `${pad(h)}:00`
        if (m[2]) endTime = `${pad(Number(m[2]) + (m[3] === 'pm' && Number(m[2]) < 12 ? 12 : 0))}:00`
        take(i)
        if (tokens[i + 1]?.toLowerCase() === 'uhr') take(i + 1)
        if (tokens[i - 1]?.toLowerCase() === 'um') take(i - 1)
        continue
      }
    }

    // Relative Tage
    if (['heute', 'today'].includes(t)) { date = base; take(i); continue }
    if (['morgen', 'tomorrow'].includes(t)) {
      // „morgen früh" o. ä. lassen wir stehen; „morgen" als Tag
      date = addDays(base, 1); take(i); continue
    }
    if (t === 'übermorgen') { date = addDays(base, 2); take(i); continue }
    m = /^in$/.exec(t)
    if (m && /^\d+$/.test(tokens[i + 1] ?? '') && /^(tag|tagen|days?)$/i.test(tokens[i + 2] ?? '')) {
      date = addDays(base, Number(tokens[i + 1])); take(i); take(i + 1); take(i + 2); continue
    }
    if (/^(nächste[nrs]?|next)$/.test(t) && /^woche|week$/i.test(tokens[i + 1] ?? '')) {
      date = nextDay(base, 1); take(i); take(i + 1); continue
    }

    // Wiederholung
    if (['jeden', 'jede', 'jedes', 'every', 'immer'].includes(t)) {
      recurring = true; take(i)
      if (/^(tag|day)$/i.test(tokens[i + 1] ?? '')) { daily = true; take(i + 1) }
      continue
    }
    if (['täglich', 'daily', 'tägl.'].includes(t)) { recurring = true; daily = true; take(i); continue }
    if (['wöchentlich', 'weekly'].includes(t)) { recurring = true; take(i); continue }
    if (/^(werktags|wochentags|weekdays)$/.test(t)) { recurring = true; weekdays.push(1, 2, 3, 4, 5); take(i); continue }
    if (/^(wochenende|weekends?)$/.test(t) && (recurring || tokens[i - 1]?.toLowerCase() === 'am')) {
      recurring = true; weekdays.push(6, 0); take(i); if (tokens[i - 1]?.toLowerCase() === 'am') take(i - 1); continue
    }

    // Wochentage (auch „Mo,Mi,Fr" oder „Mo-Fr")
    const range = /^([a-zä]+)-([a-zä]+)$/i.exec(t)
    if (range && weekdayOf(range[1]) != null && weekdayOf(range[2]) != null) {
      let d = weekdayOf(range[1])!
      const end = weekdayOf(range[2])!
      for (let k = 0; k < 7; k++) { weekdays.push(d); if (d === end) break; d = (d + 1) % 7 }
      recurring = true; take(i); continue
    }
    const parts = t.split(',').filter(Boolean)
    if (parts.length > 0 && parts.every((p) => weekdayOf(p) != null)) {
      // Kurzformen wie „so", „di", „mi" nur als Wochentag werten, wenn sie nicht offensichtlich Wörter sind
      for (const p of parts) weekdays.push(weekdayOf(p)!)
      take(i)
      if (tokens[i - 1]?.toLowerCase() === 'am' || tokens[i - 1]?.toLowerCase() === 'on') take(i - 1)
      continue
    }

    // Datum: 20.12., 20.12.2026, 2026-12-20, 20. Dez, Dec 20, 20 Dezember
    m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})?$/.exec(t)
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : now.getFullYear()
      date = new Date(y, Number(m[2]) - 1, Number(m[1]))
      if (!m[3] && date < base) date = new Date(y + 1, Number(m[2]) - 1, Number(m[1]))
      take(i); if (tokens[i - 1]?.toLowerCase() === 'am') take(i - 1); continue
    }
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
    if (m) { date = parseISO(t); take(i); continue }
    m = /^(\d{1,2})\.?$/.exec(t)
    if (m && tokens[i + 1] && monthOf(tokens[i + 1]) != null) {
      const mon = monthOf(tokens[i + 1])!
      let y = now.getFullYear()
      if (/^\d{4}$/.test(tokens[i + 2] ?? '')) { y = Number(tokens[i + 2]); take(i + 2) }
      date = new Date(y, mon, Number(m[1]))
      if (date < base && !/^\d{4}$/.test(tokens[i + 2] ?? '')) date = new Date(y + 1, mon, Number(m[1]))
      take(i); take(i + 1); if (tokens[i - 1]?.toLowerCase() === 'am') take(i - 1); continue
    }
    if (monthOf(t) != null && /^\d{1,2}(st|nd|rd|th)?$/.test(tokens[i + 1] ?? '')) {
      const day = parseInt(tokens[i + 1], 10)
      date = new Date(now.getFullYear(), monthOf(t)!, day)
      if (date < base) date = new Date(now.getFullYear() + 1, monthOf(t)!, day)
      take(i); take(i + 1); continue
    }
  }

  // Füllwörter vor Zeitangaben entfernen („bis Freitag", „am Montag")
  for (let i = 0; i < tokens.length; i++) {
    if (!used.has(i) && ['bis', 'am', 'um', 'on', 'at', 'by'].includes(tokens[i].toLowerCase()) && used.has(i + 1)) used.add(i)
  }
  const title = tokens.filter((_, i) => !used.has(i)).join(' ').replace(/\s+([,.])/g, '$1').trim() || input.trim()

  if (recurring || (weekdays.length > 1 && !date)) {
    const uniq = [...new Set(weekdays)].sort()
    if (daily || uniq.length === 0 || uniq.length === 7) return { kind: 'recurring', title, frequency: 'daily', weekdays: [], time }
    return { kind: 'recurring', title, frequency: 'weekly', weekdays: uniq, time }
  }

  if (weekdays.length === 1 && !date) {
    const wd = weekdays[0]
    date = base.getDay() === wd ? base : nextDay(base, wd as Day)
  }

  if (date && time) return { kind: 'appointment', title, date: iso(date), time, endTime }
  return { kind: 'oneoff', title, date: date ? iso(date) : time ? iso(base) : null, time }
}

const WD_LABEL = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** Kurzbeschreibung für die Vorschau unter dem Eingabefeld. */
export function describeQuick(r: QuickResult): string {
  if (r.kind === 'recurring') {
    const when = r.frequency === 'daily' ? 'täglich' : `jeden ${r.weekdays.map((d) => WD_LABEL[d]).join(', ')}`
    return `🔁 ${when}${r.time ? ` um ${r.time}` : ''}`
  }
  if (r.kind === 'appointment') {
    return `📅 Termin ${format(parseISO(r.date), 'dd.MM.')} ${r.time}${r.endTime ? `–${r.endTime}` : ''}`
  }
  return r.date ? `✓ Aufgabe für ${format(parseISO(r.date), 'dd.MM.')}${r.time ? ` ${r.time}` : ''}` : '✓ Aufgabe ohne Datum'
}
