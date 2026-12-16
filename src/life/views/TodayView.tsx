import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import type { View } from '../../App'
import AppHeader from '../../components/AppHeader'
import ProgressRing from '../../components/ProgressRing'
import NotificationPermissionBanner from '../../features/notifications/NotificationPermissionBanner'
import TaskListItem from '../../features/tasks/TaskListItem'
import TaskForm from '../../features/tasks/TaskForm'
import QuickAddRow from '../../features/tasks/QuickAddRow'
import { tasksDueOnDate, isTaskDoneOnDate, taskSortTime } from '../../features/tasks/taskRepository'
import { useCompleteTask } from '../../features/tasks/useCompleteTask'
import { useTheme } from '../../features/theme/ThemeProvider'
import type { Task } from '../../types/task'
import { PlusIcon } from '../../components/icons'
import { lifeDb } from '../data/lifeDb'
import { dayValue, iso, loadConfigs, progressOf, today, weekStartOf } from '../data/lifeRepo'
import { MODULES, moduleById } from '../modules/registry'
import { quoteOfDay } from '../data/quotes'
import ModuleCard from '../widgets/ModuleCard'
import CheckinSheet from './CheckinSheet'
import { athlete, supplementPlan } from '../vault/fitnessData'
import './life-views.css'

interface Props {
  onOpenSettings: () => void
  onNavigate: (view: View) => void
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Gute Nacht'
  if (h < 11) return 'Guten Morgen'
  if (h < 18) return 'Hallo'
  return 'Guten Abend'
}

/** Tages-Score: Mittel aus Tracker-Fortschritt und erledigten Aufgaben. */
async function dayScore(date: string, tasksDone: number, tasksTotal: number) {
  const configs = (await loadConfigs()).filter((c) => c.enabled)
  const logs = await lifeDb.logs.where('date').equals(date).toArray()
  const parts: number[] = []
  for (const c of configs) {
    const def = moduleById(c.moduleId)
    if (!def || ['streak', 'supplements', 'people', 'cycle', 'gratitude', 'breath', 'value'].includes(def.kind)) continue
    const own = logs.filter((l) => l.moduleId === c.moduleId)
    const p = progressOf(def, c.goal, dayValue(def, own))
    if (p != null) parts.push(p)
  }
  // eigene Supplements + Plan der Fitness-App
  const supplements = (await lifeDb.supplements.count()) + (await supplementPlan()).length
  if (configs.some((c) => c.moduleId === 'supplements') && supplements > 0) {
    parts.push(Math.min(1, logs.filter((l) => l.moduleId === 'supplements').length / supplements))
  }
  if (tasksTotal > 0) parts.push(tasksDone / tasksTotal)
  return parts.length ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) : 0
}

