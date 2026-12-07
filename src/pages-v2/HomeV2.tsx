import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDate, fmtTime, scheduleSlug } from '../lib/utils'
import { daysUntil, getFlag, JOINED_KEY, setFlag, useUpcoming } from '../lib/schedules'
import { usePaymentInfo } from '../lib/payment'
import PublicHeader from '../components-v2/PublicHeader'
import SessionCard from '../components-v2/SessionCard'
import SimCta from '../components-v2/SimCta'
import GuideCta from '../components-v2/GuideCta'
import HowTo from '../components-v2/HowTo'
import { ContactSection, PaySection } from '../components-v2/PayContact'
import { useAccount } from '../lib/account'
import { useMySessions } from './AccountPages'
import { JERSEY } from '../components-v2/jersey'
import Avatar from '../components-v2/Avatar'
import { Icon } from '../components-v2/brand'
import JerseyIcon from '../components-v2/JerseyIcon'

export default function HomeV2() {
  const pay = usePaymentInfo()
  const { list, failed, fillOf, leftOf } = useUpcoming()
  const [date, setDate] = useState<string | null>(null)
  const [openOnly, setOpenOnly] = useState(false)
  const [guide, setGuide] = useState(() => !getFlag(JOINED_KEY))
  const { profile } = useAccount()
  const mySessions = useMySessions(profile)
  const today = new Date().toLocaleDateString('sv-SE')
  const myNext = mySessions?.filter(s => s.date >= today && s.status === 'active').slice(-1)[0]

  const next = list?.find(s => leftOf(s) > 0) ?? list?.[0]
  const dates = [...new Set((list ?? []).map(s => s.date))]
  const shown = (list ?? []).filter(s => (!date || s.date === date) && (!openOnly || leftOf(s) > 0))
  const pill = (on: boolean) => `shrink-0 rounded-[16px] text-center transition ${on ? 'bg-grass text-white' : 'border border-black/[.07] bg-white hover:bg-court-50'}`

  return (
    <div className="v2-root theme-dvt min-h-screen bg-canvas">
      <PublicHeader />
      <main className="mx-auto max-w-5xl space-y-8 px-4 pb-16 pt-6">
        {failed && <p className="rounded-[20px] bg-white p-8 text-center text-rose-700">Jadwal gagal dimuat. Silakan muat ulang halaman.</p>}
        {!list && !failed && <div className="space-y-4"><div className="v2-skeleton h-72" /><div className="v2-skeleton h-48" /></div>}
        {list?.length === 0 && <p className="rounded-[20px] bg-white p-10 text-center text-ink-soft">Belum ada jadwal. Jadwal baru akan muncul di sini.</p>}

        {myNext && profile && (
          <Link to={`/jadwal/${myNext.schedule_id}`} className="flex items-center gap-4 rounded-[24px] border border-black/[.07] bg-white p-4 transition hover:bg-court-50 md:p-5">
            <span className="relative shrink-0">
              <Avatar url={profile.avatar_url} name={profile.name} className="h-14 w-14 text-[20px]" />
              <span className="absolute -bottom-1 -right-2 grid h-7 w-7 place-items-center rounded-full bg-white shadow-sm"><JerseyIcon team={myNext.team} className="h-4 w-auto" /></span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink-muted">Jadwal kamu berikutnya</span>
              <b className="block truncate text-[18px] font-extrabold leading-tight tracking-[-0.02em] text-ink">{fmtDate(myNext.date)}</b>
              <span className="text-[14px] text-ink-soft">{fmtTime(myNext.start_time, myNext.end_time)}, Tim {JERSEY[myNext.team].short}{myNext.roster === 'waiting' ? ', waiting list' : myNext.roster === 'reserve' ? ', cadangan' : ''}</span>
            </span>
            <Icon name="right" small />
          </Link>
        )}

        {next && list && (
          <Link to={`/jadwal/${scheduleSlug(next, list)}`} className="group relative flex min-h-[340px] items-end overflow-hidden rounded-[24px] bg-forest text-white md:min-h-[380px]">
            <img src="/media/photos/still-court.jpg" alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
            <span className="relative flex w-full flex-col gap-5 p-6 md:flex-row md:items-end md:justify-between md:p-8">
              <span>
                <span className="inline-block rounded-full bg-leaf px-3 py-1 text-[13px] font-bold text-forest">{daysUntil(next.date)}</span>
                <span role="heading" aria-level={1} className="mt-3 block text-[34px] font-bold leading-[1.05] tracking-[-0.04em] md:text-[46px]">{fmtDate(next.date)}</span>
                <span className="mt-2 block text-white/90">{fmtTime(next.start_time, next.end_time)}, {next.location}</span>
              </span>
              <span className="shrink-0 rounded-full bg-leaf px-7 py-4 text-center text-[16px] font-bold text-forest transition group-hover:bg-court-100">{leftOf(next) ? `Ambil slot, sisa ${leftOf(next)}` : 'Lihat tim'}</span>
            </span>
          </Link>
        )}

        {next && list && <SimCta to={`/jadwal/${scheduleSlug(next, list)}#simulasi`} />}

        {list && (guide
          ? <HowTo onSkip={() => { setGuide(false); setFlag(JOINED_KEY) }} />
          : <GuideCta onOpen={() => setGuide(true)} />)}

        {list && list.length > 0 && (
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[26px] font-bold tracking-[-0.04em]">Pilih tanggal</h2>
              <button role="switch" aria-checked={openOnly} onClick={() => setOpenOnly(v => !v)} className="flex items-center gap-3 text-[14px] font-semibold">
                <span className={`flex h-7 w-12 items-center rounded-full p-1 transition ${openOnly ? 'bg-grass' : 'bg-black/20'}`}><span className={`h-5 w-5 rounded-full bg-white transition ${openOnly ? 'translate-x-5' : ''}`} /></span>
                Masih ada slot
              </button>
            </div>
            <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button aria-pressed={!date} onClick={() => setDate(null)} className={`${pill(!date)} px-5 text-[15px] font-bold`}>Semua</button>
              {dates.map(x => {
                const d = new Date(x + 'T00:00:00')
                return (
                  <button key={x} aria-pressed={date === x} aria-label={fmtDate(x)} onClick={() => setDate(x)} className={`${pill(date === x)} w-[68px] py-2.5`}>
                    <span className="block text-[13px]">{d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                    <b className="block text-[22px] leading-tight">{d.getDate()}</b>
                    <span className="block text-[12px]">{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                  </button>
                )
              })}
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {shown.map(s => <SessionCard key={s.id} s={s} to={`/jadwal/${scheduleSlug(s, list)}`} fill={fillOf(s.id)} left={leftOf(s)} price={pay.htm} className="ht-rise" />)}
            </div>
            {shown.length === 0 && <p className="rounded-[20px] bg-white p-8 text-center text-ink-soft">Tidak ada sesi yang cocok. Coba tanggal lain.</p>}
          </section>
        )}

        <PaySection />
        <ContactSection />
      </main>
    </div>
  )
}
