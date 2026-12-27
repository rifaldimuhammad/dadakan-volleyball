import { useEffect, useState } from 'react'
import { Icon, Logo, NAV } from '../components-v2/brand'
import { Tautan, Tombol } from './bagian'

/** Menu beranda: tembus di atas reli, lalu berlatar hitam begitu halaman digulir. */
export default function Kepala() {
  const [menu, setMenu] = useState(false)
  const [lepas, setLepas] = useState(false)
  useEffect(() => {
    const f = () => setLepas(scrollY > 40)
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  return (
    <header className={`kepala ${lepas || menu ? 'lepas' : ''}`}>
      <div>
        <a href="#top" aria-label="DVT, ke atas" className="flex min-h-[44px] items-center"><Logo /></a>
        <nav aria-label="Menu utama" className="ml-auto hidden gap-7 md:flex">{NAV.map(n => <Tautan key={n.href} href={n.href}>{n.label}</Tautan>)}</nav>
        <span className="ml-auto md:ml-0"><Tombol to="/jadwal" className="putih kecil">Daftar Main</Tombol></span>
        <button onClick={() => setMenu(m => !m)} aria-label={menu ? 'Tutup menu' : 'Buka menu'} aria-expanded={menu} className="a-buka"><Icon name={menu ? 'x' : 'menu'} /></button>
      </div>
      {menu && <nav aria-label="Menu" className="a-menu">{NAV.map(n => <Tautan key={n.href} href={n.href} onClick={() => setMenu(false)}>{n.label}</Tautan>)}</nav>}
    </header>
  )
}
