import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { changePassword, signIn, signUp, uploadAvatar, useAccount, type MyProfile, type MySession } from '../lib/account'
import { fmtDate, fmtTime } from '../lib/utils'
import { CLUB_INFO } from '../components-v2/info'
import { JERSEY } from '../components-v2/jersey'
import PublicHeader from '../components-v2/PublicHeader'
import Avatar from '../components-v2/Avatar'
import JerseyIcon from '../components-v2/JerseyIcon'
import { ProfileCard } from '../components-v2/PlayerProfile'
import { Icon } from '../components-v2/brand'

const today = () => new Date().toLocaleDateString('sv-SE')
/** Hanya izinkan tujuan di dalam situs ini. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/profil')

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="v2-root theme-dvt min-h-screen bg-canvas">
      <PublicHeader />
      <main className="mx-auto max-w-md space-y-5 px-4 pb-16 pt-6">{children}</main>
    </div>
  )
}

function Err({ text }: { text: string }) {
  return text ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{text}</p> : null
}

/** /masuk: masuk atau daftar akun pakai nama, nomor WA, dan password. */
export default function MasukPage() {
  const { ready, profile } = useAccount()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const nav = useNavigate()
  const [mode, setMode] = useState<'masuk' | 'daftar'>(params.get('mode') === 'daftar' ? 'daftar' : 'masuk')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (ready && profile) return <Navigate to={profile.must_change_password ? '/profil' : next} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    const e2 = mode === 'masuk' ? await signIn(phone, pass) : await signUp(name, phone, pass)
    setBusy(false)
    if (e2) return setErr(e2)
    nav(next, { replace: true })
  }

  return (
    <Shell>
      <div>
        <h1 className="text-[34px] font-extrabold leading-tight tracking-[-0.04em] text-ink">{mode === 'masuk' ? 'Masuk' : 'Bikin akun'}</h1>
        <p className="mt-1 text-[15px] text-ink-soft">{mode === 'masuk' ? 'Pakai nomor WA dan password akunmu.' : 'Sekali bikin, ambil slot cukup sekali klik dan riwayat mainmu tersimpan.'}</p>
      </div>
      <div role="tablist" className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
        {(['masuk', 'daftar'] as const).map(m => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setErr('') }}
            className={`flex-1 rounded-full py-2.5 text-[15px] font-bold transition ${mode === m ? 'bg-forest text-white' : 'text-ink-soft'}`}>{m === 'masuk' ? 'Masuk' : 'Bikin akun'}</button>
        ))}
      </div>
      <form onSubmit={submit} className="v2-card space-y-4 p-5">
        {mode === 'daftar' && (
          <div>
            <label htmlFor="ak-name" className="v2-label">Nama</label>
            <input id="ak-name" className="v2-input" autoComplete="name" maxLength={40} placeholder="Nama yang tampil di daftar pemain" value={name} onChange={e => setName(e.target.value)} />
          </div>
        )}
        <div>
          <label htmlFor="ak-phone" className="v2-label">Nomor WA</label>
          <input id="ak-phone" className="v2-input" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="08xxxxxxxxxx" value={phone} onChange={e => setPhone(e.target.value)} />
          {mode === 'daftar' && <p className="mt-1 text-[12px] text-ink-muted">Hanya admin yang bisa melihat nomormu.</p>}
        </div>
        <div>
          <label htmlFor="ak-pass" className="v2-label">Password</label>
          <div className="relative">
            <input id="ak-pass" className="v2-input pr-20" type={show ? 'text' : 'password'} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} minLength={8} maxLength={72} placeholder={mode === 'daftar' ? 'Minimal 8 karakter' : ''} value={pass} onChange={e => setPass(e.target.value)} />
            <button type="button" onClick={() => setShow(s => !s)} className="absolute inset-y-0 right-2 my-auto h-9 rounded-full px-3 text-[13px] font-bold text-ink-soft">{show ? 'Sembunyi' : 'Lihat'}</button>
          </div>
        </div>
        <Err text={err} />
        <button className="v2-btn w-full" disabled={busy}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Bikin akun'}</button>
        {mode === 'masuk' && (
          <p className="text-center text-[13px] text-ink-muted">Lupa password? <a className="font-bold text-ink underline" href={`${CLUB_INFO.waLink}?text=${encodeURIComponent('Halo Mas, saya lupa password akun DVT. Nomor WA akun saya: ')}`} target="_blank" rel="noreferrer">Minta reset ke admin</a></p>
        )}
      </form>
    </Shell>
  )
}

