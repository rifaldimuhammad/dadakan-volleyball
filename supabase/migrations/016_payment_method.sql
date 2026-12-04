-- 016_payment_method.sql
-- Cara bayar pemain: 'qris' atau 'cash'. NULL = belum dicatat. Diisi admin.
-- IDEMPOTEN. Prasyarat: 012_dp_lunas.sql
alter table public.players add column if not exists payment_method text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'players_payment_method_chk') then
    alter table public.players add constraint players_payment_method_chk
      check (payment_method in ('qris', 'cash'));
  end if;
end $$;

-- Pemain yang kembali belum bayar tidak menyimpan cara bayar lama.
-- Nama trigger diawali zz supaya jalan setelah trg_sync_paid_dp.
create or replace function public.clear_payment_method() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.dp_status not in ('paid', 'paid_full') then new.payment_method := null; end if;
  return new;
end $$;

drop trigger if exists trg_zz_clear_payment_method on public.players;
create trigger trg_zz_clear_payment_method before insert or update on public.players
  for each row execute function public.clear_payment_method();
