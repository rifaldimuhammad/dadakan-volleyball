import type { Player, Schedule, Team } from './types'

/** Aturan main: tiap ronde 30 menit dibagi 5 giliran @ 6 menit, tidak tergantung poin atau set.
 *  Tiap giliran 6 orang main. Dengan 10 pemain: tiap orang main 3 giliran, istirahat 2. */
export const ROUND_MINUTES = 30
export const SHIFTS = 5
export const SHIFT_MINUTES = ROUND_MINUTES / SHIFTS
const COURT = 6
// Urutan tetap. Sesi lebih pendek memakai ronde-ronde pertama.
const PAIRS: [Team, Team][] = [['red', 'blue'], ['blue', 'yellow'], ['yellow', 'green'], ['green', 'red'], ['red', 'yellow'], ['blue', 'green']]

export interface Swap { out: Player; in: Player }
export interface Side { team: Team; shifts: { court: Player[]; swaps: Swap[] }[] }
export interface Round { start: number; sides: [Side, Side] }

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`

/** Siapa yang istirahat di giliran ke-`turn`: jendela yang terus bergeser, jadi adil. */
function resting(order: Player[], turn: number): Set<Player> {
  const bench = Math.max(0, order.length - COURT)
  return new Set(Array.from({ length: bench }, (_, i) => order[(COURT + turn * bench + i) % order.length]))
}
/** Jumlah giliran tanpa toser di lapangan, untuk mengatur jarak antar toser. */
function gaps(order: Player[]): number {
  let n = 0
  for (let k = 0; k < order.length; k++) {
    const off = resting(order, k)
    if (!order.some(p => p.position === 'setter' && !off.has(p))) n++
  }
  return n
}
function orderOf(team: Team, players: Player[]): Player[] {
  const mine = players.filter(p => p.team === team && p.roster !== 'waiting')
  let best = [...mine.filter(p => p.roster === 'core'), ...mine.filter(p => p.roster === 'reserve')]
  // Kalau ada beberapa toser, jangan sampai istirahat bersamaan.
  if (best.filter(p => p.position === 'setter').length < 2) return best
  for (let a = 0; a < best.length && gaps(best) > 0; a++) {
    if (best[a].position !== 'setter') continue
    for (let b = 0; b < best.length; b++) {
      const t = [...best];
      [t[a], t[b]] = [t[b], t[a]]
      if (gaps(t) < gaps(best)) { best = t; break }
    }
  }
  return best
}
function sideOf(team: Team, order: Player[], nth: number): Side {
  const shifts: Side['shifts'] = []
  for (let k = 0; k < SHIFTS; k++) {
    const off = resting(order, nth * SHIFTS + k)
    const on = order.filter(p => !off.has(p))
    if (k === 0) { shifts.push({ court: on, swaps: [] }); continue }
    const prev = shifts[k - 1].court
    const fresh = on.filter(p => !prev.includes(p))
    const swaps: Swap[] = []
    // Pemain baru menempati posisi yang keluar, sisanya tetap di tempat.
    const court = prev.map(p => {
      if (on.includes(p)) return p
      const inn = fresh.shift()!
      swaps.push({ out: p, in: inn })
      return inn
    })
    shifts.push({ court, swaps })
  }
  return { team, shifts }
}

/** Urutan pertandingan satu sesi: jam mulai dan dua tim yang bertemu. */
export function matchups(schedule: Pick<Schedule, "start_time" | "end_time">): { start: number; a: Team; b: Team }[] {
  const from = mins(schedule.start_time)
  let length = mins(schedule.end_time) - from
  if (length <= 0) length += 24 * 60
  return Array.from({ length: Math.max(1, Math.floor(length / ROUND_MINUTES)) }, (_, i) => {
    const [a, b] = PAIRS[i % PAIRS.length]
    return { start: from + i * ROUND_MINUTES, a, b }
  })
}

/** Waktu mulai sesi, menurut jam perangkat. */
export function sessionStart(schedule: Pick<Schedule, "date" | "start_time">): Date {
  return new Date(`${schedule.date}T${schedule.start_time.slice(0, 5)}:00`)
}

export function buildRounds(schedule: Schedule, players: Player[]): Round[] {
  const nth: Record<Team, number> = { red: 0, blue: 0, yellow: 0, green: 0 }
  const order = { red: orderOf('red', players), blue: orderOf('blue', players), yellow: orderOf('yellow', players), green: orderOf('green', players) }
  return matchups(schedule).map(({ start, a, b }) => {
    return { start, sides: [sideOf(a, order[a], nth[a]++), sideOf(b, order[b], nth[b]++)] as [Side, Side] }
  })
}
