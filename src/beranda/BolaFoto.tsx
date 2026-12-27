import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion } from '../lib/motion'
import type { BolaFoto as Mesin } from './bolaFoto3d'

type Foto = { src: string; alt: string }
const PANJANG = 8.7 // sama dengan AKHIR di bolaFoto3d.ts

/** Galeri: bola voli berkulit foto. Digulir, tiap pukulan mengelupas satu foto sampai dinding penuh. foto = null selama daftarnya belum datang. */
export default function BolaFoto({ judul, foto, cadangan, tautan }: { judul: ReactNode; foto: Foto[] | null; cadangan: string[]; tautan: ReactNode }) {
  const box = useRef<HTMLElement>(null), kanvas = useRef<HTMLCanvasElement>(null)
  const [diam, setDiam] = useState(reducedMotion)
  const [siap, setSiap] = useState(false)
  const [usai, setUsai] = useState(false)
  const isi = foto ?? []
  const kunci = isi.map(f => f.src).join()

  useEffect(() => {
    if (diam || !kunci) return
    const el = box.current!
    let batal = false, mulai = false, m: Mesin | undefined, tampak = false
    const ukur = () => {
      const u = Math.max(0, Math.min(1, -el.getBoundingClientRect().top / (el.offsetHeight - innerHeight))) * PANJANG
      m?.ke(u); setUsai(u > PANJANG - .75)
    }
    const lepas = () => m?.tunjuk(9, 9)
    const tunjuk = (e: PointerEvent) => m?.tunjuk(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)
    // Dimuat beberapa layar sebelum galeri tiba, jadi tidak ikut memberatkan pembukaan halaman.
    const dekat = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || mulai) return
      mulai = true
      import('./bolaFoto3d').then(x => batal ? undefined : x.buatBolaFoto(kanvas.current!, kunci.split(','), cadangan)).then(x => {
        if (!x) return
        if (batal) return x.buang()
        m = x; ukur(); m.jalan(tampak); setSiap(true)
      }).catch(() => { if (!batal) setDiam(true) }) // tanpa WebGL: foto biasa
    }, { rootMargin: '300% 0px' })
    const layar = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; m?.jalan(tampak) })
    dekat.observe(el); layar.observe(el)
    addEventListener('scroll', ukur, { passive: true }); el.addEventListener('pointermove', tunjuk); el.addEventListener('pointerdown', tunjuk); el.addEventListener('pointerleave', lepas)
    return () => { batal = true; setSiap(false); dekat.disconnect(); layar.disconnect(); removeEventListener('scroll', ukur); el.removeEventListener('pointermove', tunjuk); el.removeEventListener('pointerdown', tunjuk); el.removeEventListener('pointerleave', lepas); m?.buang() }
  }, [diam, kunci])

  // Tautan di ujung galeri tetap bisa dicapai dengan Tab: halaman ikut ke sana.
  const keUjung = () => { const el = box.current!; if (!diam && !usai) scrollTo({ top: el.offsetTop + el.offsetHeight - innerHeight }) }

  return (
    <section ref={box} id="galeri" className={`bf ${diam ? 'diam' : ''} ${siap ? 'siap' : ''} ${usai ? 'usai' : ''}`} aria-label="Galeri foto">
      <div className="bf-layar">
        {judul}
        {diam
          ? <div className="bf-foto">{isi.map(f => <img key={f.src} src={f.src} alt={f.alt} loading="lazy" />)}</div>
          : <><canvas key={kunci} ref={kanvas} aria-hidden="true" /><ul className="sr-only">{isi.map(f => <li key={f.src}>Foto: {f.alt}</li>)}</ul></>}
        <p className="bf-tautan" onFocus={keUjung}>{tautan}</p>
      </div>
    </section>
  )
}
