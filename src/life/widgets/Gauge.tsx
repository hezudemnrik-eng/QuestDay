interface Props {
  value: number
  max: number
  label: string
  unit?: string
  zones?: string[]
}

const CX = 150
const CY = 140
const START = 160
const SWEEP = 220

function point(deg: number, radius: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)]
}

/** Tacho mit Strichskala, Markierung und Zonen (Schlecht / Okay / Gut / Super). */
export default function Gauge({ value, max, label, unit, zones = ['Schlecht', 'Okay', 'Gut', 'Super'] }: Props) {
  const ratio = Math.max(0, Math.min(1, value / max))
  const ticks = 48
  const [mx, my] = point(START + SWEEP * ratio, 96)
  return (
    <svg viewBox="0 0 300 200" className="gauge" role="img" aria-label={`${label} ${unit ?? ''}`}>
      <defs>
        <linearGradient id="gauge-grad" x1="0" x2="1">
          <stop offset="0" stopColor="var(--color-primary-2)" />
          <stop offset="1" stopColor="var(--color-primary)" />
        </linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const deg = START + (SWEEP * i) / ticks
        const active = i / ticks <= ratio && value > 0
        const major = i % 4 === 0
        const [x1, y1] = point(deg, 106)
        const [x2, y2] = point(deg, major ? 128 : 121)
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={active ? 'url(#gauge-grad)' : 'currentColor'}
            strokeOpacity={active ? 1 : 0.22} strokeWidth={major ? 4 : 3} strokeLinecap="round" />
        )
      })}
      {zones.map((z, i) => {
        const deg = START + (SWEEP * (i + 0.5)) / zones.length
        const [x, y] = point(deg, 141)
        return (
          <text key={z} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="currentColor"
            opacity="0.6" transform={`rotate(${deg + 90} ${x} ${y})`}>
            {z}
          </text>
        )
      })}
      {value > 0 && <circle cx={mx} cy={my} r="8" fill="var(--color-primary)" stroke="#fff" strokeWidth="3" />}
      <text x={CX} y={CY + 12} textAnchor="middle" fontSize="54" fontWeight="800" fill="currentColor" letterSpacing="-1">
        {label}
        {unit && <tspan fontSize="18" fontWeight="600" opacity="0.7" dx="4">{unit}</tspan>}
      </text>
    </svg>
  )
}
