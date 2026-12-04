import { useState } from 'react'
import { usePaymentInfo } from '../lib/payment'
import { CLUB_INFO } from './info'
import { JerseyLine, TacticBoard } from './Illustrations'
import { Icon } from './brand'
import Sheet from './Sheet'

/** Bagian bayar: tiket QRIS yang bisa diperbesar dan disimpan. */
export function PaySection() {
  const pay = usePaymentInfo()
  const [open, setOpen] = useState(false)
  return (
    <section className="relative grid grid-cols-1 overflow-hidden rounded-[32px] bg-forest text-white md:grid-cols-[1.15fr_1fr]">
      <div className="p-5 sm:p-7 md:p-11">
        <h2 className="text-[36px] font-extrabold leading-[1] tracking-[-0.05em] md:text-[56px]">Scan, bayar, main.</h2>
        <p className="mt-5 text-[16px] text-white/80">Iuran sekali main</p>
        <p className="text-[46px] font-extrabold leading-none tracking-[-0.05em] text-white md:text-[64px]">{pay.htm}</p>
        {pay.note && <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/80">{pay.note}</p>}
        <div className="mt-7 flex flex-wrap gap-3">
          <button onClick={() => setOpen(true)} className="rounded-full bg-white px-7 py-4 text-[16px] font-bold text-forest transition hover:bg-court-100">Perbesar QRIS</button>
          <a href={pay.qrisImage} download target="_blank" rel="noreferrer" className="rounded-full border-2 border-white/50 px-7 py-[14px] text-[16px] font-bold transition hover:border-white">Simpan gambar</a>
        </div>
        <TacticBoard className="mt-9 hidden w-full max-w-[480px] md:block" />
      </div>
      <div className="grid place-items-center bg-court-100 p-8 md:p-10">
        <button onClick={() => setOpen(true)} aria-label="Perbesar QRIS" className="pay-ticket w-full max-w-[280px] rounded-[26px] bg-white p-4 text-forest shadow-[0_24px_50px_rgb(23_24_28/.35)]">
          <img src={pay.qrisImage} alt={`QRIS ${pay.qrisName}`} loading="lazy" className="aspect-[5/7] w-full rounded-[16px] object-contain" />
          <span className="mt-3 block border-t-2 border-dashed border-black/20 pt-3 text-[15px] font-extrabold leading-tight">{pay.qrisName}</span>
        </button>
      </div>
      {open && (
        <Sheet title="QRIS" subtitle={`a/n ${pay.qrisName}`} onClose={() => setOpen(false)}>
          <img src={pay.qrisImage} alt={`QRIS ${pay.qrisName}`} className="mx-auto max-h-[64vh] rounded-xl" />
          <button className="w-full rounded-full bg-grass py-4 font-bold text-white" onClick={() => setOpen(false)}>Tutup</button>
        </Sheet>
      )}
    </section>
  )
}

/** Bagian kontak admin. */
export function ContactSection() {
  return (
    <section className="grid grid-cols-1 items-center overflow-hidden rounded-[32px] bg-white md:grid-cols-2">
      <div className="p-5 sm:p-7 md:p-11">
        <h2 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.05em] md:text-[52px]">Bingung? Tanya aja.</h2>
        <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-ink-soft">Soal jadwal, tim, atau pembayaran, langsung chat admin.</p>
        <div className="mt-7 space-y-3">
          <a href={CLUB_INFO.waLink} target="_blank" rel="noreferrer" className="group flex items-center gap-3 rounded-[22px] sm:gap-4 bg-grass p-4 text-white transition hover:bg-black">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-grass"><Icon name="chat" /></span>
            <span className="min-w-0 flex-1"><b className="block text-[18px]">Chat {CLUB_INFO.contactName}</b><span className="text-[15px]">{CLUB_INFO.contactPhone}</span></span>
            <span className="transition group-hover:translate-x-1"><Icon name="right" /></span>
          </a>
          <a href={CLUB_INFO.instagram} target="_blank" rel="noreferrer" className="group flex items-center gap-3 rounded-[22px] sm:gap-4 bg-canvas p-3.5 transition hover:bg-court-100 sm:p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest text-white"><Icon name="camera" /></span>
            <span className="min-w-0 flex-1"><b className="block text-[18px]">Instagram</b><span className="block whitespace-nowrap text-[13px] tracking-[-0.03em] text-ink-soft [word-spacing:0] sm:text-[15px]">{CLUB_INFO.instagramHandle}</span></span>
            <span className="transition group-hover:translate-x-1"><Icon name="right" /></span>
          </a>
        </div>
      </div>
      <JerseyLine className="h-full min-w-0 min-h-[190px] md:min-h-[380px]" />
    </section>
  )
}
