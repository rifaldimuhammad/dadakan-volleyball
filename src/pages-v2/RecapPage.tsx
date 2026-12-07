import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Position, Team } from '../lib/types'
import { TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from '../components-v2/jersey'
import JerseyIcon from '../components-v2/JerseyIcon'
import { Ball, Icon } from '../components-v2/brand'

/** Data dari fungsi database monthly_recap (019). */
interface Recap {
  month: string; sessions: number; slots: number; players: number; newbies: number; setters: number; morning: number; evening: number
  busiest: { date: string; start: string; players: number } | null
  teams: Partial<Record<Team, number>> | null
  top: { name: string; sessions: number }[]
  points: { team: Team; points: number; wins: number }[]
  matches: number; total_points: number
  best_match: { date: string; a: Team; b: Team; sa: number; sb: number } | null
}
interface Mine { name: string; sessions: number; first: string; team: Team; teams: Partial<Record<Team, number>>; position: Position; rank: number; of: number; team_points: number }

const SLIDE_MS = 5500
const monthName = (m: string) => new Date(m.slice(0, 7) + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
const dayName = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Angka yang menghitung naik saat slide tampil. */
function Count({ to }: { to: number }) {
  const [n, setN] = useState(still() ? to : 0)
  useEffect(() => {
    if (still()) return setN(to)
    let raf = 0; const t0 = performance.now()
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 1100); setN(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{n.toLocaleString('id-ID')}</>
}

interface Slide { bg: string; ink?: string; body: ReactNode }

function Big({ children }: { children: ReactNode }) {
  return <p className="rc-in text-[clamp(64px,22vw,150px)] font-extrabold leading-[.9] tracking-[-0.06em] tabular-nums" style={{ '--d': '120ms' } as React.CSSProperties}>{children}</p>
}
function Line({ d = 0, className = '', children }: { d?: number; className?: string; children: ReactNode }) {
  return <p className={`rc-in ${className}`} style={{ '--d': `${d}ms` } as React.CSSProperties}>{children}</p>
}
const H = 'text-[clamp(30px,8.5vw,52px)] font-extrabold leading-[1.02] tracking-[-0.045em] [text-wrap:balance]'
const S = 'text-[18px] font-semibold opacity-80'

function bars(data: { team: Team; value: number; label: string }[]) {
  const max = Math.max(1, ...data.map(x => x.value))
  return (
    <div className="mt-8 space-y-3">
      {data.map((x, i) => (
        <div key={x.team} className="rc-in flex items-center gap-3" style={{ '--d': `${300 + i * 120}ms` } as React.CSSProperties}>
          <JerseyIcon team={x.team} className="h-10 w-auto shrink-0" />
          <span className="h-10 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
            <span className="rc-bar flex h-full items-center justify-end rounded-full px-4 text-[15px] font-extrabold" style={{ width: `${Math.max(18, (x.value / max) * 100)}%`, background: JERSEY[x.team].hex, color: JERSEY[x.team].on, '--d': `${400 + i * 120}ms` } as React.CSSProperties}>{x.label}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

function buildSlides(r: Recap, me: Mine | null): Slide[] {
  const out: Slide[] = []
  const month = monthName(r.month)
  out.push({ bg: '#0f111a', body: <>
    <Ball className="rc-in h-16 w-16 text-white" />
    <Line d={150} className="mt-8 text-[20px] font-bold opacity-80">Recap {month.split(' ')[0]}</Line>
    <Line d={250} className="mt-2 text-[clamp(52px,16vw,104px)] font-extrabold leading-[.92] tracking-[-0.055em]">Dadakan<br />Volleyball<br />Team</Line>
    <div className="rc-in mt-10 flex gap-2" style={{ '--d': '500ms' } as React.CSSProperties}>{TEAM_ORDER.map((t, i) => <JerseyIcon key={t} team={t} n={i + 1} className="h-14 w-auto" />)}</div>
  </> })
  if (me) out.push({ bg: JERSEY[me.team].hex, ink: JERSEY[me.team].on, body: <>
    <Line className={S}>Halo, {me.name}</Line>
    <Line d={100} className={`mt-2 ${H}`}>Bulan ini kamu main</Line>
    <Big><Count to={me.sessions} /></Big>
    <Line d={300} className={`mt-1 ${H}`}>kali</Line>
    <Line d={450} className={`mt-6 ${S}`}>Pertama kali: {dayName(me.first)}</Line>
  </> })
  out.push({ bg: '#235fa8', body: <>
    <Line className={H}>Bulan ini kita main</Line>
    <Big><Count to={r.sessions} /></Big>
    <Line d={300} className={H}>sesi</Line>
    <Line d={500} className={`mt-6 ${S}`}>{r.slots.toLocaleString('id-ID')} slot terisi di Unggul Sport Center</Line>
  </> })
  out.push({ bg: '#0f111a', body: <>
    <Line className={H}>Yang ikut main</Line>
    <Big><Count to={r.players} /></Big>
    <Line d={300} className={H}>orang berbeda</Line>
    {r.newbies > 0 && <Line d={500} className="mt-8 inline-block rounded-full bg-white px-5 py-3 text-[17px] font-bold text-[#0f111a]">{r.newbies} di antaranya pemula. Selamat datang!</Line>}
  </> })
  if (r.busiest) out.push({ bg: '#f2b632', ink: '#241a00', body: <>
    <Line className={S}>Sesi paling ramai</Line>
    <Line d={100} className={`mt-2 ${H}`}>{dayName(r.busiest.date)}</Line>
    <Big><Count to={r.busiest.players} /></Big>
    <Line d={300} className={H}>pemain di lapangan</Line>
  </> })
  if (r.teams && Object.keys(r.teams).length) {
    const list = TEAM_ORDER.map(t => ({ team: t, value: r.teams![t] ?? 0, label: `${r.teams![t] ?? 0}` })).sort((a, b) => b.value - a.value)
    out.push({ bg: '#0f111a', body: <>
      <Line className={S}>Tim paling diminati</Line>
      <Line d={100} className={`mt-2 ${H}`}>{list[0].value === list[1].value ? 'Persaingan ketat' : `Tim ${JERSEY[list[0].team].short}`}</Line>
      {bars(list)}
      <Line d={900} className="mt-4 text-[14px] opacity-70">Jumlah pendaftar tiap tim</Line>
    </> })
  }
  if (r.top.length) out.push({ bg: '#58a83a', ink: '#0c1f06', body: <>
    <Line className={S}>Paling rajin datang</Line>
    <Line d={100} className={`mt-2 ${H}`}>Juara absen</Line>
    <ol className="mt-8 space-y-2">
      {r.top.map((p, i) => (
        <li key={p.name} className={`rc-in flex items-center gap-4 rounded-[20px] px-4 py-3 ${i === 0 ? 'bg-[#0c1f06] text-white' : 'bg-white/30'}`} style={{ '--d': `${250 + i * 110}ms` } as React.CSSProperties}>
          <b className="w-6 text-[22px] font-extrabold tabular-nums">{i + 1}</b>
          <b className="min-w-0 flex-1 truncate text-[20px] font-extrabold tracking-[-0.02em]">{p.name}</b>
          <span className="text-[15px] font-bold tabular-nums">{p.sessions}× main</span>
        </li>
      ))}
    </ol>
  </> })
  if (r.matches > 0 && r.points.length) {
    const champ = r.points[0]
    out.push({ bg: JERSEY[champ.team].hex, ink: JERSEY[champ.team].on, body: <>
      <Line className={S}>Raja poin bulan ini</Line>
      <span className="rc-pop mt-6 inline-grid h-44 w-44 place-items-center rounded-full bg-white"><JerseyIcon team={champ.team} n={1} className="h-28 w-auto" /></span>
      <Line d={300} className={`mt-6 ${H}`}>Tim {JERSEY[champ.team].short}</Line>
      <Big><Count to={champ.points} /></Big>
      <Line d={500} className={H}>poin</Line>
    </> })
    out.push({ bg: '#0f111a', body: <>
      <Line className={S}>Total poin semua tim</Line>
      <Line d={100} className={`mt-2 ${H}`}><Count to={r.total_points} /> poin dari {r.matches} pertandingan</Line>
      {bars(r.points.map(x => ({ team: x.team, value: x.points, label: `${x.points}` })))}
    </> })
  }
  if (r.best_match) {
    const b = r.best_match
    out.push({ bg: '#cc3f2e', body: <>
      <Line className={S}>Pertandingan paling seru</Line>
      <Line d={100} className={`mt-2 ${H}`}>{dayName(b.date)}</Line>
      <div className="rc-in mt-10 flex items-center justify-between gap-3" style={{ '--d': '300ms' } as React.CSSProperties}>
        {[[b.a, b.sa], [b.b, b.sb]].map(([t, n], i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2 rounded-[24px] bg-white/15 py-5">
            <JerseyIcon team={t as Team} className="h-14 w-auto" />
            <b className="text-[56px] font-extrabold leading-none tabular-nums">{n}</b>
            <span className="text-[16px] font-bold">{JERSEY[t as Team].short}</span>
          </div>
        ))}
      </div>
      <Line d={500} className={`mt-6 ${S}`}>{b.sa + b.sb} poin dalam 30 menit</Line>
    </> })
  }
  if (me) out.push({ bg: '#0f111a', body: <>
    <Line className={S}>Rapor kamu</Line>
    <Line d={100} className={`mt-2 ${H}`}>Peringkat #{me.rank} paling rajin dari {me.of} pemain</Line>
    <div className="mt-8 grid grid-cols-2 gap-3">
      <div className="rc-in rounded-[24px] bg-white/10 p-4" style={{ '--d': '300ms' } as React.CSSProperties}>
        <JerseyIcon team={me.team} className="h-12 w-auto" />
        <p className="mt-3 text-[13px] opacity-70">Tim favorit</p><b className="text-[22px] font-extrabold">{JERSEY[me.team].short}</b>
      </div>
      <div className="rc-in rounded-[24px] bg-white/10 p-4" style={{ '--d': '420ms' } as React.CSSProperties}>
        <Icon name={me.position === 'setter' ? 'bolt' : 'users'} />
        <p className="mt-3 text-[13px] opacity-70">Posisi</p><b className="text-[22px] font-extrabold">{me.position === 'setter' ? 'Toser' : 'Pemukul'}</b>
      </div>
      {me.team_points > 0 && <div className="rc-in col-span-2 rounded-[24px] bg-white/10 p-4" style={{ '--d': '540ms' } as React.CSSProperties}>
        <p className="text-[13px] opacity-70">Poin timmu di sesi yang kamu ikuti</p><b className="text-[34px] font-extrabold tabular-nums"><Count to={me.team_points} /></b>
      </div>}
    </div>
  </> })
  out.push({ bg: '#0f111a', body: <>
    <Line className={H}>Terima kasih sudah main bareng di {month}.</Line>
    <Line d={200} className={`mt-4 ${S}`}>Sampai ketemu di lapangan.</Line>
    <div className="rc-in mt-10 flex gap-2" style={{ '--d': '400ms' } as React.CSSProperties}>{TEAM_ORDER.map((t, i) => <JerseyIcon key={t} team={t} n={i + 1} className="h-14 w-auto" />)}</div>
  </> })
  return out
}

/** Pemutar slide: maju otomatis, tap kanan/kiri, tahan untuk jeda. */
function Player({ slides, onClose, onReplay }: { slides: Slide[]; onClose: () => void; onReplay: () => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [t, setT] = useState(0)
  const last = i === slides.length - 1
  const go = useCallback((d: number) => { setT(0); setI(x => Math.max(0, Math.min(slides.length - 1, x + d))) }, [slides.length])
  const holdAt = useRef(0)

  useEffect(() => {
    if (paused || held || (last && t >= 1)) return
    let raf = 0, prev = performance.now()
    const step = (now: number) => {
      const dt = now - prev; prev = now
      setT(x => {
        const n = x + dt / SLIDE_MS
        if (n >= 1 && !last) { setI(k => k + 1); return 0 }
        return Math.min(1, n)
      })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [paused, held, last, t >= 1, i])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p) }
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = before }
  }, [go, onClose])

  const s = slides[i]
  return (
    <div role="dialog" aria-modal="true" aria-label="Recap bulanan" className="fixed inset-0 z-50 flex select-none justify-center bg-black" style={{ color: s.ink ?? '#fff' }}>
      <div className="relative flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden transition-colors duration-500" style={{ background: s.bg }}>
        <div className="relative z-20 flex gap-1 px-3 pt-[max(12px,env(safe-area-inset-top))]">
          {slides.map((_, k) => (
            <span key={k} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, currentColor 28%, transparent)' }}>
              <span className="block h-full rounded-full bg-current" style={{ width: `${k < i ? 100 : k === i ? t * 100 : 0}%` }} />
            </span>
          ))}
        </div>
        <div className="relative z-20 flex items-center justify-between px-3 pt-2">
          <span className="flex items-center gap-2 text-[14px] font-extrabold"><Ball className="h-6 w-6" />DVT</span>
          <span className="flex gap-1">
            <button onClick={() => setPaused(p => !p)} aria-label={paused ? 'Putar' : 'Jeda'} className="grid h-11 w-11 place-items-center rounded-full">
              {paused ? <Icon name="play" small /> : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>}
            </button>
            <button onClick={onClose} aria-label="Tutup recap" className="grid h-11 w-11 place-items-center rounded-full"><Icon name="x" /></button>
          </span>
        </div>

        <div key={i} className="relative z-0 flex flex-1 flex-col justify-center px-7 pb-24">{s.body}</div>

        {/* Area tap: kiri mundur, kanan maju, tahan untuk jeda. */}
        <div className="absolute inset-x-0 bottom-0 top-24 z-10 flex"
          onPointerDown={() => { holdAt.current = Date.now(); setHeld(true) }}
          onPointerUp={() => setHeld(false)} onPointerLeave={() => setHeld(false)} onPointerCancel={() => setHeld(false)}>
          <button aria-label="Slide sebelumnya" className="h-full w-1/3 outline-none" onClick={() => { if (Date.now() - holdAt.current < 250) go(-1) }} />
          <button aria-label="Slide berikutnya" className="h-full w-2/3 outline-none" onClick={() => { if (Date.now() - holdAt.current < 250) go(1) }} />
        </div>

        {last && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex gap-2 p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
            <button onClick={() => { setI(0); setT(0); onReplay() }} className="flex-1 rounded-full border-2 border-current py-4 text-[16px] font-bold">Putar ulang</button>
            <Link to="/jadwal" className="flex-1 rounded-full bg-white py-4 text-center text-[16px] font-bold text-[#0f111a]">Lihat jadwal</Link>
          </div>
        )}
      </div>
    </div>
  )
}

/** /recap dan /recap/2026-12: pilih bulan, isi nama (opsional), lalu putar. */
export default function RecapPage() {
  const { month } = useParams()
  const nav = useNavigate()
  const [months, setMonths] = useState<{ month: string; sessions: number }[] | null>(null)
  const [recap, setRecap] = useState<Recap | null>(null)
  const [failed, setFailed] = useState(false)
  const [name, setName] = useState('')
  const [me, setMe] = useState<Mine | null>(null)
  const [nameErr, setNameErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [run, setRun] = useState(0)

  useEffect(() => {
    supabase.rpc('recap_months').then(({ data, error }) => {
      if (error) { console.error(error); return setFailed(true) }
      setMonths((data as { month: string; sessions: number }[]) ?? [])
    })
  }, [])
  const current = month && /^\d{4}-\d{2}$/.test(month) ? `${month}-01` : months?.[0]?.month
  useEffect(() => {
    if (!current) return
    setRecap(null); setMe(null)
    supabase.rpc('monthly_recap', { p_month: current }).then(({ data, error }) => {
      if (error) { console.error(error); return setFailed(true) }
      setRecap(data as Recap)
    })
  }, [current])
  const slides = useMemo(() => recap ? buildSlides(recap, me) : [], [recap, me])

  async function start(withName: boolean) {
    setNameErr('')
    if (withName && name.trim()) {
      setBusy(true)
      const { data, error } = await supabase.rpc('monthly_recap_player', { p_month: current, p_name: name })
      setBusy(false)
      if (error) { console.error(error); return setNameErr('Gagal memuat. Coba lagi.') }
      if (!data) return setNameErr(`Nama "${name.trim()}" tidak ditemukan di ${monthName(current!)}. Tulis persis seperti saat daftar.`)
      setMe(data as Mine)
    } else setMe(null)
    setRun(r => r + 1); setPlaying(true)
  }

  const now = new Date().toLocaleDateString('sv-SE').slice(0, 7)
  return (
    <div className="v2-root theme-dvt flex min-h-[100dvh] flex-col bg-forest text-white">
      <header className="mx-auto flex w-full max-w-xl items-center justify-between px-5 py-4">
        <Link to="/jadwal" className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-0.04em]"><Ball className="h-8 w-8" />DVT</Link>
        <Link to="/jadwal" className="text-[14px] font-bold text-white/80 hover:text-white">Jadwal</Link>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 pb-12">
        {failed && <p className="rounded-[20px] bg-white/10 p-6 text-center">Recap gagal dimuat. Silakan muat ulang halaman.</p>}
        {!failed && months?.length === 0 && <p className="rounded-[20px] bg-white/10 p-6 text-center">Belum ada recap. Main dulu, recap muncul di sini.</p>}
        {!failed && current && !recap && <div className="h-80 animate-pulse rounded-[32px] bg-white/10" />}
        {recap && (
          <>
            <div className="flex gap-2">{TEAM_ORDER.map((t, i) => <JerseyIcon key={t} team={t} n={i + 1} className="cta-jersey h-14 w-auto" />)}</div>
            <h1 className="mt-6 text-[clamp(44px,13vw,76px)] font-extrabold leading-[.95] tracking-[-0.05em]">Recap {monthName(recap.month)}</h1>
            <p className="mt-3 text-[17px] text-white/80">{recap.sessions} sesi, {recap.players} pemain. {current?.slice(0, 7) === now ? 'Bulan ini belum selesai, angkanya masih bisa bertambah.' : 'Putar dan lihat bulan kita.'}</p>
            <form className="mt-8" onSubmit={e => { e.preventDefault(); start(true) }}>
              <label htmlFor="rc-name" className="text-[14px] font-bold text-white/80">Namamu (opsional, untuk recap pribadi)</label>
              <input id="rc-name" value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="Nama saat daftar" autoComplete="name"
                className="mt-2 w-full rounded-[18px] border border-white/15 bg-white/10 px-5 py-4 text-[16px] text-white outline-none placeholder:text-white/50 focus:border-white" />
              {nameErr && <p className="mt-2 text-[14px] font-medium text-[#ffb4a8]">{nameErr}</p>}
              <button disabled={busy} className="mt-4 flex w-full items-center justify-center gap-3 rounded-full bg-white py-4 text-[17px] font-extrabold text-forest transition active:scale-[.98] disabled:opacity-60">
                <Icon name="play" small />{busy ? 'Memuat...' : 'Putar recap'}
              </button>
            </form>
            {months && months.length > 1 && (
              <div className="mt-8 flex flex-wrap gap-2">
                {months.map(m => {
                  const key = m.month.slice(0, 7)
                  return <button key={key} onClick={() => nav(`/recap/${key}`)} aria-pressed={current?.slice(0, 7) === key} className={`rounded-full px-4 py-2 text-[14px] font-bold ${current?.slice(0, 7) === key ? 'bg-white text-forest' : 'bg-white/10'}`}>{monthName(m.month)}</button>
                })}
              </div>
            )}
          </>
        )}
      </main>
      {playing && slides.length > 0 && <Player key={run} slides={slides} onClose={() => setPlaying(false)} onReplay={() => setRun(r => r + 1)} />}
    </div>
  )
}

/** Ajakan menonton recap, tampil di halaman jadwal kalau sudah ada data. */
export function RecapCta() {
  const [m, setM] = useState<string | null>(null)
  useEffect(() => {
    supabase.rpc('recap_months').then(({ data }) => { const d = data as { month: string }[] | null; if (d?.length) setM(d[0].month) })
  }, [])
  if (!m) return null
  return (
    <Link to="/recap" className="group flex items-center gap-4 rounded-[28px] bg-forest p-4 text-white md:p-5">
      <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-white text-forest"><Icon name="play" /></span>
      <span className="min-w-0 flex-1">
        <b className="block text-[17px] font-extrabold leading-tight tracking-[-0.02em] md:text-[21px]">Recap {monthName(m)}</b>
        <span className="text-[14px] text-white/80">Putar rangkuman bulan ini, lengkap dengan recap pribadimu</span>
      </span>
      <span aria-hidden="true" className="hidden -space-x-3 sm:flex">{TEAM_ORDER.map(t => <JerseyIcon key={t} team={t} className="h-8 w-auto" />)}</span>
    </Link>
  )
}