function ChangePassword({ forced, embedded, onDone }: { forced?: boolean; embedded?: boolean; onDone: () => void }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(''); setOk(false)
    const e2 = await changePassword(a, b)
    setBusy(false)
    if (e2) return setErr(e2)
    setA(''); setB(''); setOk(true); onDone()
  }
  return (
    <form onSubmit={submit} className={embedded ? 'space-y-4' : 'v2-card space-y-4 p-5'}>
      <div>
        <h2 className={embedded ? 'text-[16px] font-bold text-ink' : 'text-[20px] font-extrabold tracking-[-0.03em] text-ink'}>{forced ? 'Buat password baru' : 'Ganti password'}</h2>
        {forced && <p className="mt-1 text-[14px] text-ink-soft">Kamu masuk pakai password sementara dari admin. Buat password baru dulu supaya akunmu aman.</p>}
      </div>
      <div>
        <label htmlFor="pw-a" className="v2-label">Password baru</label>
        <input id="pw-a" className="v2-input" type="password" autoComplete="new-password" minLength={8} maxLength={72} placeholder="Minimal 8 karakter" value={a} onChange={e => setA(e.target.value)} />
      </div>
      <div>
        <label htmlFor="pw-b" className="v2-label">Ulangi password baru</label>
        <input id="pw-b" className="v2-input" type="password" autoComplete="new-password" maxLength={72} value={b} onChange={e => setB(e.target.value)} />
      </div>
      <Err text={err} />
      {ok && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">Password sudah diganti.</p>}
      <button className="v2-btn w-full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan password'}</button>
    </form>
  )
}

/** Pesan WA ke admin untuk minta batal, lengkap dengan link profil. */
export function cancelLink(p: { id: string; name: string }, s: MySession) {
  const text = `Halo Mas ${CLUB_INFO.contactName}, saya ${p.name} mau minta batal main ${fmtDate(s.date)} jam ${fmtTime(s.start_time, s.end_time)}, Tim ${JERSEY[s.team].short}.\nProfil: ${window.location.origin}/pemain/${p.id}`
  return `${CLUB_INFO.waLink}?text=${encodeURIComponent(text)}`
}

export function useMySessions(profile: MyProfile | null) {
  const [list, setList] = useState<MySession[] | null>(null)
  useEffect(() => {
    if (!profile) return setList(null)
    supabase.rpc('my_sessions').then(({ data, error }) => { if (error) console.error(error); setList((data as MySession[]) ?? []) })
  }, [profile])
  return list
}

const rosterLabel = (r: MySession['roster']) => (r === 'waiting' ? 'Waiting list' : r === 'reserve' ? 'Cadangan' : 'Inti')

