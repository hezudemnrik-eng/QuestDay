import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addWeeks, format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import AppHeader from '../../components/AppHeader'
import QuickAddRow from '../../features/tasks/QuickAddRow'
import TaskForm from '../../features/tasks/TaskForm'
import WeeklyPlanner from '../../features/planner/WeeklyPlanner'
import { isTaskDoneOnDate, setTaskDate, tasksDueOnDate } from '../../features/tasks/taskRepository'
import { useCategoriesMap } from '../../features/categories/useCategories'
import { exportTasksToIcs, isExportable } from '../../features/calendarExport/exportIcs'
import type { Task } from '../../types/task'
import { lifeDb } from '../data/lifeDb'
import { iso, today, weekStartOf } from '../data/lifeRepo'
import { useNow } from '../hooks'
import { nutritionRange, trainingsRange, weightRows } from '../vault/fitnessData'
import './life-views.css'

const START_HOUR = 6
const END_HOUR = 23
const HOUR_PX = 52

interface Block {
  task: Task
  start: number
  end: number
  done: boolean
}

function toMinutes(t: string) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function timeOf(task: Task): { start: string | null; end: string | null } {
  if (task.type === 'appointment') return { start: task.startTime, end: task.endTime }
  return { start: task.time, end: null }
}

export default function WeekView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [offset, setOffset] = useState(0)
  const [mode, setMode] = useState<'grid' | 'plan' | 'review'>('grid')
  const [editing, setEditing] = useState<Task | null>(null)
  const [quick, setQuick] = useState('')
  const [dragLabel, setDragLabel] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const categories = useCategoriesMap() ?? new Map()
  const monday = parseISO(weekStartOf(iso(addWeeks(new Date(), offset))))
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i)))
  const now = useNow(60000)
  const nowDate = new Date(now)
  const todayStr = today()

  const data = useLiveQuery(async () => {
    const result: { date: string; timed: Block[]; allDay: { task: Task; done: boolean }[] }[] = []
    for (const date of days) {
      const tasks = await tasksDueOnDate(date)
      const timed: Block[] = []
      const allDay: { task: Task; done: boolean }[] = []
      for (const task of tasks) {
        const done = await isTaskDoneOnDate(task, date)
        const { start, end } = timeOf(task)
        if (start) {
          const s = toMinutes(start)
          timed.push({ task, start: s, end: end ? Math.max(toMinutes(end), s + 20) : s + 60, done })
        } else allDay.push({ task, done })
      }
      result.push({ date, timed, allDay })
    }
    return result
  }, [days.join()])

  useEffect(() => {
    if (mode === 'grid' && gridRef.current) gridRef.current.scrollTop = Math.max(0, (nowDate.getHours() - START_HOUR - 1) * HOUR_PX)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { delay: 160, tolerance: 8 } }))
  const onDragStart = (e: DragStartEvent) => setDragLabel((e.active.data.current?.title as string) ?? '')
  const onDragEnd = (e: DragEndEvent) => {
    setDragLabel(null)
    const overId = e.over?.id
    if (typeof overId !== 'string') return
    const taskId = String(e.active.id)
    if (overId.startsWith('day:')) void setTaskDate(taskId, overId.slice(4))
    else if (overId.startsWith('dayfull:')) void setTaskDate(taskId, overId.slice(8))
    else if (overId === 'tray') void setTaskDate(taskId, null)
  }

  const slotClick = (date: string, hour: number) => {
    setQuick(`${format(parseISO(date), 'dd.MM.')} ${String(hour).padStart(2, '0')}:00 `)
    inputRef.current?.focus()
  }

  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes()

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="page-title">Meine Woche</div>
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className="icon-btn" onClick={() => setOffset((o) => o - 1)} aria-label="Vorherige Woche">‹</button>
          <button type="button" className="today-date" onClick={() => setOffset(0)}>
            {format(monday, 'd. MMM', { locale: de })} – {format(addDays(monday, 6), 'd. MMM', { locale: de })}
          </button>
          <button type="button" className="icon-btn" onClick={() => setOffset((o) => o + 1)} aria-label="Nächste Woche">›</button>
        </div>
      </AppHeader>

      <QuickAddRow ref={inputRef} value={quick} onValueChange={setQuick} showSuggestions placeholder="z. B. „Zahnarzt Di 16 Uhr“" />

      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="seg">
          <button type="button" className={mode === 'grid' ? 'active' : ''} onClick={() => setMode('grid')}>Raster</button>
          <button type="button" className={mode === 'plan' ? 'active' : ''} onClick={() => setMode('plan')}>Planen</button>
          <button type="button" className={mode === 'review' ? 'active' : ''} onClick={() => setMode('review')}>Rückblick</button>
        </div>
        <button type="button" className="pill" onClick={() => {
          const tasks = (data ?? []).flatMap((d) => [...d.timed.map((b) => b.task), ...d.allDay.map((a) => a.task)]).filter(isExportable)
          const unique = [...new Map(tasks.map((t) => [t.id, t])).values()]
          if (unique.length) void exportTasksToIcs(unique)
          else alert('Diese Woche hat keine exportierbaren Termine.')
        }}>📤 .ics</button>
      </div>

      {mode === 'grid' && (
        <div className="glass week-grid-card">
          <div className="week-head">
            <span />
            {days.map((d) => (
              <div key={d} className={`week-day-head${d === todayStr ? ' today' : ''}`}>
                <span>{format(parseISO(d), 'EEEEEE', { locale: de })}</span>
                <strong>{format(parseISO(d), 'd')}</strong>
              </div>
            ))}
          </div>
          <div className="week-allday">
            <span className="muted small">ganztg.</span>
            {data?.map((d) => (
              <div key={d.date} className="week-allday-col">
                {d.allDay.map(({ task, done }) => (
                  <button key={task.id} type="button" className={`week-chip${done ? ' done' : ''}`} onClick={() => setEditing(task)}
                    style={task.categoryId && categories.get(task.categoryId) ? { borderLeftColor: categories.get(task.categoryId)!.color } : undefined}>
                    {task.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="week-scroll" ref={gridRef}>
            <div className="week-body" style={{ height: hours.length * HOUR_PX }}>
              <div className="week-hours">
                {hours.map((h) => <span key={h} style={{ top: (h - START_HOUR) * HOUR_PX }}>{String(h).padStart(2, '0')}</span>)}
              </div>
              {data?.map((d) => (
                <div key={d.date} className="week-col">
                  {hours.map((h) => (
                    <button key={h} type="button" className="week-slot" style={{ top: (h - START_HOUR) * HOUR_PX, height: HOUR_PX }} onClick={() => slotClick(d.date, h)} aria-label={`${d.date} ${h} Uhr`} />
                  ))}
                  {d.timed.map((b) => {
                    const top = ((b.start - START_HOUR * 60) / 60) * HOUR_PX
                    const height = Math.max(24, ((b.end - b.start) / 60) * HOUR_PX - 3)
                    const cat = b.task.categoryId ? categories.get(b.task.categoryId) : undefined
                    return (
                      <button key={b.task.id} type="button" className={`week-block${b.done ? ' done' : ''}`}
                        style={{ top: Math.max(0, top), height, ...(cat ? { background: `color-mix(in srgb, ${cat.color} 55%, transparent)` } : {}) }}
                        onClick={() => setEditing(b.task)}>
                        <strong>{b.task.title}</strong>
                        <span>{timeOf(b.task).start}</span>
                      </button>
                    )
                  })}
                  {d.date === todayStr && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60 && (
                    <div className="week-now" style={{ top: ((nowMinutes - START_HOUR * 60) / 60) * HOUR_PX }} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'plan' && (
        <div className="glass">
          <WeeklyPlanner onEditTask={setEditing} />
        </div>
      )}

      {mode === 'review' && <WeekReview days={days} />}

      {editing && <TaskForm task={editing} onClose={() => setEditing(null)} />}
      <DragOverlay>{dragLabel !== null ? <div className="plan-ghost">{dragLabel}</div> : null}</DragOverlay>
    </DndContext>
  )
}

function WeekReview({ days }: { days: string[] }) {
  const stats = useLiveQuery(async () => {
    const from = days[0]
    const to = days[6]
    const logs = await lifeDb.logs.where('date').between(from, to, true, true).toArray()
    const sum = (id: string) => logs.filter((l) => l.moduleId === id).reduce((s, l) => s + l.value, 0)
    const sleepDays = new Map<string, number>()
    for (const l of logs.filter((l) => l.moduleId === 'sleep')) sleepDays.set(l.date, l.value)
    const sleepAvg = sleepDays.size ? [...sleepDays.values()].reduce((a, b) => a + b, 0) / sleepDays.size : 0
    const moods = logs.filter((l) => l.moduleId === 'mood').map((l) => l.value)
    let tasksDone = 0
    let tasksTotal = 0
    for (const d of days) {
      const tasks = await tasksDueOnDate(d)
      tasksTotal += tasks.length
      for (const t of tasks) if (await isTaskDoneOnDate(t, d)) tasksDone++
    }
    const checkin = await lifeDb.checkins.get(from)
    const food = (await nutritionRange(from, to)).filter((n) => n.kcal != null)
    const trainings = await trainingsRange(from, to)
    const weights = (await weightRows()).filter((r) => r.weight != null)
    const wIn = weights.filter((r) => r.date >= from && r.date <= to)
    const wBefore = weights.filter((r) => r.date < from).at(-1)
    const habitChecks = await lifeDb.habitChecks.where('date').between(from, to, true, true).count()
    return {
      tasksDone, tasksTotal, sleepAvg, water: sum('water'), steps: sum('steps'), workout: sum('workout'),
      reading: sum('reading'), focus: sum('focus'), mood: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null,
      checkin, habitChecks,
      kcalAvg: food.length ? food.reduce((s, n) => s + n.kcal!, 0) / food.length : null,
      proteinAvg: food.length ? food.reduce((s, n) => s + (n.protein ?? 0), 0) / food.length : null,
      trainings: trainings.length,
      weightDelta: wIn.length && wBefore ? wIn.at(-1)!.weight! - wBefore.weight! : null,
    }
  }, [days.join()])
  if (!stats) return null
  const tiles: [string, string, string][] = [
    ['✅', `${stats.tasksDone}/${stats.tasksTotal}`, 'Aufgaben'],
    ['🌙', stats.sleepAvg ? `${stats.sleepAvg.toFixed(1)} h` : '–', 'Ø Schlaf'],
    ['💧', `${stats.water}`, 'Gläser Wasser'],
    ['👟', stats.steps.toLocaleString('de-DE'), 'Schritte'],
    ['🏋️', `${stats.workout} Min`, 'Training'],
    ['📖', `${stats.reading}`, 'Seiten gelesen'],
    ['🎯', `${stats.focus} Min`, 'Fokus'],
    ['🙂', stats.mood ? stats.mood.toFixed(1) : '–', 'Ø Stimmung'],
    ['🔁', `${stats.habitChecks}`, 'Gewohnheiten'],
    ['🍽️', stats.kcalAvg != null ? `${Math.round(stats.kcalAvg)}` : '–', 'Ø kcal (Vault)'],
    ['🥩', stats.proteinAvg != null ? `${Math.round(stats.proteinAvg)} g` : '–', 'Ø Protein (Vault)'],
    ['🏋️', `${stats.trainings}`, 'Trainings (Vault)'],
    ['⚖️', stats.weightDelta != null ? `${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta.toFixed(1).replace('.', ',')} kg` : '–', 'Gewicht (Vault)'],
  ]
  return (
    <div className="stack">
      <div className="review-grid">
        {tiles.map(([icon, value, label]) => (
          <div key={label} className="glass review-tile">
            <span>{icon}</span>
            <strong>{value}</strong>
            <span className="muted small">{label}</span>
          </div>
        ))}
      </div>
      {stats.checkin && (
        <div className="glass">
          <h3 className="card-title">Dein Check-in</h3>
          {stats.checkin.wins && <p>🏆 {stats.checkin.wins}</p>}
          {stats.checkin.lessons && <p>💡 {stats.checkin.lessons}</p>}
          {stats.checkin.nextFocus && <p>🎯 {stats.checkin.nextFocus}</p>}
        </div>
      )}
    </div>
  )
}
