import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from '../lib/motion'
import { Icon } from '../components-v2/brand'

/** Rekaman di lapangan. Yang tegak (hero-mobile, spike) memang direkam pas untuk layar HP. */
const REKAMAN = [
  { judul: 'Suasana', src: 'hero-mobile.mp4', cadangan: 'hero-mobile.webp', poster: 'hero-poster.jpg' },
  { judul: 'Rally', src: 'rally-1080.mp4', cadangan: 'rally-1080.webp', poster: 'rally-poster.jpg' },
  { judul: 'Spike', src: 'spike-1080.mp4', cadangan: 'spike-1080.webp', poster: 'spike-poster.jpg' },
]

/** HP yang menempel di layar. Digulir: video di dalamnya berganti. Hanya satu video berputar pada satu waktu. */
export default function LayarHP() {
  const box = useRef<HTMLElement>(null)
  const video = useRef<(HTMLVideoElement | null)[]>([])
  const [aktif, setAktif] = useState(0)
  const [tampak, setTampak] = useState(false)
  const [jeda, setJeda] = useState(reducedMotion)
  const [ditolak, setDitolak] = useState(false) // mis. iPhone Mode Daya Rendah

  useEffect(() => {
    const el = box.current!
    const ukur = () => {
      const r = el.getBoundingClientRect()
      setAktif(Math.max(0, Math.min(REKAMAN.length - 1, Math.floor(-r.top / (r.height - innerHeight) * REKAMAN.length))))
    }
    ukur()
    const io = new IntersectionObserver(([e]) => setTampak(e.isIntersecting), { rootMargin: '10%' })
    io.observe(el)
    addEventListener('scroll', ukur, { passive: true })
    return () => { io.disconnect(); removeEventListener('scroll', ukur) }
  }, [])

  useEffect(() => {
    video.current.forEach((v, i) => {
      if (!v) return
      if (i !== aktif || !tampak || jeda) return v.pause()
      v.muted = true
      v.play().catch((e: DOMException) => { if (e.name !== 'AbortError') setDitolak(true) })
    })
  }, [aktif, tampak, jeda])

  const ke = (i: number) => {
    const el = box.current!
    scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * ((i + .5) / REKAMAN.length) })
  }

  return (
    <section ref={box} className="hp" aria-label="Video di lapangan">
      <div className="hp-lengket">
        <h2>Seru-seruan bareng</h2>
        <img className="hp-orang" src="/media/reli/orang-passing.webp" width={729} height={467} alt="" loading="lazy" />
        <ol>
          {REKAMAN.map((r, i) => <li key={r.judul}><button onClick={() => ke(i)} aria-current={i === aktif}>{r.judul}</button></li>)}
        </ol>
        <div className="hp-badan">
          <div className="hp-layar">
            {REKAMAN.map((r, i) => (
              <div key={r.judul} className={i <= aktif ? 'buka-layar' : ''}>
                <video ref={v => { video.current[i] = v }} src={`/media/${r.src}`} poster={`/media/${r.poster}`} preload={tampak && i <= aktif + 1 ? 'auto' : 'none'} muted loop playsInline aria-label={r.judul} className="lp-video" />
                {ditolak && !jeda && i === aktif && <img src={`/media/${r.cadangan}`} alt="" />}
              </div>
            ))}
          </div>
          <button className="hp-putar" onClick={() => setJeda(j => !j)} aria-label={jeda ? 'Putar video' : 'Jeda video'}><Icon name={jeda ? 'play' : 'pause'} /></button>
        </div>
      </div>
    </section>
  )
}
