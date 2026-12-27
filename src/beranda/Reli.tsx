import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion } from '../lib/motion'
import type { Reli as Mesin } from './reli3d'

/** Panggung yang menempel: digulir, bola berpindah dari pemain ke pemain, lalu membuka jadi foto tim. */
export default function Reli({ judul, ajak, tim }: { judul: ReactNode; ajak: ReactNode; tim: ReactNode }) {
  const box = useRef<HTMLElement>(null), kanvas = useRef<HTMLCanvasElement>(null), foto = useRef<HTMLDivElement>(null)
  const [diam, setDiam] = useState(reducedMotion)
  const [siap, setSiap] = useState(false)

  useEffect(() => {
    if (diam) return
    const el = box.current!
    let batal = false, m: Mesin | undefined, tampak = true
    const ukur = () => {
      const atas = -el.getBoundingClientRect().top
      el.toggleAttribute('data-mulai', atas > 60)
      m?.ke(Math.max(0, Math.min(1, atas / (el.offsetHeight - innerHeight))) * 11.4)
    }
    ukur()
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; m?.jalan(tampak) })
    io.observe(el)
    addEventListener('scroll', ukur, { passive: true })
    import('./reli3d').then(x => batal ? undefined : x.buatReli(kanvas.current!, foto.current!, innerWidth / innerHeight < .85)).then(x => {
      if (!x) return
      if (batal) return x.buang()
      m = x; ukur(); m.jalan(tampak); setSiap(true)
    }).catch(() => { if (!batal) setDiam(true) }) // tanpa WebGL: foto biasa
    return () => { batal = true; io.disconnect(); removeEventListener('scroll', ukur); m?.buang() }
  }, [diam])

  return (
    <section ref={box} id="top" className={`reli ${diam ? 'diam' : ''} ${siap ? 'siap' : ''}`}>
      <div className="reli-layar">
        {!diam && <canvas ref={kanvas} aria-hidden="true" />}
        <div className="reli-muka">
          {judul}
          <img src="/media/reli/orang-smash.webp" alt="" />
        </div>
        <div className="reli-ajak">{ajak}</div>
        <p className="reli-gulir" aria-hidden="true">Scroll <span><svg viewBox="0 0 24 24"><path d="M12 4v15.5M5 12.5l7 7 7-7" /></svg></span></p>
        <div ref={foto} className="reli-tim">{tim}</div>
      </div>
      <span id="tentang" className="reli-jangkar" />
    </section>
  )
}
