-- ============================================================================
-- SUPABASE MIGRATION 016: BỔ SUNG CỘT ẢNH QR NGÂN HÀNG CHO ĐỐI TÁC (bank_qr_image)
-- ============================================================================

begin;

alter table public.partners add column if not exists bank_qr_image text;

create or replace function update_my_partner_kyc(
  p_id_card_front text default null,
  p_id_card_back text default null,
  p_bank_name text default null,
  p_bank_account_no text default null,
  p_bank_account_name text default null,
  p_bank_qr_image text default null
)
returns setof public.partners
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := my_role();
  v_pid uuid := my_partner_id();
begin
  if auth.uid() is null then
    raise exception 'Yêu cầu đăng nhập để cập nhật hồ sơ đối tác.';
  end if;

  if v_pid is null or v_role not in ('partner', 'admin') then
    raise exception 'Tài khoản chưa liên kết hồ sơ đối tác hợp lệ.';
  end if;

  update public.partners
  set
    id_card_front = nullif(trim(coalesce(p_id_card_front, '')), ''),
    id_card_back = nullif(trim(coalesce(p_id_card_back, '')), ''),
    bank_qr_image = nullif(trim(coalesce(p_bank_qr_image, '')), ''),
    bank_name = coalesce(nullif(trim(p_bank_name), ''), bank_name),
    bank_account_no = coalesce(p_bank_account_no, bank_account_no),
    bank_account_name = coalesce(p_bank_account_name, bank_account_name)
  where id = v_pid;

  return query select * from public.partners where id = v_pid;
end;
$$;

revoke execute on function update_my_partner_kyc(text, text, text, text, text, text) from public;
revoke execute on function update_my_partner_kyc(text, text, text, text, text, text) from anon;
grant execute on function update_my_partner_kyc(text, text, text, text, text, text) to authenticated, service_role;

commit;
