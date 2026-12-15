import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

interface Props {
  data: { date: string; value: number | null }[]
  goal?: number | null
}

/** Kleine 7-Tage-Balken mit Ziellinie. */
export default function Sparkline({ data, goal }: Props) {
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value ?? 0), 1)
  return (
    <div className="sparkline">
      {goal != null && <div className="sparkline-goal" style={{ bottom: `${(goal / max) * 100}%` }} />}
      {data.map((d) => (
        <div key={d.date} className="sparkline-col" title={`${d.date}: ${d.value ?? '–'}`}>
          <div className="sparkline-bar-wrap">
            <div className="sparkline-bar" style={{ height: `${((d.value ?? 0) / max) * 100}%` }} />
          </div>
          <span>{format(parseISO(d.date), 'EEEEEE', { locale: de })}</span>
        </div>
      ))}
    </div>
  )
}
