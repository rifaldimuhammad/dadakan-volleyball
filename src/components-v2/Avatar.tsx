import type { Team } from '../lib/types'
import { JERSEY } from './jersey'

/** Foto profil bulat. Tanpa foto: inisial nama di atas warna tim (atau gelap). */
export default function Avatar({ url, name, team, className = 'h-10 w-10 text-[16px]' }: { url?: string | null; name: string; team?: Team; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?'
  if (url) return <img src={url} alt="" loading="lazy" decoding="async" width={128} height={128} className={`shrink-0 rounded-full bg-black/10 object-cover ${className}`} />
  const bg = team ? JERSEY[team].hex : '#0f111a', fg = team ? JERSEY[team].on : '#fff'
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-extrabold ${className}`} style={{ background: bg, color: fg }}>{initials}</span>
}
