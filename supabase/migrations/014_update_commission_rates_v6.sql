-- ============================================================================
-- SUPABASE MIGRATION 014: CẬP NHẬT CHÍNH SÁCH HOA HỒNG & THƯỞNG QUẢN LÝ
-- 1. Đối tác kinh doanh (Hoa hồng chuỗi khách):
--    - F1 (Trực tiếp): 8%
--    - F2 (Gián tiếp 1): 6%
--    - F3 (Gián tiếp 2): 4%
--    - F4 - Fn (Mở rộng): 3%
-- 2. Quản lý kinh doanh:
--    - Thưởng thêm 2% doanh thu của Đối tác do mình bảo trợ ra (thay vì 4%)
--    - Chỉ áp dụng với CTV được chỉ định (mặc định: Nguyễn Minh Đạt & Thân Thái Đức)
-- ============================================================================

-- 1. Cập nhật hàm ctv_rate(d int)
create or replace function ctv_rate(d int) returns numeric
language sql immutable as $$ 
  select case 
    when d <= 1 then 8 
    when d = 2 then 6 
    when d = 3 then 4 
    else 3 
  end 
$$;

revoke execute on function ctv_rate(int) from public;
revoke execute on function ctv_rate(int) from anon;
grant execute on function ctv_rate(int) to authenticated, service_role;

-- 2. Cập nhật hàm compute_month(text) trên Postgres
create or replace function compute_month(p_month text)
returns table(
  partner_id uuid,
  own_revenue bigint,
  branch_revenue bigint,
  commission bigint,
  branch_fee bigint,
  total bigint
)
language plpgsql security definer set search_path = public as $$
declare
  v_role text := my_role();
  v_pid uuid := my_partner_id();
begin
  if auth.uid() is null then
    raise exception 'Yêu cầu đăng nhập để truy cập số liệu tính toán.';
  end if;

  if p_month !~ '^\d{4}-\d{2}$' then
    raise exception 'Định dạng tháng không hợp lệ (YYYY-MM).';
  end if;

  if v_role in ('admin', 'accountant') then
    return query
    with recursive
    period as (
      select v.*, c.depth, c.owner_partner_id
      from visits v join customers c on c.id = v.customer_id
      where v.occurred_at >= (p_month || '-01')::timestamptz
        and v.occurred_at <  ((p_month || '-01')::timestamptz + interval '1 month')
    ),
    own as (
      select p.id as pid, coalesce(sum(period.amount), 0)::bigint as rev
      from partners p left join period on period.owner_partner_id = p.id
      group by p.id
    ),
    comm as (
      select p.id as pid,
             coalesce(sum(round(period.amount * ctv_rate(period.depth) / 100.0)), 0)::bigint as commission
      from partners p left join period on period.owner_partner_id = p.id
      group by p.id
    ),
    down as (
      select p.id as root, p.id as node from partners p
      union all
      select d.root, ch.id from down d join partners ch on ch.parent_id = d.node
    ),
    branch as (
      select d.root as pid, coalesce(sum(o.rev), 0)::bigint as rev
      from down d join own o on o.pid = d.node
      group by d.root
    ),
    fee as (
      select p.parent_id as pid, round(coalesce(sum(b.rev), 0) * 0.02)::bigint as fee
      from partners p
      join branch b on b.pid = p.id
      join partners parent_p on parent_p.id = p.parent_id
      where p.parent_id is not null
        and coalesce(parent_p.is_designated_manager, false) = true
      group by p.parent_id
    )
    select p.id, o.rev, b.rev, c.commission, coalesce(f.fee, 0),
           (c.commission + coalesce(f.fee, 0))::bigint
    from partners p
    join own o on o.pid = p.id
    join branch b on b.pid = p.id
    join comm c on c.pid = p.id
    left join fee f on f.pid = p.id;
  elsif v_role = 'partner' and v_pid is not null then
    return query
    with recursive
    period as (
      select v.*, c.depth, c.owner_partner_id
      from visits v join customers c on c.id = v.customer_id
      where v.occurred_at >= (p_month || '-01')::timestamptz
        and v.occurred_at <  ((p_month || '-01')::timestamptz + interval '1 month')
    ),
    own as (
      select p.id as pid, coalesce(sum(period.amount), 0)::bigint as rev
      from partners p left join period on period.owner_partner_id = p.id
      where p.id = v_pid
      group by p.id
    ),
    comm as (
      select p.id as pid,
             coalesce(sum(round(period.amount * ctv_rate(period.depth) / 100.0)), 0)::bigint as commission
      from partners p left join period on period.owner_partner_id = p.id
      where p.id = v_pid
      group by p.id
    ),
    down as (
      select p.id as root, p.id as node from partners p where p.id = v_pid
      union all
      select d.root, ch.id from down d join partners ch on ch.parent_id = d.node
    ),
    branch as (
      select d.root as pid, coalesce(sum(o.rev), 0)::bigint as rev
      from down d join (
        select p.id as pid, coalesce(sum(period.amount), 0)::bigint as rev
        from partners p left join period on period.owner_partner_id = p.id
        group by p.id
      ) o on o.pid = d.node
      where d.root = v_pid
      group by d.root
    ),
    fee as (
      select p.parent_id as pid, round(coalesce(sum(b_all.rev), 0) * 0.02)::bigint as fee
      from partners p
      join (
        with recursive all_down as (
          select p2.id as root, p2.id as node from partners p2
          union all
          select ad.root, ch2.id from all_down ad join partners ch2 on ch2.parent_id = ad.node
        )
        select ad.root as pid, coalesce(sum(o2.rev), 0)::bigint as rev
        from all_down ad join (
          select p3.id as pid, coalesce(sum(period.amount), 0)::bigint as rev
          from partners p3 left join period on period.owner_partner_id = p3.id
          group by p3.id
        ) o2 on o2.pid = ad.node
        group by ad.root
      ) b_all on b_all.pid = p.id
      join partners parent_p on parent_p.id = p.parent_id
      where p.parent_id = v_pid
        and coalesce(parent_p.is_designated_manager, false) = true
      group by p.parent_id
    )
    select p.id, coalesce(o.rev, 0)::bigint, coalesce(b.rev, 0)::bigint, coalesce(c.commission, 0)::bigint, coalesce(f.fee, 0)::bigint,
           (coalesce(c.commission, 0) + coalesce(f.fee, 0))::bigint
    from partners p
    left join own o on o.pid = p.id
    left join branch b on b.pid = p.id
    left join comm c on c.pid = p.id
    left join fee f on f.pid = p.id
    where p.id = v_pid;
  else
    raise exception 'Không có quyền truy cập dữ liệu tính toán hoa hồng.';
  end if;
end $$;

revoke execute on function compute_month(text) from public;
revoke execute on function compute_month(text) from anon;
grant execute on function compute_month(text) to authenticated, service_role;
