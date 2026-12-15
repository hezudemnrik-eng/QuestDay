import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import AppHeader from '../../components/AppHeader'
import { lifeDb, type Note } from '../data/lifeDb'
import { deleteNote, iso, saveJournal, saveNote, today } from '../data/lifeRepo'
import VaultDocs from './VaultDocs'
import './life-views.css'

const COLORS = [null, '#f472b6', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#f87171']
const PROMPTS = [
  'Was hat dich heute zum Lächeln gebracht?',
  'Was würdest du heute anders machen?',
  'Worauf freust du dich morgen?',
  'Was hast du heute gelernt?',
  'Wofür bist du gerade dankbar?',
  'Welche Begegnung war heute besonders?',
]

export default function NotesView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [tab, setTab] = useState<'notes' | 'journal' | 'vault'>('notes')
  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="page-title">{tab === 'notes' ? 'Notizen' : tab === 'journal' ? 'Tagebuch' : 'Aus dem Vault'}</div>
      </AppHeader>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button type="button" className={tab === 'notes' ? 'active' : ''} onClick={() => setTab('notes')}>Notizen</button>
        <button type="button" className={tab === 'journal' ? 'active' : ''} onClick={() => setTab('journal')}>Tagebuch</button>
        <button type="button" className={tab === 'vault' ? 'active' : ''} onClick={() => setTab('vault')}>Vault</button>
      </div>
      {tab === 'notes' ? <Notes /> : tab === 'journal' ? <Journal /> : <VaultDocs />}
    </div>
  )
}

