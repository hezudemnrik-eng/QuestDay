import { AREAS } from '../data/areas'

interface Props {
  scores: Record<string, number>
  focus: Set<string>
  onSet: (areaId: string, score: number) => void
}

const SIZE = 320
const C = SIZE / 2
const R_IN = 46
const R_OUT = 148

function arc(r1: number, r2: number, a1: number, a2: number) {
  const p = (r: number, a: number) => `${C + r * Math.cos(a)} ${C + r * Math.sin(a)}`
  const large = a2 - a1 > Math.PI ? 1 : 0
  return `M ${p(r1, a1)} L ${p(r2, a1)} A ${r2} ${r2} 0 ${large} 1 ${p(r2, a2)} L ${p(r1, a2)} A ${r1} ${r1} 0 ${large} 0 ${p(r1, a1)} Z`
}

/** Lebensrad: 8 Bereiche, je 10 Ringe – auf einen Ring tippen setzt die Bewertung. */
export default function LifeWheel({ scores, focus, onSet }: Props) {
  const step = (2 * Math.PI) / AREAS.length
  const ring = (R_OUT - R_IN) / 10
  const avg = AREAS.reduce((s, a) => s + (scores[a.id] ?? 5), 0) / AREAS.length
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="life-wheel" role="img" aria-label={`Life Score ${avg.toFixed(1)}`}>
      <defs>
        <radialGradient id="lw-grad">
          <stop offset="0" stopColor="var(--color-primary-2)" />
          <stop offset="1" stopColor="var(--color-primary)" />
        </radialGradient>
      </defs>
      {AREAS.map((area, i) => {
        const a1 = -Math.PI / 2 + i * step + 0.02
        const a2 = a1 + step - 0.04
        const score = scores[area.id] ?? 5
        const mid = (a1 + a2) / 2
        const iconR = R_OUT - 16
        return (
          <g key={area.id}>
            {Array.from({ length: 10 }, (_, k) => (
              <path key={k} d={arc(R_IN + k * ring + 1, R_IN + (k + 1) * ring, a1, a2)}
                fill={k < score ? 'url(#lw-grad)' : 'currentColor'} fillOpacity={k < score ? 0.35 + (k / 10) * 0.65 : 0.08}
                stroke={focus.has(area.id) ? 'var(--color-text)' : 'none'} strokeOpacity={0.4} strokeWidth={0.6}
                style={{ cursor: 'pointer' }} onClick={() => onSet(area.id, k + 1)}>
                <title>{`${area.label}: ${k + 1}/10`}</title>
              </path>
            ))}
            <text x={C + iconR * Math.cos(mid)} y={C + iconR * Math.sin(mid)} textAnchor="middle" dominantBaseline="middle" fontSize="16" style={{ pointerEvents: 'none' }}>{area.icon}</text>
          </g>
        )
      })}
      <circle cx={C} cy={C} r={R_IN - 4} fill="color-mix(in srgb, var(--color-bg) 60%, var(--color-primary))" />
      <text x={C} y={C - 4} textAnchor="middle" fontSize="28" fontWeight="800" fill="currentColor">{avg.toFixed(1)}</text>
      <text x={C} y={C + 16} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">LIFE SCORE</text>
    </svg>
  )
}
