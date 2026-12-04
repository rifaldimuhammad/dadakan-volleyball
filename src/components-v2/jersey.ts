import type { Team } from '../lib/types'
/** Warna tim untuk aksen kecil, dan kartu jersey setelah berhasil daftar. */
export const JERSEY: Record<Team, { hex: string; on: string; short: string }> = {
  red: { hex: '#cc3f2e', on: '#ffffff', short: 'Merah' },
  blue: { hex: '#235fa8', on: '#ffffff', short: 'Biru' },
  yellow: { hex: '#f2b632', on: '#241a00', short: 'Kuning' },
  green: { hex: '#58a83a', on: '#0c1f06', short: 'Hijau' },
}
