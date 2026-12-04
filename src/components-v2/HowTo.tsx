import { useEffect, useState } from 'react'
import { JERSEY } from './jersey'
import { TEAM_ORDER } from '../lib/schedules'
import { reducedMotion } from '../lib/motion'
import { Icon } from './brand'

const STEPS = [
  { title: 'Pilih tanggal', body: 'Cari hari yang kamu bisa dan masih ada slot.' },
  { title: 'Pilih tim', body: 'Pilih tim dan posisi, lalu isi nama dan nomor WhatsApp.' },
  { title: 'Bayar dan main', body: 'Bayar lewat QRIS atau saat datang, lalu main.' },
]

const STEP_MS = 3400

/** Animasi cara daftar: jalan terus 1, 2, 3, lalu berulang. Bisa ditekan dan dijeda. */
export default function HowTo({ onSkip }: { onSkip?: () => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(reducedMotion)
  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => setI(n => (n + 1) % STEPS.length), STEP_MS)
    return () => clearTimeout(t)
  }, [i, paused])
  return (
    <section className="grid overflow-hidden rounded-[20px] border border-black/[.07] bg-white md:grid-cols-2">
      <div className="p-5 md:p-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold tracking-[-0.03em]">Daftar cuma 3 langkah</h2>
          <span className="flex shrink-0 items-center gap-3">
            <button onClick={() => setPaused(v => !v)} aria-label={paused ? 'Putar animasi' : 'Jeda animasi'} className="grid h-9 w-9 place-items-center rounded-full bg-canvas transition hover:bg-court-100"><Icon name={paused ? 'play' : 'pause'} small /></button>
            {onSkip && <button onClick={onSkip} className="text-[14px] font-semibold text-ink-soft underline underline-offset-4">Lewati</button>}
          </span>
        </div>
        <ol className="mt-4">
          {STEPS.map((s, k) => (
            <li key={s.title} className="relative">
              {k < STEPS.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-[-10px] left-[29px] top-[50px] z-[1] w-[2px] overflow-hidden rounded-full bg-black/10">
                  <span key={i === k ? `jalan-${paused}` : 'diam'} className={`block h-full w-full bg-forest ${i === k && !paused ? 'ht-line' : ''}`} style={{ transform: i > k ? undefined : 'scaleY(0)', transformOrigin: 'top', animationDuration: `${STEP_MS}ms` }} />
                </span>
              )}
              <button onClick={() => setI(k)} aria-current={i === k ? 'step' : undefined} className={`flex w-full gap-4 rounded-[16px] p-3 text-left transition ${i === k ? 'bg-canvas' : ''}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold transition duration-500 ${i >= k ? 'bg-grass text-white' : 'bg-canvas'}`}>{k + 1}</span>
                <span><b className="block text-[16px]">{s.title}</b><span className="text-[14px] text-ink-soft">{s.body}</span></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div aria-hidden="true" className="grid min-h-[220px] place-items-center overflow-hidden bg-forest p-6 text-white">
        {i === 0 && (
          <div key="a" className="relative flex gap-2">
            {['Sab', 'Min', 'Sel', 'Rab'].map((d, k) => (
              <span key={d} className={`grid h-[84px] w-[58px] place-content-center rounded-[16px] text-center text-[13px] ${k === 2 ? 'ht-pick' : 'bg-white/10'}`}>{d}<b className="text-[24px] leading-tight">{[5, 6, 8, 9][k]}</b></span>
            ))}
            <span className="ht-tap left-[calc(50%+12px)] top-14" />
          </div>
        )}
        {i === 1 && (
          <div key="b" className="relative flex gap-3">
            {TEAM_ORDER.map((t, k) => (
              <span key={t} className="flex flex-col items-center gap-2 text-[13px] font-semibold">
                <span className={`grid h-16 w-14 place-items-center rounded-b-[14px] rounded-t-[6px] text-[18px] font-bold ${k === 1 ? 'ht-jump' : 'opacity-50'}`} style={{ background: JERSEY[t].hex, color: JERSEY[t].on }}>{k === 1 ? 'K' : '+'}</span>{JERSEY[t].short}
              </span>
            ))}
            <span className="ht-tap left-[26%] top-9" />
          </div>
        )}
        {i === 2 && (
          <div key="c" className="flex flex-col items-center gap-3 text-center">
            <span className="ht-done grid h-20 w-20 place-items-center rounded-full bg-leaf text-forest"><Icon name="check" /></span>
            <b className="ht-rise text-[20px]">Slot kamu tercatat</b>
          </div>
        )}
      </div>
    </section>
  )
}
