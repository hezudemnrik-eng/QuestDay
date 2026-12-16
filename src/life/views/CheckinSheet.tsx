import { useState } from 'react'
import { format, parseISO, addDays } from 'date-fns'
import { de } from 'date-fns/locale'
import type { WeeklyCheckin } from '../data/lifeDb'
import { saveCheckin } from '../data/lifeRepo'
import { confetti } from '../hooks'

interface Props {
  week: string
  /** Vorhandener Check-in dieser Woche – dann wird er bearbeitet statt neu angelegt. */
  initial?: WeeklyCheckin | null
  onClose: () => void
}

const MOODS = ['😞', '😕', '😐', '🙂', '🤩']
const MOOD_LABEL = ['Schwer', 'Mäßig', 'Okay', 'Gut', 'Super']

/** Wöchentlicher Rückblick: Bewertung, Erfolge, Learnings, Fokus für nächste Woche. */
export default function CheckinSheet({ week, initial, onClose }: Props) {
  const [rating, setRating] = useState(initial?.rating ?? 4)
  const [wins, setWins] = useState(initial?.wins ?? '')
  const [lessons, setLessons] = useState(initial?.lessons ?? '')
  const [nextFocus, setNextFocus] = useState(initial?.nextFocus ?? '')
  const editing = !!initial
  const range = `${format(parseISO(week), 'd. MMM', { locale: de })} – ${format(addDays(parseISO(week), 6), 'd. MMM', { locale: de })}`

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    await saveCheckin(week, { rating, wins: wins.trim(), lessons: lessons.trim(), nextFocus: nextFocus.trim() })
    if (!editing) confetti()
    onClose()
  }

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet sheet-glass" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <h2>{editing ? 'Check-in bearbeiten' : 'Wie war deine Woche?'}</h2>
            <div className="muted small">{range}</div>
          </div>
          <div className="sheet-header-actions">
            <button type="submit" form="checkin-form" className="sheet-save">Sichern</button>
            <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
          </div>
        </div>
        <form id="checkin-form" className="sheet-form stack checkin-form" onSubmit={save}>
          <div className="scale-row" role="radiogroup" aria-label="Bewertung der Woche">
            {MOODS.map((m, i) => (
              <button key={m} type="button" role="radio" aria-checked={rating === i + 1} aria-label={MOOD_LABEL[i]}
                className={`scale-btn${rating === i + 1 ? ' active' : ''}`} onClick={() => setRating(i + 1)}>{m}</button>
            ))}
          </div>
          <div className="muted small" style={{ textAlign: 'center', marginTop: -6 }}>{MOOD_LABEL[rating - 1]}</div>
          <label className="checkin-field">Was lief gut? 🏆
            <textarea className="text-input" rows={3} enterKeyHint="next" value={wins} onChange={(e) => setWins(e.target.value)} placeholder="Ein, zwei Sätze reichen" />
          </label>
          <label className="checkin-field">Was habe ich gelernt? 💡
            <textarea className="text-input" rows={3} value={lessons} onChange={(e) => setLessons(e.target.value)} placeholder="Was nimmst du mit?" />
          </label>
          <label className="checkin-field">Mein Fokus nächste Woche 🎯
            <input className="text-input" enterKeyHint="done" value={nextFocus} onChange={(e) => setNextFocus(e.target.value)} placeholder="z. B. 3× Training" />
          </label>
          <div className="sheet-footer">
            <button type="submit" className="btn-accent" style={{ width: '100%' }}>{editing ? 'Änderungen speichern' : 'Check-in speichern'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
