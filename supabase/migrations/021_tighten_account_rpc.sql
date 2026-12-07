-- 021_tighten_account_rpc.sql
-- Fungsi akun hanya untuk pemain yang sudah masuk. Supabase memberi izin eksekusi ke anon secara default.
revoke execute on function public.my_profile() from anon;
revoke execute on function public.password_changed() from anon;
revoke execute on function public.my_sessions() from anon;
revoke execute on function public.admin_player_profiles() from anon;
revoke execute on function public.admin_set_profile_disabled(uuid, boolean) from anon;
revoke execute on function public.player_active(uuid) from anon;
revoke execute on function public.link_profile_history() from anon, authenticated;
