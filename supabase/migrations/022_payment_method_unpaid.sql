-- 022_payment_method_unpaid.sql
-- Cara bayar boleh dicatat sebelum bayar (mis. "bayar cash di tempat").
-- Hanya dikosongkan kalau pemain batal. IDEMPOTEN. Prasyarat: 016_payment_method.sql
create or replace function public.clear_payment_method() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.dp_status = 'cancelled' then new.payment_method := null; end if;
  return new;
end $$;
