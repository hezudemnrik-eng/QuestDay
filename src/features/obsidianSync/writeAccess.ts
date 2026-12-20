/**
 * Schreibsperre für den Obsidian-Abgleich.
 *
 * Ohne Freischaltung liest die App das Vault nur: Änderungen aus Obsidian kommen an,
 * aber nichts wird ins Repo geschrieben. Die Freischaltung gilt pro Gerät und bleibt,
 * bis sie in den Einstellungen wieder gesperrt wird.
 *
 * Das ist eine Bedienungssperre gegen versehentliches Schreiben, kein Schutz gegen
 * Angreifer: Wer den Token hat, kann ohnehin schreiben.
 */

const STORAGE_KEY = 'obsidian-sync-write-unlocked'
const CHANGE_EVENT = 'obsidian-sync-write-access'
const PIN = '1111'

export const PIN_LENGTH = PIN.length

export function isWriteUnlocked(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function notify(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Gibt das Schreiben frei, wenn die PIN stimmt. */
export function unlockWrite(pin: string): boolean {
  if (pin.trim() !== PIN) return false
  localStorage.setItem(STORAGE_KEY, '1')
  notify()
  return true
}

export function lockWrite(): void {
  localStorage.removeItem(STORAGE_KEY)
  notify()
}

/** Meldet Änderungen der Freischaltung (auch aus anderen Tabs). */
export function onWriteAccessChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener(CHANGE_EVENT, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener)
    window.removeEventListener('storage', onStorage)
  }
}
