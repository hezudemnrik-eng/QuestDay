import { describe, it, expect } from 'vitest'
import { isExternalPath, parseExternal } from './fitnessFormat'

describe('Fitness-App-Dateien lesen', () => {
  it('wählt nur fremde Markdown-Dateien aus', () => {
    expect(isExternalPath('40-Ernaehrung/Log/2026-12-01.md')).toBe(true)
    expect(isExternalPath('20-Fitness/Gewicht.md')).toBe(true)
    expect(isExternalPath('QuestDay/Tage/2026-12-01.md')).toBe(false)
    expect(isExternalPath('99-Archiv/10-Quests/x.md')).toBe(false)
    expect(isExternalPath('90-Backup/fitness-app-backup.json')).toBe(false)
    expect(isExternalPath('.obsidian/workspace.md')).toBe(false)
  })

  it('Ernährungs-Log mit Mahlzeiten', () => {
    const doc = parseExternal('40-Ernaehrung/Log/2026-12-01.md', 'sha', [
      '---', 'typ: ernaehrung', 'datum: 2026-12-01', 'kalorien: 1500', 'protein_g: 120', 'kohlenhydrate_g: 150', 'fett_g: 50',
      'ziel_kalorien: 2000', 'ziel_protein_g: 150', '---', '', '### Frühstück', '- Haferflocken – 50g (176 kcal)', '- [x] Milch (1,5% Fett) – 150g (70 kcal)',
      '', '### Abendessen', '- Reis (roh) – 100,5g (349 kcal)', '', '**Gegessen:** 1500 kcal',
    ].join('\n'))
    expect(doc.parsed.kind).toBe('nutrition')
    if (doc.parsed.kind !== 'nutrition') return
    expect(doc.parsed.data).toMatchObject({ kcal: 1500, protein: 120, goalKcal: 2000, goalProtein: 150 })
    expect(doc.parsed.data.meals.map((m) => m.name)).toEqual(['Frühstück', 'Abendessen'])
    expect(doc.parsed.data.meals[0].items[1]).toEqual({ name: 'Milch (1,5% Fett)', grams: 150, kcal: 70, checked: true })
    expect(doc.parsed.data.meals[1].items[0].grams).toBe(100.5)
  })

  it('Training mit Sätzen und Technik', () => {
    const doc = parseExternal('20-Fitness/Training/2026-12-02.md', 'sha', [
      '---', 'typ: training', 'datum: 2026-12-02', 'plan: Push FB', 'dauer_min: 70', '---', '',
      '### Bankdrücken', '_Technik: 4/5_', '- [x] Satz 1 · 8 Wdh. · 60 kg', '- [ ] Satz 2 · 6 Wdh. · 62.5 kg', '', '### Dips', '- [x] Satz 1 · 10 Wdh.',
    ].join('\n'))
    if (doc.parsed.kind !== 'training') throw new Error('kein Training')
    expect(doc.parsed.data.plan).toBe('Push FB')
    expect(doc.parsed.data.exercises[0]).toEqual({
      name: 'Bankdrücken', technique: 4,
      sets: [{ done: true, reps: 8, kg: 60 }, { done: false, reps: 6, kg: 62.5 }],
    })
    expect(doc.parsed.data.exercises[1].sets[0]).toEqual({ done: true, reps: 10, kg: null })
  })

  it('Gewichtstabelle mit leeren Zellen', () => {
    const doc = parseExternal('20-Fitness/Gewicht.md', 'sha', [
      '---', 'typ: gewicht', '---', '', '| Datum | Gewicht (kg) | KFA (%) | kcal | Protein (g) | KH (g) | Fett (g) | Bauch (cm) | Notiz |',
      '|---|---|---|---|---|---|---|---|---|', '| 2026-12-02 | 70.5 | 15 |  |  |  |  |  | gut |', '| 2026-12-01 |  |  | 1800 | 120 | 200 | 50 | 80 |  |',
    ].join('\n'))
    if (doc.parsed.kind !== 'weight') throw new Error('kein Gewicht')
    expect(doc.parsed.data.map((r) => r.date)).toEqual(['2026-12-01', '2026-12-02'])
    expect(doc.parsed.data[1]).toMatchObject({ weight: 70.5, bodyFat: 15, kcal: null, note: 'gut' })
    expect(doc.parsed.data[0]).toMatchObject({ weight: null, kcal: 1800, waist: 80 })
  })

  it('Supplement-Plan', () => {
    const doc = parseExternal('20-Fitness/Supplemente.md', 'sha', [
      '---', 'typ: supplemente', '---', '', '## Plan: Basis', '', '- **Omega-3** – 3 Kapseln, Morgens', '- **Kreatin** – 5 g (Ruhetag: früh), Nach dem Training',
    ].join('\n'))
    if (doc.parsed.kind !== 'supplements') throw new Error('kein Plan')
    expect(doc.parsed.data).toEqual([
      { plan: 'Basis', name: 'Omega-3', dose: '3 Kapseln', time: 'Morgens' },
      { plan: 'Basis', name: 'Kreatin', dose: '5 g (Ruhetag: früh)', time: 'Nach dem Training' },
    ])
  })

  it('sonstige Dateien werden Dokumente mit Titel', () => {
    const doc = parseExternal('40-Ernaehrung/Rezepte/x.md', 'sha', '---\ntyp: rezept\nname: Porridge\n---\n\n# Porridge\n\nText')
    expect(doc).toMatchObject({ typ: 'rezept', title: 'Porridge', date: null, parsed: { kind: 'document' } })
  })
})
