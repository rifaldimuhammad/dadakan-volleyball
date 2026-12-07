-- 020_player_accounts.sql
-- Akun pemain (opsional): daftar/masuk pakai nama, nomor WA, dan password.
-- Akun dibuat oleh edge function akun-daftar (service role) dengan email sintetis
-- "<62nomor>@pemain.dadakan-volleyball.pages.dev", jadi tidak ada email/SMS yang dikirim.
-- Nomor WA tidak pernah terbaca publik. IDEMPOTEN.

-- ---------- Nomor WA ke format 62xxx ----------
create or replace function public.norm_phone(p text) returns text
language sql immutable set search_path = public as $$
  select case
    when d = '' then ''
    when d like '620%' then '62' || substr(d, 4)
    when d like '62%' then d
    when d like '0%' then '62' || substr(d, 2)
    else '62' || d end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') d) x;
$$;

-- ---------- Profil ----------
create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  phone text not null unique check (phone ~ '^62[0-9]{8,13}$'),
  avatar_url text check (avatar_url is null or length(avatar_url) < 300),
  must_change_password boolean not null default false,
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.player_profiles enable row level security;

-- Akun ada dan tidak dinonaktifkan admin. Security definer supaya policy tidak butuh izin kolom.
create or replace function public.player_active(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from player_profiles where id = p and not disabled);
$$;

drop policy if exists "publik lihat profil" on public.player_profiles;
create policy "publik lihat profil" on public.player_profiles for select to anon, authenticated using (true);
drop policy if exists "ubah profil sendiri" on public.player_profiles;
-- Foto hanya boleh dari folder milik sendiri di bucket avatars.
create policy "ubah profil sendiri" on public.player_profiles for update to authenticated using (id = auth.uid() and player_active(id))
  with check (id = auth.uid() and (avatar_url is null or avatar_url like '%/storage/v1/object/public/avatars/' || id::text || '/%'));

-- Publik hanya boleh baca kolom aman; nomor WA lewat RPC.
revoke all on public.player_profiles from anon, authenticated;
grant select (id, name, avatar_url, created_at) on public.player_profiles to anon, authenticated;
grant update (name, avatar_url) on public.player_profiles to authenticated;

-- ---------- Tautan pemain ke akun ----------
alter table public.players add column if not exists profile_id uuid references public.player_profiles(id) on delete set null;
alter table public.players add column if not exists added_by uuid references public.player_profiles(id) on delete set null;
create index if not exists players_profile_idx on public.players(profile_id);
create index if not exists players_added_by_idx on public.players(added_by);
grant select (profile_id, added_by) on public.players to anon, authenticated;

-- Satu akun hanya satu slot per sesi.
create unique index if not exists players_one_slot_per_profile on public.players(schedule_id, profile_id) where profile_id is not null;

-- ---------- Wajib login per jadwal (default mati) ----------
alter table public.schedules add column if not exists require_login boolean not null default false;

-- ---------- Riwayat lama ikut tersambung saat akun dibuat ----------
create or replace function public.link_profile_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Satu baris per sesi (pendaftaran paling awal), sesuai index unik di atas.
  update players p set profile_id = new.id
  from (select distinct on (schedule_id) id from players
        where profile_id is null and norm_phone(phone) = new.phone
        order by schedule_id, created_at) x
  where p.id = x.id
    and not exists (select 1 from players q where q.schedule_id = p.schedule_id and q.profile_id = new.id);
  return new;
end $$;
drop trigger if exists player_profiles_link_history on public.player_profiles;
create trigger player_profiles_link_history after insert on public.player_profiles for each row execute function public.link_profile_history();

-- ---------- Daftar sesi ----------
-- p_self = true: daftar diri sendiri pakai data akun. Selain itu: daftar tamu/teman.
drop function if exists public.register_player(uuid, text, text, text, text, boolean, boolean);
create or replace function public.register_player(
  p_schedule_id uuid, p_team text, p_name text, p_phone text, p_position text,
  p_is_newbie boolean, p_waiting boolean default false, p_self boolean default false)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_name text; v_norm text; v_phone text; v_pos text; v_newbie boolean;
  v_status text; v_req boolean; v_core_size int; v_max_team int; v_max_wait int;
  v_team_count int; v_core int; v_setters int; v_waiting int; v_roster text;
  v_me player_profiles; v_profile uuid; v_added uuid;
