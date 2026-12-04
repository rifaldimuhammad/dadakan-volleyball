import type { Team } from '../lib/types'
import { TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from './jersey'
import { Ball } from './brand'
import JerseyIcon, { JERSEY_PATH } from './JerseyIcon'

/** Posisi pemain di papan taktik, dalam satuan viewBox 480 x 240. */
const SPOTS: [Team, number, number, number][] = [
  ['red', 4, 186, 58], ['red', 2, 186, 182], ['red', 6, 78, 120],
  ['blue', 3, 294, 120], ['blue', 5, 402, 58], ['blue', 1, 402, 182],
]
const RALLY = 'M108 104 C128 70 146 44 186 24 S330 60 372 150'

/** Papan taktik: jersey dua tim dan jalur bola, sejalan dengan simulasi 3D. */
export function TacticBoard({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 240" className={className} aria-hidden="true">
      <g fill="none" stroke="#fff" strokeWidth="3">
        <rect x="12" y="12" width="456" height="216" rx="3" />
        <path d="M164 12v216M316 12v216" strokeOpacity=".35" />
        <path d="M240 2v236" strokeWidth="6" />
      </g>
      <path d={RALLY} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 10" />
      {SPOTS.map(([t, n, x, y]) => (
        <g key={`${t}${n}`} transform={`translate(${x - 24} ${y - 22})`}>
          <path d={JERSEY_PATH} fill={JERSEY[t].hex} />
          <text x="24" y="33" textAnchor="middle" fontSize="20" fontWeight="800" fill={JERSEY[t].on}>{n}</text>
        </g>
      ))}
      <g className="art-rally" style={{ offsetPath: `path('${RALLY}')` }}>
        <circle r="13" fill="#fff" />
        <g transform="translate(-13 -13)" className="text-forest"><Ball className="" size={26} /></g>
      </g>
    </svg>
  )
}

/** Empat jersey tim tergantung di net. */
export function JerseyLine({ className = '' }: { className?: string }) {
  return (
    <div className={`relative flex flex-col justify-center overflow-hidden bg-forest ${className}`} aria-hidden="true">
      <div className="h-[6px] bg-white" />
      <div className="flex justify-center px-[2%]">
        {TEAM_ORDER.map((t, i) => (
          <span key={t} className="art-hang block w-1/4 px-[1%]" style={{ animationDelay: `${i * -0.7}s` }}>
            <span className="mx-auto flex w-[46%] justify-between"><i className="h-7 w-[3px] bg-white" /><i className="h-7 w-[3px] bg-white" /></span>
            <JerseyIcon team={t} n={i + 1} className="-mt-1 h-auto w-full" />
          </span>
        ))}
      </div>
    </div>
  )
}
