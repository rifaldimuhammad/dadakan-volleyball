-- 018_match_scores.sql
-- Skor tiap pertandingan dalam satu sesi. match_no mengikuti urutan buildRounds (0 = pertandingan pertama).
-- played_on = tanggal sesi. Skor = jumlah poin semua set dalam satu pertandingan 30 menit.
-- Diisi admin, dibaca publik (leaderboard per sesi). IDEMPOTEN.
create table if not exists public.match_scores (
  schedule_id uuid not null references public.schedules(id) on delete cascade,
  match_no int not null check (match_no >= 0),
  team_a text not null check (team_a in ('red','blue','yellow','green')),
  team_b text not null check (team_b in ('red','blue','yellow','green')),
  played_on date not null,
  score_a int not null check (score_a between 0 and 999),
  score_b int not null check (score_b between 0 and 999),
  updated_at timestamptz not null default now(),
  primary key (schedule_id, match_no)
);
alter table public.match_scores enable row level security;

-- Skor bukan data pribadi; publik boleh baca semua supaya leaderboard tetap utuh
-- walau jadwal lama dinonaktifkan.
drop policy if exists "publik lihat skor" on public.match_scores;
create policy "publik lihat skor" on public.match_scores for select to anon, authenticated using (true);
drop policy if exists "admin kelola skor" on public.match_scores;
create policy "admin kelola skor" on public.match_scores for all to authenticated using (is_admin()) with check (is_admin());

revoke all on public.match_scores from anon, authenticated;
grant select on public.match_scores to anon, authenticated;
grant insert, update, delete on public.match_scores to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'match_scores') then
    alter publication supabase_realtime add table public.match_scores;
  end if;
end $$;
