import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Player, Schedule, Team } from '../lib/types'
import { buildRounds, clock, ROUND_MINUTES, SHIFT_MINUTES, SHIFTS } from '../lib/rotation'
import { TEAM_ORDER } from '../lib/schedules'
import { reducedMotion } from '../lib/motion'
import { JERSEY } from './jersey'
import { Ball, Icon } from './brand'
import type { Spot, View } from './Court3D'

const Court3D = lazy(() => import('./Court3D'))
const VIEWS: [View, string][] = [['tribun', 'Tribun'], ['samping', 'Samping'], ['atas', 'Atas']]

/** Kalau 3D gagal dimuat, tampilkan lapangan 2D. */
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.bad ? null : this.props.children }
}

// Posisi di lapangan (persen), sisi kiri. Sisi kanan dicerminkan.
const SPOTS = [[12, 34], [12, 50], [12, 66], [36, 34], [36, 50], [36, 66]]

/** Simulasi lapangan: giliran tim tiap 30 menit dan pergantian pemain. */
export default function MatchSim({ schedule, players }: { schedule: Schedule; players: Player[] }) {
  const rounds = useMemo(() => buildRounds(schedule, players), [schedule, players])
  const active = players.filter(p => p.roster !== 'waiting')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [me, setMe] = useState('')
  const [view, setView] = useState<View>('tribun')
  const [flat, setFlat] = useState(false)
  const [near, setNear] = useState(false)
  const box = useRef<HTMLElement>(null)
  const total = rounds.length * SHIFTS
  const safe = Math.min(step, total - 1)
  const r = Math.floor(safe / SHIFTS)
  const shift = safe % SHIFTS
  const round = rounds[r]

  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => setStep(s => (s + 1) % total), 2800)
    return () => clearTimeout(t)
  }, [playing, step, total])
  // Berkas 3D baru dimuat saat hampir terlihat.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  // Mulai sendiri saat terlihat, berhenti saat lewat.
  useEffect(() => {
    const el = box.current
    if (!el || reducedMotion()) return
    const io = new IntersectionObserver(([e]) => setPlaying(e.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Posisi semua pemain untuk langkah ini.
  const spot: Record<string, Spot> = {}
  round.sides.forEach((side, right) => {
    const on = side.shifts[shift].court
    const flip = (x: number) => (right ? 100 - x : x)
    on.forEach((p, i) => { spot[p.id] = { x: flip(SPOTS[i][0]), y: SPOTS[i][1], on: true } })
    active.filter(p => p.team === side.team && !on.includes(p)).forEach((p, i) => { spot[p.id] = { x: flip(7 + i * 8.5), y: 88, on: false } })
  })
  const resting = TEAM_ORDER.filter(t => !round.sides.some(s => s.team === t))
  resting.forEach((t, right) => active.filter(p => p.team === t).forEach((p, i) => {
    spot[p.id] = { x: (right ? 58 : 8) + (i % 5) * 8.5, y: 9 + Math.floor(i / 5) * 8, on: false }
  }))

  const mine = active.find(p => p.id === me)
  const turns = mine ? rounds.map(x => {
    const s = x.sides.find(v => v.team === mine.team)
    return s ? s.shifts.map(v => v.court.includes(mine)) : null
  }) : []
  const minutes = turns.reduce((n, t) => n + (t ? t.filter(Boolean).length * SHIFT_MINUTES : 0), 0)
  const name = (t: Team) => JERSEY[t].short
  const dark = 'bg-forest'

  if (active.length === 0) return null
  return (
    <section ref={box} id="simulasi" className={`scroll-mt-20 overflow-hidden rounded-[28px] ${dark} text-white`}>
      <div className="flex flex-wrap items-end justify-between gap-3 p-5 md:p-7">
        <div>
          <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.04em] md:text-[34px]">Simulasi main</h2>
          <p className="mt-1 text-[14px] text-white/75">Tiap ronde {ROUND_MINUTES} menit, ganti pemain tiap {SHIFT_MINUTES} menit.</p>
        </div>
        <button onClick={() => setPlaying(v => !v)} className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[15px] font-bold text-forest"><Icon name={playing ? 'pause' : 'play'} small />{playing ? 'Jeda' : 'Putar'}</button>
      </div>

      <div className="flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:px-7 [&::-webkit-scrollbar]:hidden">
        {rounds.map((x, i) => (
          <button key={i} aria-pressed={i === r} onClick={() => { setPlaying(false); setStep(i * SHIFTS) }}
            className={`shrink-0 rounded-[16px] px-4 py-2.5 text-left transition ${i === r ? 'bg-white text-forest' : 'bg-white/10 hover:bg-white/20'}`}>
            <span className="block text-[13px]">{clock(x.start)}</span>
            <span className="mt-1 flex items-center gap-1.5 text-[14px] font-bold">
              <span className="h-3 w-3 rounded-full" style={{ background: JERSEY[x.sides[0].team].hex }} />{name(x.sides[0].team)}
              <span className="font-normal">lawan</span>
              <span className="h-3 w-3 rounded-full" style={{ background: JERSEY[x.sides[1].team].hex }} />{name(x.sides[1].team)}
            </span>
          </button>
        ))}
      </div>

      {!flat && (
        <>
          <div className="relative mt-4 h-[480px] md:h-[560px]">
            {near && <Guard onFail={() => setFlat(true)}><Suspense fallback={<p className="grid h-full place-items-center text-[15px] font-semibold">Menyiapkan lapangan...</p>}><Court3D players={active} spots={spot} me={me} playing={playing} view={view} onFail={() => setFlat(true)} /></Suspense></Guard>}
            <p className="pointer-events-none absolute left-5 top-2 flex items-center gap-2 text-[15px] font-extrabold md:left-7 md:text-[20px]"><span className="h-4 w-4 rounded-full" style={{ background: JERSEY[round.sides[0].team].hex }} />{name(round.sides[0].team)}</p>
            <p className="pointer-events-none absolute right-5 top-2 flex items-center gap-2 text-[15px] font-extrabold md:right-7 md:text-[20px]">{name(round.sides[1].team)}<span className="h-4 w-4 rounded-full" style={{ background: JERSEY[round.sides[1].team].hex }} /></p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 px-5">
            {VIEWS.map(([k, label]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} className={`rounded-full px-5 py-2.5 text-[14px] font-bold transition ${view === k ? 'bg-leaf text-forest' : 'bg-white/10 hover:bg-white/20'}`}>{label}</button>)}
            <span className="w-full text-center text-[13px] text-white/75">Geser lapangan ke samping untuk memutar kamera.</span>
          </div>
        </>
      )}
      {flat && (<div className="px-3 pt-4 md:px-7">
        <div aria-hidden="true" className="relative mx-auto h-[370px] max-w-[860px] md:h-[500px]">
          {resting.map((t, i) => <span key={t} className="absolute top-[24%] -translate-y-1/2 text-[12px] font-semibold text-white/70" style={i ? { right: 6 } : { left: 6 }}>{name(t)} istirahat</span>)}
          <div className="absolute inset-x-[2%] bottom-[25%] top-[27%] rounded-[6px] border-[3px] border-white bg-[#b5875c]">
            <span className="absolute inset-y-[-8px] left-1/2 w-[4px] -translate-x-1/2 bg-white" />
            <span className="absolute inset-y-0 left-[31%] w-[2px] bg-white/60" /><span className="absolute inset-y-0 right-[31%] w-[2px] bg-white/60" />
          </div>
          <span className="absolute bottom-[17%] left-1.5 text-[12px] font-semibold text-white/70">Cadangan {name(round.sides[0].team)}</span>
          <span className="absolute bottom-[17%] right-1.5 text-[12px] font-semibold text-white/70">Cadangan {name(round.sides[1].team)}</span>
          {active.map(p => {
            const s = spot[p.id]
            if (!s) return null
            const hi = p.id === me
            return (
              <span key={p.id} className={`sim-dot absolute grid place-items-center rounded-b-[9px] rounded-t-[4px] font-extrabold ${s.on ? 'z-[2] h-9 w-9 text-[13px] md:h-12 md:w-12 md:text-[16px]' : 'h-6 w-6 text-[10px] md:h-8 md:w-8 md:text-[12px]'}`}
                style={{ left: `${s.x}%`, top: `${s.y}%`, background: JERSEY[p.team].hex, color: JERSEY[p.team].on, boxShadow: hi ? '0 0 0 4px #fff, 0 0 0 7px rgb(var(--forest))' : s.on ? '0 0 0 2px rgb(255 255 255 / .9)' : 'none', zIndex: hi ? 4 : undefined }}>
                {p.name.trim().slice(0, 2)}
                {s.on && <span className="absolute left-1/2 top-full max-w-[64px] -translate-x-1/2 truncate rounded bg-black/55 px-1 text-[9px] font-semibold text-white md:max-w-[90px] md:text-[12px]">{p.name.trim().split(/\s+/)[0]}</span>}
              </span>
            )
          })}
          <span className={`sim-ball absolute z-[3] text-white ${playing ? '' : 'paused'}`}><Ball className="h-6 w-6 rounded-full bg-forest md:h-8 md:w-8" /></span>
        </div>
      </div>)}

      <div className="space-y-4 p-5 md:p-7">
        <div className="grid grid-cols-5 gap-1.5 md:gap-2">
          {Array.from({ length: SHIFTS }, (_, i) => (
            <button key={i} aria-pressed={i === shift} aria-label={`Giliran ${i + 1}, mulai ${clock(round.start + i * SHIFT_MINUTES)}`} onClick={() => { setPlaying(false); setStep(r * SHIFTS + i) }} className={`rounded-[14px] px-1 py-2.5 text-center transition ${i === shift ? 'bg-white text-forest' : 'bg-white/10 hover:bg-white/20'}`}>
              <b className="block text-[15px] tabular-nums">{clock(round.start + i * SHIFT_MINUTES)}</b><span className="text-[12px]">Giliran {i + 1}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {round.sides.map(s => (
            <div key={s.team} className="rounded-[18px] bg-white/10 p-4">
              <p className="flex items-center gap-2 text-[15px] font-bold"><span className="h-3.5 w-3.5 rounded-full" style={{ background: JERSEY[s.team].hex }} />Tim {name(s.team)}</p>
              {shift === 0
                ? <p className="mt-2 text-[14px] text-white/75">Susunan awal ronde ini.</p>
                : s.shifts[shift].swaps.length
                  ? <ul className="mt-2 space-y-1.5 text-[14px]">{s.shifts[shift].swaps.map(w => <li key={w.in.id} className="flex items-center gap-2"><Icon name="swap" small /><span><b>{w.in.name}</b> masuk, {w.out.name} keluar</span></li>)}</ul>
                  : <p className="mt-2 text-[14px] text-white/75">Pemain pas, jadi tidak ada pergantian.</p>}
            </div>
          ))}
        </div>
        <div className="rounded-[18px] bg-white/10 p-4">
          <label htmlFor="sim-me" className="text-[15px] font-bold">Lihat giliranmu</label>
          <select id="sim-me" value={me} onChange={e => setMe(e.target.value)} className="mt-2 w-full rounded-[14px] bg-white px-4 py-3 text-[16px] font-semibold text-forest">
            <option value="">Pilih namamu</option>
            {TEAM_ORDER.map(t => <optgroup key={t} label={`Tim ${name(t)}`}>{active.filter(p => p.team === t).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}
          </select>
          {mine && (
            <>
              <p className="mt-3 text-[15px]"><b>{mine.name}</b> main total {minutes} menit.</p>
              <ol className="mt-3 space-y-2">
                {turns.map((t, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="w-12 shrink-0 text-[14px] font-bold tabular-nums">{clock(rounds[i].start)}</span>
                    {t ? <span className="grid flex-1 grid-cols-5 gap-1">{t.map((on, k) => <span key={k} className="truncate rounded-[8px] py-1.5 text-center text-[11px] font-bold sm:text-[13px]" style={on ? { background: JERSEY[mine.team].hex, color: JERSEY[mine.team].on } : { background: 'rgb(255 255 255 / .12)' }}>{on ? 'Main' : 'Rehat'}</span>)}</span>
                      : <span className="flex-1 rounded-[8px] bg-white/[.06] py-1.5 text-center text-[12px] text-white/75">Tim {name(mine.team)} istirahat</span>}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
        <p className="text-[13px] text-white/70">Ini contoh urutan. Susunan di lapangan bisa berubah sesuai arahan panitia.</p>
      </div>
    </section>
  )
}
