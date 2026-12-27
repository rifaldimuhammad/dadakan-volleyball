import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion } from '../lib/motion'

type Foto = { src: string; alt: string }
type Titik = [x: number, y: number]
/** Satu lengkung: titik awal, dua gagang, titik akhir. */
type Lengkung = [Titik, Titik, Titik, Titik]
/** Jalur dari satu perhentian ke perhentian berikutnya, sudah dicacah: [x, y, panjang sejauh ini]. */
type Ruas = [x: number, y: number, jauh: number][]

/** Dua lengkung bulat yang bertemu sedikit miring di tengah, jadi beloknya mengalir tanpa undakan. */
function belok([x0, y0]: Titik, [x1, y1]: Titik, tengah = (y0 + y1) / 2, tegak = .62, miring = .13): Lengkung[] {
  const xt = (x0 + x1) / 2, atas = tengah - y0, bawah = y1 - tengah, m = Math.min(atas, bawah) * miring
  return [
    [[x0, y0], [x0, y0 + atas * tegak], [(x0 + xt) / 2, tengah - m], [xt, tengah]],
    [[xt, tengah], [(x1 + xt) / 2, tengah + m], [x1, y1 - bawah * tegak], [x1, y1]],
  ]
}

function cacah(ls: Lengkung[]): Ruas {
  const r: Ruas = [[...ls[0][0], 0]]
  for (const l of ls) for (let n = 1; n <= 32; n++) {
    const t = n / 32, u = 1 - t, [x, y] = [0, 1].map(i => u ** 3 * l[0][i] + 3 * u * u * t * l[1][i] + 3 * u * t * t * l[2][i] + t ** 3 * l[3][i])
    const [xa, ya, j] = r[r.length - 1]
    r.push([x, y, j + Math.hypot(x - xa, y - ya)])
  }
  return r
}

/** Letak bola saat gulir sampai di ketinggian y. Lajunya rata sepanjang garis, jadi tidak meloncat di bagian yang mendatar. */
function diGaris(ruas: Ruas[], y: number) {
  const r = ruas.find(r => y <= r[r.length - 1][1]) ?? ruas[ruas.length - 1], akhir = r[r.length - 1]
  const j = Math.min(1, Math.max(0, (y - r[0][1]) / (akhir[1] - r[0][1]))) * akhir[2]
  const n = Math.max(1, r.findIndex(q => q[2] >= j)), [xa, ya, ja] = r[n - 1], [xb, yb, jb] = r[n], f = (j - ja) / (jb - ja || 1)
  return { x: xa + (xb - xa) * f, y: ya + (yb - ya) * f, arah: Math.sign(akhir[0] - r[0][0]) }
}

