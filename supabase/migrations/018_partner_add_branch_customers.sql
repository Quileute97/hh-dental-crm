-- ============================================================================
-- SUPABASE MIGRATION 018: CTV TỰ THÊM KHÁCH HÀNG VÀO NHÁNH CỦA MÌNH
-- Nguyên tắc nghiệp vụ:
--   - Cộng tác viên (CTV / partner): NHẬN HOA HỒNG (8% / 6% / 4% / 3% + 2% QL nếu chỉ định)
--   - Khách hàng (customer): KHÔNG NHẬN HOA HỒNG (0%), chỉ tích lũy chi tiêu nâng hạng
--     và sở hữu Mã ID đồng nhất (<MÃ_REF>-KH<SỐ>) + Thẻ Thành Viên / Voucher riêng.
--   - CTV được phép thêm khách hàng mới vào ĐÚNG nhánh của mình (owner_partner_id = my_partner_id())
--     nhưng KHÔNG được sửa/xóa khách của CTV khác và KHÔNG được tự ghi lượt chi tiêu (visits).
-- ============================================================================

begin;

-- 1. RLS Policy: Cho phép vai trò partner INSERT khách hàng vào ĐÚNG nhánh của chính mình
drop policy if exists customers_partner_insert on public.customers;
create policy customers_partner_insert on public.customers
  for insert
  to authenticated
  with check (
    (select auth.uid()) is not null
    and my_role() = 'partner'
    and owner_partner_id = my_partner_id()
    and status in ('arrived', 'lead')
  );

-- 2. RPC SECURITY INVOKER (tôn trọng đầy đủ RLS):
--    Thêm khách hàng vào nhánh CTV, tự động tính depth & sinh Mã ID đồng nhất <MÃ_REF>-KH<SỐ>
create or replace function public.partner_add_branch_customer(
  p_name text,
  p_phone text,
  p_owner_partner_id uuid default null,
  p_referrer_customer_id uuid default null,
  p_treatment text default null,
  p_id uuid default null,
  p_code text default null
)
returns public.customers
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := my_role();
  v_owner_id uuid;
  v_partner_code text;
  v_parent_depth int := 0;
  v_parent_owner uuid;
  v_depth int := 1;
  v_max_seq int := 0;
  v_next_seq int := 1;
  v_code text;
  v_clean_name text := trim(coalesce(p_name, ''));
  v_clean_phone text := trim(coalesce(p_phone, ''));
  v_created public.customers;
begin
  if v_uid is null then
    raise exception 'Yêu cầu đăng nhập để thêm khách hàng.';
  end if;

  if v_role not in ('admin', 'frontdesk', 'partner') then
    raise exception 'Bạn không có quyền thêm khách hàng vào nhánh.';
  end if;

  if v_clean_name = '' or v_clean_phone = '' then
    raise exception 'Vui lòng nhập đầy đủ họ tên và số điện thoại khách hàng.';
  end if;

  -- Ràng buộc nhánh: CTV chỉ được thêm vào đúng nhánh của chính mình
  if v_role = 'partner' then
    v_owner_id := my_partner_id();
    if v_owner_id is null then
      raise exception 'Tài khoản CTV chưa được liên kết với mã Cộng tác viên.';
    end if;
    if p_owner_partner_id is not null and p_owner_partner_id <> v_owner_id then
      raise exception 'Cộng tác viên chỉ được thêm khách hàng vào nhánh của chính mình.';
    end if;
  else
    v_owner_id := p_owner_partner_id;
    if v_owner_id is null then
      raise exception 'Vui lòng chọn Cộng tác viên sở hữu nhánh.';
    end if;
  end if;

  select upper(code) into v_partner_code
  from public.partners
  where id = v_owner_id
  limit 1;

  if v_partner_code is null or v_partner_code = '' then
    raise exception 'Không tìm thấy Cộng tác viên sở hữu nhánh.';
  end if;

  -- Nếu có khách hàng giới thiệu trong chuỗi: bắt buộc cùng nhánh CTV
  if p_referrer_customer_id is not null then
    select coalesce(depth, 1), owner_partner_id
      into v_parent_depth, v_parent_owner
    from public.customers
    where id = p_referrer_customer_id
    limit 1;

    if v_parent_owner is null then
      raise exception 'Không tìm thấy khách hàng giới thiệu.';
    end if;
    if v_parent_owner <> v_owner_id then
      raise exception 'Khách hàng giới thiệu phải thuộc cùng nhánh của Cộng tác viên.';
    end if;

    v_depth := v_parent_depth + 1;
  else
    v_depth := 1;
  end if;

  -- Tính số thứ tự kế tiếp cho Mã ID đồng nhất <MÃ_REF>-KH<SỐ>
  select coalesce(max(
    case
      when code ~ ('^' || regexp_replace(v_partner_code, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '-KH[0-9]+$')
      then substring(code from '-KH([0-9]+)$')::int
      else 0
    end
  ), 0)
  into v_max_seq
  from public.customers
  where owner_partner_id = v_owner_id;

  v_next_seq := v_max_seq + 1;

  if p_code is not null
     and upper(trim(p_code)) ~ ('^' || regexp_replace(v_partner_code, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '-KH[0-9]+$')
     and not exists (select 1 from public.customers where upper(code) = upper(trim(p_code)))
  then
    v_code := upper(trim(p_code));
  else
    v_code := v_partner_code || '-KH' || lpad(v_next_seq::text, 4, '0');
    while exists (select 1 from public.customers where upper(code) = v_code) loop
      v_next_seq := v_next_seq + 1;
      v_code := v_partner_code || '-KH' || lpad(v_next_seq::text, 4, '0');
    end loop;
  end if;

  insert into public.customers (
    id,
    code,
    name,
    phone,
    owner_partner_id,
    referrer_customer_id,
    depth,
    treatment,
    status
  )
  values (
    coalesce(p_id, gen_random_uuid()),
    v_code,
    v_clean_name,
    v_clean_phone,
    v_owner_id,
    p_referrer_customer_id,
    v_depth,
    nullif(trim(coalesce(p_treatment, '')), ''),
    'arrived'
  )
  returning * into v_created;

  -- Ghi log kiểm toán (không fail nếu RLS audit_logs khác cấu hình)
  begin
    insert into public.audit_logs (action, entity, payload, actor)
    values (
      'PARTNER_ADD_BRANCH_CUSTOMER',
      'CUSTOMER',
      jsonb_build_object(
        'customer_id', v_created.id,
        'customer_code', v_created.code,
        'owner_partner_id', v_created.owner_partner_id,
        'referrer_customer_id', v_created.referrer_customer_id,
        'depth', v_created.depth
      ),
      v_uid
    );
  exception when others then
    null;
  end;

  return v_created;
end;
$$;

revoke execute on function public.partner_add_branch_customer(text, text, uuid, uuid, text, uuid, text) from public;
grant execute on function public.partner_add_branch_customer(text, text, uuid, uuid, text, uuid, text) to authenticated, service_role;

commit;
