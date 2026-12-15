export interface AreaDef {
  id: string
  label: string
  icon: string
}

/** Die acht Lebensbereiche des Life Wheels. */
export const AREAS: AreaDef[] = [
  { id: 'body', label: 'Körper', icon: '💪' },
  { id: 'sleep', label: 'Schlaf', icon: '🌙' },
  { id: 'food', label: 'Ernährung', icon: '🥗' },
  { id: 'mind', label: 'Geist', icon: '🧘' },
  { id: 'love', label: 'Beziehungen', icon: '💞' },
  { id: 'money', label: 'Finanzen', icon: '💶' },
  { id: 'work', label: 'Arbeit', icon: '💼' },
  { id: 'growth', label: 'Wachstum', icon: '🌱' },
]

export function areaById(id: string): AreaDef {
  return AREAS.find((a) => a.id === id) ?? AREAS[0]
}
