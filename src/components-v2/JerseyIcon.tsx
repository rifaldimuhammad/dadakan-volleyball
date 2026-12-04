import type { Team } from '../lib/types'
import { JERSEY } from './jersey'

export const JERSEY_PATH = 'M16 2 5 7 1 19l9 3v20h28V22l9-3-4-12-11-5c-2 5-14 5-16 0Z'

/** Jersey bernomor. Tanpa tim = slot kosong. */
export default function Jersey({ team, n, className = '' }: { team?: Team; n?: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 44" className={className} aria-hidden="true">
      <path d={JERSEY_PATH} fill={team ? JERSEY[team].hex : 'none'} stroke={team ? 'none' : 'currentColor'} strokeWidth="2" strokeDasharray={team ? undefined : '4 3'} strokeLinejoin="round" />
      {n !== undefined && <text x="24" y="33" textAnchor="middle" fontSize="20" fontWeight="800" fill={team ? JERSEY[team].on : 'currentColor'}>{n}</text>}
    </svg>
  )
}
