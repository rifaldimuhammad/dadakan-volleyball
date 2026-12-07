import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Team } from './types'

/** Akun pemain memakai email sintetis dari nomor WA (lihat edge function akun-daftar). */
const ACCOUNT_DOMAIN = 'pemain.dadakan-volleyball.pages.dev'

export interface MyProfile { id: string; name: string; phone: string; avatar_url: string | null; must_change_password: boolean; disabled: boolean; created_at: string }
export interface MySession { schedule_id: string; date: string; start_time: string; end_time: string; location: string; status: 'active' | 'inactive'; team: Team; roster: 'core' | 'reserve' | 'waiting'; position: 'setter' | 'spiker'; dp_status: string }
/** Profil yang boleh dilihat publik. */
export interface PublicProfile { id: string; name: string; avatar_url: string | null }

/** Nomor Indonesia ke format 62xxx. Sama dengan norm_phone() di database. */
export function normPhone(p: string) {
  let d = p.replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('620')) d = '62' + d.slice(3)
  else if (d.startsWith('62')) { /* sudah benar */ }
  else if (d.startsWith('0')) d = '62' + d.slice(1)
  else d = '62' + d
  return d
}
const validPhone = (p: string) => /^62[0-9]{8,13}$/.test(normPhone(p))

interface Ctx {
  ready: boolean
  session: Session | null
  profile: MyProfile | null
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}
const AccountCtx = createContext<Ctx>({ ready: false, session: null, profile: null, refresh: async () => {}, signOut: async () => {} })

export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<MyProfile | null>(null)
  const [ready, setReady] = useState(false)

  const load = useCallback(async (s: Session | null) => {
    if (!s) return setProfile(null)
    const { data, error } = await supabase.rpc('my_profile')
    if (error) console.error(error)
    setProfile((data as MyProfile | null) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => { setSession(data.session); await load(data.session); setReady(true) })
    // Jangan memanggil supabase langsung di dalam callback ini (bisa macet); tunda dulu.
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      setSession(s)
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') setTimeout(() => load(s))
    })
    return () => sub.subscription.unsubscribe()
  }, [load])

  const refresh = useCallback(() => load(session), [load, session])
  const signOut = useCallback(async () => { await supabase.auth.signOut(); setProfile(null) }, [])
  return <AccountCtx.Provider value={{ ready, session, profile, refresh, signOut }}>{children}</AccountCtx.Provider>
}

export const useAccount = () => useContext(AccountCtx)

const NET = 'Koneksi bermasalah. Coba lagi.'

export async function signIn(phone: string, password: string): Promise<string | null> {
  if (!validPhone(phone)) return 'Nomor WA belum benar. Contoh: 081234567890.'
  if (!password) return 'Isi password.'
  const { error } = await supabase.auth.signInWithPassword({ email: `${normPhone(phone)}@${ACCOUNT_DOMAIN}`, password })
  if (!error) return null
  if (/invalid login/i.test(error.message)) return 'Nomor WA atau password salah.'
  if (/rate|too many/i.test(error.message)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
  console.error(error)
  return NET
}

export async function signUp(name: string, phone: string, password: string): Promise<string | null> {
  if (!name.trim()) return 'Isi nama kamu.'
  if (!validPhone(phone)) return 'Nomor WA belum benar. Contoh: 081234567890.'
  if (password.length < 8) return 'Password minimal 8 karakter.'
  const { error } = await supabase.functions.invoke('akun-daftar', { body: { name, phone, password } })
  if (error) {
    let code = ''
    try { code = (await (error as { context?: Response }).context?.json())?.error ?? '' } catch { /* bukan JSON */ }
    if (code === 'phone_taken') return 'Nomor WA ini sudah punya akun. Silakan masuk, atau minta admin reset password.'
    if (code === 'invalid_phone') return 'Nomor WA belum benar. Contoh: 081234567890.'
    if (code === 'weak_password') return 'Password minimal 8 karakter.'
    if (code === 'invalid_name') return 'Nama maksimal 40 huruf.'
    if (code) return 'Akun gagal dibuat. Coba lagi sebentar lagi.'
    console.error(error)
    return NET
  }
  return signIn(phone, password)
}

/** Ganti password akun sendiri, lalu hapus tanda wajib ganti. */
export async function changePassword(password: string, again: string): Promise<string | null> {
  if (password.length < 8) return 'Password minimal 8 karakter.'
  if (password !== again) return 'Kedua password belum sama.'
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    if (/different from the old/i.test(error.message)) return 'Password baru harus beda dari yang lama.'
    console.error(error); return NET
  }
  await supabase.rpc('password_changed')
  return null
}

/** Foto dipotong kotak dan dikecilkan ke 128x128 di HP. Hasilnya sekitar 5-8 KB. */
export async function compressAvatar(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const side = Math.min(bmp.width, bmp.height)
  // Turun bertahap supaya hasil kecil tetap halus.
  let src: CanvasImageSource = bmp, sx = (bmp.width - side) / 2, sy = (bmp.height - side) / 2, ss = side
  for (let size = Math.min(1024, side); ; size = Math.max(128, Math.round(size / 2))) {
    const c = document.createElement('canvas'); c.width = c.height = size
    const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'
    g.drawImage(src, sx, sy, ss, ss, 0, 0, size, size)
    src = c; sx = 0; sy = 0; ss = size
    if (size === 128) break
  }
  bmp.close()
  const canvas = src as HTMLCanvasElement
  const blob = (type: string, q: number) => new Promise<Blob | null>(r => canvas.toBlob(r, type, q))
  for (const q of [0.82, 0.7, 0.55]) {
    const b = await blob('image/webp', q)
    if (b && b.type === 'image/webp' && b.size < 45_000) return b
  }
  const j = await blob('image/jpeg', 0.8) // Safari lama tanpa WebP
  if (!j) throw new Error('compress')
  return j
}

/** Simpan foto baru, pasang di profil, lalu hapus foto lama. */
export async function uploadAvatar(profile: MyProfile, file: File): Promise<string | null> {
  let img: Blob
  try { img = await compressAvatar(file) } catch { return 'Foto ini tidak bisa dibaca. Coba foto lain (JPG atau PNG).' }
  const ext = img.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${profile.id}/${Date.now()}.${ext}`
  const up = await supabase.storage.from('avatars').upload(path, img, { contentType: img.type, cacheControl: '31536000', upsert: false })
  if (up.error) { console.error(up.error); return 'Foto gagal diupload. Coba lagi.' }
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
  const { error } = await supabase.from('player_profiles').update({ avatar_url: url }).eq('id', profile.id)
  if (error) { console.error(error); return 'Foto gagal disimpan. Coba lagi.' }
  const old = profile.avatar_url?.split('/avatars/')[1]
  if (old) await supabase.storage.from('avatars').remove([decodeURIComponent(old)])
  return null
}
