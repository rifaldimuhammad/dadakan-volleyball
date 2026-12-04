import JerseyIcon from './JerseyIcon'
import { TEAM_ORDER } from '../lib/schedules'
import { Icon } from './brand'

/** Ajakan melihat panduan daftar. */
export default function GuideCta({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-[32px] bg-forest p-6 text-white md:flex md:items-center md:justify-between md:gap-8 md:p-9">
      <div className="relative">
        <h2 className="text-[28px] font-extrabold leading-[1.05] tracking-[-0.04em] md:text-[38px]">Baru pertama ikut main?</h2>
        <p className="mt-2 max-w-md text-[16px] text-white/80">Lihat cara daftarnya dalam empat langkah singkat.</p>
        <button onClick={onOpen} className="mt-5 inline-flex items-center gap-3 rounded-full bg-white px-7 py-4 text-[16px] font-bold text-forest transition hover:bg-court-100 active:scale-[.98]"><Icon name="play" small />Lihat cara daftar</button>
      </div>
      <div aria-hidden="true" className="mt-7 flex w-full justify-between gap-1 rounded-[22px] bg-white px-3 py-3 md:mt-0 md:w-fit md:gap-3 md:px-6 md:py-5">
        {TEAM_ORDER.map((t, i) => <span key={t} className="cta-jersey" style={{ animationDelay: `${i * 160}ms` }}><JerseyIcon team={t} n={i + 1} className="h-14 w-auto md:h-28" /></span>)}
      </div>
    </section>
  )
}
