import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion } from '../lib/motion'

type Foto = { src: string; alt: string }
type Titik = [x: number, y: number]

/** Letak di garis pada ketinggian y. Tiap ruas berbentuk S dan selalu turun, jadi satu y hanya punya satu x. */
function diGaris(p: Titik[], y: number) {
  let i = 0; while (i < p.length - 2 && y >= p[i + 1][1]) i++
  const [x0, y0] = p[i], [x1, y1] = p[i + 1], s = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))
  let a = 0, b = 1
  for (let n = 0; n < 14; n++) { const t = (a + b) / 2; if (1.5 * t - 1.5 * t * t + t ** 3 < s) a = t; else b = t }
  const t = (a + b) / 2
  return x0 + (x1 - x0) * (3 * t * t - 2 * t ** 3)
}

/** Galeri sebagai cerita: foto disambung garis, bola voli menggelinding di garis itu mengikuti gulir. */
export default function Cerita({ foto, tautan }: { foto: Foto[]; tautan: ReactNode }) {
  const isi = useRef<HTMLDivElement>(null), titikI = useRef<HTMLSpanElement>(null), lewat = useRef<SVGSVGElement>(null)
  const bola = useRef<HTMLSpanElement>(null), kulit = useRef<HTMLImageElement>(null)
  const [diam] = useState(reducedMotion)
  const [garis, setGaris] = useState('')
  const kunci = foto.map(f => f.src).join()

  useEffect(() => {
    const el = isi.current!, i = titikI.current!, bingkai = [...el.querySelectorAll('figure')]
    let p: Titik[] = [], ambang: number[] = [], kecil = 1, r = 0
    const jalan = () => {
      if (!p.length) return
      const awal = p[0][1], y = diam ? awal : Math.min(p[p.length - 1][1], Math.max(awal, innerHeight * .58 - el.getBoundingClientRect().top))
      const x = diGaris(p, y), besar = kecil + (1 - kecil) * Math.min(1, (y - awal) / (p[1][1] - awal + r))
      bola.current!.style.transform = `translate(${(x - r).toFixed(1)}px,${(y - r).toFixed(1)}px) scale(${besar.toFixed(3)})`
      kulit.current!.style.transform = `rotate(${((x - p[0][0] + (y - awal) * .45) / r).toFixed(3)}rad)`
      lewat.current!.style.clipPath = diam ? 'none' : `inset(0 -20px ${(el.offsetHeight - y).toFixed(1)}px -20px)`
      bingkai.forEach((f, n) => f.classList.toggle('tiba', diam || y >= ambang[n]))
    }
    const ukur = () => {
      const huruf = parseFloat(getComputedStyle(i).fontSize), hp = innerWidth < 768, judul = i.parentElement!
      r = bola.current!.offsetWidth / 2; kecil = huruf * .23 / (r * 2)
      const xi = i.offsetLeft + (i.offsetWidth + huruf * .045) / 2, alas = i.offsetTop + huruf * 1.03
      p = [[xi, alas - huruf * .69], [xi, alas], [xi, judul.offsetTop + judul.offsetHeight]]
      ambang = bingkai.map((f, n) => {
        const { offsetTop: atas, offsetHeight: t, offsetLeft: kiri, offsetWidth: l } = f
        if (n === bingkai.length - 1) { p.push([kiri + l / 2, atas - r]); return atas - r * 2 }
        // Garis menyinggung sisi dalam foto. Di HP fotonya lebar, jadi garis menyusuri sisinya dulu baru menyeberang di celah.
        const kanan = n % 2 === 0, x = kanan ? kiri : kiri + l, luar = x + (kanan ? -r : r)
        if (hp) p.push([luar, atas], [x, atas + t / 2], [luar, atas + t]); else p.push([x, atas + t / 2])
        return atas + t * (hp ? 0 : .2)
      })
      setGaris(p.slice(1).map(([x, y], n, a) => { if (!n) return `M${x} ${y}`; const [x0, y0] = a[n - 1], m = (y0 + y) / 2; return `C${x0} ${m} ${x} ${m} ${x} ${y}` }).join(''))
      jalan()
    }
    const ro = new ResizeObserver(ukur); ro.observe(el)
    document.fonts.ready.then(ukur)
    if (!diam) addEventListener('scroll', jalan, { passive: true })
    return () => { ro.disconnect(); removeEventListener('scroll', jalan) }
  }, [diam, kunci])

  return (
    <section id="galeri" className="cerita">
      <div className="bw">
        <div ref={isi} className={`cerita-isi ${garis ? 'siap' : ''}`}>
          {/* Titik huruf i diganti bola. */}
          <h2 aria-label="Suasana di lapangan">Suasana d<span ref={titikI}>ı</span> lapangan</h2>
          <svg aria-hidden="true"><path d={garis} /></svg>
          <svg ref={lewat} aria-hidden="true" className="lewat"><path d={garis} /></svg>
          {foto.map(f => (
            <figure key={f.src}>
              <img src={f.src} alt={f.alt} loading="lazy" decoding="async" />
              <img src={f.src} alt="" loading="lazy" decoding="async" className="warna" />
              <i aria-hidden="true" />
            </figure>
          ))}
          <span ref={bola} className="cerita-bola" aria-hidden="true"><img ref={kulit} src="/media/reli/bola.webp" alt="" /></span>
        </div>
        <p className="cerita-tautan">{tautan}</p>
      </div>
    </section>
  )
}
