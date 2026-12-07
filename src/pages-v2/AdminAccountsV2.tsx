import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { waLink } from '../lib/utils'
import { Icon } from '../components-v2/brand'
import Avatar from '../components-v2/Avatar'
import Sheet from '../components-v2/Sheet'

interface Account { id: string; name: string; phone: string; avatar_url: string | null; disabled: boolean; must_change_password: boolean; created_at: string; sessions: number; friends: number }

/** /admin/akun: daftar akun pemain, reset password, nonaktifkan akun. */
export default function AdminAccountsV2() {
  const [list, setList] = useState<Account[] | null>(null)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [reset, setReset] = useState<Account | null>(null)
  const [temp, setTemp] = useState('')
  const [busy, setBusy] = useState(false)
  const [rErr, setRErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_player_profiles')
    if (error) { console.error(error); return setErr('Daftar akun gagal dimuat. Coba keluar lalu masuk lagi.') }
    setList((data as Account[]) ?? []); setErr('')
  }, [])
  useEffect(() => { load() }, [load])

  async function doReset() {
    if (!reset) return
    setBusy(true); setRErr('')
    const { data, error } = await supabase.functions.invoke('akun-reset', { body: { profile_id: reset.id } })
    setBusy(false)
    if (error || !data?.password) { console.error(error); return setRErr('Reset gagal. Coba lagi.') }
    setTemp(data.password); load()
  }
  async function toggle(a: Account) {
    const { data, error } = await supabase.rpc('admin_set_profile_disabled', { p_id: a.id, p_disabled: !a.disabled })
    if (error || data !== 'ok') { console.error(error); return setErr('Status akun gagal diubah.') }
    load()
  }

  const term = q.trim().toLowerCase()
  const shown = (list ?? []).filter(a => !term || a.name.toLowerCase().includes(term) || a.phone.includes(term.replace(/^0/, '62')))
  const msg = (a: Account, pw: string) => `${waLink(a.phone)}?text=${encodeURIComponent(`Halo ${a.name}, password akun DVT kamu sudah direset.\nPassword sementara: ${pw}\nMasuk di ${window.location.origin}/masuk lalu buat password baru.`)}`

  return (
    <div className="v2-root theme-dvt min-h-screen bg-canvas pb-16">
      <header className="sticky top-0 z-30 bg-forest text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3.5">
          <Link to="/admin" className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/15" aria-label="Kembali"><Icon name="left" small /></Link>
          <h1 className="text-[16px] font-extrabold tracking-[-0.02em]">Akun pemain {list ? `(${list.length})` : ''}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 pt-5">
        <input className="v2-input" placeholder="Cari nama atau nomor WA" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari akun" />
        {err && <p className="v2-card p-4 text-center text-rose-600">{err}</p>}
        {!list && !err && <div className="v2-skeleton h-40" />}
        {list && shown.length === 0 && <p className="v2-card p-8 text-center text-ink-muted">{list.length ? 'Tidak ada yang cocok.' : 'Belum ada akun pemain.'}</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map(a => (
            <li key={a.id} className={`v2-card p-4 ${a.disabled ? 'opacity-60' : ''}`}>
              <div className="flex items-center gap-3">
                <Avatar url={a.avatar_url} name={a.name} className="h-12 w-12 text-[18px]" />
                <div className="min-w-0 flex-1">
                  <Link to={`/pemain/${a.id}`} className="block truncate text-[17px] font-extrabold text-ink hover:underline">{a.name}</Link>
                  <a href={waLink(a.phone)} target="_blank" rel="noreferrer" className="text-[14px] text-ink-soft underline">{a.phone.replace(/^62/, '0')}</a>
                </div>
                {a.disabled && <span className="v2-chip bg-slate-100 text-ink-muted">Nonaktif</span>}
              </div>
              <p className="mt-2 text-[13px] text-ink-muted">{a.sessions} kali main{a.friends ? `, bawa ${a.friends} teman` : ''}{a.must_change_password ? ', menunggu ganti password' : ''}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="v2-btn v2-btn-ghost v2-btn-sm" onClick={() => { setReset(a); setTemp(''); setRErr('') }}>Reset password</button>
                <button className={`v2-btn v2-btn-ghost v2-btn-sm ${a.disabled ? '' : '!text-red-600'}`} onClick={() => toggle(a)}>{a.disabled ? 'Aktifkan' : 'Nonaktifkan'}</button>
              </div>
            </li>
          ))}
        </ul>
      </main>

      {reset && (
        <Sheet title="Reset password" subtitle={reset.name} onClose={() => setReset(null)}>
          {temp ? (
            <>
              <p className="text-ink-soft">Password sementara. Kirim ke pemain, nanti dia diminta membuat password baru saat masuk.</p>
              <p className="select-all rounded-2xl bg-canvas py-4 text-center font-mono text-[26px] font-bold tracking-wider text-ink">{temp}</p>
              <a href={msg(reset, temp)} target="_blank" rel="noreferrer" className="v2-btn w-full">Kirim lewat WA</a>
              <button className="v2-btn v2-btn-ghost w-full" onClick={() => setReset(null)}>Selesai</button>
            </>
          ) : (
            <>
              <p className="text-ink-soft">Password lama tidak bisa dipakai lagi. Kamu akan dapat password sementara untuk dikirim ke {reset.name}.</p>
              {rErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{rErr}</p>}
              <div className="grid grid-cols-2 gap-3">
                <button className="v2-btn v2-btn-ghost" onClick={() => setReset(null)}>Batal</button>
                <button className="v2-btn" disabled={busy} onClick={doReset}>{busy ? 'Mereset…' : 'Reset'}</button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </div>
  )
}
