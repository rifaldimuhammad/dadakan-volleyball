import { useEffect } from 'react'
import type { Player, Schedule, Team } from '../lib/types'
import { capacityOf, dpEnabled, effectiveDpStatus, fmtDate, fmtTime } from '../lib/utils'
import { TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from './jersey'
import JerseyIcon from './JerseyIcon'
import { Ball, Icon } from './brand'

/** Poster susunan semua tim dalam satu layar, dibuat pas untuk satu screenshot. */
export default function TeamSummary({ schedule, players, onClose }: { schedule: Schedule; players: Player[]; onClose: () => void }) {
  const cap = capacityOf(schedule)
  const showDp = dpEnabled(schedule)
  const waiting = players.filter(p => p.roster === 'waiting')
  const listOf = (t: Team) => {
    const a = players.filter(p => p.team === t && p.roster !== 'waiting')
    return [...a.filter(p => p.roster === 'core'), ...a.filter(p => p.roster === 'reserve')]
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey) }
  }, [onClose])
  const person = (p: Player | undefined, n: number, t: Team) => {
    const eff = p && showDp ? effectiveDpStatus(p, schedule) : null
    const paid = eff === 'paid' || eff === 'paid_full'
    return (
      <li key={n} className={`flex min-w-0 flex-col items-center justify-center ${p ? '' : 'text-white/60'}`}>
        <span className="relative">
          <JerseyIcon team={p ? t : undefined} n={p ? n : undefined} className="h-[clamp(24px,3.4dvh,62px)] w-auto" />
          {p?.position === 'setter' && <b className="absolute -left-2 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-white text-[12px] text-forest md:h-6 md:w-6 md:text-[14px]" aria-label="Toser">T</b>}
          {paid && <span className="absolute -right-2 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-white text-forest md:h-6 md:w-6" role="img" aria-label="Sudah bayar"><Icon name="check" small /></span>}
        </span>
        <span className="mt-0.5 line-clamp-2 w-full shrink-0 px-0.5 [overflow-wrap:anywhere] text-center text-[14px] font-bold leading-[1.2] tracking-[-0.03em] md:text-[19px]">{p ? p.name : 'Kosong'}</span>
      </li>
    )
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Susunan semua tim" className="fixed inset-0 z-50 !m-0 flex h-[100dvh] flex-col overflow-y-auto bg-forest p-3 text-white md:p-6">
      <div className="flex shrink-0 items-center gap-3 pb-3">
        <Ball className="h-10 w-10 text-leaf" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[19px] font-extrabold leading-tight tracking-[-0.03em] md:text-[34px]">{fmtDate(schedule.date)}</h2>
          <p className="truncate text-[13px] text-white/80 md:text-[16px]">{fmtTime(schedule.start_time, schedule.end_time)}, {schedule.location}</p>
        </div>
        <button autoFocus onClick={onClose} aria-label="Tutup susunan tim" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 outline-none transition hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white"><Icon name="x" /></button>
      </div>
      <div className="grid min-h-[620px] flex-1 grid-rows-4 gap-2 md:min-h-[560px] md:grid-cols-2 md:grid-rows-2 md:gap-4">
        {TEAM_ORDER.map((t, ti) => {
          const list = listOf(t)
          const slots = Math.max(cap.maxTeam, list.length)
          return (
            <section key={t} className="summary-team relative flex min-h-0 flex-col overflow-hidden rounded-[18px] bg-white/[.09] md:rounded-[26px]" style={{ animationDelay: `${ti * 90}ms` }}>
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ background: JERSEY[t].hex }} />
              <h3 className="flex shrink-0 items-baseline justify-between px-3 pt-2.5 text-[18px] font-extrabold leading-none tracking-[-0.04em] md:px-6 md:pt-6 md:text-[38px]">
                {JERSEY[t].short}<span className="text-[15px] tabular-nums text-white/80 md:text-[20px]">{list.length}/{cap.maxTeam}</span>
              </h3>
              <ol className="grid min-h-0 flex-1 auto-rows-fr grid-cols-5 px-1 pb-1 md:px-4 md:pb-3">{Array.from({ length: slots }, (_, i) => person(list[i], i + 1, t))}</ol>
            </section>
          )
        })}
      </div>
      <p className="shrink-0 pt-2 text-[12px] leading-snug text-white/80 md:text-[14px]">T: toser{showDp && '. Centang: sudah DP atau lunas'}. Nomor {cap.core + 1} ke atas: cadangan.{waiting.length > 0 && <> <b className="text-white">Waiting:</b> {waiting.map(p => `${p.name} (${JERSEY[p.team].short})`).join(', ')}</>}</p>
    </div>
  )
}