/** /profil: foto, nama, jadwal mendatang, riwayat main, ganti password. */
export function ProfilPage() {
  const { ready, profile, refresh, signOut } = useAccount()
  const sessions = useMySessions(profile)
  const nav = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [nameMsg, setNameMsg] = useState('')
  const [photoErr, setPhotoErr] = useState('')
  const [uploading, setUploading] = useState(false)
  const [tab, setTab] = useState<'next' | 'past'>('next')
  useEffect(() => { if (profile) setName(profile.name) }, [profile])

  if (!ready) return <Shell><div className="v2-skeleton h-60" /></Shell>
  if (!profile) return <Navigate to="/masuk?next=/profil" replace />
  if (profile.must_change_password) return <Shell><ChangePassword forced onDone={refresh} /></Shell>

  const upcoming = (sessions ?? []).filter(s => s.date >= today() && s.status === 'active').reverse()
  const past = (sessions ?? []).filter(s => s.date < today() && s.roster !== 'waiting')

  async function pick(f: File | undefined) {
    if (!f || !profile) return
    setUploading(true); setPhotoErr('')
    const e = await uploadAvatar(profile, f)
    setUploading(false)
    if (e) return setPhotoErr(e)
    refresh()
  }
  async function saveName(e: FormEvent) {
    e.preventDefault()
    const v = name.replace(/\s+/g, ' ').trim()
    if (!v || v.length > 40) return setNameMsg('Nama 1–40 huruf.')
    const { error } = await supabase.from('player_profiles').update({ name: v }).eq('id', profile!.id)
    if (error) { console.error(error); return setNameMsg('Nama gagal disimpan. Coba lagi.') }
    setNameMsg('Nama tersimpan. Pendaftaran berikutnya memakai nama ini.'); refresh()
  }

  return (
    <Shell>
      <section className="v2-card p-5">
        <div className="flex items-center gap-4">
          <button onClick={() => file.current?.click()} disabled={uploading} aria-label="Ganti foto profil" className="relative shrink-0 rounded-full">
            <Avatar url={profile.avatar_url} name={profile.name} className="h-24 w-24 text-[32px]" />
            <span className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full border-4 border-white bg-forest text-white"><Icon name="camera" small /></span>
          </button>
          <div className="min-w-0">
            <p className="truncate text-[24px] font-extrabold tracking-[-0.03em] text-ink">{profile.name}</p>
            <button onClick={() => file.current?.click()} disabled={uploading} className="mt-1 text-[14px] font-bold text-ink underline">{uploading ? 'Mengupload…' : profile.avatar_url ? 'Ganti foto' : 'Pasang foto'}</button>
          </div>
        </div>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
        {photoErr ? <div className="mt-3"><Err text={photoErr} /></div> : <p className="mt-3 text-[12px] text-ink-muted">Foto apa saja boleh, otomatis dikecilkan. Foto tampil di daftar pemain.</p>}
      </section>

      <section className="v2-card overflow-hidden p-0">
        <div role="tablist" aria-label="Jadwal dan riwayat" className="m-3 flex gap-1 rounded-full bg-canvas p-1">
          <button role="tab" aria-selected={tab === 'next'} onClick={() => setTab('next')} className={`flex-1 rounded-full py-2.5 text-[14px] font-bold transition ${tab === 'next' ? 'bg-white text-ink shadow-sm' : 'text-ink-soft'}`}>Jadwal kamu{sessions ? ` (${upcoming.length})` : ''}</button>
          <button role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')} className={`flex-1 rounded-full py-2.5 text-[14px] font-bold transition ${tab === 'past' ? 'bg-white text-ink shadow-sm' : 'text-ink-soft'}`}>Riwayat main{sessions ? ` (${past.length})` : ''}</button>
        </div>
        {!sessions && <div className="v2-skeleton mx-3 mb-3 h-20" />}
        {sessions && tab === 'next' && (upcoming.length === 0
          ? <p className="px-5 pb-6 pt-2 text-center text-ink-soft">Belum ada jadwal. <Link to="/jadwal" className="font-bold text-ink underline">Ambil slot</Link></p>
          : <ul className="divide-y divide-black/[.06] px-4 pb-2">
              {upcoming.map(s => (
                <li key={s.schedule_id} className="py-3">
                  <Link to={`/jadwal/${s.schedule_id}`} className="flex items-center gap-3">
                    <JerseyIcon team={s.team} className="h-10 w-auto shrink-0" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] text-ink">{fmtDate(s.date)}</b>
                      <span className="block text-[13px] text-ink-soft">{fmtTime(s.start_time, s.end_time)}, Tim {JERSEY[s.team].short}, {rosterLabel(s.roster).toLowerCase()}</span>
                    </span>
                    <Icon name="right" small />
                  </Link>
                  <a href={cancelLink(profile, s)} target="_blank" rel="noreferrer" className="ml-[52px] mt-1 inline-block text-[13px] font-bold text-ink-soft underline underline-offset-2 hover:text-ink">Minta batal ke admin</a>
                </li>
              ))}
            </ul>)}
        {sessions && tab === 'past' && (past.length === 0
          ? <p className="px-5 pb-6 pt-2 text-center text-ink-soft">Riwayat muncul setelah kamu main.</p>
          : <ul className="divide-y divide-black/[.06] px-4 pb-2">
              {past.map(s => (
                <li key={s.schedule_id} className="flex items-center gap-3 py-3">
                  <JerseyIcon team={s.team} className="h-8 w-auto shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{fmtDate(s.date)}</span>
                  <span className="shrink-0 text-[13px] font-bold text-ink-soft">{JERSEY[s.team].short}</span>
                </li>
              ))}
            </ul>)}
      </section>

      <section className="v2-card space-y-5 p-5">
        <h2 className="text-[20px] font-extrabold tracking-[-0.03em] text-ink">Informasi akun</h2>
        <form onSubmit={saveName} className="space-y-2">
          <label htmlFor="pf-name" className="block text-[16px] font-bold text-ink">Nama</label>
          <div className="flex gap-2">
            <input id="pf-name" className="v2-input min-w-0 flex-1" maxLength={40} value={name} onChange={e => { setName(e.target.value); setNameMsg('') }} />
            <button className="v2-btn v2-btn-ghost !w-auto shrink-0 px-5" disabled={name.trim() === profile.name}>Simpan</button>
          </div>
          {nameMsg && <p className="text-[13px] text-ink-soft">{nameMsg}</p>}
        </form>
        <div>
          <p className="text-[16px] font-bold text-ink">Nomor WA</p>
          <p className="mt-1 text-[15px] text-ink-soft">{profile.phone.replace(/^62/, '0')} <span className="text-[13px] text-ink-muted">hanya admin yang bisa lihat</span></p>
        </div>
        <hr className="border-black/[.07]" />
        <ChangePassword embedded onDone={() => {}} />
      </section>

      <button onClick={async () => { await signOut(); nav('/jadwal') }} className="v2-btn v2-btn-ghost w-full">Keluar</button>
    </Shell>
  )
}

/** /pemain/:id: profil publik, dibuka dari link di pesan minta batal. */
export function PemainPage() {
  const { id } = useParams()
  return <Shell><ProfileCard id={id ?? ''} /></Shell>
}