function Notes() {
  const notes = useLiveQuery(() => lifeDb.notes.toArray(), []) ?? []
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState<Partial<Note> | null>(null)
  const tags = [...new Set(notes.flatMap((n) => n.tags))].sort()
  const filtered = notes
    .filter((n) => n.archived === showArchived)
    .filter((n) => !tag || n.tags.includes(tag))
    .filter((n) => !query || `${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <input className="text-input" placeholder="🔍 Notizen durchsuchen" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn-accent" onClick={() => setEditing({ title: '', body: '', tags: [], color: null, pinned: false })}>＋ Neu</button>
      </div>
      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button type="button" className={`pill${!tag ? ' accent' : ''}`} onClick={() => setTag(null)}>Alle</button>
        {tags.map((t) => <button key={t} type="button" className={`pill${tag === t ? ' accent' : ''}`} onClick={() => setTag(t)}>#{t}</button>)}
        <button type="button" className={`pill${showArchived ? ' accent' : ''}`} onClick={() => setShowArchived((v) => !v)}>🗄 Archiv</button>
      </div>
      {filtered.length === 0 && <div className="empty-state">{query ? 'Nichts gefunden.' : 'Noch keine Notizen. Sie landen beim Sync auch in deinem Obsidian-Vault.'}</div>}
      <div className="notes-grid">
        {filtered.map((n) => (
          <button key={n.id} type="button" className="glass note-card" style={n.color ? { background: `linear-gradient(160deg, color-mix(in srgb, ${n.color} 45%, transparent), color-mix(in srgb, var(--color-surface) 70%, transparent))` } : undefined}
            onClick={() => setEditing(n)}>
            <div className="row between"><strong>{n.title || 'Ohne Titel'}</strong>{n.pinned && <span>📌</span>}</div>
            <p className="note-preview">{n.body}</p>
            <div className="row wrap" style={{ gap: 4 }}>
              {n.tags.map((t) => <span key={t} className="muted small">#{t}</span>)}
              <span className="muted small" style={{ marginLeft: 'auto' }}>{format(parseISO(n.updatedAt), 'd. MMM', { locale: de })}</span>
            </div>
          </button>
        ))}
      </div>
      {editing && <NoteSheet note={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function NoteSheet({ note, onClose }: { note: Partial<Note>; onClose: () => void }) {
  const [title, setTitle] = useState(note.title ?? '')
  const [body, setBody] = useState(note.body ?? '')
  const [tags, setTags] = useState((note.tags ?? []).join(', '))
  const [color, setColor] = useState<string | null>(note.color ?? null)
  const [pinned, setPinned] = useState(note.pinned ?? false)
  const save = async (extra: Partial<Note> = {}) => {
    if (!title.trim() && !body.trim()) return onClose()
    await saveNote({ ...note, title: title.trim() || body.trim().split('\n')[0].slice(0, 40), body, color, pinned, tags: tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean), ...extra })
    onClose()
  }
  const words = body.trim() ? body.trim().split(/\s+/).length : 0
  return (
    <div className="sheet-overlay" onClick={() => void save()}>
      <div className="sheet sheet-glass" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <input className="note-title-input" placeholder="Titel" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!note.id} />
          <div className="sheet-header-actions">
            <button type="button" className="icon-btn" onClick={() => setPinned((p) => !p)} aria-label="Anheften">{pinned ? '📌' : '📍'}</button>
            {note.id && <button type="button" className="icon-btn" onClick={() => void save({ archived: !note.archived })} aria-label="Archivieren">🗄</button>}
            {note.id && <button type="button" className="icon-btn" onClick={() => { if (confirm('Notiz löschen?')) { void deleteNote(note.id!); onClose() } }} aria-label="Löschen">🗑</button>}
            {navigator.share && <button type="button" className="icon-btn" onClick={() => void navigator.share({ title, text: body })} aria-label="Teilen">↗</button>}
          </div>
        </div>
        <div className="sheet-form stack" style={{ gap: 10 }}>
          <textarea className="text-input" style={{ minHeight: 220 }} placeholder="Schreib los … (Markdown wird in Obsidian schön dargestellt)" value={body} onChange={(e) => setBody(e.target.value)} />
          <input className="text-input" placeholder="Tags, mit Komma getrennt" value={tags} onChange={(e) => setTags(e.target.value)} />
          <div className="row">
            {COLORS.map((c) => (
              <button key={c ?? 'none'} type="button" className={`accent-swatch${color === c ? ' active' : ''}`} style={{ background: c ?? 'var(--color-surface-alt)' }} onClick={() => setColor(c)} aria-label={c ?? 'Keine Farbe'} />
            ))}
          </div>
          <span className="muted small">{words} Wörter · {body.length} Zeichen</span>
        </div>
        <div className="sheet-footer">
          <button type="button" className="btn-accent" style={{ width: '100%' }} onClick={() => void save()}>Speichern</button>
        </div>
      </div>
    </div>
  )
}

function Journal() {
  const [date, setDate] = useState(today())
  const entry = useLiveQuery(() => lifeDb.journal.get(date), [date])
  const [draft, setDraft] = useState<{ date: string; text: string } | null>(null)
  const text = draft?.date === date ? draft.text : (entry?.text ?? '')
  const recent = useLiveQuery(() => lifeDb.journal.orderBy('date').reverse().limit(30).toArray(), []) ?? []
  const lookback = useLiveQuery(async () => {
    const d = parseISO(date)
    const yearAgo = iso(new Date(d.getFullYear() - 1, d.getMonth(), d.getDate()))
    const monthAgo = iso(addDays(d, -30))
    return (await lifeDb.journal.get(yearAgo)) ?? (await lifeDb.journal.get(monthAgo)) ?? null
  }, [date])
  const prompt = PROMPTS[Number(date.replace(/-/g, '')) % PROMPTS.length]
  const streak = (() => {
    const dates = new Set(recent.filter((r) => r.text.trim()).map((r) => r.date))
    let n = 0
    let d = parseISO(today())
    while (dates.has(iso(d))) { n++; d = addDays(d, -1) }
    return n
  })()
  return (
    <div className="widget-grid">
      <section className="glass span-all">
        <div className="row between" style={{ marginBottom: 10 }}>
          <div className="row" style={{ gap: 4 }}>
            <button type="button" className="icon-btn" onClick={() => setDate(iso(addDays(parseISO(date), -1)))}>‹</button>
            <button type="button" className="today-date" onClick={() => setDate(today())}>{format(parseISO(date), 'EEEE, d. MMMM', { locale: de })}</button>
            <button type="button" className="icon-btn" onClick={() => setDate(iso(addDays(parseISO(date), 1)))}>›</button>
          </div>
          <span className="pill soft">🔥 {streak} Tage</span>
        </div>
        <div className="scale-row" style={{ marginBottom: 12 }}>
          {['😞', '😕', '😐', '🙂', '😄'].map((e, i) => (
            <button key={e} type="button" className={`scale-btn${entry?.mood === i + 1 ? ' active' : ''}`} onClick={() => void saveJournal(date, { mood: i + 1 })}>{e}</button>
          ))}
        </div>
        <p className="muted small">✦ {prompt}</p>
        <textarea className="text-input" style={{ minHeight: 200 }} value={text} onChange={(e) => setDraft({ date, text: e.target.value })}
          onBlur={() => draft && draft.date === date && void saveJournal(date, { text: draft.text })} placeholder="Liebes Tagebuch …" />
        {lookback && (
          <div className="glass inner" style={{ marginTop: 12 }}>
            <div className="muted small">Rückblick vom {format(parseISO(lookback.date), 'd. MMMM yyyy', { locale: de })}</div>
            <p className="small">{lookback.text.slice(0, 280)}</p>
          </div>
        )}
      </section>
      <section className="glass span-all">
        <h3 className="card-title">Letzte Einträge</h3>
        {recent.filter((r) => r.text.trim()).slice(0, 10).map((r) => (
          <button key={r.date} type="button" className="check-row" onClick={() => setDate(r.date)}>
            <span>{['', '😞', '😕', '😐', '🙂', '😄'][r.mood ?? 0] || '📓'}</span>
            <span className="grow"><strong>{format(parseISO(r.date), 'd. MMM', { locale: de })}</strong> <span className="muted">{r.text.slice(0, 60)}</span></span>
          </button>
        ))}
      </section>
    </div>
  )
}
