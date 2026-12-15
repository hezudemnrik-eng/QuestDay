import { useState, forwardRef } from 'react'
import './QuickAddRow.css'
import { PlusIcon } from '../../components/icons'
import { describeQuick, quickParse } from '../../life/nlp/quickParse'
import { createFromQuick, recentQuickAdds, rememberQuickAdd } from '../../life/nlp/createFromQuick'

interface Props {
  /** Optionales Fälligkeitsdatum für neu angelegte Aufgaben ohne erkanntes Datum. */
  defaultDate?: string | null
  placeholder?: string
  /** Vorschlags-Chips unter dem Feld anzeigen. */
  showSuggestions?: boolean
  value?: string
  onValueChange?: (v: string) => void
}

const EXAMPLES = ['Zahnarzt Di 16 Uhr', 'Pilates jeden Mo Mi 8 Uhr', 'Mamas Geburtstag 20. Dez']

/**
 * Schnelle Eingabezeile in natürlicher Sprache: „Zahnarzt Di 16 Uhr" wird zum Termin,
 * „Pilates jeden Mo Mi 8 Uhr" zur wiederkehrenden Aufgabe, alles andere zur Aufgabe.
 */
const QuickAddRow = forwardRef<HTMLInputElement, Props>(function QuickAddRow(
  { defaultDate = null, placeholder = 'Neue Aufgabe… z. B. „Zahnarzt Di 16 Uhr“', showSuggestions = false, value, onValueChange },
  ref,
) {
  const [own, setOwn] = useState('')
  const title = value ?? own
  const setTitle = onValueChange ?? setOwn
  const parsed = title.trim() ? quickParse(title) : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed || !parsed) return
    await createFromQuick(parsed, defaultDate)
    rememberQuickAdd(trimmed)
    setTitle('')
  }

  const chips = [...new Set([...recentQuickAdds(), ...EXAMPLES])].slice(0, 6)

  return (
    <div className="quick-add-wrap">
      <form className="quick-add" onSubmit={submit}>
        <input ref={ref} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} aria-label="Neue Aufgabe" />
        <button type="submit" aria-label="Hinzufügen" disabled={!title.trim()}>
          <PlusIcon size={20} />
        </button>
      </form>
      {parsed && (
        <div className="quick-add-preview">
          {describeQuick(parsed)} · <strong>{parsed.title}</strong>
        </div>
      )}
      {showSuggestions && !title && (
        <div className="chip-row quick-add-chips">
          {chips.map((c) => (
            <button key={c} type="button" className="pill" onClick={() => setTitle(c)}>{c}</button>
          ))}
        </div>
      )}
    </div>
  )
})

export default QuickAddRow
