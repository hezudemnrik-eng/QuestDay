import { Suspense, lazy, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'
import type { View } from '../../App'
import AppHeader from '../../components/AppHeader'
import { db } from '../../db/db'
import { useTheme } from '../../features/theme/ThemeProvider'
import { lifeDb } from '../data/lifeDb'
import { exportBackup, exportCsv, importBackup } from '../data/backup'
import { MODULES, moduleById } from '../modules/registry'
import { athlete } from '../vault/fitnessData'
import './life-views.css'

const StatsView = lazy(() => import('../../views/StatsView'))

export default function MeView({ onOpenSettings, onNavigate }: { onOpenSettings: () => void; onNavigate: (v: View) => void }) {
  const { profileName, update } = useTheme()
  const [name, setName] = useState(profileName)
  const [showStats, setShowStats] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const totals = useLiveQuery(async () => {
    const logs = await lifeDb.logs.toArray()
    const days = new Set(logs.map((l) => l.date))
    return {
      logs: logs.length,
      days: days.size,
      first: [...days].sort()[0] ?? null,
      tasksDone: await db.taskCompletions.count(),
      notes: await lifeDb.notes.count(),
      journal: await lifeDb.journal.count(),
      checkins: await lifeDb.checkins.count(),
      goalsDone: (await db.goals.toArray()).filter((g) => g.completedAt).length,
      allLogs: logs,
    }
  }, [])
  const ath = useLiveQuery(() => athlete(), [])
  const vaultCount = useLiveQuery(() => lifeDb.vaultDocs.count(), []) ?? 0
  const { accent } = useTheme()
  const medals = useLiveQuery(() => lifeDb.medals.orderBy('date').reverse().toArray(), []) ?? []

  const achievements: [string, string, boolean][] = totals
    ? [
        ['🌱', 'Erster Eintrag', totals.logs >= 1],
        ['📅', '7 Tage getrackt', totals.days >= 7],
        ['🗓️', '30 Tage getrackt', totals.days >= 30],
        ['💯', '100 Einträge', totals.logs >= 100],
        ['✅', '50 Aufgaben erledigt', totals.tasksDone >= 50],
        ['🏆', 'Erstes Ziel erreicht', totals.goalsDone >= 1],
        ['📓', '10 Tagebuch-Tage', totals.journal >= 10],
        ['🔁', '4 Wochen-Check-ins', totals.checkins >= 4],
        ['📝', '10 Notizen', totals.notes >= 10],
        ['🏅', '5 Medaillen', medals.length >= 5],
      ]
    : []

  return (
    <div>
      <AppHeader onOpenSettings={onOpenSettings}>
        <div className="page-title">Ich</div>
      </AppHeader>
      <div className="widget-grid">
        <section className="glass me-profile">
          <span className="me-avatar">{(profileName || ath?.name || '✦').slice(0, 1).toUpperCase()}</span>
          <div className="grow stack" style={{ gap: 6 }}>
            <input className="text-input" placeholder={ath?.name ?? 'Dein Name'} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => update({ profileName: name.trim() })} />
            <span className="muted small">{totals?.first ? `Dabei seit ${format(parseISO(totals.first), 'd. MMMM yyyy', { locale: de })}` : 'Willkommen!'}</span>
          </div>
        </section>

        {ath && (
          <section className="glass">
            <div className="row between">
              <h3 className="card-title">🏋️ Athlet <span className="vault-badge">Vault</span></h3>
              {ath.akzentfarbe && ath.akzentfarbe.toLowerCase() !== accent.toLowerCase() && (
                <button type="button" className="pill" onClick={() => update({ accent: ath.akzentfarbe, accent2: null })}>
                  <span style={{ width: 12, height: 12, borderRadius: 6, background: ath.akzentfarbe, display: 'inline-block' }} /> Farbe der Fitness-App
                </button>
              )}
            </div>
            <div className="review-grid" style={{ marginTop: 10 }}>
              {([
                ['Gewicht', ath.gewicht_kg && `${ath.gewicht_kg} kg`],
                ['Ziel', ath.zielgewicht_kg && `${ath.zielgewicht_kg} kg`],
                ['Kalorien', ath.ziel_kalorien && `${ath.ziel_kalorien} kcal`],
                ['Protein', ath.ziel_protein_g && `${ath.ziel_protein_g} g`],
                ['FFMI', ath.ffmi],
                ['Umsatz', ath.gesamtumsatz_kcal && `${ath.gesamtumsatz_kcal} kcal`],
              ] as [string, string | undefined][]).filter(([, v]) => v).map(([l, v]) => (
                <div key={l} className="review-tile glass inner"><strong style={{ fontSize: 16 }}>{v}</strong><span className="muted small">{l}</span></div>
              ))}
            </div>
            {ath.ziel && <p className="muted small" style={{ marginTop: 8 }}>{ath.ziel}{ath.zieldatum ? ` · bis ${ath.zieldatum}` : ''}</p>}
          </section>
        )}

        <section className="glass">
          <h3 className="card-title">Deine Zahlen</h3>
          <div className="review-grid" style={{ marginTop: 10 }}>
            {totals && ([['Tage', totals.days], ['Einträge', totals.logs], ['Aufgaben', totals.tasksDone], ['Notizen', totals.notes], ['Tagebuch', totals.journal], ['Medaillen', medals.length]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="review-tile glass inner"><strong>{v}</strong><span className="muted small">{l}</span></div>
            ))}
          </div>
        </section>

        <section className="glass">
          <h3 className="card-title">Erfolge</h3>
          <div className="achievements">
            {achievements.map(([icon, label, ok]) => (
              <div key={label} className={`achievement${ok ? ' ok' : ''}`}><span>{icon}</span><small>{label}</small></div>
            ))}
          </div>
        </section>

        <section className="glass">
          <h3 className="card-title">Medaillen-Sammlung</h3>
          {medals.length === 0 && <p className="muted small">Starte einen Streak (z. B. Zuckerfrei), um Medaillen zu sammeln.</p>}
          <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
            {medals.slice(0, 30).map((m) => (
              <span key={m.id} className="medal earned" title={`${moduleById(m.moduleId)?.title} – ${m.label}`}>{moduleById(m.moduleId)?.icon}<small>{m.label.split(' ')[0]}</small></span>
            ))}
          </div>
        </section>

        <section className="glass span-all">
          <div className="row between">
            <h3 className="card-title">Statistik</h3>
            <button type="button" className="link-btn" onClick={() => setShowStats((s) => !s)}>{showStats ? 'Ausblenden' : 'Anzeigen'}</button>
          </div>
          {showStats && <Suspense fallback={null}><StatsView /></Suspense>}
        </section>

        <section className="glass">
          <h3 className="card-title">Daten</h3>
          <div className="stack" style={{ gap: 8, marginTop: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => void exportBackup()}>⬇️ Backup exportieren (JSON)</button>
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>⬆️ Backup wiederherstellen</button>
            <button type="button" className="btn-ghost" onClick={() => totals && exportCsv(totals.allLogs)}>📊 Tracker als CSV</button>
            <span className="muted small">📥 {vaultCount} Dateien aus dem Vault gelesen (nur lesen)</span>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file || !confirm('Alle lokalen Daten durch das Backup ersetzen?')) return
              try {
                alert(`${await importBackup(file)} Datensätze wiederhergestellt.`)
              } catch (err) {
                alert(String(err))
              }
            }} />
          </div>
        </section>

        <section className="glass">
          <h3 className="card-title">Einstellungen</h3>
          <div className="stack" style={{ gap: 8, marginTop: 10 }}>
            <button type="button" className="btn-ghost" onClick={onOpenSettings}>🎨 Design, Akzentfarbe & Obsidian-Sync</button>
            <button type="button" className="btn-ghost" onClick={() => onNavigate('library')}>🧩 Tracker verwalten ({MODULES.length})</button>
          </div>
        </section>
      </div>
    </div>
  )
}
