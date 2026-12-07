import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon, Logo, NAV } from './brand'
import { useAccount } from '../lib/account'
import Avatar from './Avatar'

/** Menu halaman publik (jadwal dan detail jadwal), isinya sama dengan landing page. */
export default function PublicHeader() {
  const [menu, setMenu] = useState(false)
  const { ready, profile } = useAccount()
  const { pathname } = useLocation()
  const me = ready && pathname !== '/masuk' && (profile
    ? <Link to="/profil" aria-label="Profil kamu" className="flex items-center gap-2 rounded-full bg-canvas p-1 pr-1 md:pr-4"><Avatar url={profile.avatar_url} name={profile.name} className="h-9 w-9 text-[14px]" /><span className="hidden max-w-[120px] truncate text-[14px] font-bold md:block">{profile.name}</span></Link>
    : <Link to={`/masuk?next=${encodeURIComponent(pathname)}`} className="rounded-full bg-forest px-4 py-2.5 text-[14px] font-bold text-white">Masuk</Link>)
  const to = (h: string) => (h === '#jadwal' ? '/jadwal' : `/${h}`)
  return (
    <header className="sticky top-0 z-30 border-b border-black/[.07] bg-white/95 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link to="/" aria-label="DVT, halaman utama"><Logo dark /></Link>
        <div className="hidden gap-7 text-[15px] font-medium md:flex">
          {NAV.map(n => <Link key={n.href} to={to(n.href)} className={`transition hover:text-court-600 ${n.href === '#jadwal' ? 'font-bold' : ''}`}>{n.label}</Link>)}
        </div>
        <div className="flex items-center gap-2">
        {me}
        <button onClick={() => setMenu(m => !m)} aria-label={menu ? 'Tutup menu' : 'Buka menu'} aria-expanded={menu} className="grid h-11 w-11 place-items-center rounded-full bg-canvas md:hidden"><Icon name={menu ? 'x' : 'menu'} /></button>
        </div>
      </nav>
      {menu && <div className="px-4 pb-3 md:hidden">{NAV.map(n => <Link key={n.href} to={to(n.href)} onClick={() => setMenu(false)} className="block border-t border-black/[.07] py-3.5 font-medium">{n.label}</Link>)}</div>}
    </header>
  )
}
