import { describe, expect, it } from 'vitest'
import { layoutDay } from './weekLayout'
import type { Task } from '../../types/task'

const block = (id: string, start: number, end: number) => ({ task: { id, title: id } as unknown as Task, start, end, hasEnd: true, done: false })

describe('Kalender-Anordnung', () => {
  it('lässt einzelne Termine in voller Breite', () => {
    const [a] = layoutDay([block('a', 600, 660)])
    expect(a).toMatchObject({ col: 0, cols: 1, colSpan: 1, start: 600, end: 660 })
  })

  it('stellt überlappende Termine nebeneinander und behält Anfang und Ende', () => {
    const out = layoutDay([block('a', 600, 660), block('b', 630, 690), block('c', 645, 660)])
    const by = Object.fromEntries(out.map((p) => [p.task.id, p]))
    expect(by.a).toMatchObject({ col: 0, cols: 3, start: 600, end: 660 })
    expect(by.b).toMatchObject({ col: 1, cols: 3, start: 630, end: 690 })
    expect(by.c).toMatchObject({ col: 2, cols: 3, start: 645, end: 660 })
  })

  it('verwendet freie Spalten wieder und erweitert Termine nach rechts, wo Platz ist', () => {
    // a 10–11, b 10:30–12, c 11–12 → c passt in Spalte 0 unter a; a reicht nicht in b hinein
    const out = layoutDay([block('a', 600, 660), block('b', 630, 720), block('c', 660, 720)])
    const by = Object.fromEntries(out.map((p) => [p.task.id, p]))
    expect(by.a).toMatchObject({ col: 0, cols: 2, colSpan: 1 })
    expect(by.b).toMatchObject({ col: 1, cols: 2, colSpan: 1 })
    expect(by.c).toMatchObject({ col: 0, cols: 2, colSpan: 1 })
  })

  it('trennt Gruppen, die sich nicht berühren', () => {
    const out = layoutDay([block('a', 600, 660), block('b', 630, 690), block('d', 900, 960)])
    const d = out.find((p) => p.task.id === 'd')!
    expect(d).toMatchObject({ col: 0, cols: 1, colSpan: 1 })
  })

  it('Termin direkt im Anschluss (Ende = Beginn) gilt nicht als Überschneidung', () => {
    const out = layoutDay([block('a', 600, 660), block('b', 660, 720)])
    expect(out.every((p) => p.cols === 1)).toBe(true)
  })
})