export default function TodayView({ onOpenSettings, onNavigate }: Props) {
  const [date, setDate] = useState(today())
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [checkinOpen, setCheckinOpen] = useState(false)
  const { completeTaskOn, uncompleteTaskOn } = useCompleteTask()
  const { profileName: ownName } = useTheme()
  const ath = useLiveQuery(() => athlete(), [])
  const profileName = ownName || ath?.name || ''
  const isToday = date === today()

  const items = useLiveQuery(async () => {
    const tasks = await tasksDueOnDate(date)
    const withDone = await Promise.all(tasks.map(async (task) => ({ task, done: await isTaskDoneOnDate(task, date) })))
    return withDone.sort((a, b) => taskSortTime(a.task).localeCompare(taskSortTime(b.task)) || a.task.title.localeCompare(b.task.title))
  }, [date])
  const configs = useLiveQuery(() => loadConfigs(), [])
  const total = items?.length ?? 0
  const done = items?.filter((i) => i.done).length ?? 0
  const score = useLiveQuery(() => dayScore(date, done, total), [date, done, total]) ?? 0

  const week = weekStartOf(date)
  const checkin = useLiveQuery(() => lifeDb.checkins.get(week), [week])
  const weekMedals = useLiveQuery(
    () => lifeDb.medals.where('date').between(week, iso(addDays(parseISO(week), 6)), true, true).toArray(),
    [week],
  ) ?? []
  const checkinCount = useLiveQuery(() => lifeDb.checkins.count(), []) ?? 0
  const focusAreas = useLiveQuery(() => lifeDb.lifeAreas.filter((a) => a.focus).toArray(), []) ?? []
  // Den Fokus für diese Woche hat man im Check-in der Vorwoche festgelegt.
  const focusThisWeek = useLiveQuery(async () => (await lifeDb.checkins.get(iso(addDays(parseISO(week), -7))))?.nextFocus ?? '', [week])
  const [quote, author] = quoteOfDay(date)
  const enabled = (configs ?? []).filter((c) => c.enabled && moduleById(c.moduleId))

  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="today-greeting">{greeting()}{profileName ? `, ${profileName}` : ''}</div>
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className="icon-btn" aria-label="Vorheriger Tag" onClick={() => setDate(iso(addDays(parseISO(date), -1)))}>‹</button>
          <button type="button" className="today-date" onClick={() => setDate(today())}>
            {isToday ? 'Heute, ' : ''}{format(parseISO(date), 'EEEE, d. MMMM', { locale: de })}
          </button>
          <button type="button" className="icon-btn" aria-label="Nächster Tag" onClick={() => setDate(iso(addDays(parseISO(date), 1)))}>›</button>
        </div>
      </AppHeader>

      <NotificationPermissionBanner />

      <div className="widget-grid">
        <section className="glass today-hero span-all">
          <ProgressRing percent={score} size={86} stroke={8} label={`${score}%`} />
          <div className="grow">
            <div className="today-hero-title">{score >= 100 ? 'Perfekter Tag! 🎉' : score >= 70 ? 'Starker Tag!' : score >= 30 ? 'Du bist auf dem Weg.' : 'Ein neuer Tag voller Möglichkeiten.'}</div>
            <div className="muted small">{done} von {total} Aufgaben · {enabled.length} Tracker aktiv</div>
            <div className="today-quote">„{quote}" <span className="muted">– {author}</span></div>
            {focusAreas.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>Fokus: {focusAreas.map((a) => a.id).map((id) => ({ body: 'Körper', sleep: 'Schlaf', food: 'Ernährung', mind: 'Geist', love: 'Beziehungen', money: 'Finanzen', work: 'Arbeit', growth: 'Wachstum' })[id] ?? id).join(', ')}</div>}
          </div>
        </section>

        <section className="glass span-all">
          <div className="row between" style={{ marginBottom: 10 }}>
            <h3 className="card-title">Aufgaben {isToday ? 'heute' : format(parseISO(date), 'd.M.')}</h3>
            <button type="button" className="link-btn" onClick={() => onNavigate('tasks')}>Alle</button>
          </div>
          <QuickAddRow defaultDate={date} showSuggestions={total === 0} />
          {items?.map(({ task, done }) => (
            <TaskListItem key={task.id} task={task} done={done}
              onToggle={() => (done ? uncompleteTaskOn(task, date) : completeTaskOn(task, date))}
              onEdit={() => setEditingTask(task)} />
          ))}
          {total === 0 && <p className="muted small">Nichts geplant. Genieß den Tag – oder tipp oben etwas ein.</p>}
        </section>

      </div>

      <div className="masonry">
        <section className="glass checkin-card">
          <div className="row between">
            <span className="pill soft">🔥 {checkinCount} Check-in{checkinCount === 1 ? '' : 's'}</span>
            {checkin && <span className="pill done">✓ erledigt</span>}
          </div>
          {checkin ? (
            <p className="small" style={{ margin: '10px 0' }}>
              {['😞', '😕', '😐', '🙂', '🤩'][checkin.rating - 1]} {checkin.nextFocus ? <>Fokus nächste Woche: <strong>{checkin.nextFocus}</strong></> : 'Check-in dieser Woche gespeichert.'}
            </p>
          ) : (
            <p className="muted small" style={{ margin: '10px 0' }}>Deine Wochen fangen nach 2 Check-ins an zu sprechen.</p>
          )}
          {focusThisWeek && <p className="small" style={{ marginBottom: 10 }}>Fokus dieser Woche: <strong>{focusThisWeek}</strong></p>}
          <button type="button" className="btn-ghost" style={{ width: '100%' }} onClick={() => setCheckinOpen(true)}>
            {checkin ? 'Check-in bearbeiten' : 'Wie war deine Woche?'}
          </button>
        </section>

        <section className="glass">
          <h3 className="card-title">🏅 Medaillen diese Woche</h3>
          <div className="row wrap" style={{ gap: 8, margin: '10px 0' }}>
            {weekMedals.length === 0 && <span className="muted small">Noch keine – starte einen Streak!</span>}
            {weekMedals.map((m) => (
              <span key={m.id} className="medal earned" title={`${moduleById(m.moduleId)?.title}: ${m.label}`}>{moduleById(m.moduleId)?.icon}</span>
            ))}
          </div>
          <span className="muted small">Als Nächstes: {nextUp(enabled.map((c) => c.moduleId))}</span>
        </section>

        {enabled.map((c) => (
          <ModuleCard key={c.moduleId} def={moduleById(c.moduleId)!} config={c} date={date} />
        ))}

        <button type="button" className="glass add-module-tile" onClick={() => onNavigate('library')}>
          <span>＋</span>Tracker hinzufügen ({MODULES.length - enabled.length} weitere)
        </button>
      </div>

      <button type="button" className="fab" onClick={() => setShowTaskForm(true)} aria-label="Neue Aufgabe">
        <PlusIcon size={26} />
      </button>
      {showTaskForm && <TaskForm defaultDate={date} onClose={() => setShowTaskForm(false)} />}
      {editingTask && <TaskForm task={editingTask} onClose={() => setEditingTask(null)} />}
      {checkinOpen && <CheckinSheet week={week} initial={checkin} onClose={() => setCheckinOpen(false)} />}
    </div>
  )
}

function nextUp(enabledIds: string[]): string {
  const order = ['steps', 'water', 'sleep', 'reading', 'meditation', 'workout']
  const id = order.find((o) => enabledIds.includes(o)) ?? enabledIds[0]
  const def = id ? moduleById(id) : undefined
  return def ? `${def.title} eintragen` : 'Tracker auswählen'
}

