// Stop-Hook: prüft geänderten App-Code, bevor Claude fertig meldet. Exit 2 gibt die Fehler an Claude zurück.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../..', import.meta.url))
const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
// Nur ein Nachbesserungs-Versuch, sonst droht eine Endlosschleife.
if (input.stop_hook_active || !existsSync(new URL('../../node_modules', import.meta.url))) process.exit(0)

const run = (cmd) => execSync(cmd, { cwd, encoding: 'utf8', stdio: 'pipe' })
if (!run('git status --porcelain -- src package.json vite.config.ts vitest.config.ts').trim()) process.exit(0)

try {
  run('npm run check')
} catch (e) {
  console.error(`npm run check ist fehlgeschlagen, bitte beheben:\n${`${e.stdout}${e.stderr}`.slice(-6000)}`)
  process.exit(2)
}
