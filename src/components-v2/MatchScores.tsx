import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Schedule, Team } from '../lib/types'
import { clock, matchups, sessionStart } from '../lib/rotation'
import { TEAM_ORDER } from '../lib/schedules'
import { JERSEY } from './jersey'
import JerseyIcon from './JerseyIcon'

/** Skor satu pertandingan 30 menit: jumlah poin semua set (biasanya 1–2 set). */
export interface MatchScore { schedule_id: string; match_no: number; team_a: Team; team_b: Team; played_on: string; score_a: number; score_b: number }

interface Row { team: Team; main: number; menang: number; poin: number }

/** Skor bisa pecahan; tampil dengan koma (12,5). */
export const fmtSkor = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2, useGrouping: false })
/** Teks input ("12,5") -> angka; NaN kalau tidak valid. */
const parseSkor = (v: string) => (/^\d{1,3}(,\d{0,2})?$/.test(v) ? Number(v.replace(',', '.')) : NaN)

/** Leaderboard satu sesi: urut total poin, lalu jumlah menang. */
export function standings(scores: MatchScore[]): Row[] {
  const t = Object.fromEntries(TEAM_ORDER.map(team => [team, { team, main: 0, menang: 0, poin: 0 }])) as Record<Team, Row>
  for (const s of scores) {
    const a = t[s.team_a], b = t[s.team_b]
    a.main++; b.main++
    a.poin += Number(s.score_a); b.poin += Number(s.score_b)
    if (Number(s.score_a) > Number(s.score_b)) a.menang++
    else if (Number(s.score_b) > Number(s.score_a)) b.menang++
  }
  return Object.values(t).sort((x, y) => y.poin - x.poin || y.menang - x.menang)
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

function useScores(scheduleId: string | null) {
  const [list, setList] = useState<MatchScore[] | null>(null)
  useEffect(() => {
    if (!scheduleId) return
    let live = true
    const load = async () => {
      const { data, error } = await supabase.from('match_scores').select('*').eq('schedule_id', scheduleId).order('match_no')
      if (error) console.error(error)
      if (live) setList((data as MatchScore[]) ?? [])
    }
    load()
    const ch = supabase.channel(`skor-${scheduleId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_scores', filter: `schedule_id=eq.${scheduleId}` }, load)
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

function Board({ scores }: { scores: MatchScore[] }) {
  const rows = standings(scores)
  const top = rows[0].poin
  return (
    <ol className="space-y-1.5 px-3 pb-2 pt-3">
      {rows.map((r, i) => {
        const lead = i === 0 && r.poin > 0 && r.poin > rows[1].poin
        return (
          <li key={r.team} className={`flex items-center gap-3 rounded-[18px] px-3 py-2.5 ${lead ? 'bg-forest text-white' : 'bg-canvas'}`}>
            <b className="w-5 text-center text-[18px] font-extrabold tabular-nums">{i + 1}</b>
            <JerseyIcon team={r.team} className="h-9 w-auto shrink-0" />
            <span className="min-w-0 flex-1">
              <b className="block text-[17px] font-extrabold leading-tight tracking-[-0.02em]">{JERSEY[r.team].short}</b>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-black/10">
                <span className="block h-full rounded-full" style={{ width: `${top ? (r.poin / top) * 100 : 0}%`, background: JERSEY[r.team].hex }} />
              </span>
            </span>
            <span className="text-right tabular-nums">
              <b className="block text-[22px] font-extrabold leading-none">{fmtSkor(r.poin)}</b>
              <span className={`text-[12px] ${lead ? 'text-white/80' : 'text-ink-muted'}`}>poin, {r.menang} menang</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

const num = 'w-16 rounded-xl border border-black/10 bg-canvas py-2 text-center text-[18px] font-extrabold tabular-nums outline-none focus:border-ink'

/** Leaderboard dan hasil pertandingan satu sesi. Muncul saat jam main dimulai. Admin mengisi skor di sini. */
export function SessionScores({ schedule, admin = false }: { schedule: Schedule; admin?: boolean }) {
  const start = useMemo(() => sessionStart(schedule), [schedule])
  const started = useReached(start)
  const games = useMemo(() => matchups(schedule), [schedule])
  const saved = useScores(started ? schedule.id : null)
  const [draft, setDraft] = useState<Record<number, [string, string]>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')

  if (!started || !saved) return null
  const mine = saved.filter(s => s.schedule_id === schedule.id)
  const byNo = new Map(mine.map(s => [s.match_no, s]))
  if (!admin && mine.length === 0) return null

  const value = (i: number, side: 0 | 1) => draft[i]?.[side] ?? (byNo.has(i) ? fmtSkor(side ? byNo.get(i)!.score_b : byNo.get(i)!.score_a) : '')
  const edit = (i: number, side: 0 | 1, v: string) => setDraft(d => {
    const cur: [string, string] = [value(i, 0), value(i, 1)]
    // Boleh koma (titik dianggap koma): maks 3 angka depan, 2 di belakang koma.
    const [int, ...rest] = v.replace(/\./g, ',').replace(/[^\d,]/g, '').split(',')
    cur[side] = int.slice(0, 3) + (rest.length ? ',' + rest.join('').slice(0, 2) : '')
    return { ...d, [i]: cur }
  })
  async function save(i: number) {
    const [a, b] = [value(i, 0), value(i, 1)]
    setErr('')
    if ((a === '') !== (b === '')) return setErr('Isi skor kedua tim, atau kosongkan keduanya untuk menghapus.')
    if (a !== '' && (Number.isNaN(parseSkor(a)) || Number.isNaN(parseSkor(b)))) return setErr('Skor tidak valid. Contoh: 25 atau 12,5.')
    setBusy(i)
    const g = games[i]
    const { error } = a === ''
      ? await supabase.from('match_scores').delete().eq('schedule_id', schedule.id).eq('match_no', i)
      : await supabase.from('match_scores').upsert({ schedule_id: schedule.id, match_no: i, team_a: g.a, team_b: g.b, played_on: schedule.date, score_a: parseSkor(a), score_b: parseSkor(b), updated_at: new Date().toISOString() })
    setBusy(null)
    if (error) { console.error(error); return setErr('Skor gagal disimpan. Coba lagi.') }
    setDraft(d => { const n = { ...d }; delete n[i]; return n })
  }

  return (
    <section id="hasil" className="v2-card overflow-hidden">
      <div className="px-5 pt-5">
        <h2 className="text-[24px] font-extrabold tracking-[-0.04em] text-ink">Leaderboard</h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">Total poin tiap tim dari semua pertandingan sesi ini.</p>
      </div>
      {mine.length > 0 ? <Board scores={mine} /> : <p className="mx-5 mt-3 rounded-xl bg-canvas px-3 py-3 text-center text-[13px] text-ink-muted">Belum ada skor. Isi skor pertandingan di bawah.</p>}

      <h3 className="px-5 pt-4 text-[17px] font-extrabold tracking-[-0.02em] text-ink">Hasil pertandingan</h3>
      {admin && <p className="px-5 pt-0.5 text-[13px] text-ink-muted">Isi jumlah poin semua set saat 30 menit habis, lalu Simpan. Kosongkan keduanya untuk menghapus.</p>}
      <ol className="divide-y divide-black/[.06] px-5 pb-2">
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
                    <input aria-label={`Poin ${JERSEY[g.a].short}`} inputMode="decimal" className={num} value={value(i, 0)} onChange={e => edit(i, 0, e.target.value)} />
                    <span className="text-ink-muted">–</span>
                    <input aria-label={`Poin ${JERSEY[g.b].short}`} inputMode="decimal" className={num} value={value(i, 1)} onChange={e => edit(i, 1, e.target.value)} />
                  </span>
                ) : (
                  <b className="shrink-0 text-[24px] font-extrabold tabular-nums tracking-[-0.03em]">
                    <span className={Number(s!.score_a) < Number(s!.score_b) ? 'text-ink-muted' : ''}>{fmtSkor(s!.score_a)}</span>
                    <span className="px-1.5 text-ink-muted">–</span>
                    <span className={Number(s!.score_b) < Number(s!.score_a) ? 'text-ink-muted' : ''}>{fmtSkor(s!.score_b)}</span>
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
