import { describe, expect, it } from 'vitest'
import type { Appointment, OneOffTask } from '../../types/task'
import { buildTaskIcs, isExportable } from './exportIcs'

const base = {
  categoryId: null,
  createdAt: '2026-01-01T08:00:00.000Z',
  completed: false,
  completedAt: null,
  reminderTime: null,
  reminderFired: false,
}

const appt: Appointment = {
  ...base,
  id: 'a1',
  type: 'appointment',
  title: 'Testtermin',
  date: '2026-03-10',
  startTime: '10:00',
  endTime: '11:30',
  location: 'Raum 1',
}

describe('buildTaskIcs', () => {
  it('erzeugt genau ein Ereignis mit Titel, Ort, Dauer und fester UID', () => {
    const ics = buildTaskIcs(appt)!
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics).toContain('SUMMARY:Testtermin')
    expect(ics).toContain('LOCATION:Raum 1')
    expect(ics).toContain('DURATION:PT1H30M')
    expect(ics).toContain('UID:a1@questday')
  })

  it('übernimmt die Erinnerung als Alarm vor dem Start', () => {
    const start = new Date('2026-03-10T10:00')
    const reminderTime = new Date(start.getTime() - 15 * 60000).toISOString()
    const ics = buildTaskIcs({ ...appt, reminderTime })!
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toMatch(/TRIGGER:-PT(0H)?15M/)
  })

  it('exportiert Aufgaben ohne Datum nicht', () => {
    const todo: OneOffTask = { ...base, id: 't1', type: 'oneoff', title: 'Ohne Datum', dueDate: null, time: null }
    expect(isExportable(todo)).toBe(false)
    expect(buildTaskIcs(todo)).toBeNull()
  })

  it('legt Aufgaben mit Datum ohne Uhrzeit ganztägig an', () => {
    const todo: OneOffTask = { ...base, id: 't2', type: 'oneoff', title: 'Ganztags', dueDate: '2026-03-11', time: null }
    expect(buildTaskIcs(todo)).toContain('DTSTART;VALUE=DATE:20260311')
  })
})
