import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { type DpStatus, type PaymentMethod, type Player, type PlayerEvent, type Position, type Schedule, type Team } from '../lib/types'
import { fmtDate, fmtTime, fmtDateTime, registerPlayer, waLink, isUuid, parseScheduleSlug, assignFromWaiting, swapPlayers, swapWaitingWithTeam, capacityOf, dpEnabled, effectiveDpStatus, fmtRupiah, dpCountdown } from '../lib/utils'
import { POSITIONS, DP_STATUS } from '../lib/types'
import { TEAM_THEME } from '../components-v2/theme'
import TeamCardV2 from '../components-v2/TeamCardV2'
import PublicHeader from '../components-v2/PublicHeader'
import { Icon } from '../components-v2/brand'
import PublicTeams from '../components-v2/PublicTeams'
import { JERSEY } from '../components-v2/jersey'
import { JOINED_KEY, setFlag } from '../lib/schedules'
import Sheet from '../components-v2/Sheet'
import { SessionScores } from '../components-v2/MatchScores'
import { useAccount, type PublicProfile } from '../lib/account'
import Avatar from '../components-v2/Avatar'
import JerseyIcon from '../components-v2/JerseyIcon'
import ProfileSheet from '../components-v2/PlayerProfile'
import { cancelLink } from './AccountPages'

/** Pilihan cara bayar (khusus admin). Bisa diisi sebelum bayar; ketuk lagi untuk mengosongkan. */
function PayMethod({ value, disabled, onPick }: { value: PaymentMethod | null; disabled?: boolean; onPick: (m: PaymentMethod | null) => void }) {
  return (
    <div className="mt-3">
      <p className="v2-label">Cara bayar <span className="font-normal text-ink-muted">(boleh diisi walau belum bayar)</span></p>
      <div className="grid grid-cols-2 gap-2">
        {([['qris', 'QRIS'], ['cash', 'Cash']] as const).map(([k, label]) => (
          <button key={k} type="button" disabled={disabled} aria-pressed={value === k} onClick={() => onPick(value === k ? null : k)}
            className={`rounded-2xl border px-3 py-2.5 text-sm font-bold transition disabled:opacity-40
              ${value === k ? 'border-transparent bg-forest text-white' : 'border-black/15 bg-white text-ink hover:bg-court-50'}`}>{label}</button>
        ))}
      </div>
    </div>
  )
}

const ORDER: Team[] = ['red', 'blue', 'yellow', 'green']

