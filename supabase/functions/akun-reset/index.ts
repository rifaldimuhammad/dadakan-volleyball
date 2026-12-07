// Admin mereset password pemain. Hasilnya password sementara yang dikirim admin lewat WA.
// Pemain wajib membuat password baru setelah masuk (player_profiles.must_change_password).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Tanpa huruf yang mirip (l, 1, o, 0) supaya mudah diketik dari chat.
function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789'
  const r = crypto.getRandomValues(new Uint32Array(8))
  return 'dvt' + Array.from(r, x => abc[x % abc.length]).join('')
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  })
  const { data: isAdmin, error: ae } = await caller.rpc('is_admin')
  if (ae || isAdmin !== true) return json({ error: 'forbidden' }, 403)

  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ error: 'invalid' }, 400) }
  const id = String(b.profile_id ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'invalid' }, 400)

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: prof } = await admin.from('player_profiles').select('id').eq('id', id).maybeSingle()
  if (!prof) return json({ error: 'not_found' }, 404)

  const password = tempPassword()
  const { error } = await admin.auth.admin.updateUserById(id, { password })
  if (error) { console.error(error); return json({ error: 'server' }, 500) }
  await admin.from('player_profiles').update({ must_change_password: true }).eq('id', id)
  return json({ password })
})
