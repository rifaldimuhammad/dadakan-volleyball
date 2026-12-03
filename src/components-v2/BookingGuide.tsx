import { useEffect, useState } from 'react'
import { JERSEY } from './jersey'
import { TEAM_ORDER } from '../lib/schedules'
import { Icon } from './brand'

const SLIDES = [
  { title: 'Pilih timmu', body: 'Tekan salah satu warna. Kartu pemain tim itu langsung muncul.' },
  { title: 'Ambil kartu kosong', body: 'Kartu dengan tanda + artinya masih ada tempat buat kamu.' },
  { title: 'Isi data singkat', body: 'Cukup nama, nomor WhatsApp, dan posisi main.' },
  { title: 'Lihat giliran main', body: 'Cek simulasi lapangan untuk tahu kapan kamu main dan istirahat.' },
]

/** Panduan bergambar untuk pengunjung yang baru pertama kali membuka halaman tim. */
export default function BookingGuide({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const last = i === SLIDES.length - 1
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey) }
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="Cara daftar" className="fixed inset-0 z-50 !m-0 flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
      <div className="ht-rise max-h-[100dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[28px]">
        <div aria-hidden="true" className="grid h-60 place-items-center overflow-hidden bg-forest text-white" key={i}>
          {i === 0 && <div className="flex gap-3">{TEAM_ORDER.map((t, k) => <span key={t} className="ht-done grid h-24 w-16 place-items-center rounded-[16px] text-[15px] font-bold" style={{ background: JERSEY[t].hex, color: JERSEY[t].on, animationDelay: `${k * 130}ms` }}>{JERSEY[t].short}</span>)}</div>}
          {i === 1 && <div className="relative flex gap-3">{[0, 1, 2].map(k => <span key={k} className={`grid h-28 w-20 place-items-center rounded-[16px] text-[30px] font-extrabold ${k === 1 ? 'ht-jump border-[3px] border-dashed border-white' : ''}`} style={k === 1 ? undefined : { background: JERSEY.blue.hex }}>{k === 1 ? '+' : k + 1}</span>)}<span className="ht-tap left-[calc(50%-10px)] top-16" /></div>}
          {i === 2 && <div className="w-60 space-y-3">{['Nama', 'WhatsApp', 'Posisi'].map((x, k) => <span key={x} className="guide-fill relative block overflow-hidden rounded-[12px] bg-white/15 px-4 py-3 text-[15px] font-semibold" style={{ ['--d' as string]: `${k * 450}ms` }}><span className="relative">{x}</span></span>)}</div>}
          {i === 3 && <div className="relative h-32 w-64 rounded-[6px] border-[3px] border-white bg-[#b5875c]"><span className="absolute inset-y-0 left-1/2 w-1 bg-white" />{[[14, 30], [14, 70], [36, 50]].map(([x, y], k) => <span key={k} className="absolute h-7 w-7 rounded-b-[8px] rounded-t-[3px]" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)', background: JERSEY.red.hex }} />)}{[[64, 50], [86, 30]].map(([x, y], k) => <span key={k} className="absolute h-7 w-7 rounded-b-[8px] rounded-t-[3px]" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)', background: JERSEY.blue.hex }} />)}<span className="guide-in absolute left-[86%] top-[70%] h-7 w-7 rounded-b-[8px] rounded-t-[3px] ring-2 ring-white" style={{ background: JERSEY.blue.hex }} /></div>}
        </div>
        <div className="p-6">
          <div className="flex gap-1.5" aria-label={`Langkah ${i + 1} dari ${SLIDES.length}`}>{SLIDES.map((_, k) => <span key={k} className={`h-1.5 flex-1 rounded-full transition ${k <= i ? 'bg-grass' : 'bg-black/10'}`} />)}</div>
          <h2 className="mt-5 text-[26px] font-extrabold tracking-[-0.04em]" aria-live="polite">{SLIDES[i].title}</h2>
          <p className="mt-2 min-h-[48px] text-[16px] text-ink-soft">{SLIDES[i].body}</p>
          <div className="mt-6 flex items-center justify-between gap-4">
            <button onClick={i ? () => setI(i - 1) : onClose} className="px-2 py-3 text-[15px] font-bold text-ink-soft">{i ? 'Kembali' : 'Lewati'}</button>
            <button autoFocus onClick={last ? onClose : () => setI(i + 1)} className="flex items-center gap-2 rounded-full bg-grass px-7 py-4 text-[16px] font-bold text-white transition hover:bg-black">{last ? 'Mulai pilih tim' : 'Lanjut'}<Icon name="right" small /></button>
          </div>
        </div>
      </div>
    </div>
  )
}
