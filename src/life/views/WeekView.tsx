import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addWeeks, differenceInCalendarWeeks, format, parseISO } from 'date-fns'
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
import { lifeDb, type WeeklyCheckin } from '../data/lifeDb'
import { iso, today, weekStartOf } from '../data/lifeRepo'
import { useNow } from '../hooks'
import { nutritionRange, trainingsRange, weightRows } from '../vault/fitnessData'
import CheckinSheet from './CheckinSheet'
import './life-views.css'

const START_HOUR = 6
const END_HOUR = 23
/** Höhe einer Stunde: in der Woche kompakt, bei 1 oder 3 Tagen Platz für zwei Titelzeilen. */
const hourHeight = (span: Span) => (span === 7 ? 52 : 66)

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

type Span = 1 | 3 | 7
const SPAN_KEY = 'week-span'

function initialSpan(): Span {
  const stored = Number(localStorage.getItem(SPAN_KEY))
  if (stored === 1 || stored === 3 || stored === 7) return stored
  // Auf dem Handy sind sieben Spalten zu schmal zum Lesen.
  return window.matchMedia('(max-width: 699px)').matches ? 3 : 7
}

/** Fasst sich überschneidende Termine zu Gruppen zusammen (sortiert nach Beginn). */
function overlapGroups(blocks: Block[]): Block[][] {
  const groups: Block[][] = []
  let groupEnd = -1
  for (const b of [...blocks].sort((x, y) => x.start - y.start || y.end - x.end)) {
    if (groups.length && b.start < groupEnd) {
      groups[groups.length - 1].push(b)
      groupEnd = Math.max(groupEnd, b.end)
    } else {
      groups.push([b])
      groupEnd = b.end
    }
  }
  return groups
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
  const [span, setSpanState] = useState<Span>(initialSpan)
  const [gridStart, setGridStart] = useState(today())
  const [checkinFor, setCheckinFor] = useState<{ week: string; initial: WeeklyCheckin | null } | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const hourPx = hourHeight(span)
  const inputRef = useRef<HTMLInputElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const categories = useCategoriesMap() ?? new Map()
  /** Kategorie-Farbe als CSS-Variable; die Fläche selbst setzt das Stylesheet deckend. */
  const catStyle = (task: Task) => {
    const color = task.categoryId ? categories.get(task.categoryId)?.color : undefined
    return (color ? { '--cat': color } : {}) as React.CSSProperties
  }
  const monday = parseISO(weekStartOf(iso(addWeeks(new Date(), offset))))
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i)))
  const gridDays = span === 7 ? days : Array.from({ length: span }, (_, i) => iso(addDays(parseISO(gridStart), i)))
  const shownDays = mode === 'grid' ? gridDays : days
  const setSpan = (next: Span) => {
    setSpanState(next)
    localStorage.setItem(SPAN_KEY, String(next))
    if (next !== 7 && !days.includes(gridStart)) setGridStart(offset === 0 ? today() : days[0])
  }
  /** Vor/zurück: in der Tages- und 3-Tage-Ansicht um die sichtbaren Tage, sonst um eine Woche. */
  const step = (dir: 1 | -1) => {
    if (mode === 'grid' && span !== 7) {
      const next = iso(addDays(parseISO(gridStart), dir * span))
      setGridStart(next)
      setOffset(differenceInCalendarWeeks(parseISO(next), new Date(), { weekStartsOn: 1 }))
    } else {
      const nextOffset = offset + dir
      setOffset(nextOffset)
      setGridStart(nextOffset === 0 ? today() : iso(addWeeks(monday, dir)))
    }
  }
  const goToday = () => {
    setOffset(0)
    setGridStart(today())
  }
  const rangeDays = mode === 'grid' ? gridDays : days
  const rangeLabel = rangeDays.length === 1
    ? format(parseISO(rangeDays[0]), 'EEEE, d. MMM', { locale: de })
    : `${format(parseISO(rangeDays[0]), 'd. MMM', { locale: de })} – ${format(parseISO(rangeDays.at(-1)!), 'd. MMM', { locale: de })}`
  const now = useNow(60000)
  const nowDate = new Date(now)
  const todayStr = today()

  const data = useLiveQuery(async () => {
    const result: { date: string; timed: Block[]; allDay: { task: Task; done: boolean }[] }[] = []
    for (const date of shownDays) {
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
  }, [shownDays.join()])

  useEffect(() => {
    if (mode === 'grid' && gridRef.current) gridRef.current.scrollTop = Math.max(0, (nowDate.getHours() - START_HOUR - 1) * hourPx)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, span])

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
          <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Zurück">‹</button>
          <button type="button" className="today-date" onClick={goToday}>{rangeLabel}</button>
          <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Weiter">›</button>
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
        <div className={`glass week-grid-card week-span-${span}`} style={{ '--cols': gridDays.length } as React.CSSProperties}
          onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
          onTouchEnd={(e) => {
            const t = touch.current
            touch.current = null
            if (!t) return
            const dx = e.changedTouches[0].clientX - t.x
            const dy = e.changedTouches[0].clientY - t.y
            // Ist das Raster seitlich scrollbar (Woche auf dem iPhone), gehört das Wischen dem Scrollen.
            const el = gridRef.current
            if (el && el.scrollWidth > el.clientWidth + 2) return
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
          }}>
          <div className="row between week-grid-tools">
            <div className="seg seg-sm" role="group" aria-label="Anzahl Tage">
              {([1, 3, 7] as Span[]).map((n) => (
                <button key={n} type="button" className={span === n ? 'active' : ''} onClick={() => setSpan(n)}>{n === 1 ? 'Tag' : n === 3 ? '3 Tage' : 'Woche'}</button>
              ))}
            </div>
            {span !== 7 && <span className="muted small">Wischen zum Blättern</span>}
          </div>
          <div className="week-scroll" ref={gridRef}>
            <div className="week-inner">
              <div className="week-sticky">
                <div className="week-head">
                  <span className="week-corner" />
                  {gridDays.map((d) => (
                    <div key={d} className={`week-day-head${d === todayStr ? ' today' : ''}`}>
                      <span>{format(parseISO(d), span === 7 ? 'EEEEEE' : 'EEEE', { locale: de })}</span>
                      <strong>{format(parseISO(d), 'd')}</strong>
                    </div>
                  ))}
                </div>
                <div className="week-allday">
                  <span className="week-corner muted small">ganztg.</span>
                  {data?.map((d) => (
                    <div key={d.date} className="week-allday-col">
                      {d.allDay.map(({ task, done }) => (
                        <button key={task.id} type="button" className={`week-chip${done ? ' done' : ''}`} onClick={() => setEditing(task)}
                          style={catStyle(task)}>
                          {task.title}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <div className="week-body" style={{ height: hours.length * hourPx }}>
                <div className="week-hours">
                  {hours.map((h) => <span key={h} style={{ top: (h - START_HOUR) * hourPx }}>{String(h).padStart(2, '0')}</span>)}
                </div>
                {data?.map((d) => (
                  <div key={d.date} className="week-col">
                    {hours.map((h) => (
                      <button key={h} type="button" className="week-slot" style={{ top: (h - START_HOUR) * hourPx, height: hourPx }} onClick={() => slotClick(d.date, h)} aria-label={`${d.date} ${h} Uhr`} />
                    ))}
                    {overlapGroups(d.timed).map((group) => {
                      const top = Math.max(0, ((group[0].start - START_HOUR * 60) / 60) * hourPx)
                      // Überschneidungen: ein gemeinsamer Block mit einer lesbaren Zeile je Termin,
                      // statt die Spalte in unlesbar schmale Streifen zu teilen.
                      if (group.length === 1) {
                        return group.map((b) => {
                          const { start, end } = timeOf(b.task)
                          return (
                            <button key={b.task.id} type="button" className={`week-block${b.done ? ' done' : ''}`}
                              style={{
                                ...catStyle(b.task),
                                top: Math.max(0, ((b.start - START_HOUR * 60) / 60) * hourPx),
                                height: Math.max(26, ((b.end - b.start) / 60) * hourPx - 3),
                                left: 1, right: 1,
                              }}
                              onClick={() => setEditing(b.task)}>
                              <strong>{b.task.title}</strong>
                              <span>{start}{end && span !== 7 ? `–${end}` : ''}{b.task.type === 'appointment' && b.task.location && span !== 7 ? ` · ${b.task.location}` : ''}</span>
                            </button>
                          )
                        })
                      }
                      const groupEnd = Math.max(...group.map((b) => b.end))
                      const rowHeight = span === 1 ? 40 : 50
                      const height = Math.max(((groupEnd - group[0].start) / 60) * hourPx - 3, group.length * rowHeight + 6)
                      return (
                        <div key={group[0].task.id} className="week-stack" style={{ top, height }}>
                          {group.map((b) => (
                            <button key={b.task.id} type="button" className={`week-stack-row${b.done ? ' done' : ''}`} style={catStyle(b.task)} onClick={() => setEditing(b.task)}>
                              <span>{timeOf(b.task).start}</span>
                              <strong>{b.task.title}</strong>
                              {span === 1 && b.task.type === 'appointment' && b.task.location && <em>{b.task.location}</em>}
                            </button>
                          ))}
                        </div>
                      )
                    })}
                    {d.date === todayStr && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60 && (
                      <div className="week-now" style={{ top: ((nowMinutes - START_HOUR * 60) / 60) * hourPx }} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'plan' && (
        <div className="glass">
          <WeeklyPlanner onEditTask={setEditing} />
        </div>
      )}

      {mode === 'review' && <WeekReview days={days} onEditCheckin={(initial) => setCheckinFor({ week: days[0], initial })} />}
      {checkinFor && <CheckinSheet week={checkinFor.week} initial={checkinFor.initial} onClose={() => setCheckinFor(null)} />}

      {editing && <TaskForm task={editing} onClose={() => setEditing(null)} />}
      <DragOverlay>{dragLabel !== null ? <div className="plan-ghost">{dragLabel}</div> : null}</DragOverlay>
    </DndContext>
  )
}

function WeekReview({ days, onEditCheckin }: { days: string[]; onEditCheckin: (initial: WeeklyCheckin | null) => void }) {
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
      <div className="glass stack" style={{ gap: 8 }}>
        <h3 className="card-title">Dein Check-in</h3>
        {stats.checkin ? (
          <>
            <p>{['😞', '😕', '😐', '🙂', '🤩'][stats.checkin.rating - 1]} Bewertung {stats.checkin.rating}/5</p>
            {stats.checkin.wins && <p>🏆 {stats.checkin.wins}</p>}
            {stats.checkin.lessons && <p>💡 {stats.checkin.lessons}</p>}
            {stats.checkin.nextFocus && <p>🎯 {stats.checkin.nextFocus}</p>}
          </>
        ) : (
          <p className="muted small">Für diese Woche gibt es noch keinen Check-in.</p>
        )}
        <button type="button" className="btn-ghost" onClick={() => onEditCheckin(stats.checkin ?? null)}>
          {stats.checkin ? 'Check-in bearbeiten' : 'Check-in nachtragen'}
        </button>
      </div>
    </div>
  )
}
