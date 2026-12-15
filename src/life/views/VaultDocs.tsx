import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import { lifeDb, type ExternalDoc } from '../data/lifeDb'
import { TYP_LABEL } from '../vault/fitnessFormat'
import Markdown from './Markdown'

/** Nur lesende Ablage aller Dateien anderer Apps aus dem Vault. */
export default function VaultDocs() {
  const docs = useLiveQuery(() => lifeDb.vaultDocs.toArray(), []) ?? []
  const [group, setGroup] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<ExternalDoc | null>(null)
  const label = (d: ExternalDoc) => TYP_LABEL[d.typ] ?? d.path.split('/').slice(0, -1).join(' / ') ?? 'Sonstiges'
  const groups = [...new Set(docs.map(label))].sort()
  const q = query.toLowerCase()
  const list = docs
    .filter((d) => !group || label(d) === group)
    .filter((d) => !q || `${d.title} ${d.body}`.toLowerCase().includes(q))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.title.localeCompare(b.title))

  if (docs.length === 0) {
    return <div className="empty-state">Noch nichts aus dem Vault gelesen. Richte unter Einstellungen → Synchronisierung den Obsidian-Sync ein – dann erscheinen hier alle Dateien der Fitness-App (Ernährung, Training, Gewicht, Pläne, Rezepte, Berichte).</div>
  }
  return (
    <>
      <input className="text-input" placeholder={`🔍 ${docs.length} Vault-Dateien durchsuchen`} value={query} onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 10 }} />
      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button type="button" className={`pill${!group ? ' accent' : ''}`} onClick={() => setGroup(null)}>Alle</button>
        {groups.map((g) => (
          <button key={g} type="button" className={`pill${group === g ? ' accent' : ''}`} onClick={() => setGroup(g)}>
            {g} <span className="muted">{docs.filter((d) => label(d) === g).length}</span>
          </button>
        ))}
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {list.slice(0, 200).map((d) => (
          <button key={d.path} type="button" className="glass library-row on" style={{ textAlign: 'left', color: 'var(--color-text)', cursor: 'pointer' }} onClick={() => setOpen(d)}>
            <div className="grow">
              <strong>{d.date && d.typ !== 'rezept' ? `${format(parseISO(d.date), 'EEE d. MMM yyyy', { locale: de })}${d.fields.plan ? ` · ${d.fields.plan}` : ''}` : d.title}</strong>
              <div className="muted small">{d.fields.kernsatz ?? summary(d)}</div>
            </div>
            <span className="pill">{label(d)}</span>
          </button>
        ))}
      </div>
      {open && (
        <div className="sheet-overlay" onClick={() => setOpen(null)}>
          <div className="sheet sheet-glass" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h2>{open.title}</h2>
              <button type="button" className="sheet-close" onClick={() => setOpen(null)} aria-label="Schließen">✕</button>
            </div>
            <div className="sheet-form" style={{ paddingBottom: 24 }}>
              <div className="muted small" style={{ marginBottom: 10 }}>📁 {open.path} · nur lesen – bearbeitet wird in der Fitness-App bzw. in Obsidian</div>
              <Markdown text={open.body} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function summary(d: ExternalDoc): string {
  if (d.parsed.kind === 'nutrition') {
    const n = d.parsed.data
    return `${n.kcal ?? '–'} kcal · ${n.protein ?? '–'} g Protein · ${n.meals.length} Mahlzeiten`
  }
  if (d.parsed.kind === 'training') {
    const t = d.parsed.data
    return `${t.exercises.length} Übungen · ${t.exercises.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0)} Sätze`
  }
  if (d.parsed.kind === 'weight') return `${d.parsed.data.length} Einträge`
  if (d.parsed.kind === 'supplements') return `${d.parsed.data.length} Supplemente`
  return d.path
}
