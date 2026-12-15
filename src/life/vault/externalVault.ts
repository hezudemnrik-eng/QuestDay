import type { ObsidianSyncSettings } from '../../features/obsidianSync/settings'
import { fetchBlobText } from '../../features/obsidianSync/githubApi'
import { lifeDb } from '../data/lifeDb'
import { isExternalPath, parseExternal } from './fitnessFormat'

/**
 * Liest die Dateien anderer Apps (vor allem der Fitness-App) aus dem Vault – nur lesend.
 * QuestDay schreibt dort nie etwas zurück.
 *
 * Geladen wird nur, was sich seit dem letzten Lesen geändert hat (Vergleich der Blob-SHAs).
 * Die zuletzt gesehene Liste wird gemerkt, damit auch nach einer 304-Antwort noch
 * ausstehende Dateien nachgeladen werden können.
 */
const STATE_KEY = 'questday-external-vault'
const MAX_FETCH_PER_RUN = 400
const PARALLEL = 6

interface ExternalState {
  repoKey: string
  listing: Record<string, string>
}

function loadState(repoKey: string): ExternalState {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as ExternalState | null
    if (raw && raw.repoKey === repoKey && raw.listing) return raw
  } catch {
    /* neu anfangen */
  }
  return { repoKey, listing: {} }
}

export interface ExternalReadResult {
  fetched: number
  removed: number
  pending: number
  requests: number
}

export async function readExternalFiles(
  settings: ObsidianSyncSettings,
  repoKey: string,
  /** Frische Liste aller Repo-Dateien, oder null nach einer 304-Antwort. */
  entries: { path: string; sha: string }[] | null,
): Promise<ExternalReadResult> {
  const state = loadState(repoKey)
  if (entries) {
    state.listing = Object.fromEntries(entries.filter((e) => isExternalPath(e.path)).map((e) => [e.path, e.sha]))
  }
  const known = new Map((await lifeDb.vaultDocs.toArray()).map((d) => [d.path, d.sha]))
  // Neueste zuerst: Tagesdateien tragen das Datum im Namen.
  const toFetch = Object.entries(state.listing)
    .filter(([path, sha]) => known.get(path) !== sha)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
  const toRemove = [...known.keys()].filter((path) => !(path in state.listing))

  const batch = toFetch.slice(0, MAX_FETCH_PER_RUN)
  let requests = 0
  for (let i = 0; i < batch.length; i += PARALLEL) {
    const chunk = batch.slice(i, i + PARALLEL)
    const docs = await Promise.all(chunk.map(async ([path, sha]) => parseExternal(path, sha, await fetchBlobText(settings, sha))))
    requests += chunk.length
    await lifeDb.vaultDocs.bulkPut(docs)
  }
  if (toRemove.length) await lifeDb.vaultDocs.bulkDelete(toRemove)
  localStorage.setItem(STATE_KEY, JSON.stringify(state))
  return { fetched: batch.length, removed: toRemove.length, pending: toFetch.length - batch.length, requests }
}

export function forgetExternalState() {
  localStorage.removeItem(STATE_KEY)
}
