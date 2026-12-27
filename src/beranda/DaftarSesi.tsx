import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Schedule, Team } from '../lib/types'
import { capacityOf, fmtDate, fmtTime, scheduleSlug } from '../lib/utils'
import { TEAM_ORDER, type Fill } from '../lib/schedules'
import { JERSEY } from '../components-v2/jersey'

const bagian = (date: string, o: Intl.DateTimeFormatOptions) => new Date(date + 'T00:00:00').toLocaleDateString('id-ID', o)

/** Isi keempat tim, bar-nya memakai warna tim. */
function SlotTim({ fill, max }: { fill: Record<Team, number>; max: number }) {
  return (
    <ul className="slot" aria-label="Isi tiap tim">
      {TEAM_ORDER.map(t => (
        <li key={t}>
          <span>{JERSEY[t].short} <b>{fill[t]}/{max}</b></span>
          <i aria-hidden="true" style={{ ['--w' as string]: JERSEY[t].hex, ['--isi' as string]: `${Math.min(100, fill[t] / max * 100)}%` }} />
        </li>
      ))}
    </ul>
  )
}

/** Daftar sesi di beranda. */
export default function DaftarSesi({ shown, list, fillOf, leftOf, price }: { shown: Schedule[]; list: Schedule[]; fillOf: (id: string) => Fill; leftOf: (s: Schedule) => number; price: ReactNode }) {
  return (
    <ul className="sesi">
      {shown.map(s => {
        const h = Number(s.start_time.slice(0, 2)), left = leftOf(s)
        return (
          <li key={s.id} className={left ? '' : 'habis'}>
            <Link to={`/jadwal/${scheduleSlug(s, list)}`} aria-label={`${fmtDate(s.date)}, ${fmtTime(s.start_time, s.end_time)}, ${left ? `${left} slot lagi` : 'penuh'}`}>
              <span className="tgl">{bagian(s.date, { weekday: 'short' })}<b>{bagian(s.date, { day: 'numeric' })}</b>{bagian(s.date, { month: 'short' })}</span>
              <div className="min-w-0">
                <h3>{fmtTime(s.start_time, s.end_time)}</h3>
                <p>{bagian(s.date, { weekday: 'long' })} {h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam'}, {s.location}<br /><b>{price}</b></p>
              </div>
              <SlotTim fill={fillOf(s.id)} max={capacityOf(s).maxTeam} />
              <p className="sisa"><b>{left ? `${left} slot lagi` : 'Penuh'}</b><span>{left ? 'Pilih tim' : 'Lihat tim'}</span></p>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
