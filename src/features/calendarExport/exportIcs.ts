import {
  createEvent,
  createEvents,
  type Alarm,
  type EventAttributes,
  type DateArray,
  type DurationObject,
} from 'ics'
import type { Task, Appointment, OneOffTask, RecurringTask } from '../../types/task'
import { todayISODate } from '../../utils/dateUtils'

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

function dateParts(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split('-').map(Number)
  return [y, m, d]
}

function timeParts(timeStr: string): [number, number] {
  const [h, mi] = timeStr.split(':').map(Number)
  return [h, mi]
}

function appointmentEvent(a: Appointment): EventAttributes {
  const [y, m, d] = dateParts(a.date)
  const [h, mi] = timeParts(a.startTime)
  let duration: DurationObject = { hours: 1 }
  if (a.endTime) {
    const [eh, em] = timeParts(a.endTime)
    const diff = Math.max(15, eh * 60 + em - (h * 60 + mi))
    duration = { hours: Math.floor(diff / 60), minutes: diff % 60 }
  }
  return { title: a.title, start: [y, m, d, h, mi], duration, location: a.location ?? undefined }
}

function oneoffEvent(t: OneOffTask): EventAttributes | null {
  if (!t.dueDate) return null
  const [y, m, d] = dateParts(t.dueDate)
  if (t.time) {
    const [h, mi] = timeParts(t.time)
    return { title: t.title, start: [y, m, d, h, mi], duration: { hours: 1 } }
  }
  // Ganztägig: nur Datum (3-elementiges start-Array).
  return { title: t.title, start: [y, m, d] as DateArray, duration: { days: 1 } }
}

function recurringEvent(t: RecurringTask): EventAttributes {
  const anchor = t.createdAt ? t.createdAt.slice(0, 10) : todayISODate()
  const [y, m, d] = dateParts(anchor)
  const days = t.weekdays.length > 0 ? [...t.weekdays].sort((a, b) => a - b) : [1]
  const rule =
    t.frequency === 'daily' ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${days.map((w) => BYDAY[w]).join(',')}`
  if (t.time) {
    const [h, mi] = timeParts(t.time)
    return { title: t.title, start: [y, m, d, h, mi], duration: { hours: 1 }, recurrenceRule: rule }
  }
  return { title: t.title, start: [y, m, d] as DateArray, duration: { days: 1 }, recurrenceRule: rule }
}

/** Startzeitpunkt (lokal) einer Aufgabe mit fester Uhrzeit, sonst null. */
function startDate(task: Task): Date | null {
  if (task.type === 'appointment') return new Date(`${task.date}T${task.startTime}`)
  if (task.type === 'oneoff' && task.dueDate && task.time) return new Date(`${task.dueDate}T${task.time}`)
  return null
}

/** Erinnerung als Alarm relativ zum Start, damit der Kalender selbst daran erinnert. */
function reminderAlarm(task: Task): Alarm[] | undefined {
  if (!task.reminderTime) return undefined
  const start = startDate(task)
  if (!start || Number.isNaN(start.getTime())) return undefined
  const diff = Math.round((start.getTime() - new Date(task.reminderTime).getTime()) / 60000)
  if (Number.isNaN(diff) || diff < 0) return undefined
  return [
    {
      action: 'display',
      description: task.title,
      trigger: { before: true, hours: Math.floor(diff / 60), minutes: diff % 60 },
    },
  ]
}

/** Baut einen Kalendereintrag für eine beliebige Aufgabe (oder null, wenn nicht exportierbar). */
export function toEventInput(task: Task): EventAttributes | null {
  const base =
    task.type === 'appointment' ? appointmentEvent(task) : task.type === 'oneoff' ? oneoffEvent(task) : recurringEvent(task)
  if (!base) return null
  // Feste UID: erneutes Hinzufügen aktualisiert den vorhandenen Eintrag statt ihn zu verdoppeln.
  const uid = task.id ? `${task.id}@questday` : undefined
  return { ...base, uid, productId: 'questday', alarms: reminderAlarm(task) } as EventAttributes
}

/** Fertiger iCalendar-Text für eine Aufgabe (oder null, wenn nicht exportierbar). */
export function buildTaskIcs(task: Task): string | null {
  const input = toEventInput(task)
  if (!input) return null
  const { error, value } = createEvent(input)
  if (error || !value) throw error ?? new Error('ICS-Erstellung fehlgeschlagen')
  return value
}

/** Ob eine Aufgabe zum Kalender hinzugefügt werden kann (hat ein Datum oder wiederholt sich). */
export function isExportable(task: Task): boolean {
  if (task.type === 'appointment' || task.type === 'recurring') return true
  return task.dueDate !== null
}

/** iPhone, iPod oder iPad (iPadOS meldet sich als Mac mit Touch). */
export function isAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/.test(ua)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

/**
 * Auf iPhone/iPad: Kalenderdatei direkt öffnen. Safari zeigt dann die
 * „Zum Kalender hinzufügen“-Vorschau des Apple Kalenders. Das Teilen-Menü
 * bietet den Kalender dort nicht an.
 */
function openInAppleCalendar(value: string, filename: string) {
  const a = document.createElement('a')
  a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(value)}`
  a.download = filename
  a.rel = 'noopener'
  a.target = '_self'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

async function shareOrDownload(value: string, filename: string) {
  if (isAppleMobile()) {
    openInAppleCalendar(value, filename)
    return
  }
  const blob = new Blob([value], { type: 'text/calendar;charset=utf-8' })
  const file = new File([blob], filename, { type: 'text/calendar' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return
    } catch {
      // Nutzer hat das Sharesheet abgebrochen - auf Download zurückfallen
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function safeName(title: string): string {
  return title.replace(/[^\w-]+/g, '_') || 'aufgabe'
}

export async function exportTaskToIcs(task: Task) {
  const value = buildTaskIcs(task)
  if (!value) return
  await shareOrDownload(value, `${safeName(task.title)}.ics`)
}

export async function exportTasksToIcs(tasks: Task[]) {
  const inputs = tasks.map(toEventInput).filter((e): e is EventAttributes => e !== null)
  if (inputs.length === 0) return
  const { error, value } = createEvents(inputs)
  if (error || !value) throw error ?? new Error('ICS-Erstellung fehlgeschlagen')
  await shareOrDownload(value, 'todo-kalender.ics')
}
