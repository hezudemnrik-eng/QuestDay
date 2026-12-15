import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { lifeDb } from './data/lifeDb'
import { history, loadConfigs, logsFor } from './data/lifeRepo'

export function useConfigs() {
  return useLiveQuery(() => loadConfigs(), [])
}

export function useDayLogs(moduleId: string, date: string) {
  return useLiveQuery(() => logsFor(moduleId, date), [moduleId, date]) ?? []
}

export function useHistory(moduleId: string, date: string, days = 7) {
  return useLiveQuery(() => history(moduleId, date, days), [moduleId, date, days])
}

export function useHabitChecks(moduleId: string, date: string) {
  return useLiveQuery(() => lifeDb.habitChecks.where('[moduleId+date]').equals([moduleId, date]).toArray(), [moduleId, date]) ?? []
}

/** Ruft `fn` beim Halten wiederholt auf – immer schneller (wie „hold to speed up"). */
export function useHoldRepeat(fn: () => void) {
  const timer = useRef<number | null>(null)
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })
  const stop = () => {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
  }
  const start = () => {
    stop()
    fnRef.current()
    let delay = 420
    const tick = () => {
      fnRef.current()
      delay = Math.max(45, delay * 0.78)
      timer.current = window.setTimeout(tick, delay)
    }
    timer.current = window.setTimeout(tick, delay)
  }
  useEffect(() => stop, [])
  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      start()
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }
}

/** Aktuelle Zeit, jede `ms` neu. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

export function vibrate(ms = 12) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* nicht unterstützt */
  }
}

export function confetti() {
  if (document.documentElement.hasAttribute('data-reduce-motion')) return
  const colors = [getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim() || '#7c6cff', '#ffffff', '#ffd166', '#06d6a0']
  for (let i = 0; i < 40; i++) {
    const el = document.createElement('div')
    el.className = 'confetti-piece'
    el.style.left = `${Math.random() * 100}vw`
    el.style.background = colors[i % colors.length]
    el.style.animationDelay = `${Math.random() * 0.4}s`
    document.body.appendChild(el)
    window.setTimeout(() => el.remove(), 2200)
  }
}
