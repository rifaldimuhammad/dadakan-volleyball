export type Team = 'red' | 'blue' | 'yellow' | 'green'
export interface Schedule { id: string; date: string; start_time: string; end_time: string; location: string; status: 'active' | 'inactive'; maps_url?: string | null; core_size?: number | null; max_per_team?: number | null; max_waiting?: number | null; dp_amount?: number | null; dp_deadline?: string | null; require_login?: boolean }
export type Position = 'setter' | 'spiker'
export type Roster = 'core' | 'reserve' | 'waiting'
/** Status pembayaran DP pemain. */
export type DpStatus = 'unpaid' | 'paid' | 'paid_full' | 'cancelled' | 'expired'
/** Cara bayar, diisi admin. null = belum dicatat. */
export type PaymentMethod = 'qris' | 'cash'
export interface Player { id: string; schedule_id: string; team: Team; name: string; phone: string | null; paid: boolean; position: Position; is_newbie: boolean; roster: Roster; dp_status: DpStatus; dp_confirmed_at?: string | null; payment_method?: PaymentMethod | null; created_at: string; profile_id?: string | null; added_by?: string | null }
/** Satu baris audit log (tabel player_events). */
export interface PlayerEvent { id: string; player_id: string | null; schedule_id: string | null; player_name: string | null; kind: string; detail: string | null; actor: string; created_at: string }
/** Metadata tampilan tiap status DP. */
export const DP_STATUS: Record<DpStatus, { label: string; short: string; emoji: string; chip: string; dot: string }> = {
  unpaid:    { label: 'Belum DP',  short: 'Belum DP',  emoji: '🔴', chip: 'bg-red-50 text-red-700 ring-red-500/20',          dot: 'bg-red-500' },
  paid:      { label: 'Sudah DP',  short: 'Sudah DP',  emoji: '🟢', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-500/20', dot: 'bg-emerald-500' },
  paid_full: { label: 'Lunas',     short: 'Lunas',     emoji: '✅', chip: 'bg-blue-50 text-blue-700 ring-blue-500/20',       dot: 'bg-blue-600' },
  cancelled: { label: 'Batal',     short: 'Batal',     emoji: '⚫', chip: 'bg-slate-100 text-slate-600 ring-slate-400/20',     dot: 'bg-slate-400' },
  expired:   { label: 'Expired',   short: 'Expired',   emoji: '⏰', chip: 'bg-amber-50 text-amber-700 ring-amber-500/20',       dot: 'bg-amber-500' },
}
export const POSITIONS: { key: Position; label: string; short: string; emoji: string }[] = [
  { key: 'spiker', label: 'Pemukul', short: 'Pemukul', emoji: '💥' },
  { key: 'setter', label: 'Toser / Setter', short: 'Toser', emoji: '🙌' },
]
export interface GalleryItem { id: string; type: 'image' | 'video'; url: string; caption: string | null; sort_order: number; created_at: string }
export const MAX_PER_TEAM = 6
// Default kapasitas — dipakai saat jadwal belum punya nilai (data lama).
export const DEFAULT_CORE = 6        // pemain inti
export const DEFAULT_MAX_TEAM = 9    // maks total per tim (inti + cadangan)
export const DEFAULT_MAX_WAITING = 5 // maks waiting list per tim
export const TEAMS: { key: Team; label: string; emoji: string; border: string; bg: string; btn: string }[] = [
  { key: 'red', label: 'Tim Merah', emoji: '🔴', border: 'border-red-500', bg: 'bg-red-50', btn: 'bg-red-600' },
  { key: 'blue', label: 'Tim Biru', emoji: '🔵', border: 'border-blue-500', bg: 'bg-blue-50', btn: 'bg-blue-600' },
  { key: 'yellow', label: 'Tim Kuning', emoji: '🟡', border: 'border-yellow-400', bg: 'bg-yellow-50', btn: 'bg-yellow-500' },
  { key: 'green', label: 'Tim Hijau', emoji: '🟢', border: 'border-green-500', bg: 'bg-green-50', btn: 'bg-green-600' },
]
