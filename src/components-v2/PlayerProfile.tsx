import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Team } from '../lib/types'
import { JERSEY } from './jersey'
import JerseyIcon from './JerseyIcon'
import Avatar from './Avatar'
import Sheet from './Sheet'

interface Data { id: string; name: string; avatar_url: string | null; since: string; sessions: number; first: string | null; team: Team | null; recent: { date: string; team: Team }[] }

const short = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

/** Profil singkat pemain: foto, jumlah main, tim favorit, 5 sesi terakhir. */
export function ProfileCard({ id }: { id: string }) {
  const [d, setD] = useState<Data | null | undefined>(undefined)
  useEffect(() => {
    setD(undefined)
    supabase.rpc('player_profile', { p_id: id }).then(({ data, error }) => { if (error) console.error(error); setD((data as Data | null) ?? null) })
  }, [id])
  if (d === undefined) return <div className="v2-skeleton h-60" />
  if (d === null) return <p className="rounded-[20px] bg-canvas p-6 text-center text-ink-muted">Profil tidak ditemukan.</p>
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Avatar url={d.avatar_url} name={d.name} team={d.team ?? undefined} className="h-20 w-20 text-[28px]" />
        <div className="min-w-0">
          <p className="truncate text-[24px] font-extrabold tracking-[-0.03em] text-ink">{d.name}</p>
          <p className="text-[14px] text-ink-muted">Main sejak {d.first ? short(d.first) : short(d.since.slice(0, 10))}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[20px] bg-canvas p-4">
          <p className="text-[13px] text-ink-muted">Total main</p>
          <b className="text-[30px] font-extrabold tabular-nums leading-tight">{d.sessions}<span className="ml-1 text-[15px] font-bold text-ink-muted">sesi</span></b>
        </div>
        <div className="flex items-center gap-3 rounded-[20px] bg-canvas p-4">
          {d.team ? <JerseyIcon team={d.team} className="h-10 w-auto shrink-0" /> : null}
          <span><span className="block text-[13px] text-ink-muted">Tim favorit</span><b className="text-[18px] font-extrabold">{d.team ? JERSEY[d.team].short : 'Belum ada'}</b></span>
        </div>
      </div>
      {d.recent.length > 0 && (
        <div>
          <p className="text-[14px] font-bold text-ink">Main terakhir</p>
          <ul className="mt-2 divide-y divide-black/[.06] rounded-[20px] bg-canvas px-4">
            {d.recent.map(r => (
              <li key={r.date + r.team} className="flex items-center justify-between py-2.5 text-[15px]">
                <span>{short(r.date)}</span>
                <span className="flex items-center gap-2 font-bold"><span className="h-3 w-3 rounded-full" style={{ background: JERSEY[r.team].hex }} />{JERSEY[r.team].short}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function ProfileSheet({ id, onClose }: { id: string; onClose: () => void }) {
  return <Sheet title="Profil pemain" onClose={onClose}><ProfileCard id={id} /></Sheet>
}
