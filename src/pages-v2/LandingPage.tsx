import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { GalleryItem } from '../lib/types'
import { scheduleSlug } from '../lib/utils'
import { useUpcoming } from '../lib/schedules'
import SessionCard from '../components-v2/SessionCard'
import { ContactSection, PaySection } from '../components-v2/PayContact'
import HowTo from '../components-v2/HowTo'
import { Ball, Icon, Logo, NAV, type IconName } from '../components-v2/brand'
import { CLUB_INFO } from '../components-v2/info'
import { usePaymentInfo } from '../lib/payment'
import { reducedMotion, useReveal, useSmoothScroll } from '../lib/motion'

/** Halaman utama (/). Semua kode, video, dan font ada di repo ini. */

const BOOKING = '/jadwal'
const MEMBERS = 360 // jumlah member komunitas, ubah di sini
const TEAMS = 4
const WRAP = 'mx-auto w-full max-w-[1280px] px-5 md:px-10'
const H2 = 'text-[34px] font-bold leading-[1.08] tracking-[-0.04em] md:text-[50px]'
const PHOTO = (name: string) => `/media/photos/${name}.jpg`

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'ball', title: 'Pilih timmu', body: 'Ada tim Merah, Biru, Kuning, dan Hijau. Lihat isi tiap tim sebelum daftar.' },
  { icon: 'sprout', title: 'Pemula boleh ikut', body: 'Baru belajar? Tandai dirimu newbie waktu daftar.' },
  { icon: 'users', title: 'Pilih posisi', body: 'Daftar sebagai toser atau pemukul, jadi susunan tim lebih jelas.' },
  { icon: 'list', title: 'Ada waiting list', body: 'Slot penuh? Masuk daftar tunggu di tim yang kamu mau.' },
  { icon: 'bolt', title: 'Selalu terbaru', body: 'Daftar pemain dan sisa slot langsung berubah begitu ada yang daftar.' },
  { icon: 'card', title: 'Bayar pakai QRIS', body: 'Bayar lewat QRIS, lalu kirim buktinya ke admin.' },
]

const FAQ = [
  { q: 'Harus jago dulu?', a: 'Nggak. Pemula boleh ikut. Tandai dirimu newbie waktu daftar.' },
  { q: 'Cara daftarnya gimana?', a: 'Tekan Daftar Main, pilih jadwal, lalu pilih tim dan posisimu.' },
  { q: 'Perlu bawa apa?', a: 'Sepatu olahraga indoor, baju ganti, dan air minum.' },
  { q: 'Kalau batal ikut gimana?', a: 'Kabari admin lewat WhatsApp secepatnya, supaya slotmu bisa dipakai pemain lain.' },
]

