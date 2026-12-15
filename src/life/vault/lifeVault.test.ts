import { beforeEach, describe, expect, it } from 'vitest'
import { lifeDb, LEGACY_SUPPLEMENT_MODULE, type ModuleConfig } from '../data/lifeDb'
import { mergeLifeData } from './lifeVault'
import type { LifeDataTables } from './lifeVaultFormat'

function emptyTables(): LifeDataTables {
  return { logs: [], moduleConfigs: [], habitChecks: [], people: [], supplements: [], topGoals: [], checkins: [], lifeAreas: [], yearPlans: [], medals: [], tombstones: [] }
}

describe('Supplement-Plan und Supplements zusammengeführt', () => {
  beforeEach(async () => {
    await Promise.all(lifeDb.tables.map((t) => t.clear()))
  })

  it('Häkchen des alten Plan-Moduls von einem älteren Gerät landen im Supplements-Modul', async () => {
    const remote = emptyTables()
    remote.logs.push({ id: 'l1', moduleId: LEGACY_SUPPLEMENT_MODULE, date: '2026-01-05', value: 1, at: '2026-01-05T08:00:00Z', data: { key: 'Testmittel|1 Kapsel|Morgens', name: 'Testmittel' } })
    remote.moduleConfigs.push({ moduleId: LEGACY_SUPPLEMENT_MODULE, enabled: true, order: 0 } as unknown as ModuleConfig)
    await mergeLifeData(remote)
    const log = await lifeDb.logs.get('l1')
    expect(log?.moduleId).toBe('supplements')
    expect(await lifeDb.moduleConfigs.get(LEGACY_SUPPLEMENT_MODULE)).toBeUndefined()
  })
})
