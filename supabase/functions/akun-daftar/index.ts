// Daftar akun pemain: nama, nomor WA, password. Tanpa email/SMS.
// Akun dibuat dengan email sintetis <62nomor>@pemain.dadakan-volleyball.pages.dev yang sudah dikonfirmasi,
// jadi konfirmasi email untuk pendaftaran biasa tetap menyala.
import { createClient } from 'npm:@supabase/supabase-js@2'

const DOMAIN = 'pemain.dadakan-volleyball.pages.dev'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function normPhone(p: string) {
  let d = p.replace(/\D/g, '')
  if (d.startsWith('620')) d = '62' + d.slice(3)
  else if (d.startsWith('62')) { /* sudah benar */ }
  else if (d.startsWith('0')) d = '62' + d.slice(1)
  else d = '62' + d
  return d
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ error: 'invalid' }, 400) }

  const name = String(b.name ?? '').replace(/\s+/g, ' ').trim()
  const phone = normPhone(String(b.phone ?? ''))
  const password = String(b.password ?? '')
  if (!name || name.length > 40) return json({ error: 'invalid_name' }, 400)
  if (!/^62[0-9]{8,13}$/.test(phone)) return json({ error: 'invalid_phone' }, 400)
  if (password.length < 8 || password.length > 72) return json({ error: 'weak_password' }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: taken } = await admin.from('player_profiles').select('id').eq('phone', phone).maybeSingle()
  if (taken) return json({ error: 'phone_taken' }, 409)

  const { data, error } = await admin.auth.admin.createUser({ email: `${phone}@${DOMAIN}`, password, email_confirm: true, user_metadata: { name } })
  if (error || !data.user) {
    if (error && /already|registered|exists/i.test(error.message)) return json({ error: 'phone_taken' }, 409)
    console.error(error)
    return json({ error: 'server' }, 500)
  }
  const { error: pe } = await admin.from('player_profiles').insert({ id: data.user.id, name, phone })
  if (pe) {
    console.error(pe)
    await admin.auth.admin.deleteUser(data.user.id)
    return pe.code === '23505' ? json({ error: 'phone_taken' }, 409) : json({ error: 'server' }, 500)
  }
  return json({ ok: true })
})