export default function LandingPage() {
  const pay = usePaymentInfo()
  const { list: schedules, failed, fillOf, leftOf } = useUpcoming()
  const [gallery, setGallery] = useState<GalleryItem[]>([])
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useSmoothScroll(root)
  useReveal(root)
  // Datang dari menu halaman lain, mis. /#iuran
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    let alive = true
    supabase.from('gallery').select('*').order('sort_order').order('created_at').then(g => {
      if (alive && !g.error && g.data) setGallery((g.data as GalleryItem[]).filter(x => x.type === 'image'))
    })
    return () => { alive = false }
  }, [])

  const htmNumber = parseInt(pay.htm.replace(/\D/g, ''), 10)
  const maps = schedules?.find(s => s.maps_url)?.maps_url ?? 'https://maps.google.com/?q=Unggul+Sport+Center'
  const location = schedules?.[0]?.location ?? 'Unggul Sport Center'
  const photos = gallery.length >= 5
    ? gallery.slice(0, 5).map(g => ({ src: g.url, alt: g.caption ?? 'Kegiatan Dadakan Volleyball' }))
    : [6, 1, 2, 5, 3].map(i => ({ src: PHOTO(`gal-${i}`), alt: 'Kegiatan Dadakan Volleyball' }))

  return (
    <div ref={root} className="theme-dvt min-h-screen bg-white font-jakarta [word-spacing:.07em] text-ink antialiased">
      {/* NAV */}
      <header className={`lp-nav fixed inset-x-0 top-0 z-40 text-white transition-colors duration-300 ${scrolled || menu ? 'bg-forest/95 backdrop-blur' : ''}`}>
        <nav className={`${WRAP} flex h-[72px] items-center justify-between`}>
          <a href="#top" aria-label="DVT, ke atas"><Logo /></a>
          <div className="hidden gap-8 text-[15px] font-medium md:flex">
            {NAV.map(n => <a key={n.href} href={n.href} className="transition hover:underline">{n.label}</a>)}
          </div>
          <div className="flex items-center gap-2">
            <Cta>Daftar Main</Cta>
            <button onClick={() => setMenu(m => !m)} aria-label={menu ? 'Tutup menu' : 'Buka menu'} aria-expanded={menu}
              className="grid h-11 w-11 place-items-center rounded-full bg-white/15 md:hidden"><Icon name={menu ? 'x' : 'menu'} /></button>
          </div>
        </nav>
        {menu && (
          <div className={`${WRAP} pb-4 md:hidden`}>
            {NAV.map(n => <a key={n.href} href={n.href} onClick={() => setMenu(false)} className="block border-t border-white/15 py-3.5 font-medium">{n.label}</a>)}
          </div>
        )}
      </header>

      <main>
        {/* HERO */}
        <section id="top" className="relative flex min-h-[100svh] items-end overflow-hidden bg-forest text-white">
          <div data-parallax="0.25" className="absolute inset-0"><HeroVideo /></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/30" />
          <div className={`${WRAP} relative pb-10 pt-32 md:pb-14`}>
            <p data-reveal="up" style={{ '--d': `${450}ms` } as CSSProperties} className="font-medium text-white/85">Open Session Voli · {location}</p>
            <h1 data-reveal="words" style={{ '--d': `${550}ms` } as CSSProperties} className="mt-3 text-[46px] font-bold leading-[1] tracking-[-0.045em] md:text-[76px]"><Words text="Main Voli Dadakan" /></h1>
            <p data-reveal="up" style={{ '--d': `${850}ms` } as CSSProperties} className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/85">Pilih jadwal, masuk ke timmu, dan amankan slot sebelum penuh. Pemula sampai jago boleh ikut.</p>
            <div data-reveal="up" style={{ '--d': `${1000}ms` } as CSSProperties} className="mt-7"><Cta big>Daftar Main</Cta></div>
            <dl className="mt-9 flex gap-9 md:gap-14">
              {[[String(TEAMS), 'Tim per sesi'], [String(MEMBERS), 'Member'], [pay.htm, 'Iuran per main']].map(([v, l], i) => (
                <div key={l} data-reveal="up" style={{ '--d': `${1120 + i * 110}ms` } as CSSProperties} className="flex flex-col-reverse">
                  <dt className="mt-1 text-[13px] text-white/75">{l}</dt>
                  <dd className="text-[24px] font-bold tracking-[-0.03em] md:text-[30px]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* TENTANG */}
        <section id="tentang" className={`${WRAP} scroll-mt-20 py-20 md:py-28`}>
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
            <div data-reveal="wipe" className="aspect-[4/5] overflow-hidden rounded-[24px]">
              <img data-parallax="0.06" src={PHOTO('gal-2')} alt="Pemain Dadakan melompat di depan net" className="-mt-[8%] h-[116%] w-full object-cover" />
            </div>
            <div>
              <h2 data-reveal="words" className={H2}><Words text="Buat kamu yang pengin main beneran." /> <span className="text-[#858994]"><Words text="Bukan cuma wacana grup." from={6} /></span></h2>
              <p data-reveal="up" style={{ '--d': `${250}ms` } as CSSProperties} className="mt-6 text-[17px] leading-relaxed text-ink-soft">Dadakan Volleyball adalah komunitas voli yang rutin main di {location}. Jadwalnya jelas, timnya bisa kamu pilih, dan daftar pemainnya terbuka.</p>
              <div data-reveal="up" style={{ '--d': `${350}ms` } as CSSProperties} className="mt-10 grid grid-cols-3 gap-4 border-t border-black/10 pt-8">
                <Stat to={MEMBERS} label="Member" />
                <Stat to={TEAMS} label="Tim per sesi" />
                <Stat to={Number.isFinite(htmNumber) ? htmNumber : 19000} prefix="Rp" label="Iuran per main" />
              </div>
            </div>
          </div>
          <div className="mt-16 grid gap-4 md:grid-cols-[2fr_1fr]">
            <ClipVideo src="/media/rally-1080.mp4" poster="/media/rally-poster.jpg" label="Rally" delay={0} />
            <ClipVideo src="/media/spike-1080.mp4" poster="/media/spike-poster.jpg" label="Spike" delay={160} />
          </div>
        </section>

        {/* JADWAL */}
        <section id="jadwal" className="scroll-mt-16 bg-canvas py-20 md:py-28">
          <div className={WRAP}><Head eyebrow="Jadwal terdekat" title="Pilih sesi mainmu" sub="Jadwal dan sisa slot di bawah ini langsung dari sistem pendaftaran." /></div>
          <div className="mx-auto mt-12 max-w-[1440px]">
            {failed && <Notice>Jadwal gagal dimuat. <Link to={BOOKING} className="font-semibold underline">Buka halaman jadwal</Link></Notice>}
            {!failed && !schedules && <div className={`${WRAP} grid gap-4 md:grid-cols-3`}>{[0, 1, 2].map(i => <div key={i} className="h-[420px] animate-pulse rounded-[20px] bg-black/10" />)}</div>}
            {schedules?.length === 0 && <Notice>Belum ada jadwal baru. Pantau <a href={CLUB_INFO.instagram} target="_blank" rel="noreferrer" className="font-semibold underline">Instagram kami</a>.</Notice>}
            {schedules && schedules.length > 0 && (
              <Slider>
                {schedules.map((s, i) => (
                  <div key={s.id} data-reveal="left" style={{ '--d': `${Math.min(i, 3) * 120}ms` } as CSSProperties} className="flex w-[84vw] max-w-[420px] shrink-0 snap-center">
                    <SessionCard s={s} to={`/jadwal/${scheduleSlug(s, schedules)}`} fill={fillOf(s.id)} left={leftOf(s)} price={pay.htm} className="w-full" />
                  </div>
                ))}
              </Slider>
            )}
          </div>
          <div data-reveal="up" className="mt-8 text-center"><Cta dark>Lihat semua jadwal</Cta></div>
        </section>

        {/* KEUNGGULAN */}
        <section className={`${WRAP} py-20 md:py-28`}>
          <Head eyebrow="Kenapa Dadakan" title="Main jadi lebih gampang" />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div key={f.title} data-reveal="pop" style={{ '--d': `${(i % 3) * 110}ms` } as CSSProperties} className={`rounded-[28px] p-7 md:p-8 ${i === 0 ? 'bg-forest text-white sm:col-span-2 lg:row-span-1' : i === FEATURES.length - 1 ? 'bg-canvas sm:col-span-2 lg:col-span-3' : 'bg-canvas'}`}>
                <span className={`grid h-12 w-12 place-items-center rounded-full ${i === 0 ? 'bg-white text-forest' : 'bg-grass text-white'}`}><Icon name={f.icon} /></span>
                <h3 className={`mt-6 font-extrabold tracking-[-0.03em] ${i === 0 ? 'text-[28px] md:text-[34px]' : 'text-[20px]'}`}>{f.title}</h3>
                <p className={`mt-2 leading-relaxed ${i === 0 ? 'max-w-md text-white/80' : 'text-ink-soft'}`}>{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* IURAN */}
        <section id="iuran" className="scroll-mt-16 bg-canvas py-20 md:py-28">
          <div className={WRAP}>
            <Head eyebrow="Iuran" title="Bayar tiap main aja" sub="Nggak ada membership. Cukup bayar saat kamu ikut main." />
            <div data-reveal="up" className="mt-12"><HowTo /></div>
            <div data-reveal="up" className="mt-5"><PaySection /></div>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="overflow-hidden bg-forest py-7 text-white" aria-hidden="true">
          <div className="flex w-max animate-marquee whitespace-nowrap text-[30px] font-bold tracking-[-0.03em] md:text-[44px]">
            {[0, 1].map(k => (
              <span key={k} className="flex">
                {[0, 1, 2].flatMap(() => ['dadakan volleyball team', 'seru-seruan bareng']).map((t, n) => (
                  <span key={n} className="flex items-center gap-6 pr-6">{t}<Ball className="h-9 w-9" /></span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* GALERI */}
        <section id="galeri" className={`${WRAP} scroll-mt-16 py-20 md:py-28`}>
          <Head eyebrow="Galeri" title="Suasana di lapangan" />
          <div className="mt-12 grid auto-rows-[170px] grid-cols-2 gap-4 md:auto-rows-[260px] md:grid-cols-4">
            {photos.map((p, i) => <img key={p.src} data-reveal="pop" style={{ '--d': `${i * 90}ms` } as CSSProperties} src={p.src} alt={p.alt} loading="lazy" className={`h-full w-full rounded-[20px] object-cover ${i === 0 ? 'col-span-2 row-span-2' : ''}`} />)}
          </div>
          <p className="mt-8 text-center"><a href={CLUB_INFO.docsLink} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">Lihat foto dan video lengkap</a></p>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${WRAP} max-w-[860px] scroll-mt-16 pb-20 md:pb-28`}>
          <Head eyebrow="FAQ" title="Yang sering ditanya" />
          <div className="mt-10 space-y-3">
            {FAQ.map((f, i) => (
              <details key={f.q} data-reveal="up" style={{ '--d': `${i * 90}ms` } as CSSProperties} className="group rounded-[20px] bg-canvas px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}<span className="transition group-open:rotate-45"><Icon name="plus" /></span>
                </summary>
                <p className="pb-6 leading-relaxed text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        <div className="bg-canvas py-16 md:py-24"><div className={WRAP} data-reveal="up"><ContactSection /></div></div>
      </main>

      {/* FOOTER */}
      <footer className="overflow-hidden bg-forest text-white">
        <div className={`${WRAP} pt-16`}>
          <div className="flex flex-col gap-10 md:flex-row md:justify-between">
            <div className="max-w-sm">
              <Logo />
              <p className="mt-4 text-white/75">Komunitas voli dadakan yang rutin main. Pemula sampai jago boleh ikut.</p>
              <div className="mt-6"><Cta>Daftar Main</Cta></div>
            </div>
            <ul className="space-y-3 text-white/85">
              <li><a href={CLUB_INFO.waLink} target="_blank" rel="noreferrer" className="hover:underline">WhatsApp {CLUB_INFO.contactName}: {CLUB_INFO.contactPhone}</a></li>
              <li><a href={CLUB_INFO.instagram} target="_blank" rel="noreferrer" className="hover:underline">Instagram {CLUB_INFO.instagramHandle}</a></li>
              <li><a href={maps} target="_blank" rel="noreferrer" className="hover:underline">{location}</a></li>
            </ul>
          </div>
          <p className="mt-14 border-t border-white/15 pt-6 text-[13px] text-white/60">© {new Date().getFullYear()} Dadakan Volleyball</p>
          <div data-reveal="wipe" className="mt-8 flex items-center gap-[3vw] text-leaf" aria-hidden="true">
            <Ball className="h-[18vw] w-[18vw] max-h-[230px] max-w-[230px]" />
            <span className="text-[25vw] font-extrabold leading-[.85] tracking-[-0.06em] min-[1280px]:text-[320px]">DVT</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

/* ---------- bagian kecil ---------- */

function Cta({ children, big, dark }: { children: ReactNode; big?: boolean; dark?: boolean }) {
  return (
    <Link to={BOOKING} className={`inline-block rounded-full font-semibold transition ${big ? 'px-7 py-4' : 'px-5 py-3 text-[14px]'} ${dark ? 'bg-grass text-white hover:bg-forest' : 'bg-white text-forest hover:bg-court-100'}`}>{children}</Link>
  )
}

/** Judul yang muncul kata per kata dari bawah (dipakai di dalam data-reveal="words"). */
function Words({ text, from = 0 }: { text: string; from?: number }) {
  return <>{text.split(' ').map((w, i) => (
    <Fragment key={i}>{i > 0 && ' '}<span className="lp-word"><span style={{ '--i': from + i } as CSSProperties}>{w}</span></span></Fragment>
  ))}</>
}

function Head({ title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 data-reveal="words" className={H2}><Words text={title} /></h2>
      {sub && <p data-reveal="up" style={{ '--d': `${200}ms` } as CSSProperties} className="mt-4 text-[17px] leading-relaxed text-ink-soft">{sub}</p>}
    </div>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="mx-5 rounded-[20px] bg-white p-10 text-center text-ink-soft">{children}</p>
}

/** Putar video tanpa suara. Kalau ditolak (misalnya iPhone Mode Daya Rendah), panggil onBlocked. */
function playMuted(v: HTMLVideoElement, onBlocked: () => void) {
  v.muted = true
  v.play().catch((e: DOMException) => { if (e.name !== 'AbortError') onBlocked() })
}

function HeroVideo() {
  // HP memakai potongan tegak dari sumber 1080p supaya tetap tajam dan ringan.
  const [src] = useState(() => window.matchMedia('(max-width: 767px)').matches ? '/media/hero-mobile.mp4' : '/media/hero-1080.mp4')
  const [blocked, setBlocked] = useState(false)
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current && !reducedMotion()) playMuted(ref.current, () => setBlocked(true))
  }, [])
  return (
    <>
      <video ref={ref} src={src} poster="/media/hero-poster.jpg" muted loop playsInline aria-hidden="true" className="lp-video lp-hero-media absolute inset-0 h-full w-full object-cover" />
      {blocked && <img src="/media/hero-mobile.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />}
    </>
  )
}

/** Video yang baru dimuat dan diputar saat terlihat di layar. */
function ClipVideo({ src, poster, label, delay }: { src: string; poster: string; label: string; delay: number }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v || reducedMotion()) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) playMuted(v, () => setBlocked(true))
      else v.pause()
    }, { threshold: 0.25 })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  return (
    <div data-reveal="wipe" style={{ '--d': `${delay}ms` } as CSSProperties} className="relative h-[280px] w-full overflow-hidden rounded-[24px] bg-forest md:h-[520px]">
      <video ref={ref} src={src} poster={poster} preload="none" muted loop playsInline aria-label={label} className="lp-video h-full w-full object-cover" />
      {blocked && <img src={src.replace('.mp4', '.webp')} alt="" className="absolute inset-0 h-full w-full object-cover" />}
    </div>
  )
}

/** Angka yang menghitung naik sekali saat terlihat. */
function Stat({ to, label, prefix = '' }: { to: number; label: string; prefix?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reducedMotion()) { setN(to); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - start) / 1400))
        setN(Math.round(to * (1 - (1 - p) ** 3)))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to])
  return (
    <div>
      <p ref={ref} className="text-[22px] font-bold tabular-nums tracking-[-0.04em] md:text-[34px]">
        <span aria-hidden="true">{prefix}{n.toLocaleString('id-ID')}</span>
        <span className="sr-only">{prefix}{to.toLocaleString('id-ID')}</span>
      </p>
      <p className="mt-1 text-[13px] text-ink-soft">{label}</p>
    </div>
  )
}

function Slider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const go = (dir: number) => {
    const el = ref.current
    if (!el) return
    const step = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 400) + 16
    el.scrollBy({ left: dir * step, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  return (
    <div>
      <div ref={ref} tabIndex={0} aria-label="Daftar jadwal, geser ke samping"
        className="flex snap-x gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:px-10 [&::-webkit-scrollbar]:hidden">{children}</div>
      <div className="mt-5 flex justify-center gap-3">
        <button onClick={() => go(-1)} aria-label="Jadwal sebelumnya" className="grid h-12 w-12 place-items-center rounded-full bg-white transition hover:bg-court-100"><Icon name="left" /></button>
        <button onClick={() => go(1)} aria-label="Jadwal berikutnya" className="grid h-12 w-12 place-items-center rounded-full bg-white transition hover:bg-court-100"><Icon name="right" /></button>
      </div>
    </div>
  )
}
