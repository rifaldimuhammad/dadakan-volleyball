import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Schedule } from '../lib/types'
import { fmtDate, fmtTime, scheduleSlug, capacityOf } from '../lib/utils'
import ScheduleFormV2 from '../components-v2/ScheduleFormV2'
import { Ball, Icon } from '../components-v2/brand'
import Sheet from '../components-v2/Sheet'

export default function AdminDashboardV2() {
  const nav = useNavigate()
  const [list, setList] = useState<Schedule[] | null>(null)
  const [counts, setCounts] = useState<Record<string, { active: number; waiting: number; paid: number }>>({})
  const [form, setForm] = useState<Schedule | 'new' | null>(null)
  const [del, setDel] = useState<Schedule | null>(null)
  const [err, setErr] = useState('')
  const [delBusy, setDelBusy] = useState(false)
  const [delErr, setDelErr] = useState('')
  const [tab, setTab] = useState<'next' | 'done'>('next')
  const [toggling, setToggling] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      supabase.from('schedules').select('*').order('date', { ascending: false }),
      supabase.from('players').select('schedule_id, roster, dp_status'),
    ])
    if (s.error || p.error) { console.error(s.error ?? p.error); return setErr('Terjadi kesalahan. Silakan coba lagi.') }
    const c: Record<string, { active: number; waiting: number; paid: number }> = {}
    p.data.forEach((r: { schedule_id: string; roster?: string; dp_status?: string }) => {
      const e = c[r.schedule_id] ?? (c[r.schedule_id] = { active: 0, waiting: 0, paid: 0 })
      if (r.roster === 'waiting') e.waiting++
      else e.active++
      if ((r.dp_status === 'paid' || r.dp_status === 'paid_full') && r.roster !== 'waiting') e.paid++
    })
    setCounts(c); setList(s.data as Schedule[])
  }, [])

  useEffect(() => { load() }, [load])
  const done = () => { setForm(null); load() }
  async function remove() {
    if (!del) return
    setDelBusy(true); setDelErr('')
    // .select() mengembalikan baris yang benar-benar terhapus -> deteksi kasus RLS diam-diam (0 baris).
    const { data, error } = await supabase.from('schedules').delete().eq('id', del.id).select('id')
    setDelBusy(false)
    if (error) {
      console.error(error)
      setDelErr(`Gagal menghapus: ${error.message}`)
      return
    }
    if (!data || data.length === 0) {
      setDelErr('Jadwal tidak terhapus. Sesi admin mungkin sudah kedaluwarsa atau kamu tidak punya izin. Coba keluar lalu masuk lagi.')
      return
    }
    setDel(null); setDelErr(''); load()
  }
  /** Aktif/nonaktif langsung dari kartu. Data pemain tetap tersimpan. */
  async function toggle(s: Schedule) {
    setToggling(s.id); setErr('')
    const status = s.status === 'active' ? 'inactive' : 'active'
    const { data, error } = await supabase.from('schedules').update({ status }).eq('id', s.id).select('id')
    setToggling(null)
    if (error || !data?.length) { console.error(error); return setErr('Status gagal diubah. Coba keluar lalu masuk lagi.') }
    load()
  }
  const today = new Date().toLocaleDateString('sv-SE')
  const upcoming = (list ?? []).filter(s => s.date >= today).reverse()
  const past = (list ?? []).filter(s => s.date < today)
  const shown = tab === 'next' ? upcoming : past
  const tabBtn = (on: boolean) => `flex-1 rounded-full px-4 py-2.5 text-[15px] font-bold transition ${on ? 'bg-forest text-white' : 'text-ink-soft hover:bg-black/5'}`

  async function logout() { await supabase.auth.signOut(); nav('/admin/login') }

  return (
    <div className="v2-root theme-dvt min-h-screen bg-canvas pb-24">
      {/* top bar */}
      <header className="sticky top-0 z-30 bg-forest text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Ball className="h-8 w-8 text-white" />
            <h1 className="whitespace-nowrap text-[16px] max-[420px]:sr-only font-extrabold tracking-[-0.02em]">Admin DVT</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Link to="/admin/akun" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-white/90 transition hover:bg-white/15">
              Akun
            </Link>
            <Link to="/admin/galeri" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-white/90 transition hover:bg-white/15">
              Galeri
            </Link>
            <Link to="/admin/pembayaran" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-white/90 transition hover:bg-white/15">
              Pembayaran
            </Link>
            <button onClick={logout} className="rounded-full px-3 py-2 text-[14px] font-semibold text-white/70 transition hover:bg-white/15 hover:text-white">
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 pt-5">
        {err && <div className="v2-card p-4 text-center text-rose-600">{err}</div>}

        {!list && !err && (
          <div className="space-y-4">{[0, 1].map(i => <div key={i} className="v2-skeleton h-40" />)}</div>
        )}

        {list?.length === 0 && (
          <div className="v2-card flex flex-col items-center gap-2 p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-forest text-white"><Icon name="clock" /></span>
            <p className="font-bold text-ink">Belum ada jadwal</p>
            <p className="text-sm text-ink-muted">Tambahkan jadwal pertamamu lewat tombol di bawah.</p>
          </div>
        )}

        {list && list.length > 0 && (
          <div role="tablist" aria-label="Jadwal" className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
            <button role="tab" aria-selected={tab === 'next'} onClick={() => setTab('next')} className={tabBtn(tab === 'next')}>Akan datang ({upcoming.length})</button>
            <button role="tab" aria-selected={tab === 'done'} onClick={() => setTab('done')} className={tabBtn(tab === 'done')}>Sudah beres ({past.length})</button>
          </div>
        )}
        {list && list.length > 0 && shown.length === 0 && (
          <p className="v2-card p-8 text-center text-ink-muted">{tab === 'next' ? 'Belum ada jadwal yang akan datang.' : 'Belum ada jadwal yang sudah lewat.'}</p>
        )}
        {tab === 'done' && shown.length > 0 && (
          <p className="text-[13px] text-ink-muted">Jadwal yang sudah lewat disimpan untuk recap bulanan. Nonaktifkan saja kalau tidak ingin tampil.</p>
        )}
        {shown.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
        {shown.map((s, i) => {
          const cnt = counts[s.id] ?? { active: 0, waiting: 0, paid: 0 }
          const cap = 4 * capacityOf(s).maxTeam
          const dpOn = (s.dp_amount ?? 0) > 0
          const active = s.status === 'active'
          return (
            <div key={s.id} style={{ animationDelay: `${i * 50}ms` }} className="v2-card animate-fade-up overflow-hidden p-0">
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="space-y-0.5">
                  <p className="text-[19px] font-extrabold tracking-[-0.03em] text-ink">{fmtDate(s.date)}</p>
                  <p className="flex items-center gap-2 text-[15px] text-ink-soft"><Icon name="clock" small />{fmtTime(s.start_time, s.end_time)}</p>
                  <p className="flex items-center gap-2 text-[15px] text-ink-soft"><Icon name="pin" small />{s.location}</p>
                </div>
                <span className={`v2-chip ${active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-ink-muted'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  {active ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-2.5">
                <span className="flex items-center gap-1.5 text-[15px] font-bold text-ink"><Icon name="users" small />{cnt.active}/{cap}</span>
                <span className="text-[13px] text-ink-muted">pemain (inti + cadangan)</span>
                {cnt.waiting > 0 && (
                  <span className="v2-chip bg-slate-100 text-ink-muted">{cnt.waiting} waiting</span>
                )}
                {dpOn && (
                  <span className="v2-chip bg-emerald-50 text-emerald-700" title="Pemain yang sudah konfirmasi DP">{cnt.paid}/{cnt.active} DP</span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 p-3">
                <Link to={`/admin/jadwal/${scheduleSlug(s, list!)}`} className="v2-btn v2-btn-sm">Lihat</Link>
                <button className="v2-btn v2-btn-ghost v2-btn-sm" onClick={() => setForm(s)}>Edit</button>
                <button className="v2-btn v2-btn-ghost v2-btn-sm" disabled={toggling === s.id} onClick={() => toggle(s)}>{toggling === s.id ? '...' : active ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div>
              {/* Hapus hanya untuk jadwal kosong (salah input), supaya data pemain tidak hilang. */}
              {cnt.active + cnt.waiting === 0 && (
                <button className="w-full border-t border-slate-100 py-2.5 text-[13px] font-semibold text-red-600 hover:bg-red-50" onClick={() => setDel(s)}>Hapus jadwal kosong ini</button>
              )}
            </div>
          )
        })}
        </div>
        )}
      </main>

      {/* floating add button */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[.06] bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-5xl">
          <button className="v2-btn" onClick={() => setForm('new')}>+ Tambah Jadwal</button>
        </div>
      </div>

      {form && (
        <Sheet title={form === 'new' ? 'Tambah Jadwal' : 'Edit Jadwal'} onClose={() => setForm(null)}>
          <ScheduleFormV2 initial={form === 'new' ? undefined : form} onDone={done} onCancel={() => setForm(null)} />
        </Sheet>
      )}
      {del && (
        <Sheet title="Hapus jadwal?" onClose={() => { setDel(null); setDelErr('') }}>
          <p className="text-ink-soft">
            Jadwal ini belum punya pemain. Penghapusan <b className="text-ink">tidak dapat dibatalkan</b>.
          </p>
          {delErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{delErr}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button className="v2-btn v2-btn-ghost" disabled={delBusy} onClick={() => { setDel(null); setDelErr('') }}>Batal</button>
            <button className="v2-btn v2-btn-danger" disabled={delBusy} onClick={remove}>{delBusy ? 'Menghapus…' : 'Hapus'}</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
