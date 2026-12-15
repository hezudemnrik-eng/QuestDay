import { describe, it, expect } from 'vitest'
import { parseLifeDay, parseNote, renderLifeDay, renderNote, type LifeSnapshot } from './lifeVaultFormat'

const empty: LifeSnapshot = {
  logs: [], moduleConfigs: [], habitChecks: [], people: [], supplements: [], topGoals: [], checkins: [],
  lifeAreas: [], yearPlans: [], medals: [], tombstones: [], notes: [], journal: [],
}

describe('Life-Vault-Format', () => {
  it('liest einen gerenderten Tag unverändert zurück', () => {
    const snap: LifeSnapshot = {
      ...empty,
      journal: [{ date: '2026-12-15', text: 'Zeile 1\n\nZeile 2', gratitude: ['Sonne', 'Tee'], mood: 3, updatedAt: 'x' }],
      logs: [{ id: 'a', moduleId: 'sleep', date: '2026-12-15', value: 7.5, at: '2026-12-15T07:00:00Z' }],
    }
    const content = renderLifeDay(snap, '2026-12-15')
    expect(content).toContain('Schlaf: 7,5 h')
    expect(parseLifeDay(content)).toEqual({ mood: 3, gratitude: ['Sonne', 'Tee'], text: 'Zeile 1\n\nZeile 2' })
  })

  it('liest Notizen mit und ohne Frontmatter', () => {
    const note = {
      id: 'n1', title: 'Titel', body: 'Text\n- Punkt', color: '#ff0000', pinned: true, tags: ['a', 'b'],
      createdAt: '2026-01-01T00:00:00Z', updatedAt: 'x', archived: false, vaultPath: 'QuestDay/Life/Notizen/titel.md',
    }
    const parsed = parseNote(note.vaultPath, renderNote(note))
    expect(parsed).toMatchObject({ id: 'n1', title: 'Titel', body: 'Text\n- Punkt', pinned: true, tags: ['a', 'b'], color: '#ff0000' })
    expect(parseNote('QuestDay/Life/Notizen/ohne-kopf.md', 'Nur Text')).toMatchObject({ id: null, title: 'ohne kopf', body: 'Nur Text' })
  })
})
