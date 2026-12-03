import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Schedule, Team } from './types'
import { capacityOf, todayLocal } from './utils'

export const TEAM_ORDER: Team[] = ['red', 'blue', 'yellow', 'green']
export type Fill = Record<Team, number>
const EMPTY: Fill = { red: 0, blue: 0, yellow: 0, green: 0 }

/** Jadwal aktif mulai hari ini + jumlah pemain per tim (tanpa waiting list). */
export function useUpcoming() {
  const [list, setList] = useState<Schedule[] | null>(null)
  const [fills, setFills] = useState<Record<string, Fill>>({})
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    async function load() {
      const s = await supabase.from('schedules').select('*').eq('status', 'active').gte('date', todayLocal()).order('date').order('start_time')
      if (!alive) return
      if (s.error) { console.error(s.error); return setFailed(true) }
      const rows = s.data as Schedule[]
      const p = rows.length
        ? await supabase.from('players').select('schedule_id, roster, team').in('schedule_id', rows.map(x => x.id))
        : { data: [], error: null }
      if (!alive) return
      if (p.error) { console.error(p.error); return setFailed(true) }
      const f: Record<string, Fill> = {}
      for (const r of (p.data ?? []) as { schedule_id: string; roster?: string; team: Team }[]) {
        if (r.roster === 'waiting') continue
        f[r.schedule_id] ??= { ...EMPTY }
        f[r.schedule_id][r.team]++
      }
      setFills(f)
      setList(rows)
    }
    load()
    return () => { alive = false }
  }, [])
  const fillOf = (id: string) => fills[id] ?? EMPTY
  const leftOf = (s: Schedule) => {
    const max = capacityOf(s).maxTeam
    return TEAM_ORDER.reduce((sum, t) => sum + Math.max(0, max - fillOf(s.id)[t]), 0)
  }
  return { list, failed, fillOf, leftOf }
}

/** "Hari ini", "Besok", atau "3 hari lagi". */
export function daysUntil(date: string): string {
  const n = Math.round((new Date(date + 'T00:00:00').getTime() - new Date(todayLocal() + 'T00:00:00').getTime()) / 86400000)
  return n <= 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`
}

export const JOINED_KEY = 'dvt_sudah_daftar'
export const getFlag = (k: string) => { try { return localStorage.getItem(k) === '1' } catch { return false } }
export const setFlag = (k: string) => { try { localStorage.setItem(k, '1') } catch { /* abaikan */ } }
