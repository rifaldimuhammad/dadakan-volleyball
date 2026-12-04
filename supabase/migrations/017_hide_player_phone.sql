-- 017_hide_player_phone.sql
-- Nomor telepon pemain hanya bisa dibaca admin, lewat admin_player_phones().
-- IDEMPOTEN. Bagian revoke dijalankan setelah kode yang tidak memakai select('*') online.
-- Kolom baru di players harus di-grant sendiri supaya bisa dibaca website.
create or replace function public.admin_player_phones(p_schedule_id uuid)
returns table (id uuid, phone text) language sql stable security definer set search_path = public as $$
  select p.id, p.phone from public.players p where p.schedule_id = p_schedule_id and public.is_admin();
$$;
revoke execute on function public.admin_player_phones(uuid) from public, anon;
grant execute on function public.admin_player_phones(uuid) to authenticated;

revoke select on public.players from anon, authenticated;
grant select (id, schedule_id, team, name, name_normalized, created_at, paid, position, is_newbie, roster, dp_status, dp_confirmed_at, payment_method)
  on public.players to anon, authenticated;
