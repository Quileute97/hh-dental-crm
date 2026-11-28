-- ============================================================================
-- SUPABASE MIGRATION 015: HỖ TRỢ CHỐT SỔ TỪNG ĐỐI TÁC (SETTLE INDIVIDUAL PARTNER)
-- ============================================================================

create or replace function settle_partner(
  p_month text,
  p_partner_id uuid,
  p_force boolean default true
)
returns setof settlements
language plpgsql security definer set search_path = public as $$
declare
  v_role text := my_role();
begin
  if auth.uid() is null then
    raise exception 'Yêu cầu đăng nhập để thực hiện chức năng này.';
  end if;

  if v_role not in ('admin', 'accountant') then
    raise exception 'Không có quyền thực hiện chốt sổ đối tác.';
  end if;

  if p_month !~ '^\d{4}-\d{2}$' then
    raise exception 'Định dạng tháng không hợp lệ (YYYY-MM).';
  end if;

  if p_partner_id is null then
    raise exception 'partner_id không được để trống.';
  end if;

  -- Xóa bản ghi cũ nếu có để chốt lại
  delete from settlements where month = p_month and partner_id = p_partner_id;

  -- Ghi nhận snapshot mới từ compute_month cho riêng đối tác này
  insert into settlements(month, partner_id, partner_code, partner_name,
                          own_revenue, branch_revenue, commission, branch_fee, total, settled_by)
  select p_month, cm.partner_id, p.code, p.name,
         cm.own_revenue, cm.branch_revenue, cm.commission, cm.branch_fee, cm.total, auth.uid()
  from compute_month(p_month) cm
  join partners p on p.id = cm.partner_id
  where cm.partner_id = p_partner_id;

  -- Ghi audit logs
  insert into audit_logs(action, entity, payload, actor)
  values (
    'PARTNER_SETTLED',
    'SETTLEMENT',
    jsonb_build_object('month', p_month, 'partner_id', p_partner_id, 'forced', p_force),
    auth.uid()
  );

  return query
  select * from settlements where month = p_month and partner_id = p_partner_id;
end $$;

revoke execute on function settle_partner(text, uuid, boolean) from public;
revoke execute on function settle_partner(text, uuid, boolean) from anon;
grant execute on function settle_partner(text, uuid, boolean) to authenticated, service_role;
