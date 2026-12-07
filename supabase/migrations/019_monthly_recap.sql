-- 019_monthly_recap.sql
-- Recap bulanan bergaya story. Dihitung di database karena sesi lama tidak terbaca publik.
-- Hanya mengeluarkan angka dan nama pemain (nama memang tampil di halaman jadwal), tidak pernah nomor telepon.
-- Prasyarat: 018_match_scores.sql. IDEMPOTEN.

-- Bulan yang punya pemain, terbaru dulu.
create or replace function public.recap_months()
returns table (month date, sessions int)
language sql stable security definer set search_path = public as $$
  select date_trunc('month', s.date)::date, count(distinct s.id)::int
  from schedules s join players p on p.schedule_id = s.id
  where p.roster <> 'waiting' and p.dp_status <> 'cancelled' and s.date <= current_date
  group by 1 order by 1 desc;
$$;

-- Recap satu bulan. p_month = tanggal mana saja di bulan itu.
create or replace function public.monthly_recap(p_month date)
returns json
language sql stable security definer set search_path = public as $$
  with s as (
    select * from schedules
    where date >= date_trunc('month', p_month) and date < date_trunc('month', p_month) + interval '1 month' and date <= current_date
  ), p as (
    select p.*, s.date, s.start_time from players p join s on s.id = p.schedule_id
    where p.roster <> 'waiting' and p.dp_status <> 'cancelled'
  ), m as (
    select ms.* from match_scores ms join s on s.id = ms.schedule_id
  ), tp as (
    select team, sum(pts)::int pts, sum(win)::int wins from (
      select team_a team, score_a pts, (score_a > score_b)::int win from m
      union all select team_b, score_b, (score_b > score_a)::int from m
    ) x group by team
  )
  select json_build_object(
    'month', date_trunc('month', p_month)::date,
    'sessions', (select count(*) from s where exists (select 1 from p where p.schedule_id = s.id)),
    'slots', (select count(*) from p),
    'players', (select count(distinct name_normalized) from p),
    'newbies', (select count(distinct name_normalized) from p where is_newbie),
    'setters', (select count(*) from p where position = 'setter'),
    'morning', (select count(distinct schedule_id) from p where start_time < '12:00'),
    'evening', (select count(distinct schedule_id) from p where start_time >= '12:00'),
    'busiest', (select json_build_object('date', date, 'start', start_time, 'players', count(*)) from p group by schedule_id, date, start_time order by count(*) desc, date limit 1),
    'teams', (select json_object_agg(team, n) from (select team, count(*) n from p group by team) t),
    'top', (select coalesce(json_agg(json_build_object('name', name, 'sessions', n) order by n desc, name), '[]') from (
      select min(name) name, count(distinct schedule_id) n from p group by name_normalized order by n desc, min(name) limit 5) t),
    'points', (select coalesce(json_agg(json_build_object('team', team, 'points', pts, 'wins', wins) order by pts desc), '[]') from tp),
    'matches', (select count(*) from m),
    'total_points', (select coalesce(sum(score_a + score_b), 0) from m),
    'best_match', (select json_build_object('date', s.date, 'a', team_a, 'b', team_b, 'sa', score_a, 'sb', score_b) from m join s on s.id = m.schedule_id order by score_a + score_b desc limit 1)
  );
$$;

-- Recap pribadi berdasarkan nama persis (huruf besar-kecil diabaikan).
create or replace function public.monthly_recap_player(p_month date, p_name text)
returns json
language sql stable security definer set search_path = public as $$
  with s as (
    select * from schedules
    where date >= date_trunc('month', p_month) and date < date_trunc('month', p_month) + interval '1 month' and date <= current_date
  ), p as (
    select p.*, s.date from players p join s on s.id = p.schedule_id
    where p.roster <> 'waiting' and p.dp_status <> 'cancelled'
  ), me as (
    select * from p where name_normalized = lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')))
  ), rank as (
    select name_normalized, count(distinct schedule_id) n, rank() over (order by count(distinct schedule_id) desc) r from p group by name_normalized
  )
  select case when not exists (select 1 from me) then null else json_build_object(
    'name', (select name from me order by date desc limit 1),
    'sessions', (select count(distinct schedule_id) from me),
    'first', (select min(date) from me),
    'team', (select team from me group by team order by count(*) desc, team limit 1),
    'teams', (select json_object_agg(team, n) from (select team, count(*) n from me group by team) t),
    'position', (select position from me group by position order by count(*) desc limit 1),
    'rank', (select r from rank where name_normalized = (select name_normalized from me limit 1)),
    'of', (select count(*) from rank),
    'team_points', (select coalesce(sum(case when ms.team_a = me.team then ms.score_a when ms.team_b = me.team then ms.score_b end), 0)
                    from me join match_scores ms on ms.schedule_id = me.schedule_id and me.team in (ms.team_a, ms.team_b))
  ) end;
$$;

revoke execute on function public.recap_months() from public;
revoke execute on function public.monthly_recap(date) from public;
revoke execute on function public.monthly_recap_player(date, text) from public;
grant execute on function public.recap_months() to anon, authenticated;
grant execute on function public.monthly_recap(date) to anon, authenticated;
grant execute on function public.monthly_recap_player(date, text) to anon, authenticated;
