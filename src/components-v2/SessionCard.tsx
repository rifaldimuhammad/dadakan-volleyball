import { Link } from 'react-router-dom'
import type { Schedule } from '../lib/types'
import { capacityOf, fmtDate, fmtTime } from '../lib/utils'
import { TEAM_ORDER, type Fill } from '../lib/schedules'
import { JERSEY } from './jersey'
import { Icon } from './brand'

/** Kartu sesi, dipakai di halaman jadwal dan landing page. */
export default function SessionCard({ s, to, fill, left, price, className = '' }: {
  s: Schedule; to: string; fill: Fill; left: number; price: string; className?: string
}) {
  const max = capacityOf(s).maxTeam
  const hour = Number(s.start_time.slice(0, 2))
  return (
    <Link to={to} className={`group flex flex-col rounded-[24px] bg-white p-5 shadow-[0_6px_24px_rgb(23_24_28/.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgb(23_24_28/.1)] ${className}`}>
      <div className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="rounded-full bg-canvas px-3 py-1">{hour < 11 ? 'Pagi' : hour < 15 ? 'Siang' : hour < 18 ? 'Sore' : 'Malam'}</span>
        <span className={`rounded-full px-3 py-1 ${left ? 'bg-court-50 text-court-700' : 'bg-rose-50 text-rose-700'}`}>{left ? `${left} slot lagi` : 'Penuh'}</span>
      </div>
      <h3 className="mt-4 text-[23px] font-extrabold leading-tight tracking-[-0.03em]">{fmtDate(s.date)}</h3>
      <p className="mt-3 flex items-center gap-2 text-[15px] text-ink-soft"><Icon name="clock" small />{fmtTime(s.start_time, s.end_time)}</p>
      <p className="mt-1.5 flex items-center gap-2 text-[15px] text-ink-soft"><Icon name="pin" small /><span className="truncate">{s.location}</span></p>
      <ul className="mt-5 grid grid-cols-4 gap-3" aria-label="Isi tiap tim">
        {TEAM_ORDER.map(t => (
          <li key={t} className="text-[13px] font-semibold tabular-nums" aria-label={`Tim ${JERSEY[t].short}, ${fill[t]} dari ${max}`}>
            <span className="block h-2.5 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full" style={{ background: JERSEY[t].hex, width: `${Math.min(100, (fill[t] / max) * 100)}%` }} /></span>
            <span className="mt-1.5 block">{fill[t]}<span className="font-normal text-ink-muted">/{max}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center justify-between border-t border-black/[.07] pt-4">
        <span className="text-[16px] font-bold">{price}</span>
        <span className={`rounded-full px-5 py-2.5 text-[14px] font-bold transition ${left ? 'bg-grass text-white group-hover:bg-black' : 'bg-canvas'}`}>{left ? 'Pilih tim' : 'Lihat tim'}</span>
      </div>
    </Link>
  )
}
