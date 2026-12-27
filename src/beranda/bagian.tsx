import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CLUB_INFO } from '../components-v2/info'

/** Bagian kecil yang dipakai bersama di beranda: tombol pil, tautan, dan kontak. */

export function Tombol({ to, children, className = '' }: { to: string; children: ReactNode; className?: string }) {
  return <Link to={to} className={`a-tombol ${className}`}>{children}</Link>
}

export function Tautan({ href, children, onClick, className = '' }: { href: string; children: ReactNode; onClick?: () => void; className?: string }) {
  return <a href={href} onClick={onClick} className={`tautan ${className}`} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>
}

export function Kontak() {
  return (
    <div className="a-kontak">
      <Tautan href={CLUB_INFO.waLink}><b>Chat {CLUB_INFO.contactName}</b> {CLUB_INFO.contactPhone}</Tautan>
      <Tautan href={CLUB_INFO.instagram}><b>Instagram</b> {CLUB_INFO.instagramHandle}</Tautan>
    </div>
  )
}
