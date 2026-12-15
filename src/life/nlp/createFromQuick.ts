import { addAppointment, addOneOffTask, addRecurringTask } from '../../features/tasks/taskRepository'
import type { QuickResult } from './quickParse'

const RECENT_KEY = 'quick-add-recent'

/** Legt aus einer erkannten Eingabe die passende Aufgabe an. */
export async function createFromQuick(r: QuickResult, defaultDate: string | null = null) {
  if (r.kind === 'appointment') {
    await addAppointment({ title: r.title, categoryId: null, date: r.date, startTime: r.time, endTime: r.endTime, location: null, reminderTime: null })
  } else if (r.kind === 'recurring') {
    await addRecurringTask({ title: r.title, categoryId: null, frequency: r.frequency, weekdays: r.weekdays, time: r.time, reminderTime: null })
  } else {
    await addOneOffTask({ title: r.title, categoryId: null, dueDate: r.date ?? defaultDate, time: r.time, reminderTime: null })
  }
}

export function recentQuickAdds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function rememberQuickAdd(text: string) {
  const list = [text, ...recentQuickAdds().filter((t) => t !== text)].slice(0, 8)
  localStorage.setItem(RECENT_KEY, JSON.stringify(list))
}
