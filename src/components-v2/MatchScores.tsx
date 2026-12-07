import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Schedule, Team } from '../lib/types'
import { clock, matchups, sessionStart } from '../lib/rotation'
import { TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from './jersey'
import JerseyIcon from './JerseyIcon'

export interface MatchScore { schedule_id: string; match_no: number; team_a: Team; team_b: Team; played_on: string; score_a: number; score_b: number }

interface Row { team: Team; main: number; menang: number; seri: number; kalah: number; poin: number; lawan: number }

/** Klasemen: urut menang, lalu selisih poin, lalu poin dicetak. */
export function standings(scores: MatchScore[]): Row[] {
  const t = Object.fromEntries(TEAM_ORDER.map(team => [team, { team, main: 0, menang: 0, seri: 0, kalah: 0, poin: 0, lawan: 0 }])) as Record<Team, Row>
  for (const s of scores) {
    const a = t[s.team_a], b = t[s.team_b]
    a.main++; b.main++
    a.poin += s.score_a; a.lawan += s.score_b; b.poin += s.score_b; b.lawan += s.score_a
    if (s.score_a > s.score_b) { a.menang++; b.kalah++ } else if (s.score_b > s.score_a) { b.menang++; a.kalah++ } else { a.seri++; b.seri++ }
  }
  return Object.values(t).sort((x, y) => y.menang - x.menang || (y.poin - y.lawan) - (x.poin - x.lawan) || y.poin - x.poin)
}

/** Sudah lewat waktu tertentu? Dicek ulang tiap 30 detik. */
function useReached(at: Date) {
  const [ok, setOk] = useState(() => Date.now() >= at.getTime())
  useEffect(() => {
    if (ok) return
    const id = setInterval(() => { if (Date.now() >= at.getTime()) setOk(true) }, 30_000)
    return () => clearInterval(id)
  }, [ok, at])
  return ok
}

function useScores(scheduleId?: string) {
  const [list, setList] = useState<MatchScore[] | null>(null)
  useEffect(() => {
    let live = true
    const load = async () => {
      const q = supabase.from('match_scores').select('*').order('match_no')
      const { data, error } = await (scheduleId ? q.eq('schedule_id', scheduleId) : q)
      if (error) console.error(error)
      if (live) setList((data as MatchScore[]) ?? [])
    }
    load()
    const ch = supabase.channel(`skor-${scheduleId ?? 'semua'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_scores' }, load)
      .subscribe()
    return () => { live = false; supabase.removeChannel(ch) }
  }, [scheduleId])
  return list
}

function Team({ team }: { team: Team }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <JerseyIcon team={team} className="h-8 w-auto shrink-0" />
      <b className="text-[14px] font-extrabold leading-none tracking-[-0.02em]">{JERSEY[team].short}</b>
    </span>
  )
}

const num = 'w-14 rounded-xl border border-black/10 bg-canvas py-2 text-center text-[18px] font-extrabold tabular-nums outline-none focus:border-ink'

/** Hasil pertandingan satu sesi. Muncul saat jam main dimulai. Admin bisa mengisi skor. */
export function SessionScores({ schedule, admin = false }: { schedule: Schedule; admin?: boolean }) {
  const start = useMemo(() => sessionStart(schedule), [schedule])
  const started = useReached(start)
  const games = useMemo(() => matchups(schedule), [schedule])
  const saved = useScores(started ? schedule.id : undefined)
  const [draft, setDraft] = useState<Record<number, [string, string]>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')

  if (!started || !saved) return null
  const mine = saved.filter(s => s.schedule_id === schedule.id)
  const byNo = new Map(mine.map(s => [s.match_no, s]))
  if (!admin && mine.length === 0) return null
  const leader = mine.length ? standings(mine)[0] : null

  const value = (i: number, side: 0 | 1) => draft[i]?.[side] ?? (byNo.has(i) ? String(side ? byNo.get(i)!.score_b : byNo.get(i)!.score_a) : '')
  const edit = (i: number, side: 0 | 1, v: string) => setDraft(d => {
    const cur: [string, string] = [value(i, 0), value(i, 1)]
    cur[side] = v.replace(/\D/g, '').slice(0, 3)
    return { ...d, [i]: cur }
  })
  async function save(i: number) {
    const [a, b] = [value(i, 0), value(i, 1)]
    setErr('')
    if ((a === '') !== (b === '')) return setErr('Isi skor kedua tim, atau kosongkan keduanya untuk menghapus.')
    setBusy(i)
    const g = games[i]
    const { error } = a === ''
      ? await supabase.from('match_scores').delete().eq('schedule_id', schedule.id).eq('match_no', i)
      : await supabase.from('match_scores').upsert({ schedule_id: schedule.id, match_no: i, team_a: g.a, team_b: g.b, played_on: schedule.date, score_a: Number(a), score_b: Number(b), updated_at: new Date().toISOString() })
    setBusy(null)
    if (error) { console.error(error); return setErr('Skor gagal disimpan. Coba lagi.') }
    setDraft(d => { const n = { ...d }; delete n[i]; return n })
  }

  return (
    <section id="hasil" className="v2-card overflow-hidden">
      <div className="flex items-baseline justify-between gap-3 px-5 pt-5">
        <h2 className="text-[22px] font-extrabold tracking-[-0.04em] text-ink">Hasil pertandingan</h2>
        {leader && leader.menang > 0 && <span className="text-[13px] font-bold text-ink-soft">Unggul: {JERSEY[leader.team].short}</span>}
      </div>
      {admin && <p className="px-5 pt-1 text-[13px] text-ink-muted">Isi skor saat waktu habis, lalu Simpan. Kosongkan keduanya untuk menghapus.</p>}
      <ol className="divide-y divide-black/[.06] px-5 py-2">
        {games.map((g, i) => {
          const s = byNo.get(i)
          if (!admin && !s) return null
          const dirty = draft[i] !== undefined
          return (
            <li key={i} className="py-3">
              <span className="text-[12px] font-bold tabular-nums text-ink-muted">{clock(g.start)}</span>
              <div className="mt-1 flex items-center gap-3">
                <Team team={g.a} />
                {admin ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <input aria-label={`Skor ${JERSEY[g.a].short}`} inputMode="numeric" className={num} value={value(i, 0)} onChange={e => edit(i, 0, e.target.value)} />
                    <span className="text-ink-muted">–</span>
                    <input aria-label={`Skor ${JERSEY[g.b].short}`} inputMode="numeric" className={num} value={value(i, 1)} onChange={e => edit(i, 1, e.target.value)} />
                  </span>
                ) : (
                  <b className="shrink-0 text-[24px] font-extrabold tabular-nums tracking-[-0.03em]">
                    <span className={s!.score_a < s!.score_b ? 'text-ink-muted' : ''}>{s!.score_a}</span>
                    <span className="px-1.5 text-ink-muted">–</span>
                    <span className={s!.score_b < s!.score_a ? 'text-ink-muted' : ''}>{s!.score_b}</span>
                  </b>
                )}
                <Team team={g.b} />
              </div>
              {admin && dirty && (
                <button onClick={() => save(i)} disabled={busy === i} className="v2-btn v2-btn-sm mt-2 w-full">{busy === i ? 'Menyimpan...' : 'Simpan'}</button>
              )}
            </li>
          )
        })}
      </ol>
      {err && <p className="mx-5 mb-4 rounded-xl bg-rose-50 px-3 py-2 text-[13px] font-medium text-rose-700">{err}</p>}
    </section>
  )
}

/** Klasemen tim dari semua skor yang tersimpan. Tidak tampil kalau belum ada skor. */
export function Leaderboard() {
  const all = useScores()
  const [month, setMonth] = useState(true)
  if (!all || all.length === 0) return null
  const ym = new Date().toLocaleDateString('sv-SE').slice(0, 7)
  const thisMonth = all.filter(s => s.played_on.startsWith(ym))
  const list = month ? thisMonth : all
  const rows = standings(list)
  const tab = (on: boolean) => `rounded-full px-4 py-2 text-[13px] font-bold transition ${on ? 'bg-grass text-white' : 'text-ink-soft hover:bg-court-50'}`

  return (
    <section className="v2-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <h2 className="text-[26px] font-bold tracking-[-0.04em] text-ink">Leaderboard</h2>
        <div role="tablist" className="flex rounded-full bg-canvas p-1">
          <button role="tab" aria-selected={month} onClick={() => setMonth(true)} className={tab(month)}>Bulan ini</button>
          <button role="tab" aria-selected={!month} onClick={() => setMonth(false)} className={tab(!month)}>Semua</button>
        </div>
      </div>
      {list.length === 0
        ? <p className="px-5 py-8 text-center text-ink-soft">Belum ada pertandingan bulan ini.</p>
        : (
          <ol className="px-3 py-3">
            {rows.map((r, i) => {
              const diff = r.poin - r.lawan
              const top = i === 0 && r.menang > 0
              return (
                <li key={r.team} className={`flex items-center gap-3 rounded-[18px] px-3 py-3 ${top ? 'bg-forest text-white' : ''}`}>
                  <b className="w-6 text-center text-[20px] font-extrabold tabular-nums">{i + 1}</b>
                  <JerseyIcon team={r.team} className="h-9 w-auto shrink-0" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[17px] font-extrabold tracking-[-0.02em]">{JERSEY[r.team].short}</b>
                    <span className={`text-[13px] tabular-nums ${top ? 'text-white/80' : 'text-ink-muted'}`}>{r.main} main{r.seri ? `, ${r.seri} seri` : ''}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    <b className="block text-[20px] font-extrabold leading-tight">{r.menang}–{r.kalah}</b>
                    <span className={`text-[12px] ${top ? 'text-white/80' : 'text-ink-muted'}`}>{diff > 0 ? '+' : ''}{diff} poin</span>
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      <p className="px-5 pb-4 text-[12px] text-ink-muted">Urutan: jumlah menang, lalu selisih poin.</p>
    </section>
  )
}
