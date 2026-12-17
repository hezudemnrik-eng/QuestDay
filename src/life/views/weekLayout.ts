import type { Task } from '../../types/task'

export interface Block {
  task: Task
  start: number
  end: number
  /** false: kein Ende eingetragen – Länge ist nur angenommen. */
  hasEnd: boolean
  done: boolean
}

export interface Placed extends Block {
  /** Spalte innerhalb der Überschneidungsgruppe */
  col: number
  /** Anzahl Spalten der Gruppe */
  cols: number
  /** über wie viele Spalten der Termin reicht (nach rechts erweitert, wo frei) */
  colSpan: number
}

/**
 * Ordnet Termine wie ein Kalender an: jeder Termin bleibt an seiner echten Anfangs- und
 * Endzeit; was sich zeitlich überschneidet, steht nebeneinander. Ein Termin reicht nach
 * rechts in freie Spalten hinein, damit er so breit wie möglich (und lesbar) bleibt.
 */
export function layoutDay(blocks: Block[]): Placed[] {
  const sorted = [...blocks].sort((x, y) => x.start - y.start || y.end - x.end)
  const out: Placed[] = []
  let group: Placed[] = []
  let columns: number[] = [] // Ende des letzten Termins je Spalte
  let groupEnd = -1
  const flush = () => {
    const cols = columns.length
    for (const p of group) {
      p.cols = cols
      let span = 1
      while (p.col + span < cols && !group.some((o) => o.col === p.col + span && o.start < p.end && o.end > p.start)) span++
      p.colSpan = span
    }
    out.push(...group)
    group = []
    columns = []
  }
  for (const b of sorted) {
    if (group.length && b.start >= groupEnd) flush()
    let col = columns.findIndex((end) => end <= b.start)
    if (col < 0) { col = columns.length; columns.push(b.end) } else columns[col] = b.end
    group.push({ ...b, col, cols: 1, colSpan: 1 })
    groupEnd = group.length === 1 ? b.end : Math.max(groupEnd, b.end)
  }
  if (group.length) flush()
  return out
}
