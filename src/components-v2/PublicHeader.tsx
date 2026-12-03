import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, Logo, NAV } from './brand'

/** Menu halaman publik (jadwal dan detail jadwal), isinya sama dengan landing page. */
export default function PublicHeader() {
  const [menu, setMenu] = useState(false)
  const to = (h: string) => (h === '#jadwal' ? '/jadwal' : `/${h}`)
  return (
    <header className="sticky top-0 z-30 border-b border-black/[.07] bg-white/95 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link to="/" aria-label="DVT, halaman utama"><Logo dark /></Link>
        <div className="hidden gap-7 text-[15px] font-medium md:flex">
          {NAV.map(n => <Link key={n.href} to={to(n.href)} className={`transition hover:text-court-600 ${n.href === '#jadwal' ? 'font-bold' : ''}`}>{n.label}</Link>)}
        </div>
        <button onClick={() => setMenu(m => !m)} aria-label={menu ? 'Tutup menu' : 'Buka menu'} aria-expanded={menu} className="grid h-11 w-11 place-items-center rounded-full bg-canvas md:hidden"><Icon name={menu ? 'x' : 'menu'} /></button>
      </nav>
      {menu && <div className="px-4 pb-3 md:hidden">{NAV.map(n => <Link key={n.href} to={to(n.href)} onClick={() => setMenu(false)} className="block border-t border-black/[.07] py-3.5 font-medium">{n.label}</Link>)}</div>}
    </header>
  )
}
