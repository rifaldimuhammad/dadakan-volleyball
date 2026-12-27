import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { supabase } from '../lib/supabase'
import type { GalleryItem } from '../lib/types'
import { useUpcoming } from '../lib/schedules'
import { usePaymentInfo } from '../lib/payment'
import { useSmoothScroll } from '../lib/motion'
import { Icon } from '../components-v2/brand'
import { CLUB_INFO } from '../components-v2/info'
import Kepala from '../beranda/Kepala'
import Reli from '../beranda/Reli'
import DaftarSesi from '../beranda/DaftarSesi'
import LayarHP from '../beranda/LayarHP'
import BolaFoto from '../beranda/BolaFoto'
import Qris from '../beranda/Qris'
import { Kontak, Tautan, Tombol } from '../beranda/bagian'
import '../beranda/beranda.css'

/** Halaman utama (/): reli voli 3D dari foto pemain asli, lalu jadwal, video, bola foto, dan iuran. Isinya di src/beranda. */

gsap.registerPlugin(ScrollTrigger)

const BOOKING = '/jadwal'
const FOTO = [2, 6, 1, 3, 4, 5].map(i => `/media/photos/gal-${i}.jpg`)

const FAQ = [
  { q: 'Harus jago dulu?', a: 'Nggak. Pemula boleh ikut. Tandai dirimu newbie waktu daftar.' },
  { q: 'Cara daftarnya gimana?', a: 'Tekan Daftar Main, pilih jadwal, lalu pilih tim dan posisimu.' },
  { q: 'Perlu bawa apa?', a: 'Sepatu olahraga indoor, baju ganti, dan air minum.' },
  { q: 'Kalau batal ikut gimana?', a: 'Kabari admin lewat WhatsApp secepatnya, supaya slotmu bisa dipakai pemain lain.' },
]

export default function LandingPage() {
  const root = useRef<HTMLDivElement>(null)
  const pay = usePaymentInfo()
  const { list, failed, fillOf, leftOf } = useUpcoming()
  const [gallery, setGallery] = useState<GalleryItem[] | null>(null)
  useSmoothScroll(root)

  // Datang dari menu halaman lain, mis. /#iuran
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [])
  useEffect(() => {
    let alive = true
    supabase.from('gallery').select('*').order('sort_order').order('created_at').then(g => {
      if (alive) setGallery(((g.data ?? []) as GalleryItem[]).filter(x => x.type === 'image'))
    })
    return () => { alive = false }
  }, [])

  const photos = !gallery ? null : gallery.length >= 6
    ? gallery.slice(0, 6).map(g => ({ src: g.url, alt: g.caption ?? 'Kegiatan Dadakan Volleyball' }))
    : FOTO.map(src => ({ src, alt: 'Kegiatan Dadakan Volleyball' }))

  useLayoutEffect(() => {
    const mm = gsap.matchMedia(root)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('.hp-badan', { rotationY: -24, rotationX: 7, rotationZ: 3 }, { rotationY: 20, rotationX: -3, rotationZ: -2, ease: 'none', scrollTrigger: { trigger: '.hp', start: 'top 60%', end: 'bottom bottom', scrub: .6 } })
      gsap.fromTo('.a-iuran .orang', { xPercent: -22 }, { xPercent: 8, ease: 'none', scrollTrigger: { trigger: '.a-iuran', scrub: .6 } })
      gsap.fromTo('.a-kaki .orang', { yPercent: 34, rotation: -5 }, { yPercent: 0, rotation: 3, ease: 'none', scrollTrigger: { trigger: '.a-kaki', start: 'top bottom', end: 'bottom bottom', scrub: .6 } })
    })
    return () => mm.revert()
  }, [])
  // Tinggi halaman berubah setelah jadwal datang.
  useEffect(() => { const t = setTimeout(() => ScrollTrigger.refresh(), 400); return () => clearTimeout(t) }, [list])

  const maps = list?.find(s => s.maps_url)?.maps_url ?? 'https://maps.google.com/?q=Unggul+Sport+Center'
  const location = list?.[0]?.location ?? 'Unggul Sport Center'

  return (
    <div ref={root} className="beranda theme-dvt antialiased">
      <Kepala />
      <main>
        <Reli
          judul={<h1><span>Dadakan</span> <span>Volleyball</span> <span>team</span></h1>}
          ajak={<Tombol to={BOOKING} className="putih">Daftar Main</Tombol>}
          tim={<>
            <picture><source media="(max-aspect-ratio: 85/100)" srcSet="/media/photos/gal-3.jpg" /><img className="tim-latar" src="/media/photos/gal-6.jpg" alt="Pemain Dadakan Volleyball berfoto bersama di lapangan" /></picture>
            <p className="tim-nama" aria-hidden="true"><span>Dadakan</span> <span>Volleyball</span> <span>team</span></p>
            <picture><source media="(max-aspect-ratio: 85/100)" srcSet="/media/reli/tim-tegak.webp" /><img className="tim-depan" src="/media/reli/tim-lebar.webp" alt="" /></picture>
          </>}
        />

        <section id="jadwal" className="a-jadwal"><div className="bw">
          <h2>Pilih sesi mainmu</h2>
          {failed ? <p className="a-kabar">Jadwal gagal dimuat. <Link className="tautan sebaris tetap" to={BOOKING}>Buka halaman jadwal</Link></p>
            : !list ? <div className="space-y-4" aria-busy="true" aria-label="Memuat jadwal">{[0, 1, 2].map(i => <div key={i} className="a-rangka" />)}</div>
            : !list.length ? <p className="a-kabar">Belum ada jadwal baru. Pantau <Tautan className="sebaris tetap" href={CLUB_INFO.instagram}>Instagram kami</Tautan>.</p>
            : <DaftarSesi shown={list} list={list} fillOf={fillOf} leftOf={leftOf} price={pay.htm} />}
          <div className="mt-8"><Tombol to={BOOKING}>Lihat semua jadwal</Tombol></div>
        </div></section>

        <LayarHP />

        <BolaFoto
          judul={<h2><span>Suasana</span> <span>di</span> <span>lapangan</span></h2>}
          foto={photos} cadangan={FOTO}
          tautan={<Tautan href={CLUB_INFO.docsLink} className="tetap">Lihat foto dan video lengkap</Tautan>}
        />

        <section id="iuran" className="a-iuran">
          <div className="bw">
            <img className="orang" src="/media/reli/orang-set.webp" width={287} height={786} alt="" loading="lazy" />
            <div>
              <h2>Bayar tiap main aja</h2>
              <p className="a-harga">{pay.htm}</p>
              <p>{pay.note}</p>
            </div>
            <Qris />
          </div>
        </section>

        <section id="faq" className="a-faq bw">
          <h2>Yang sering ditanya</h2>
          <div>{FAQ.map(f => <details key={f.q}><summary>{f.q}<Icon name="plus" /></summary><p>{f.a}</p></details>)}</div>
        </section>
      </main>
      <footer className="a-kaki">
        <div className="bw">
          <img className="orang" src="/media/reli/orang-smash.webp" width={334} height={839} alt="" loading="lazy" />
          <h2>Bingung? Tanya aja.</h2>
          <Kontak />
          <p className="a-hak">© {new Date().getFullYear()} Dadakan Volleyball · <Tautan className="sebaris" href={maps}>{location}</Tautan></p>
        </div>
      </footer>
    </div>
  )
}
