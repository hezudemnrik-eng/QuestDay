import { useEffect, useState } from 'react'
import { DEFAULT_BRANCH, getSyncSettings, repoKeyOf, saveSyncSettings } from './settings'
import { testConnection } from './githubApi'
import { cleanUpLegacyFiles, restoreFromJson, runNow } from './syncScheduler'
import { useSyncScheduler } from './useSyncScheduler'
import { loadSyncState } from './syncState'
import { countDuplicateSubSteps, mergeDuplicateSubSteps } from '../goals/goalRepository'
import { PREFIX } from './vaultPaths'
import { PIN_LENGTH, isWriteUnlocked, lockWrite, onWriteAccessChange, unlockWrite } from './writeAccess'
import './ObsidianSyncPanel.css'

type MessageType = 'idle' | 'busy' | 'success' | 'error'

function formatTime(timestamp: number | null): string {
  if (!timestamp) return 'noch nie'
  const date = new Date(timestamp)
  return `${date.toLocaleDateString('de-DE')}, ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
}

export default function ObsidianSyncPanel() {
  const status = useSyncScheduler()
  const [username, setUsername] = useState('')
  const [repo, setRepo] = useState('obsidian-vault')
  const [branch, setBranch] = useState(DEFAULT_BRANCH)
  const [token, setToken] = useState('')
  const [message, setMessage] = useState<{ type: MessageType; text: string }>({ type: 'idle', text: '' })
  const [quarantined, setQuarantined] = useState<string[]>([])
  const [doppelte, setDoppelte] = useState(0)
  const [canWrite, setCanWrite] = useState(isWriteUnlocked)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState(false)

  useEffect(() => onWriteAccessChange(() => setCanWrite(isWriteUnlocked())), [])

  function handleUnlock(e: React.FormEvent) {
    e.preventDefault()
    if (!unlockWrite(pin)) {
      setPinError(true)
      setPin('')
      return
    }
    setPin('')
    setPinError(false)
    setCanWrite(true)
    // Zurückgehaltene Änderungen gleich hochladen.
    void handleSync()
  }

  function handleLock() {
    lockWrite()
    setCanWrite(false)
    setMessage({ type: 'success', text: 'Gesperrt – die App liest das Vault jetzt nur noch.' })
  }

  useEffect(() => {
    const existing = getSyncSettings()
    if (existing) {
      setUsername(existing.username)
      setRepo(existing.repo)
      setBranch(existing.branch)
      setToken(existing.token)
    }
  }, [])

  useEffect(() => {
    const settings = getSyncSettings()
    if (!settings) return
    setQuarantined(Object.keys(loadSyncState(repoKeyOf(settings)).quarantine))
  }, [status.lastSyncAt, status.phase])

  useEffect(() => {
    countDuplicateSubSteps().then(setDoppelte)
  }, [status.lastSyncAt, message.text])

  function persist() {
    saveSyncSettings({
      username: username.trim(),
      repo: repo.trim() || 'obsidian-vault',
      branch: branch.trim() || DEFAULT_BRANCH,
      token: token.trim(),
    })
  }

  async function handleTest() {
    persist()
    setMessage({ type: 'busy', text: 'Prüfe Verbindung…' })
    const result = await testConnection()
    setMessage({ type: result.ok ? 'success' : 'error', text: result.message })
  }

  async function handleSync() {
    persist()
    setMessage({ type: 'busy', text: 'Gleiche ab…' })
    const result = await runNow()
    if (!result) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      setMessage({
        type: 'error',
        text: status.lastError ?? (offline ? 'Kein Internet – der Abgleich holt das später nach.' : 'Abgleich nicht möglich.'),
      })
      return
    }
    const parts: string[] = []
    if (result.imported > 0) parts.push(`${result.imported} übernommen`)
    if (result.deleted > 0) parts.push(`${result.deleted} gelöscht`)
    if (result.pushed > 0) parts.push(`${result.pushed} geschrieben`)
    if (result.heldBack > 0) parts.push(`${result.heldBack} nicht geschrieben (nur Lesen)`)
    setMessage({
      type: 'success',
      text: parts.length > 0 ? `Abgeglichen: ${parts.join(', ')}.` : 'Alles aktuell – nichts zu tun.',
    })
  }

  async function handleAction(action: () => Promise<unknown>, busyText: string, doneText: string) {
    setMessage({ type: 'busy', text: busyText })
    try {
      await action()
      setMessage({ type: 'success', text: doneText })
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Unbekannter Fehler.' })
    }
  }

  const busy = message.type === 'busy' || status.phase === 'running'
  const warnings = status.lastResult?.warnings ?? []

  return (
    <div className="obsidian-sync-panel">
      {/* Die Überschrift kommt aus SettingsView ("Synchronisierung"). */}
      <p className="obsidian-sync-hint">
        Schreibt deinen Bestand als Markdown nach <code>{PREFIX}/</code> in ein privates GitHub-Repo und
        übernimmt umgekehrt, was du in Obsidian änderst.
      </p>

      <div className={`obsidian-sync-access ${canWrite ? 'is-unlocked' : 'is-locked'}`}>
        <div className="obsidian-sync-access-head">
          <span className="obsidian-sync-access-badge">{canWrite ? '✏️ Lesen und Schreiben' : '🔒 Nur Lesen'}</span>
          {canWrite && (
            <button type="button" className="btn btn-secondary" onClick={handleLock} disabled={busy}>
              Wieder sperren
            </button>
          )}
        </div>
        {canWrite ? (
          <p className="obsidian-sync-hint">Diese App darf auf diesem Gerät ins Vault schreiben.</p>
        ) : (
          <form className="obsidian-sync-pin" onSubmit={handleUnlock}>
            <p className="obsidian-sync-hint">
              Die App liest das Vault nur. Deine Änderungen hier bleiben gespeichert und werden erst nach
              der Freischaltung ins Vault geschrieben.
            </p>
            <div className="obsidian-sync-pin-row">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={PIN_LENGTH}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''))
                  setPinError(false)
                }}
                placeholder="PIN"
                aria-label="PIN zum Freischalten"
                aria-invalid={pinError}
              />
              <button type="submit" className="btn btn-primary" disabled={pin.length !== PIN_LENGTH || busy}>
                Schreiben freischalten
              </button>
            </div>
            {pinError && <p className="obsidian-sync-pin-error">Falsche PIN.</p>}
          </form>
        )}
      </div>

      <div className="obsidian-sync-fields">
        <label>
          GitHub-Benutzername
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="dein-github-name"
          />
        </label>
        <label>
          Repo-Name
          <input type="text" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="obsidian-vault" />
        </label>
        <label>
          Branch
          <input type="text" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder={DEFAULT_BRANCH} />
        </label>
        <label>
          Personal Access Token
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="github_pat_..."
          />
        </label>
      </div>

      <div className="obsidian-sync-actions">
        <button type="button" className="btn btn-secondary" onClick={handleTest} disabled={busy}>
          Verbindung testen
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSync} disabled={busy}>
          Jetzt abgleichen
        </button>
      </div>

      {message.text && (
        <div className={`obsidian-sync-status obsidian-sync-status--${message.type}`}>{message.text}</div>
      )}

      <dl className="obsidian-sync-facts">
        <div>
          <dt>Letzter Abgleich</dt>
          <dd>{formatTime(status.lastSyncAt)}</dd>
        </div>
        {status.nextAttemptAt !== null && (
          <div>
            <dt>Nächster Versuch</dt>
            <dd>{formatTime(status.nextAttemptAt)}</dd>
          </div>
        )}
      </dl>

      {warnings.length > 0 && (
        <ul className="obsidian-sync-warnings">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {doppelte > 0 && (
        <div className="obsidian-sync-warnings">
          <strong>
            {doppelte} doppelte Teilschritte gefunden
          </strong>
          <p className="obsidian-sync-hint">
            Reste aus einem früheren Fehler beim Abgleich. Zusammenführen behält den vordersten
            Schritt samt Häkchen. Gewollte Doppelungen in einer Liste verschwinden dabei auch –
            du kannst sie danach neu anlegen.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() =>
              handleAction(
                async () => {
                  const n = await mergeDuplicateSubSteps()
                  setDoppelte(await countDuplicateSubSteps())
                  return n
                },
                'Führe doppelte Teilschritte zusammen…',
                'Doppelte Teilschritte zusammengeführt.',
              )
            }
          >
            Zusammenführen
          </button>
        </div>
      )}

      {quarantined.length > 0 && (
        <div className="obsidian-sync-warnings">
          <strong>Nicht lesbar – unverändert gelassen:</strong>
          <ul>
            {quarantined.map((path) => (
              <li key={path}>{path}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="obsidian-sync-more">
        <summary>Mehr</summary>
        <div className="obsidian-sync-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() =>
              handleAction(restoreFromJson, 'Stelle aus questday-data.json wieder her…', 'Wiederhergestellt.')
            }
          >
            Aus JSON wiederherstellen
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy || !canWrite}
            onClick={() =>
              handleAction(cleanUpLegacyFiles, 'Entferne alte 10-Quests-Dateien…', 'Alte Dateien entfernt.')
            }
          >
            Alte 10-Quests-Dateien entfernen
          </button>
        </div>
        <p className="obsidian-sync-hint">
          „Aus JSON wiederherstellen“ überschreibt den lokalen Bestand mit dem Stand aus dem Repo – für ein
          neues Gerät gedacht.
        </p>
      </details>
    </div>
  )
}
