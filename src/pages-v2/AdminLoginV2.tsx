import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Ball } from '../components-v2/brand'

export default function AdminLoginV2() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) {
      console.error(error)
      return setErr(/fetch|network/i.test(error.message)
        ? 'Tidak dapat terhubung. Periksa koneksi internet kamu dan coba lagi.'
        : 'Email atau kata sandi salah.')
    }
    nav('/admin')
  }

  return (
    <div className="v2-root theme-dvt grid min-h-screen place-items-center bg-forest px-5">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-white text-forest"><Ball className="h-9 w-9" /></div>
          <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.04em]">Admin Panel</h1>
          <p className="mt-2 text-[15px] text-white/75">Masuk untuk mengelola jadwal & pemain</p>
        </div>

        <form onSubmit={submit} className="v2-card space-y-4 p-6">
          <div>
            <label className="v2-label">Email</label>
            <input type="email" required className="v2-input" placeholder="admin@contoh.com"
              value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="v2-label">Kata Sandi</label>
            <input type="password" required className="v2-input" placeholder="••••••••"
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {err && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{err}</p>}
          <button className="v2-btn" disabled={busy}>{busy ? 'Memuat…' : 'Masuk'}</button>
        </form>
      </div>
    </div>
  )
}