begin
  select * into v_me from player_profiles where id = auth.uid();
  if found and v_me.disabled then return 'disabled'; end if;

  if coalesce(p_self, false) then
    if v_me.id is null then return 'login_required'; end if;
    v_name := v_me.name; v_phone := v_me.phone; v_profile := v_me.id;
  else
    v_name  := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
    v_phone := btrim(regexp_replace(coalesce(p_phone,''), '[^0-9+]', '', 'g'));
    v_added := v_me.id;
    -- Teman yang sudah punya akun langsung tertaut ke profilnya.
    select id into v_profile from player_profiles where phone = norm_phone(v_phone);
  end if;
  v_norm   := lower(v_name);
  v_pos    := lower(btrim(coalesce(p_position,'')));
  v_newbie := coalesce(p_is_newbie, false);

  if v_name = '' or length(v_name) > 40 then return 'invalid'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then return 'invalid_phone'; end if;
  if v_pos not in ('setter','spiker') then return 'invalid_position'; end if;
  if p_team not in ('red','blue','yellow','green') then return 'error'; end if;

  select status, coalesce(require_login, false), coalesce(core_size, 6), coalesce(max_per_team, 9), coalesce(max_waiting, 5)
    into v_status, v_req, v_core_size, v_max_team, v_max_wait
    from schedules where id = p_schedule_id for update;
  if not found then return 'error'; end if;
  if v_status <> 'active' and not is_admin() then return 'error'; end if;
  if v_req and v_me.id is null and not is_admin() then return 'login_required'; end if;

  if v_profile is not null and exists (select 1 from players where schedule_id = p_schedule_id and profile_id = v_profile) then
    return case when coalesce(p_self, false) then 'already' else 'friend_already' end;
  end if;
  if exists (select 1 from players where schedule_id = p_schedule_id and name_normalized = v_norm) then return 'duplicate'; end if;

  if coalesce(p_waiting, false) then
    select count(*) into v_waiting from players where schedule_id = p_schedule_id and team = p_team and roster = 'waiting';
    if v_waiting >= v_max_wait then return 'waiting_full'; end if;
    insert into players (schedule_id, team, name, name_normalized, phone, position, is_newbie, roster, profile_id, added_by)
    values (p_schedule_id, p_team, v_name, v_norm, v_phone, v_pos, v_newbie, 'waiting', v_profile, v_added);
    return 'ok_waiting';
  end if;

  select count(*) filter (where roster in ('core','reserve')),
         count(*) filter (where roster = 'core'),
         count(*) filter (where roster = 'core' and position = 'setter')
    into v_team_count, v_core, v_setters
    from players where schedule_id = p_schedule_id and team = p_team;
  if v_team_count >= v_max_team then return 'full'; end if;
  if v_core = v_core_size - 1 and v_setters = 0 and v_pos <> 'setter' then return 'need_setter'; end if;
  v_roster := case when v_core < v_core_size then 'core' else 'reserve' end;

  insert into players (schedule_id, team, name, name_normalized, phone, position, is_newbie, roster, profile_id, added_by)
  values (p_schedule_id, p_team, v_name, v_norm, v_phone, v_pos, v_newbie, v_roster, v_profile, v_added);
  return case when v_roster = 'reserve' then 'ok_reserve' else 'ok' end;
exception when unique_violation then return 'duplicate';
end $$;
revoke all on function public.register_player(uuid,text,text,text,text,boolean,boolean,boolean) from public;
grant execute on function public.register_player(uuid,text,text,text,text,boolean,boolean,boolean) to anon, authenticated;

-- ---------- Data akun sendiri ----------
create or replace function public.my_profile() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('id', id, 'name', name, 'phone', phone, 'avatar_url', avatar_url,
    'must_change_password', must_change_password, 'disabled', disabled, 'created_at', created_at)
  from player_profiles where id = auth.uid();
