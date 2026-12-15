import { describe, it, expect } from 'vitest'
import { quickParse } from './quickParse'

// Montag, 14.12.2026
const NOW = new Date(2026, 11, 14, 10, 0)

describe('quickParse', () => {
  it('Termin mit Wochentag und Uhrzeit', () => {
    expect(quickParse('Zahnarzt Di 16 Uhr', NOW)).toEqual({ kind: 'appointment', title: 'Zahnarzt', date: '2026-12-15', time: '16:00', endTime: null })
    expect(quickParse('dentist Tue 4pm', NOW)).toMatchObject({ kind: 'appointment', title: 'dentist', date: '2026-12-15', time: '16:00' })
  })

  it('wiederkehrend an mehreren Tagen', () => {
    expect(quickParse('Pilates jeden Mo Mi 8 Uhr', NOW)).toEqual({ kind: 'recurring', title: 'Pilates', frequency: 'weekly', weekdays: [1, 3], time: '08:00' })
    expect(quickParse('pilates every mon wed 8am', NOW)).toMatchObject({ weekdays: [1, 3], time: '08:00' })
    expect(quickParse('Laufen Mo-Fr 7:30', NOW)).toMatchObject({ kind: 'recurring', weekdays: [1, 2, 3, 4, 5], time: '07:30' })
    expect(quickParse('Vitamine täglich', NOW)).toMatchObject({ kind: 'recurring', frequency: 'daily', title: 'Vitamine' })
  })

  it('Datum mit Monatsnamen', () => {
    expect(quickParse('Mamas Geburtstag 20. Dez', NOW)).toEqual({ kind: 'oneoff', title: 'Mamas Geburtstag', date: '2026-12-20', time: null })
    expect(quickParse("mom's birthday dec 20", NOW)).toMatchObject({ date: '2026-12-20', title: "mom's birthday" })
    expect(quickParse('Urlaub 3. Jan', NOW)).toMatchObject({ date: '2027-01-03' })
  })

  it('relative Tage und Füllwörter', () => {
    expect(quickParse('morgen um 14:30 Meeting', NOW)).toMatchObject({ kind: 'appointment', title: 'Meeting', date: '2026-12-15', time: '14:30' })
    expect(quickParse('Steuer bis Freitag', NOW)).toMatchObject({ kind: 'oneoff', title: 'Steuer', date: '2026-12-18' })
    expect(quickParse('Team call 24.12. 9-10 Uhr', NOW)).toMatchObject({ kind: 'appointment', date: '2026-12-24', time: '09:00', endTime: '10:00' })
  })

  it('ohne Zeitangabe', () => {
    expect(quickParse('Milch kaufen', NOW)).toEqual({ kind: 'oneoff', title: 'Milch kaufen', date: null, time: null })
  })
})