export default function SchedulePageV2({ admin = false }: { admin?: boolean }) {
  const { id } = useParams()
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')
  const [join, setJoin] = useState<Team | null>(null)
  const [del, setDel] = useState<Player | null>(null)

  // edit popup
  const [edit, setEdit] = useState<Player | null>(null)
  const [eTeam, setETeam] = useState<Team>('red')
  const [ePos, setEPos] = useState<Position>('spiker')
  const [eDp, setEDp] = useState<DpStatus>('unpaid')
  const [ePay, setEPay] = useState<PaymentMethod | null>(null)
  const [eNewbie, setENewbie] = useState(false)
  const [eBusy, setEBusy] = useState(false)
  const [eErr, setEErr] = useState('')
  const [swapWith, setSwapWith] = useState<string>('')  // id pemain lawan untuk ditukar

  // audit log (admin)
  const [log, setLog] = useState<PlayerEvent[] | null>(null)
  const [logOpen, setLogOpen] = useState(false)

  // assign-from-waiting popup
  const [assign, setAssign] = useState<Player | null>(null)
  const [aTeam, setATeam] = useState<Team>('red')
  const [aBusy, setABusy] = useState(false)
  const [aErr, setAErr] = useState('')
  // tukar waiting (paid/lunas) <-> pemain tim
  const [swapTarget, setSwapTarget] = useState<string>('')
  const [swBusy, setSwBusy] = useState(false)
  const [aDpBusy, setADpBusy] = useState(false)

  // join form
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [position, setPosition] = useState<Position>('spiker')
  const [newbie, setNewbie] = useState(false)
  const [team, setTeam] = useState<Team>('red')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<null | { team: Team; outcome: 'core' | 'reserve' | 'waiting'; name: string }>(null)
  // akun: daftar diri sendiri (sekali klik) atau daftarkan teman
  const { profile } = useAccount()
  const nav = useNavigate()
  const loc = useLocation()
  const [self, setSelf] = useState(false)
  const [people, setPeople] = useState<Record<string, PublicProfile>>({})
  const [viewProfile, setViewProfile] = useState<string | null>(null)

  const load = useCallback(async () => {
    let sched: Schedule | null = null
    if (isUuid(id!)) {
      const s = await supabase.from('schedules').select('*').eq('id', id!).maybeSingle()
      if (s.error) { console.error(s.error); return setState('error') }
      sched = (s.data as Schedule) ?? null
    } else {
      const parsed = parseScheduleSlug(id!)
      if (!parsed) return setState('missing')
      const s = await supabase.from('schedules').select('*').eq('date', parsed.date).order('id')
      if (s.error) { console.error(s.error); return setState('error') }
      const rows = (s.data as Schedule[]) ?? []
      sched = rows[parsed.game - 1] ?? null
    }
    if (!sched) return setState('missing')
    const p = await supabase.from('players').select('id, schedule_id, team, name, paid, position, is_newbie, roster, dp_status, dp_confirmed_at, payment_method, created_at, profile_id, added_by').eq('schedule_id', sched.id).order('created_at')
    if (p.error) { console.error(p.error); return setState('error') }
    // Nomor telepon hanya untuk admin (lihat migrasi 017).
    const ph = admin ? await supabase.rpc('admin_player_phones', { p_schedule_id: sched.id }) : null
    if (ph?.error) console.error(ph.error)
    const phones = new Map(((ph?.data ?? []) as { id: string; phone: string | null }[]).map(x => [x.id, x.phone]))
    // Foto dan nama akun pemain (dan yang membawa teman).
    const ids = [...new Set(p.data.flatMap(x => [x.profile_id, x.added_by]).filter(Boolean))] as string[]
    if (ids.length) {
      const pp = await supabase.from('player_profiles').select('id, name, avatar_url').in('id', ids)
      if (pp.error) console.error(pp.error)
      setPeople(Object.fromEntries(((pp.data ?? []) as PublicProfile[]).map(x => [x.id, x])))
    }
    setSchedule(sched); setPlayers(p.data.map(x => ({ ...x, phone: phones.get(x.id) ?? null })) as Player[]); setState('ok')
  }, [id, admin])

  useEffect(() => {
    load()
    const ch = supabase.channel(`players-v2-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => load())
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [id, load])

  const th = (t: Team) => TEAM_THEME[t]
  // Datang dari ajakan simulasi: langsung ke bagiannya.
  useEffect(() => {
    if (state !== 'ok' || admin || window.location.hash !== '#simulasi') return
    const t = setTimeout(() => document.getElementById('simulasi')?.scrollIntoView(), 300)
    return () => clearTimeout(t)
  }, [state, admin])
  const theme = 'theme-dvt'
  const back = admin ? '/admin' : '/jadwal'
  const cap = capacityOf(schedule)   // { core, maxTeam, reserve, maxWaiting }

  // ---- join ----
  const mine = profile ? players.find(p => p.profile_id === profile.id) ?? null : null
  const open = (t: Team) => {
    if (!admin && schedule?.require_login && !profile) { nav(`/masuk?next=${encodeURIComponent(loc.pathname)}`); return }
    setSelf(!admin && !!profile && !mine)
    setJoin(t); setTeam(t); setName(''); setPhone(''); setPosition('spiker'); setNewbie(false); setErr(''); setDone(null)
  }
  const teamActive = (t: Team) => players.filter(p => p.team === t && p.roster !== 'waiting')
  const teamFull = (t: Team) => teamActive(t).length >= cap.maxTeam
  const teamWaiting = (t: Team) => players.filter(p => p.team === t && p.roster === 'waiting')
  const waitingList = players.filter(p => p.roster === 'waiting')
  const waitingFullFor = (t: Team) => teamWaiting(t).length >= cap.maxWaiting

  async function submit() {
    if (!schedule) return
    const toWaiting = teamFull(team)
    if (toWaiting && waitingFullFor(team)) return setErr(`Tim penuh dan waiting list tim ini juga penuh (maks ${cap.maxWaiting}).`)
    setBusy(true); setErr('')
    let outcome: 'core' | 'reserve' | 'waiting' = 'core'
    const useSelf = self && !!profile
    const e = await registerPlayer(schedule.id, team, useSelf ? profile!.name : name, useSelf ? profile!.phone : phone, position, newbie, toWaiting, o => { outcome = o }, useSelf)
    setBusy(false)
    if (e) return setErr(e)
    setDone({ team, outcome, name: useSelf ? profile!.name : name.trim() }); load()
    if (!admin) setFlag(JOINED_KEY)
  }

  async function remove() {
    const { error } = await supabase.from('players').delete().eq('id', del!.id)
    if (error) console.error(error)
    setDel(null); load()
  }

  // ---- edit ----
  function openEdit(p: Player) {
    setEdit(p); setETeam(p.team); setEPos(p.position); setEDp(p.dp_status); setEPay(p.payment_method ?? null); setENewbie(p.is_newbie); setSwapWith(''); setEErr('')
  }
  async function saveEdit() {
    if (!edit) return
    setEBusy(true); setEErr('')

    // Mode SWAP: tukar tim dengan pemain lawan terpilih (dipakai saat tim tujuan penuh).
    if (swapWith) {
      const e = await swapPlayers(edit.id, swapWith)
      setEBusy(false)
      if (e) return setEErr(e)
      setEdit(null); load(); return
    }

    // Guard pindah tim biasa.
    if (eTeam !== edit.team) {
      const destCount = players.filter(p => p.team === eTeam && p.roster !== 'waiting').length
      if (destCount >= cap.maxTeam) { setEBusy(false); return setEErr(`Tim ${th(eTeam).label} sudah penuh (maks ${cap.maxTeam}). Pakai "Tukar pemain" di bawah.`) }
    }
    // Jaga aturan minimal 1 toser di INTI tim asal.
    const losesSetter = edit.position === 'setter' && edit.roster === 'core' && (ePos !== 'setter' || eTeam !== edit.team)
    if (losesSetter) {
      const srcCoreSettersLeft = players.filter(p => p.team === edit.team && p.roster === 'core' && p.position === 'setter' && p.id !== edit.id).length
      if (srcCoreSettersLeft === 0) {
        setEBusy(false)
        return setEErr(`Tidak bisa — ${th(edit.team).label} akan kehilangan satu-satunya toser inti. Tunjuk toser pengganti dulu.`)
      }
    }

    // Hitung roster baru bila pindah tim (core jika inti tujuan < core_size, else reserve).
    let newRoster = edit.roster
    if (eTeam !== edit.team) {
      const destCore = players.filter(p => p.team === eTeam && p.roster === 'core').length
      newRoster = destCore < cap.core ? 'core' : 'reserve'
    }

    const method = eDp === 'cancelled' ? null : ePay
    const { error } = await supabase.from('players')
      .update({ team: eTeam, position: ePos, dp_status: eDp, is_newbie: eNewbie, roster: newRoster, ...(method !== (edit.payment_method ?? null) && { payment_method: method }) })
      .eq('id', edit.id)
    setEBusy(false)
    if (error) { console.error(error); return setEErr('Gagal menyimpan perubahan. Coba lagi.') }
    setEdit(null); load()
  }

  // ---- audit log ----
  async function openLog() {
    if (!schedule) return
    setLogOpen(true); setLog(null)
    const { data, error } = await supabase.from('player_events')
      .select('*').eq('schedule_id', schedule.id).order('created_at', { ascending: false }).limit(100)
    if (error) { console.error(error); setLog([]); return }
    setLog((data as PlayerEvent[]) ?? [])
  }

  // ---- assign from waiting ----
  function openAssign(p: Player) {
    setAssign(p)
    // default ke tim yang masih ada slot, kalau ada
    const firstOpen = ORDER.find(t => teamActive(t).length < cap.maxTeam) ?? p.team
    setATeam(firstOpen); setAErr(''); setSwapTarget('')
  }
  async function saveAssign() {
    if (!assign) return
    setABusy(true); setAErr('')
    const e = await assignFromWaiting(assign.id, aTeam)
    setABusy(false)
    if (e) return setAErr(e)
    setAssign(null); load()
  }
  async function saveSwap() {
    if (!assign || !swapTarget) return
    setSwBusy(true); setAErr('')
    const e = await swapWaitingWithTeam(assign.id, swapTarget)
    setSwBusy(false)
    if (e) return setAErr(e)
    setAssign(null); setSwapTarget(''); load()
  }
  async function setWaitingPay(m: PaymentMethod | null) {
    if (!assign) return
    setADpBusy(true); setAErr('')
    const { error } = await supabase.from('players').update({ payment_method: m }).eq('id', assign.id)
    setADpBusy(false)
    if (error) { console.error(error); return setAErr('Gagal menyimpan cara bayar. Coba lagi.') }
    setAssign({ ...assign, payment_method: m })
    load()
  }
  // Konfirmasi DP / Lunas langsung dari popup Update-waiting.
  async function setWaitingDp(status: DpStatus) {
    if (!assign) return
    setADpBusy(true); setAErr('')
    const { error } = await supabase.from('players').update({ dp_status: status }).eq('id', assign.id)
    setADpBusy(false)
    if (error) { console.error(error); return setAErr('Gagal mengubah status DP. Coba lagi.') }
    // Sinkronkan snapshot popup supaya panel Tukar langsung muncul tanpa tutup popup.
    setAssign({ ...assign, dp_status: status, payment_method: status === 'cancelled' ? null : assign.payment_method })
    load()
  }

  // kondisi tim yang dipilih di form, untuk aturan minimal 1 toser (hanya inti).
  const teamCore = players.filter(p => p.team === team && p.roster === 'core')
  const teamCoreSetters = teamCore.filter(p => p.position === 'setter').length
  const mustBeSetter = teamCore.length === cap.core - 1 && teamCoreSetters === 0 && !teamFull(team)
  useEffect(() => { if (mustBeSetter && position !== 'setter') setPosition('setter') }, [mustBeSetter, position])

  if (state === 'loading')
    return (
      <div className={`v2-root min-h-screen bg-canvas px-4 pt-6 ${theme}`}>
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="v2-skeleton h-24" />
          {[0, 1, 2].map(i => <div key={i} className="v2-skeleton h-56" />)}
        </div>
      </div>
    )

  if (state !== 'ok' || !schedule)
    return (
      <div className={`v2-root grid min-h-screen place-items-center bg-canvas px-6 text-center ${theme}`}>
        <div className="v2-card max-w-sm space-y-3 p-8">
          <span className="flex justify-center"><Icon name="alert" /></span>
          <p className="font-bold text-ink">{state === 'missing' ? 'Jadwal tidak ditemukan' : 'Terjadi kesalahan'}</p>
          <Link to={back} className="v2-btn v2-btn-ghost">Kembali</Link>
        </div>
      </div>
    )

  const activeTotal = players.filter(p => p.roster !== 'waiting').length
  const joinToWaiting = teamFull(team)
  const showDp = dpEnabled(schedule)
  // Ringkasan DP (hitung status efektif: unpaid lewat tenggat -> expired secara visual).
  const activePlayers = players.filter(p => p.roster !== 'waiting')
  const dpPaid = activePlayers.filter(p => effectiveDpStatus(p, schedule) === 'paid').length
  const dpLunas = activePlayers.filter(p => effectiveDpStatus(p, schedule) === 'paid_full').length
  const dpUnpaid = activePlayers.filter(p => effectiveDpStatus(p, schedule) === 'unpaid').length
  const dpExpired = activePlayers.filter(p => effectiveDpStatus(p, schedule) === 'expired').length
  const dpCancelled = players.filter(p => p.dp_status === 'cancelled').length
  const dl = dpCountdown(schedule.dp_deadline)

  return (
    <div className={`v2-root min-h-screen bg-canvas ${admin ? 'pb-16' : 'pb-32'} ${theme}`}>
      {/* header */}
      {admin ? (
      <div className="rounded-b-[32px] bg-forest px-4 pb-12 pt-6 text-white">
        <div className="mx-auto max-w-5xl">
          <Link to={back} className="inline-flex items-center gap-1 text-sm font-medium text-white/80 transition hover:text-white"><Icon name="left" small /> Kembali</Link>
          <div className="mt-4 space-y-1.5">
            <h1 className="text-[30px] font-extrabold leading-[1.05] tracking-[-0.04em]">{fmtDate(schedule.date)}</h1>
            <p className="flex items-center gap-1.5 text-[15px] text-white/85"><Icon name="clock" small /> {fmtTime(schedule.start_time, schedule.end_time)}</p>
            <p className="flex items-center gap-1.5 text-[15px] text-white/85"><Icon name="pin" small /> {schedule.location}</p>
          </div>
          {schedule.maps_url && (
            <a href={schedule.maps_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-forest transition active:scale-95">
              <Icon name="pin" small /> Buka di Google Maps
            </a>
          )}
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold backdrop-blur">
            <Icon name="users" small /> {activeTotal} pemain{waitingList.length > 0 ? ` · ${waitingList.length} waiting` : ''}
          </div>
        </div>
      </div>
      ) : (
        <>
          <PublicHeader />
          <div className="mx-auto max-w-5xl px-4 pb-6 pt-6">
            <Link to={back} className="inline-flex items-center gap-1 text-[14px] font-semibold text-ink-soft hover:text-ink"><Icon name="left" small /> Semua jadwal</Link>
            <h1 className="mt-3 text-[34px] font-bold leading-[1.05] tracking-[-0.04em] md:text-[48px]">{fmtDate(schedule.date)}</h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-ink-soft">
              <span className="flex items-center gap-2"><Icon name="clock" small />{fmtTime(schedule.start_time, schedule.end_time)}</span>
              {schedule.maps_url
                ? <a href={schedule.maps_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline underline-offset-4"><Icon name="pin" small />{schedule.location}</a>
                : <span className="flex items-center gap-2"><Icon name="pin" small />{schedule.location}</span>}
              <span className="flex items-center gap-2"><Icon name="users" small />{activeTotal} pemain{waitingList.length > 0 ? `, ${waitingList.length} waiting` : ''}</span>
            </div>
          </div>
        </>
      )}

      {/* teams */}
      <main className={`relative mx-auto max-w-5xl ${admin ? '-mt-5' : ''} space-y-4 px-4`}>
        {/* ringkasan DP */}
        {showDp && !admin && (
          <details className="group rounded-[20px] border border-black/[.07] bg-white px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 [&::-webkit-details-marker]:hidden">
              <span><b className="block text-[16px]">{(schedule.dp_amount ?? 0) > 0 ? `DP ${fmtRupiah(schedule.dp_amount!)}` : 'Pakai DP'}</b><span className="text-[14px] text-ink-soft">{dpPaid + dpLunas} dari {activePlayers.length} sudah bayar{dl ? `, tenggat ${dl.text}` : ''}</span></span>
              <span className="transition group-open:rotate-45"><Icon name="plus" /></span>
            </summary>
            <dl className="grid grid-cols-5 gap-2 pb-5 text-center">
              {([['unpaid', dpUnpaid], ['paid', dpPaid], ['paid_full', dpLunas], ['expired', dpExpired], ['cancelled', dpCancelled]] as const).map(([k, n]) => (
                <div key={k} className="flex flex-col-reverse rounded-[14px] bg-canvas px-1 py-3"><dt className="mt-1 text-[11px] text-ink-soft sm:text-[13px]">{DP_STATUS[k].short}</dt><dd className="text-[22px] font-bold tabular-nums">{n}</dd></div>
              ))}
            </dl>
          </details>
        )}
        {showDp && admin && (
          <section className="v2-card animate-fade-up overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 pt-4">
              <div className="flex items-center gap-2.5">
                <span className={`grid h-10 w-10 place-items-center rounded-full bg-forest text-white`}><Icon name="card" small /></span>
                <div>
                  <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">Status DP</h2>
                  <p className="text-[12px] text-ink-muted">
                    {(schedule.dp_amount ?? 0) > 0 && <>DP {fmtRupiah(schedule.dp_amount!)} · </>}
                    {dl ? <span className={dl.passed ? 'font-semibold text-amber-600' : ''}>Tenggat {dl.text}</span> : 'Tanpa tenggat'}
                  </p>
                </div>
              </div>
              {admin && (
                <button onClick={openLog} className="shrink-0 rounded-full bg-court-100 px-3.5 py-2 text-[13px] font-bold text-forest transition hover:bg-court-100/70 active:scale-95">Riwayat</button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5 px-4 py-4 text-center">
              {([['unpaid', dpUnpaid], ['paid', dpPaid], ['paid_full', dpLunas], ['expired', dpExpired], ['cancelled', dpCancelled]] as const).map(([k, n]) => (
                <div key={k} className={`rounded-xl px-1 py-2 ${admin ? `ring-1 ${DP_STATUS[k].chip}` : 'bg-canvas text-ink'}`}>
                  <p className="text-[22px] font-extrabold leading-none tabular-nums">{n}</p>
                  {admin
                    ? <p className="mt-1.5 text-[11px] font-bold tracking-tight">{DP_STATUS[k].short}</p>
                    : <p className="mt-1.5 flex items-center justify-center gap-1 text-[11px] font-medium text-ink-muted sm:text-[12px]"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DP_STATUS[k].dot}`} />{DP_STATUS[k].short}</p>}
                </div>
              ))}
            </div>
            {dl?.passed && dpUnpaid === 0 && dpExpired > 0 && admin && (
              <p className="mx-4 mb-4 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-700">
                Tenggat lewat — {dpExpired} pemain belum DP ditandai Expired. Buka Edit untuk menggeser ke waiting / batalkan / perpanjang.
              </p>
            )}
          </section>
        )}

        {admin ? (
          <div className="grid gap-4 md:grid-cols-2">
            {ORDER.map((key, i) => (
              <div key={key} style={{ animationDelay: `${i * 50}ms` }} className="animate-fade-up">
                <TeamCardV2 team={key} admin players={players.filter(p => p.team === key && p.roster !== 'waiting')} core={cap.core} maxTeam={cap.maxTeam} schedule={schedule} waitingFull={waitingFullFor(key)} onJoin={open} onEdit={openEdit} people={people} />
              </div>
            ))}
          </div>
        ) : <>
          {mine && profile && (
            <div className="flex flex-wrap items-center gap-3 rounded-[24px] border border-black/[.07] bg-white p-4">
              <span className="relative shrink-0">
                <Avatar url={profile.avatar_url} name={profile.name} className="h-12 w-12 text-[18px]" />
                <span className="absolute -bottom-1 -right-2 grid h-6 w-6 place-items-center rounded-full bg-white shadow-sm"><JerseyIcon team={mine.team} className="h-3.5 w-auto" /></span>
              </span>
              <p className="min-w-0 flex-1"><b className="block text-[17px] font-extrabold leading-tight text-ink">Kamu di Tim {JERSEY[mine.team].short}</b><span className="text-[14px] text-ink-soft">{mine.roster === 'waiting' ? 'Waiting list' : mine.roster === 'reserve' ? 'Cadangan' : 'Pemain inti'}</span></p>
              <a href={cancelLink(profile, { schedule_id: schedule.id, date: schedule.date, start_time: schedule.start_time, end_time: schedule.end_time, location: schedule.location, status: schedule.status, team: mine.team, roster: mine.roster, position: mine.position, dp_status: mine.dp_status })} target="_blank" rel="noreferrer" className="rounded-full border border-black/15 px-4 py-2.5 text-[14px] font-bold text-ink hover:bg-canvas">Minta batal</a>
            </div>
          )}
          <PublicTeams schedule={schedule} players={players} people={people} onProfile={setViewProfile} onJoin={open} />
        </>}
        {viewProfile && <ProfileSheet id={viewProfile} onClose={() => setViewProfile(null)} />}

        <SessionScores schedule={schedule} admin={admin} />

        {/* waiting list — per tim (maks {cap.maxWaiting}/tim) */}
        {admin && (
          <section className="v2-card overflow-hidden animate-fade-up">
            <div className="flex items-center gap-3 px-4 pt-4">
              <span className={`grid h-10 w-10 place-items-center rounded-full bg-forest text-white`}><Icon name="clock" small /></span>
              <div className="flex-1">
                <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">Waiting List</h2>
                <p className="text-[12px] text-ink-muted">Maks {cap.maxWaiting}/tim · cadangan darurat kalau ada yang batal</p>
              </div>
            </div>
            <div className="space-y-3 px-4 py-4">
              {waitingList.length === 0 && (
                <div className="rounded-xl border border-dashed border-black/10 bg-canvas px-3 py-3 text-center text-[13px] text-ink-muted">Belum ada yang menunggu</div>
              )}
              {ORDER.map(tk => {
                const q = teamWaiting(tk)
                if (q.length === 0) return null
                return (
                  <div key={tk}>
                    <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      <span className={`h-2.5 w-2.5 rounded-full ${th(tk).dot}`} /> {th(tk).label}
                      <span className="font-medium normal-case tracking-normal text-ink-muted">{q.length}/{cap.maxWaiting}</span>
                    </p>
                    <ol className="grid grid-cols-1 gap-1.5">
                      {q.map((p, i) => (
                        <li key={p.id} className={`flex min-h-[2.75rem] items-center gap-3 rounded-xl px-3 py-2 ${'bg-canvas'}`}>
                          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold ${'bg-white text-ink-soft'}`}>{i + 1}</span>
                          <span className="flex-1 min-w-0 text-[14px] font-semibold text-ink">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate">{p.name}</span>
                              {p.position === 'setter' && <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${admin ? 'bg-forest text-white' : 'bg-white text-ink-soft'}`}>Toser</span>}
                              {p.is_newbie && <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${admin ? 'bg-court-100 text-forest' : 'bg-white text-ink-soft'}`}>Newbie</span>}
                            </span>
                            {admin && <span className="block text-[12px] font-normal text-ink-muted">masuk waiting {fmtDateTime(p.created_at)}</span>}
                          </span>
                          {admin && (
                            <button onClick={() => openAssign(p)} className="shrink-0 rounded-full bg-forest px-4 py-2 text-[13px] font-bold text-white transition hover:bg-black active:scale-95">Update</button>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </main>

      {/* join / success sheet */}
      {join && (
        <Sheet
          title={admin ? 'Tambah Pemain' : done ? 'Berhasil!' : joinToWaiting ? `${th(team).label} penuh — Waiting List` : `Gabung ${th(team).label}`}
          subtitle={done ? undefined : admin ? 'Masukkan nama dan pilih tim' : joinToWaiting ? `Tim sudah ${cap.maxTeam} pemain. Kamu masuk antrean cadangan.` : 'Masukkan namamu untuk mengamankan slot'}
          onClose={() => setJoin(null)}
        >
          {done ? (
            <div className="space-y-4 text-center">
              {admin ? (
                <div className="mx-auto grid h-16 w-16 animate-pop place-items-center rounded-full bg-emerald-50 text-3xl"><Icon name={done.outcome === 'waiting' ? 'clock' : 'check'} /></div>
              ) : (
                <div className="ht-jersey mx-auto flex h-44 w-40 flex-col items-center justify-center rounded-b-[26px] rounded-t-[12px] px-3" style={{ background: JERSEY[done.team].hex, color: JERSEY[done.team].on }}>
                  <span className="text-[60px] font-extrabold leading-none">{done.name.slice(0, 1).toUpperCase()}</span>
                  <b className="mt-2 max-w-full truncate text-[18px]">{done.name}</b>
                  <span className="text-[14px]">{done.outcome === 'waiting' ? 'Waiting list' : `Tim ${JERSEY[done.team].short}`}</span>
                </div>
              )}
              <p className="text-ink">
                {done.outcome === 'waiting'
                  ? <>Kamu masuk <b>Waiting List</b> (preferensi <b>{th(done.team).label}</b>). Kamu akan ikut main di jadwal ini <b>kalau ada pemain inti yang batal</b> — panitia menghubungimu lewat WhatsApp bila slotnya terbuka.</>
                  : done.outcome === 'reserve'
                    ? <>Nama kamu masuk <b>Cadangan</b> <b>{th(done.team).label}</b>, ikut bergantian main tiap 6 menit.</>
                    : <>Nama kamu sudah masuk inti <b>{th(done.team).label}</b>.</>}
              </p>
              <button className="v2-btn" onClick={() => setJoin(null)}>Selesai</button>
            </div>
          ) : (
            <>
              {showDp && !admin && (
                <div className="space-y-1 rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink-soft">
                  <p>Jadwal ini pakai <b>DP {(schedule.dp_amount ?? 0) > 0 ? fmtRupiah(schedule.dp_amount!) : ''}</b>. Setelah daftar, statusmu <b>Belum DP</b> sampai panitia mengonfirmasi transfermu.</p>
                  {dl && <p>Batas waktu DP: <b>{dl.text}</b>. Lewat tenggat, slot bisa ditawarkan ke pemain lain.</p>}
                </div>
              )}
              {joinToWaiting && !admin && (
                <div className="space-y-1.5 rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink-soft">
                  <p>{th(team).label} sudah penuh ({cap.maxTeam}). Kamu akan masuk <b>waiting list</b> ({teamWaiting(team).length}/{cap.maxWaiting}).</p>
                  <p>Catatan: pendaftar waiting list <b>baru ikut main di jadwal ini kalau ada pemain inti yang batal</b> — panitia akan menghubungimu lewat WhatsApp bila slotnya terbuka.</p>
                </div>
              )}
              {!admin && profile && (
                <div role="tablist" aria-label="Daftar untuk" className="flex gap-1 rounded-full bg-canvas p-1">
                  <button role="tab" type="button" aria-selected={self} disabled={!!mine} onClick={() => { setSelf(true); setErr('') }} className={`flex-1 rounded-full py-2.5 text-[14px] font-bold transition disabled:opacity-40 ${self ? 'bg-forest text-white' : 'text-ink-soft'}`}>{mine ? 'Kamu sudah daftar' : 'Saya sendiri'}</button>
                  <button role="tab" type="button" aria-selected={!self} onClick={() => { setSelf(false); setErr('') }} className={`flex-1 rounded-full py-2.5 text-[14px] font-bold transition ${!self ? 'bg-forest text-white' : 'text-ink-soft'}`}>Daftarkan teman</button>
                </div>
              )}
              {!admin && !profile && (
                <p className="rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink-soft">Punya akun? <Link to={`/masuk?next=${encodeURIComponent(loc.pathname)}`} className="font-bold text-ink underline">Masuk</Link> supaya cukup sekali klik dan riwayat mainmu tersimpan.</p>
              )}
              {self && profile ? (
                <div className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3">
                  <Avatar url={profile.avatar_url} name={profile.name} className="h-12 w-12 text-[18px]" />
                  <span className="min-w-0"><b className="block truncate text-[17px]">{profile.name}</b><span className="text-[13px] text-ink-muted">Daftar pakai data akunmu</span></span>
                </div>
              ) : (<>
              <div>
                <label className="v2-label">{profile && !admin ? 'Nama teman' : 'Nama Pemain'}</label>
                <input className="v2-input" autoFocus placeholder={profile && !admin ? 'Nama temanmu' : 'Masukkan nama kamu'} maxLength={40} value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div>
                <label className="v2-label">Nomor Telepon</label>
                <input className="v2-input" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" maxLength={20} value={phone} onChange={e => setPhone(e.target.value)} onKeyDown={e => e.key === 'Enter' && !busy && submit()} />
                <p className="mt-1 text-[12px] text-ink-muted">{profile && !admin ? 'Nomor WA temanmu. Kalau dia punya akun, otomatis tersambung ke profilnya.' : 'Dipakai panitia untuk menghubungi kalau ada perubahan jadwal.'}</p>
              </div>
              </>)}
              <div>
                <label className="v2-label">Posisi</label>
                <div className="grid grid-cols-2 gap-2">
                  {POSITIONS.map(pos => {
                    const disabled = mustBeSetter && pos.key !== 'setter'
                    const activeSel = position === pos.key
                    return (
                      <button key={pos.key} type="button" disabled={disabled} onClick={() => setPosition(pos.key)}
                        className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition
                          ${activeSel ? 'border-transparent bg-forest text-white' : 'border-black/15 bg-white text-ink hover:bg-court-50'}
                          ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}>
                        <Icon name={pos.key === 'setter' ? 'users' : 'bolt'} small /> {pos.label}
                      </button>
                    )
                  })}
                </div>
                {mustBeSetter && <p className="mt-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-700">Slot inti terakhir tim ini wajib Toser/Setter — tim belum punya toser.</p>}
              </div>
              <div>
                <label className="v2-label">Level Main</label>
                <button type="button" onClick={() => setNewbie(v => !v)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold transition
                    ${newbie ? 'border-transparent bg-forest text-white' : 'border-black/15 bg-white text-ink hover:bg-court-50'}`}>
                  <span className="inline-flex items-center gap-2"><Icon name="sprout" small /> Saya masih newbie / baru belajar</span>
                  <span className={`grid h-5 w-5 place-items-center rounded-md border text-[11px] ${newbie ? 'border-forest bg-forest text-white' : 'border-slate-300 text-transparent'}`}>✓</span>
                </button>
                <p className="mt-1 text-[12px] text-ink-muted">Opsional — bantu panitia menyebar pemain pemula merata ke tiap tim.</p>
              </div>
              {admin ? (
                <div>
                  <label className="v2-label">Pilih Tim</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ORDER.map(k => (
                      <button key={k} type="button" onClick={() => setTeam(k)}
                        className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition
                          ${team === k ? `border-transparent ring-2 ring-forest ${th(k).soft} text-ink` : 'border-black/15 bg-white text-ink hover:bg-court-50'}`}>
                        <span className={`h-3 w-3 rounded-full ${th(k).dot}`} /> {th(k).short}
                        {teamFull(k) && <span className="text-[11px]">penuh</span>}
                      </button>
                    ))}
                  </div>
                  {joinToWaiting && <p className="mt-1.5 text-[12px] text-amber-700">Tim ini penuh — pemain akan masuk waiting list.</p>}
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3 text-[15px] font-bold"><span className="h-3 w-3 rounded-full" style={{ background: JERSEY[team].hex }} />Tim {JERSEY[team].short}</div>
              )}
              {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{err}</p>}
              <div className="grid grid-cols-2 gap-3">
                <button className="v2-btn v2-btn-ghost" onClick={() => setJoin(null)}>Batal</button>
                <button className="v2-btn" disabled={busy} onClick={submit}>{busy ? 'Menyimpan…' : admin ? 'Tambah' : joinToWaiting ? 'Masuk waiting list' : 'Gabung Tim'}</button>
              </div>
            </>
          )}
        </Sheet>
      )}

      {/* edit sheet (admin) */}
      {edit && (
        <Sheet title="Edit Pemain" subtitle={`${edit.name}${edit.roster === 'reserve' ? ' · cadangan' : edit.roster === 'waiting' ? ' · waiting' : ''}`} onClose={() => setEdit(null)}>
          {edit.phone ? (
            <a href={waLink(edit.phone)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition active:scale-[0.99]">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M.057 24l1.687-6.163a11.867 11.867 0 01-1.587-5.945C.16 5.335 5.495 0 12.05 0a11.82 11.82 0 018.413 3.488 11.82 11.82 0 013.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 01-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 001.511 5.26l-.999 3.648 3.736-.979zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>
              Chat {edit.phone} di WhatsApp
            </a>
          ) : <p className="rounded-2xl bg-canvas px-4 py-3 text-sm text-ink-muted">Tidak ada nomor telepon.</p>}

          {/* Riwayat tanggal: booking / masuk waiting / konfirmasi DP */}
          <div className="rounded-2xl border border-black/10 bg-canvas px-4 py-3 text-[13px]">
            <div className="flex items-center justify-between gap-3 py-0.5">
              <span className="font-semibold text-ink-muted">
                {edit.roster === 'waiting' ? 'Masuk waiting' : 'Tanggal booking'}
              </span>
              <span className="font-bold text-ink">{fmtDateTime(edit.created_at) ?? '—'}</span>
            </div>
            {edit.roster !== 'waiting' && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-black/10 py-0.5 pt-1.5">
                <span className="font-semibold text-ink-muted">Konfirmasi DP</span>
                <span className={`font-bold ${edit.dp_confirmed_at ? 'text-emerald-600' : 'text-ink-muted'}`}>
                  {fmtDateTime(edit.dp_confirmed_at) ?? 'Belum DP'}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="v2-label">Status Pembayaran</label>
            <div className="grid grid-cols-2 gap-2">
              {(['unpaid', 'paid', 'paid_full', 'expired', 'cancelled'] as const).map(s => {
                const meta = DP_STATUS[s]
                const sel = eDp === s
                return (
                  <button key={s} type="button" onClick={() => setEDp(s)}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition
                      ${sel ? `border-transparent ring-2 ring-forest ${meta.chip}` : 'border-black/15 bg-white text-ink hover:bg-court-50'}`}>
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />{meta.label}
                  </button>
                )
              })}
            </div>
            {(eDp === 'unpaid' || eDp === 'expired') && (
              <button type="button" onClick={() => setEDp('paid')}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-forest px-4 py-3.5 text-sm font-extrabold text-white transition active:scale-[0.99]">
                Konfirmasi DP sekarang
              </button>
            )}
            {eDp === 'paid' && (
              <button type="button" onClick={() => setEDp('paid_full')}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3.5 text-sm font-extrabold text-forest ring-2 ring-forest transition active:scale-[0.99]">
                Tandai Lunas (bayar penuh)
              </button>
            )}
            {eDp !== 'cancelled' && <PayMethod value={ePay} onPick={setEPay} />}
            <p className="mt-1.5 text-[12px] text-ink-muted">
              Belum DP = belum bayar · Sudah DP = DP dikonfirmasi, slot aman · Lunas = HTM dibayar penuh · Expired = lewat tenggat · Batal = tidak jadi ikut (data tetap disimpan).
            </p>
          </div>

          <div>
            <label className="v2-label">Level Main</label>
            <button type="button" onClick={() => setENewbie(v => !v)}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold transition
                ${eNewbie ? 'border-transparent bg-forest text-white' : 'border-black/15 bg-white text-ink hover:bg-court-50'}`}>
              <span className="inline-flex items-center gap-2">{eNewbie ? 'Newbie / baru belajar' : 'Sudah bisa main'}</span>
              <span className="text-[11px] font-semibold text-ink-muted">ketuk untuk ubah</span>
            </button>
          </div>

          {/* pindah tim */}
          <div>
            <label className="v2-label">Tim</label>
            <div className="grid grid-cols-2 gap-2">
              {ORDER.map(k => {
                const destCount = players.filter(p => p.team === k && p.roster !== 'waiting' && p.id !== edit.id).length
                const destFull = k !== edit.team && destCount >= cap.maxTeam
                const selected = eTeam === k && !swapWith
                return (
                  <button key={k} type="button" disabled={destFull} onClick={() => { setETeam(k); setSwapWith('') }}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition
                      ${selected ? `border-transparent ring-2 ring-forest ${th(k).soft} text-ink` : 'border-black/15 bg-white text-ink hover:bg-court-50'}
                      ${destFull ? 'cursor-not-allowed opacity-40' : ''}`}>
                    <span className={`h-3 w-3 rounded-full ${th(k).dot}`} /> {th(k).short}
                    {destFull && <span className="text-[11px]">penuh</span>}
                  </button>
                )
              })}
            </div>
          </div>

          {/* TUKAR pemain — untuk kasus tim tujuan penuh (ratakan newbie dsb) */}
          <div>
            <label className="v2-label">Tukar dengan pemain tim lain</label>
            <p className="mb-1.5 text-[12px] text-ink-muted">Pakai ini kalau tim tujuan penuh — tukar posisi {edit.name} dengan salah satu pemain di tim lain.</p>
            <select
              className="v2-input" value={swapWith}
              onChange={e => setSwapWith(e.target.value)}
            >
              <option value="">— tidak menukar —</option>
              {ORDER.filter(t => t !== edit.team).map(t => {
                const members = players.filter(p => p.team === t && p.roster !== 'waiting')
                if (members.length === 0) return null
                return (
                  <optgroup key={t} label={th(t).label}>
                    {members.map(p => (
                      <option key={p.id} value={p.id}>{p.name}{p.roster === 'reserve' ? ' (cadangan)' : ''}{p.position === 'setter' ? ' · toser' : ''}{p.is_newbie ? ' · newbie' : ''}</option>
                    ))}
                  </optgroup>
                )
              })}
            </select>
            {swapWith && <p className="mt-1.5 rounded-xl bg-court-50 px-3 py-2 text-[12px] font-medium text-forest">Mode tukar aktif — pilihan tim/posisi di atas diabaikan; keduanya hanya bertukar tim.</p>}
          </div>

          {/* ubah posisi */}
          <div>
            <label className="v2-label">Posisi</label>
            <div className="grid grid-cols-2 gap-2">
              {POSITIONS.map(pos => {
                const activeSel = ePos === pos.key
                return (
                  <button key={pos.key} type="button" disabled={!!swapWith} onClick={() => setEPos(pos.key)}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition
                      ${activeSel ? 'border-transparent bg-forest text-white' : 'border-black/15 bg-white text-ink hover:bg-court-50'}
                      ${swapWith ? 'cursor-not-allowed opacity-40' : ''}`}>
                    {pos.label}
                  </button>
                )
              })}
            </div>
          </div>

          {eErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{eErr}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button className="v2-btn v2-btn-ghost" onClick={() => setEdit(null)}>Batal</button>
            <button className="v2-btn" disabled={eBusy} onClick={saveEdit}>{eBusy ? 'Menyimpan…' : swapWith ? 'Tukar sekarang' : 'Simpan'}</button>
          </div>
          <button
            disabled={eBusy}
            onClick={() => { const p = edit; setEdit(null); setDel(p) }}
            className="mt-1 w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] font-bold text-rose-600 transition hover:bg-rose-100 active:scale-[0.99] disabled:opacity-50"
          >
            Hapus pemain ini
          </button>
        </Sheet>
      )}

      {/* assign-from-waiting sheet (admin) */}
      {assign && (
        <Sheet title="Update Pemain Waiting" subtitle={assign.name} onClose={() => setAssign(null)}>
          <p className="text-[13px] text-ink-soft">Pindahkan <b className="text-ink">{assign.name}</b> dari waiting list ke sebuah tim. Otomatis jadi inti kalau masih ada slot inti, atau cadangan.</p>

          {/* Status DP pemain waiting — konfirmasi di sini biar bisa langsung ditukar */}
          <div className="rounded-2xl border border-black/10 bg-canvas p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="v2-label mb-0">Status pembayaran</span>
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                assign.dp_status === 'paid_full' ? 'bg-court-100 text-forest'
                : assign.dp_status === 'paid' ? 'bg-emerald-100 text-emerald-700'
                : assign.dp_status === 'cancelled' ? 'bg-slate-200 text-slate-600'
                : assign.dp_status === 'expired' ? 'bg-amber-100 text-amber-700'
                : 'bg-rose-100 text-rose-600'}`}>
                {DP_STATUS[assign.dp_status]?.label ?? assign.dp_status}
              </span>
            </div>
            {assign.dp_status !== 'paid' && assign.dp_status !== 'paid_full' && (
              <p className="mt-1 text-[12px] text-ink-soft">Konfirmasi DP/Lunas dulu supaya pemain ini bisa <b className="text-ink">ditukar</b> dengan pemain tim.</p>
            )}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" disabled={aDpBusy || assign.dp_status === 'paid'} onClick={() => setWaitingDp('paid')}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-bold text-emerald-700 transition hover:bg-emerald-100 active:scale-[0.99] disabled:opacity-40">
                Konfirmasi DP
              </button>
              <button type="button" disabled={aDpBusy || assign.dp_status === 'paid_full'} onClick={() => setWaitingDp('paid_full')}
                className="rounded-xl border border-court-200 bg-court-50 px-3 py-2 text-[13px] font-bold text-forest transition hover:bg-court-100 active:scale-[0.99] disabled:opacity-40">
                Tandai Lunas
              </button>
            </div>
            {assign.dp_status !== 'cancelled' && (
              <PayMethod value={assign.payment_method ?? null} disabled={aDpBusy} onPick={setWaitingPay} />
            )}
            {(assign.dp_status === 'paid' || assign.dp_status === 'paid_full') && (
              <button type="button" disabled={aDpBusy} onClick={() => setWaitingDp('unpaid')}
                className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-1.5 text-[12px] font-semibold text-ink-muted transition hover:bg-canvas active:scale-[0.99] disabled:opacity-40">
                Batalkan status DP (balik Belum DP)
              </button>
            )}
          </div>
          <div>
            <label className="v2-label">Pilih Tim</label>
            <div className="grid grid-cols-2 gap-2">
              {ORDER.map(k => {
                const full = teamActive(k).length >= cap.maxTeam
                return (
                  <button key={k} type="button" disabled={full} onClick={() => setATeam(k)}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition
                      ${aTeam === k ? `border-transparent ring-2 ring-forest ${th(k).soft} text-ink` : 'border-black/15 bg-white text-ink hover:bg-court-50'}
                      ${full ? 'cursor-not-allowed opacity-40' : ''}`}>
                    <span className={`h-3 w-3 rounded-full ${th(k).dot}`} /> {th(k).short} <span className="text-[11px] text-ink-muted">{teamActive(k).length}/{cap.maxTeam}</span>
                    {full && <span className="text-[11px]">penuh</span>}
                  </button>
                )
              })}
            </div>
          </div>
          {aErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{aErr}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button className="v2-btn v2-btn-ghost" onClick={() => setAssign(null)}>Batal</button>
            <button className="v2-btn" disabled={aBusy} onClick={saveAssign}>{aBusy ? 'Memproses…' : 'Masukkan ke tim'}</button>
          </div>

          {/* Tukar dengan pemain tim — hanya untuk waiting yang sudah DP / Lunas */}
          {(assign.dp_status === 'paid' || assign.dp_status === 'paid_full') && (() => {
            const teamPlayers = players.filter(p => p.roster === 'core' || p.roster === 'reserve')
            return (
              <div className="rounded-2xl border border-court-100 bg-court-50/50 p-3">
                <label className="v2-label flex items-center gap-1.5">
                  Tukar dengan pemain tim
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${assign.dp_status === 'paid_full' ? 'bg-court-100 text-forest' : 'bg-emerald-100 text-emerald-700'}`}>
                    {assign.dp_status === 'paid_full' ? 'Lunas' : 'Sudah DP'}
                  </span>
                </label>
                <p className="mb-2 text-[12px] text-ink-soft"><b className="text-ink">{assign.name}</b> naik ke slot pemain terpilih; pemain itu turun ke waiting list. Datanya tidak dihapus.</p>
                {teamPlayers.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-black/10 bg-white/60 px-3 py-3 text-center text-[12px] text-ink-muted">Belum ada pemain inti/cadangan untuk ditukar.</p>
                ) : (
                  <>
                    <select className="v2-input" value={swapTarget} onChange={e => setSwapTarget(e.target.value)}>
                      <option value="">Pilih pemain yang ditukar…</option>
                      {ORDER.map(t => {
                        const inTeam = teamPlayers.filter(p => p.team === t)
                        if (inTeam.length === 0) return null
                        return (
                          <optgroup key={t} label={th(t).label}>
                            {inTeam.map(p => (
                              <option key={p.id} value={p.id}>
                                {p.name} · {p.roster === 'core' ? 'inti' : 'cadangan'}
                              </option>
                            ))}
                          </optgroup>
                        )
                      })}
                    </select>
                    <button className="v2-btn mt-2" disabled={!swapTarget || swBusy} onClick={saveSwap}>
                      {swBusy ? 'Menukar…' : 'Tukar sekarang'}
                    </button>
                  </>
                )}
              </div>
            )
          })()}

          <button type="button" onClick={() => { const p = assign; setAssign(null); setDel(p) }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600 transition active:scale-[0.99]">
            Hapus dari waiting list
          </button>
        </Sheet>
      )}

      {/* audit log sheet (admin) */}
      {logOpen && (
        <Sheet title="Riwayat Perubahan" subtitle="DP, perpindahan tim & slot — terbaru di atas" onClose={() => setLogOpen(false)}>
          {log === null ? (
            <div className="space-y-2">{[0, 1, 2, 3].map(i => <div key={i} className="v2-skeleton h-12" />)}</div>
          ) : log.length === 0 ? (
            <p className="rounded-xl border border-dashed border-black/10 bg-canvas px-3 py-6 text-center text-[13px] text-ink-muted">Belum ada riwayat.</p>
          ) : (
            <ol className="max-h-[60vh] space-y-1.5 overflow-y-auto">
              {log.map(ev => {
                const ico: Record<string, string> = { register: '➕', dp_confirm: '🟢', lunas: '✅', dp_unpaid: '↩️', expire: '', cancel: '⚫', uncancel: '♻️', move_team: '🔀', move_roster: '', swap_waiting: '🔄', delete: '🗑️' }
                return (
                  <li key={ev.id} className="flex items-start gap-2.5 rounded-xl bg-canvas px-3 py-2">
                    <span className="mt-0.5 shrink-0 text-[15px]">{ico[ev.kind] ?? '•'}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink">{ev.player_name ?? '—'}</p>
                      <p className="text-[12px] text-ink-muted">{ev.detail}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] font-medium text-ink-muted">{new Date(ev.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                      <p className={`text-[11px] font-bold uppercase ${ev.actor === 'admin' ? 'text-court-500' : ev.actor === 'public' ? 'text-ink-muted' : 'text-ink-muted'}`}>{ev.actor}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
          <button className="v2-btn v2-btn-ghost" onClick={() => setLogOpen(false)}>Tutup</button>
        </Sheet>
      )}

      {/* delete sheet */}
      {del && (
        <Sheet title="Hapus pemain?" onClose={() => setDel(null)}>
          <p className="text-ink-soft">Yakin ingin menghapus <b className="text-ink">{del.name}</b>{del.roster === 'waiting' ? ' dari waiting list' : ` dari ${th(del.team).label}`}?</p>
          <div className="grid grid-cols-2 gap-3">
            <button className="v2-btn v2-btn-ghost" onClick={() => setDel(null)}>Batal</button>
            <button className="v2-btn v2-btn-danger" onClick={remove}>Hapus</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
