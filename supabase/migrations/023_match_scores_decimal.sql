-- 023_match_scores_decimal.sql
-- Skor pertandingan boleh pecahan (diketik dengan koma, mis. 12,5). Maks 2 angka di belakang koma.
-- Melebarkan int -> numeric; data lama tetap utuh. IDEMPOTEN.
alter table public.match_scores drop constraint if exists match_scores_score_a_check;
alter table public.match_scores drop constraint if exists match_scores_score_b_check;
alter table public.match_scores alter column score_a type numeric(6,2) using score_a::numeric;
alter table public.match_scores alter column score_b type numeric(6,2) using score_b::numeric;
alter table public.match_scores add constraint match_scores_score_a_check check (score_a between 0 and 999.99);
alter table public.match_scores add constraint match_scores_score_b_check check (score_b between 0 and 999.99);
