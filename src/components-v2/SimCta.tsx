import { Link } from 'react-router-dom'
import { TEAM_ORDER } from '../lib/schedules'
import JerseyIcon from './JerseyIcon'
import { Icon } from './brand'

/** Ajakan melihat simulasi. Di halaman detail menggulir, di halaman lain berpindah. */
export default function SimCta({ to }: { to?: string }) {
  const cls = 'group flex w-full items-center gap-3 rounded-[28px] bg-grass p-3.5 sm:gap-4 sm:p-4 text-left text-white transition hover:bg-black md:p-5'
  const inner = (
    <>
      <span aria-hidden="true" className="flex shrink-0 -space-x-3 rounded-[18px] bg-white px-3 py-2 sm:-space-x-4 md:-space-x-3">{TEAM_ORDER.map((t, i) => <span key={t} className="cta-jersey" style={{ animationDelay: `${i * 160}ms` }}><JerseyIcon team={t} className="h-8 w-auto md:h-12" /></span>)}</span>
      <span className="min-w-0 flex-1"><b className="block text-[16px] font-extrabold leading-tight sm:text-[17px] tracking-[-0.02em] md:text-[21px]">Lihat simulasi 3D</b><span className="text-[14px] leading-snug text-white/80">Cek kapan kamu main dan istirahat</span></span>
      <span className="grid hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-white min-[400px]:grid text-forest transition group-hover:translate-x-1"><Icon name="play" small /></span>
    </>
  )
  if (to) return <Link to={to} className={cls}>{inner}</Link>
  return <button className={cls} onClick={() => document.getElementById('simulasi')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{inner}</button>
}