$$;

create or replace function public.password_changed() returns void
language sql security definer set search_path = public as $$
  update player_profiles set must_change_password = false where id = auth.uid();
$$;

-- Riwayat dan jadwal mendatang milik akun sendiri (termasuk sesi nonaktif).
create or replace function public.my_sessions() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('schedule_id', s.id, 'date', s.date, 'start_time', s.start_time, 'end_time', s.end_time,
    'location', s.location, 'status', s.status, 'team', p.team, 'roster', p.roster, 'position', p.position, 'dp_status', p.dp_status)
    order by s.date desc, s.start_time desc), '[]')
  from players p join schedules s on s.id = p.schedule_id
  where p.profile_id = auth.uid() and p.dp_status <> 'cancelled';
$$;

-- ---------- Profil publik (dibuka dari daftar pemain) ----------
create or replace function public.player_profile(p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  with pr as (select * from player_profiles where id = p_id and not disabled),
  h as (
    select s.date, p.team from players p join schedules s on s.id = p.schedule_id
    where p.profile_id = p_id and p.roster <> 'waiting' and p.dp_status <> 'cancelled' and s.date <= current_date
  )
  select json_build_object(
    'id', pr.id, 'name', pr.name, 'avatar_url', pr.avatar_url, 'since', pr.created_at,
    'sessions', (select count(*) from h),
    'first', (select min(date) from h),
    'team', (select team from h group by team order by count(*) desc, team limit 1),
    'recent', (select coalesce(json_agg(json_build_object('date', date, 'team', team) order by date desc), '[]') from (select * from h order by date desc limit 5) r)
  ) from pr;
$$;

-- ---------- Admin ----------
create or replace function public.admin_player_profiles() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return (select coalesce(json_agg(json_build_object('id', pr.id, 'name', pr.name, 'phone', pr.phone, 'avatar_url', pr.avatar_url,
    'disabled', pr.disabled, 'must_change_password', pr.must_change_password, 'created_at', pr.created_at,
    'sessions', (select count(*) from players p where p.profile_id = pr.id and p.roster <> 'waiting' and p.dp_status <> 'cancelled'),
    'friends', (select count(*) from players p where p.added_by = pr.id)) order by pr.created_at desc), '[]') from player_profiles pr);
end $$;

create or replace function public.admin_set_profile_disabled(p_id uuid, p_disabled boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then return 'forbidden'; end if;
  update player_profiles set disabled = coalesce(p_disabled, false) where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end $$;

revoke execute on function public.my_profile() from public;
revoke execute on function public.password_changed() from public;
revoke execute on function public.my_sessions() from public;
revoke execute on function public.player_profile(uuid) from public;
revoke execute on function public.admin_player_profiles() from public;
revoke execute on function public.admin_set_profile_disabled(uuid, boolean) from public;
revoke execute on function public.link_profile_history() from public;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.password_changed() to authenticated;
grant execute on function public.my_sessions() to authenticated;
grant execute on function public.player_profile(uuid) to anon, authenticated;
grant execute on function public.admin_player_profiles() to authenticated;
grant execute on function public.admin_set_profile_disabled(uuid, boolean) to authenticated;
grant execute on function public.norm_phone(text) to anon, authenticated;
revoke execute on function public.player_active(uuid) from public;
grant execute on function public.player_active(uuid) to authenticated;

-- ---------- Foto profil ----------
-- Foto dikecilkan di HP (128x128 WebP, ~5-8 KB). Server menolak yang lebih dari 50 KB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 51200, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 51200, allowed_mime_types = array['image/webp', 'image/jpeg'];

drop policy if exists "avatar milik sendiri: tambah" on storage.objects;
create policy "avatar milik sendiri: tambah" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
    and public.player_active(auth.uid()));
drop policy if exists "avatar milik sendiri: ubah" on storage.objects;
create policy "avatar milik sendiri: ubah" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar milik sendiri: hapus" on storage.objects;
create policy "avatar milik sendiri: hapus" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar milik sendiri: lihat" on storage.objects;
create policy "avatar milik sendiri: lihat" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
