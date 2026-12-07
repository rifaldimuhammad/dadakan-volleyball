import { useCallback, useState } from 'react'
import { DP_STATUS, type DpStatus, type Player, type Schedule, type Team } from '../lib/types'
import { capacityOf, dpEnabled, effectiveDpStatus } from '../lib/utils'
import { getFlag, setFlag, TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from './jersey'
import { Icon } from './brand'
import TeamSummary from './TeamSummary'
import MatchSim from './MatchSim'
import SimCta from './SimCta'
import GuideCta from './GuideCta'
import BookingGuide from './BookingGuide'
import Avatar from './Avatar'
import type { PublicProfile } from '../lib/account'

const GUIDE_KEY = 'dvt_panduan_booking'

function Status({ s }: { s: DpStatus }) {
  const paid = s === 'paid' || s === 'paid_full'
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ${paid ? 'bg-forest text-white' : 'bg-white/90 text-forest'}`}>{paid && <Icon name="check" small />}{DP_STATUS[s].short}</span>
}

/** Pilih tim lewat tab, lihat pemainnya, lalu gabung. Khusus pengunjung. */
export default function PublicTeams({ schedule, players, people = {}, onProfile, onJoin }: { schedule: Schedule; players: Player[]; people?: Record<string, PublicProfile>; onProfile?: (id: string) => void; onJoin: (t: Team) => void }) {
  const cap = capacityOf(schedule)
  const activeOf = (t: Team) => players.filter(p => p.team === t && p.roster !== 'waiting')
  const leftOf = (t: Team) => Math.max(0, cap.maxTeam - activeOf(t).length)
  const [team, setTeam] = useState<Team>(() => TEAM_ORDER.find(t => leftOf(t) > 0) ?? 'red')
  const [summary, setSummary] = useState(false)
  const closeSummary = useCallback(() => setSummary(false), [])
  const [guide, setGuide] = useState(() => !getFlag(GUIDE_KEY) && window.location.hash !== '#simulasi')
  const closeGuide = useCallback(() => { setGuide(false); setFlag(GUIDE_KEY) }, [])
  const mine = activeOf(team)
  const core = mine.filter(p => p.roster === 'core')
  const reserve = mine.filter(p => p.roster === 'reserve')
  const waiting = players.filter(p => p.team === team && p.roster === 'waiting')
  const left = leftOf(team)
  const blocked = left === 0 && waiting.length >= cap.maxWaiting
  const needSetter = core.length > 0 && !core.some(p => p.position === 'setter')
  const showReserve = core.length >= cap.core || reserve.length > 0
  const j = JERSEY[team]
  const showDp = dpEnabled(schedule)

  const person = (p: Player, n: number) => {
    const acc = p.profile_id ? people[p.profile_id] : undefined
    const by = p.added_by && p.added_by !== p.profile_id ? people[p.added_by] : undefined
    return (
    <li key={p.id} className="player-card relative flex min-h-[158px] flex-col overflow-hidden rounded-[22px] p-4" style={{ background: j.hex, color: j.on, animationDelay: `${Math.min(n, 12) * 45}ms` }}>
      <span aria-hidden="true" className="absolute -right-2 -top-5 text-[96px] font-extrabold leading-none tracking-[-0.08em] opacity-20">{n}</span>
      <span className="relative flex items-center justify-between gap-2">
        {acc
          ? <button onClick={() => onProfile?.(acc.id)} aria-label={`Lihat profil ${acc.name}`} className="rounded-full ring-[3px] ring-white transition hover:scale-105"><Avatar url={acc.avatar_url} name={acc.name} className="h-12 w-12 text-[17px] !bg-white !text-forest" /></button>
          : <span className="grid h-12 w-12 place-items-center rounded-b-[16px] rounded-t-[7px] bg-white text-[18px] font-extrabold text-forest" aria-hidden="true">{n}</span>}
      </span>
      <span className="relative mt-auto pt-4">
        {acc
          ? <button onClick={() => onProfile?.(acc.id)} className="block max-w-full truncate text-left text-[18px] font-extrabold leading-tight tracking-[-0.02em] underline-offset-4 hover:underline">{p.name}</button>
          : <span className="block truncate text-[18px] font-extrabold leading-tight tracking-[-0.02em]">{p.name}</span>}
        {by && <span className="block truncate text-[12px] font-semibold opacity-80">dibawa {by.name}</span>}
        <span className="block text-[14px] font-semibold">{p.position === 'setter' ? 'Toser' : 'Pemukul'}{p.is_newbie && ', newbie'}</span>
        {(showDp || p.payment_method) && (
          <span className="mt-2 flex flex-wrap items-center gap-1.5">
            {showDp && <Status s={effectiveDpStatus(p, schedule)} />}
            {p.payment_method && <span className="inline-flex items-center rounded-full border border-current px-2.5 py-[3px] text-[12px] font-bold">{p.payment_method === 'cash' ? 'Cash' : 'QRIS'}</span>}
          </span>
        )}
      </span>
    </li>
    )
  }
  const empty = (n: number, from: number) => Array.from({ length: Math.max(0, n) }, (_, i) => (
    <li key={`kosong-${from + i}`} className="player-card" style={{ animationDelay: `${Math.min(from + i, 12) * 45}ms` }}>
      <button onClick={() => onJoin(team)} className="group flex h-full min-h-[158px] w-full flex-col items-center justify-center gap-2 rounded-[22px] bg-court-100 text-forest transition hover:-translate-y-1 hover:bg-white hover:shadow-lg">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-white transition group-hover:rotate-90" style={{ color: team === 'yellow' ? '#7a5a00' : j.hex }}><Icon name="plus" /></span>
        <b className="text-[16px]">Ambil slot {from + i}</b>
      </button>
    </li>
  ))
  const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
  const step = (d: number) => {
    const t = TEAM_ORDER[(TEAM_ORDER.indexOf(team) + d + 4) % 4]
    setTeam(t)
    document.getElementById(`tab-${t}`)?.focus()
  }

  return (
    <>
      {summary && <TeamSummary schedule={schedule} players={players} onClose={closeSummary} />}
      {guide && <BookingGuide onClose={closeGuide} />}
      <SimCta />
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[26px] font-extrabold tracking-[-0.04em]">Pilih tim</h2>
          <button onClick={() => setSummary(true)} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] shadow-sm font-bold transition hover:bg-court-100"><Icon name="list" small />Lihat semua tim</button>
        </div>
        <div role="tablist" aria-label="Pilih tim" className="mt-4 grid grid-cols-4 gap-2 md:gap-3"
          onKeyDown={e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }}>
          {TEAM_ORDER.map(t => {
            const on = t === team, l = leftOf(t)
            return (
              <button key={t} id={`tab-${t}`} role="tab" aria-selected={on} aria-controls="panel-tim" tabIndex={on ? 0 : -1} onClick={() => setTeam(t)}
                className={`rounded-[20px] px-1 py-4 text-center transition md:px-5 md:text-left ${on ? '-translate-y-1 outline outline-4 outline-offset-2 outline-forest' : 'hover:-translate-y-1'}`} style={{ background: JERSEY[t].hex, color: JERSEY[t].on }}>
                <b className="block text-[16px] font-extrabold md:text-[24px]">{JERSEY[t].short}</b>
                <span className="mt-0.5 block text-[13px] font-semibold md:text-[15px]">{l ? `${l} slot` : 'Penuh'}</span>
              </button>
            )
          })}
        </div>

        <div id="panel-tim" role="tabpanel" aria-labelledby={`tab-${team}`} key={team} className="ht-rise mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[20px] font-extrabold">Pemain inti</h3>
            <p className="text-[14px] font-semibold text-ink-soft tabular-nums">{mine.length} dari {cap.maxTeam}</p>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full transition-all duration-500" style={{ background: j.hex, width: `${Math.min(100, (mine.length / cap.maxTeam) * 100)}%` }} /></div>
          {needSetter && <p className="mt-3 rounded-[14px] bg-amber-50 px-4 py-2.5 text-[14px] font-semibold text-amber-800">Tim ini masih butuh toser.</p>}
          <ul className={`mt-4 ${grid}`}>{core.map((p, i) => person(p, i + 1))}{empty(cap.core - core.length, core.length + 1)}</ul>
          {showReserve && cap.reserve > 0 && (
            <>
              <h3 className="mt-5 text-[20px] font-extrabold">Cadangan <span className="text-[14px] font-normal text-ink-muted">ikut bergantian tiap 6 menit</span></h3>
              <ul className={`mt-3 ${grid}`}>{reserve.map((p, i) => person(p, cap.core + i + 1))}{empty(cap.maxTeam - mine.length - Math.max(0, cap.core - core.length), cap.core + reserve.length + 1)}</ul>
            </>
          )}
          {waiting.length > 0 && (
            <>
              <h3 className="mt-5 text-[20px] font-extrabold">Waiting list <span className="text-[14px] font-normal text-ink-muted">{waiting.length} dari {cap.maxWaiting}</span></h3>
              <ul className={`mt-3 ${grid}`}>{waiting.map(p => <li key={p.id} className="truncate rounded-[16px] bg-white px-4 py-3 text-[15px] font-bold">{p.name}</li>)}</ul>
            </>
          )}
        </div>
      </section>

      <GuideCta onOpen={() => setGuide(true)} />
      <MatchSim schedule={schedule} players={players} />

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/[.07] bg-white/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <p className="min-w-0"><b className="block text-[16px]">Tim {j.short}</b><span className="text-[14px] text-ink-soft">{left ? `${left} slot lagi` : `Penuh, waiting ${waiting.length}/${cap.maxWaiting}`}</span></p>
          <button disabled={blocked} onClick={() => onJoin(team)} className="shrink-0 rounded-full bg-grass px-7 py-4 text-[16px] font-bold text-white transition hover:bg-black active:scale-[.98] disabled:bg-black/10 disabled:text-ink-muted">{left ? 'Gabung tim ini' : blocked ? 'Sudah penuh' : 'Masuk waiting list'}</button>
        </div>
      </div>
    </>
  )
}
