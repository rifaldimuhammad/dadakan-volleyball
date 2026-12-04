import '@fontsource-variable/plus-jakarta-sans'

/** Logo, ikon, dan menu yang dipakai bersama halaman publik. */

export const NAV = [
  { href: '#tentang', label: 'Tentang' },
  { href: '#jadwal', label: 'Jadwal' },
  { href: '#iuran', label: 'Iuran' },
  { href: '#galeri', label: 'Galeri' },
  { href: '#faq', label: 'FAQ' },
]

export function Ball({ className = 'h-8 w-8', size }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 12c-1-4 .2-7.300 2.500-9.700M12 12c3.900-1.100 7.200-.2 9.600 2.200M12 12c-2.900 2.900-6.200 3.800-9.500 2.900M8.300 2.700C6.700 6 7 9.400 9 12.500M21.900 10.800c-2.600-1.700-5.600-2.200-8.800-1.200M6.200 20.200c3.600-.7 6.400-2.600 8.100-5.700" />
    </svg>
  )
}

export function Logo({ dark }: { dark?: boolean }) {
  return <span className={`flex items-center gap-2 text-[22px] font-extrabold tracking-[-0.04em] ${dark ? 'text-forest' : 'text-white'}`}><Ball className={`h-8 w-8 ${dark ? 'text-grass' : 'text-leaf'}`} />DVT</span>
}

const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  x: 'M6 6l12 12M18 6L6 18',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  sprout: 'M12 21v-9M12 12C12 7 8 5 4 5c0 5 3 7 8 7zM12 14c0-4 3-6 8-6 0 5-3 7-8 6z',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M18 15c2.500.6 4 2.600 4 6',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  bolt: 'M13 2L5 14h6l-1 8 8-12h-6z',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 7v5l3 2',
  pin: 'M12 22s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12zM12 12.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  chat: 'M21 12a8 8 0 01-8 8H4l2-3a8 8 0 1115-5z',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  check: 'M5 12l5 5 9-10',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
} as const
export type IconName = keyof typeof ICONS | 'ball'

export function Icon({ name, small }: { name: IconName; small?: boolean }) {
  if (name === 'ball') return <Ball className={small ? 'h-4 w-4' : 'h-6 w-6'} />
  return <svg viewBox="0 0 24 24" className={`shrink-0 ${small ? 'h-4 w-4' : 'h-6 w-6'}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
}
