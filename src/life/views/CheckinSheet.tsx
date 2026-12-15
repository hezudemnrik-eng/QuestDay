import { useState } from 'react'
import { saveCheckin } from '../data/lifeRepo'
import { confetti } from '../hooks'

interface Props {
  week: string
  onClose: () => void
}

/** Wöchentlicher Rückblick: Bewertung, Erfolge, Learnings, Fokus für nächste Woche. */
export default function CheckinSheet({ week, onClose }: Props) {
  const [rating, setRating] = useState(4)
  const [wins, setWins] = useState('')
  const [lessons, setLessons] = useState('')
  const [nextFocus, setNextFocus] = useState('')
  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet sheet-glass" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>Wie war deine Woche?</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div className="sheet-form stack">
          <div className="scale-row">
            {['😞', '😕', '😐', '🙂', '🤩'].map((e, i) => (
              <button key={e} type="button" className={`scale-btn${rating === i + 1 ? ' active' : ''}`} onClick={() => setRating(i + 1)}>{e}</button>
            ))}
          </div>
          <label className="stack small" style={{ gap: 6 }}>Was lief gut? 🏆
            <textarea className="text-input" value={wins} onChange={(e) => setWins(e.target.value)} />
          </label>
          <label className="stack small" style={{ gap: 6 }}>Was habe ich gelernt? 💡
            <textarea className="text-input" value={lessons} onChange={(e) => setLessons(e.target.value)} />
          </label>
          <label className="stack small" style={{ gap: 6 }}>Mein Fokus nächste Woche 🎯
            <input className="text-input" value={nextFocus} onChange={(e) => setNextFocus(e.target.value)} />
          </label>
        </div>
        <div className="sheet-footer">
          <button type="button" className="btn-accent" style={{ width: '100%' }} onClick={async () => {
            await saveCheckin(week, { rating, wins, lessons, nextFocus })
            confetti()
            onClose()
          }}>Check-in speichern</button>
        </div>
      </div>
    </div>
  )
}