/** Galeri sebagai cerita: foto disambung garis, bola voli menggelinding di garis itu mengikuti gulir dan memunculkan fotonya. */
export default function Cerita({ foto, tautan }: { foto: Foto[]; tautan: ReactNode }) {
  const isi = useRef<HTMLDivElement>(null), titikI = useRef<HTMLSpanElement>(null), lewat = useRef<SVGSVGElement>(null)
  const bola = useRef<HTMLSpanElement>(null), pantul = useRef<HTMLSpanElement>(null), kulit = useRef<HTMLImageElement>(null)
  const [diam] = useState(reducedMotion)
  const [garis, setGaris] = useState('')
  const kunci = foto.map(f => f.src).join()

  useEffect(() => {
    const el = isi.current!, i = titikI.current!, bingkai = [...el.querySelectorAll('figure')]
    let ruas: Ruas[] = [], ambang: number[] = [], kecil = 1, r = 0
    const jalan = () => {
      if (!ruas.length) return
      const [xa, awal] = ruas[0][0], ujung = ruas[ruas.length - 1], akhir = ujung[ujung.length - 1][1]
      const garisMata = diam ? awal : Math.min(akhir, Math.max(awal, innerHeight * .58 - el.getBoundingClientRect().top))
      const { x, y, arah } = diGaris(ruas, garisMata), besar = kecil + (1 - kecil) * Math.min(1, (y - awal) / (ruas[0][ruas[0].length - 1][1] - awal + r))
      bola.current!.style.transform = `translate(${(x - r).toFixed(1)}px,${(y - r).toFixed(1)}px) scale(${besar.toFixed(3)})`
      kulit.current!.style.transform = `rotate(${((x - xa + (y - awal) * .45) / r).toFixed(3)}rad)`
      // Yang sudah dilewati: semua di atas bola, ditambah sisi asal bola pada ketinggian yang sama.
      const asal = arah < 0 ? 'calc(100% + 20px)' : '-20px', depan = arah < 0 ? '-20px' : 'calc(100% + 20px)', a = `${(y - r * .6).toFixed(1)}px`, b = `${(y + r * .6).toFixed(1)}px`, t = `${x.toFixed(1)}px`
      lewat.current!.style.clipPath = diam ? 'none' : `polygon(${asal} -20px, ${depan} -20px, ${depan} ${a}, ${t} ${a}, ${t} ${b}, ${asal} ${b})`
      bingkai.forEach((f, n) => {
        const tiba = diam || garisMata >= ambang[n]
        if (tiba === f.classList.contains('tiba')) return
        f.classList.toggle('tiba', tiba)
        // Bola ikut penyok: ke samping saat menyentuh sisi foto, ke bawah saat mendarat.
        if (tiba && !diam) pantul.current!.animate({ transform: n === bingkai.length - 1
          ? ['none', 'scale(1.16, .74)', 'scale(.94, 1.1)', 'none']
          : ['none', 'scale(.72, 1.14)', 'scale(1.14, .92)', 'none'] }, { duration: 440, easing: 'ease-out' })
      })
    }
    const ukur = () => {
      const huruf = parseFloat(getComputedStyle(i).fontSize), hp = innerWidth < 768, judul = i.parentElement!
      r = bola.current!.offsetWidth / 2; kecil = huruf * .23 / (r * 2)
      const xi = i.offsetLeft + (i.offsetWidth + huruf * .045) / 2, alas = i.offsetTop + huruf * 1.03, kaki = judul.offsetTop + judul.offsetHeight
      const lurus = (y0: number, y1: number): Lengkung => [[xi, y0], [xi, y0], [xi, y1], [xi, y1]]
      const gambar: Lengkung[][] = [[lurus(alas, kaki)]]
      let dari: Titik = [xi, kaki], bawah = kaki
      ambang = bingkai.map((f, n) => {
        const { offsetTop: atas, offsetHeight: t, offsetLeft: kiri, offsetWidth: l } = f, kanan = n % 2 === 0
        // Garis menyentuh sisi dalam foto. Di HP fotonya lebar, jadi garis mengitarinya dari luar dan menyeberang di celah.
        const tamat = n === bingkai.length - 1, ke: Titik = tamat ? [kiri + l / 2, atas - r] : [kanan ? kiri - (hp ? r + 4 : 0) : kiri + l + (hp ? r + 4 : 0), atas + t / 2]
        // Ruas yang hampir lurus ke bawah cukup satu lengkung panjang.
        const turun = ke[1] - dari[1], landai = (a: number, b: number): Lengkung[] => [[dari, [dari[0], dari[1] + turun * a], [ke[0], ke[1] - turun * b], ke]]
        gambar.push(hp ? (tamat ? landai(.92, .2) : belok(dari, ke, (bawah + atas) / 2, .84, .09)) : Math.abs(ke[0] - dari[0]) < turun * .62 ? landai(.6, .6) : belok(dari, ke))
        dari = ke; bawah = atas + t
        return ke[1] - (tamat ? 1 : r * .5)
      })
      ruas = [cacah([lurus(alas - huruf * .69, alas)]), ...gambar.map(cacah)]
      const titik = (p: Titik) => p.map(v => v.toFixed(1)).join(' ')
      setGaris(`M${titik(gambar[0][0][0])}` + gambar.flat().map(([, a, b, c]) => `C${titik(a)} ${titik(b)} ${titik(c)}`).join(''))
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
          {foto.map((f, n) => (
            <figure key={n}>
              <div className="foto">
                <img src={f.src} alt={f.alt} loading="lazy" decoding="async" />
              </div>
              <i aria-hidden="true" />
            </figure>
          ))}
          <span ref={bola} className="cerita-bola" aria-hidden="true"><span ref={pantul}><img ref={kulit} src="/media/reli/bola.webp" alt="" /></span></span>
        </div>
        <p className="cerita-tautan">{tautan}</p>
      </div>
    </section>
  )
}
