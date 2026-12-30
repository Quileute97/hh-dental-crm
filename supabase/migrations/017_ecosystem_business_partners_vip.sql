-- ============================================================================
-- SUPABASE MIGRATION 017: HỆ SINH THÁI ĐỐI TÁC KINH DOANH, MÃ KH ĐỒNG NHẤT & VIP
-- 1. Mở rộng CRM thành Hệ sinh thái đa Đối tác Kinh doanh (Business Partners):
--    - Khởi tạo bảng business_partners & đơn vị mặc định "Nha Khoa Toàn Mỹ" (NKTM)
--    - Chuyển toàn bộ dữ liệu services & visits cũ về "Nha Khoa Toàn Mỹ"
--    - Cho phép thêm Đối tác Kinh doanh mới (VD: Salon tóc Newhair) với gói dịch vụ riêng
-- 2. Chuẩn hóa Mã ID khách hàng đồng nhất gắn với Mã REF của CTV ban đầu:
--    - Định dạng: <MÃ_REF_CTV>-KH<SỐ> (VD: REF-N5JY-KH0001)
-- 3. Hàm tính cấp bậc Đặc Quyền Thành Viên 5 hạng theo tổng chi tiêu tích lũy toàn hệ sinh thái:
--    - Classic (< 5tr), Gold (5tr - < 10tr), Platinum (10tr - 100tr), Signature (> 100tr - 1 tỷ), Infinite (> 1 tỷ)
-- ============================================================================

begin;

-- 1. Bảng Đối Tác Kinh Doanh Cung Cấp Dịch Vụ (Business Partners)
create table if not exists public.business_partners (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  category text not null default 'Nha khoa',
  phone text,
  address text,
  description text,
  active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_business_partners_category on public.business_partners(category);
create index if not exists idx_business_partners_active on public.business_partners(active);

-- Bật RLS & Phân quyền Data API cho bảng business_partners
alter table public.business_partners enable row level security;

grant select on public.business_partners to anon, authenticated, service_role;
grant insert, update, delete on public.business_partners to authenticated, service_role;

drop policy if exists business_partners_select on public.business_partners;
drop policy if exists business_partners_insert on public.business_partners;
drop policy if exists business_partners_update on public.business_partners;
drop policy if exists business_partners_delete on public.business_partners;

create policy business_partners_select on public.business_partners
  for select
  to anon, authenticated
  using (true);

create policy business_partners_insert on public.business_partners
  for insert
  to authenticated
  with check ((select auth.uid()) is not null and my_role() = 'admin');

create policy business_partners_update on public.business_partners
  for update
  to authenticated
  using ((select auth.uid()) is not null and my_role() = 'admin')
  with check ((select auth.uid()) is not null and my_role() = 'admin');

create policy business_partners_delete on public.business_partners
  for delete
  to authenticated
  using ((select auth.uid()) is not null and my_role() = 'admin');

-- 2. Khởi tạo Đối tác Kinh doanh mặc định: "Nha Khoa Toàn Mỹ"
insert into public.business_partners (
  id,
  code,
  name,
  category,
  description,
  active,
  is_default
)
values (
  '00000000-0000-4000-a000-000000000001',
  'NKTM',
  'Nha Khoa Toàn Mỹ',
  'Nha khoa',
  'Đối tác Kinh doanh Nha khoa trung tâm — tiếp nhận toàn bộ dữ liệu dịch vụ và lịch sử điều trị nha khoa trước đây.',
  true,
  true
)
on conflict (code) do update
set
  name = excluded.name,
  is_default = true;

-- 3. Mở rộng bảng services: gắn Gói dịch vụ riêng cho từng Đối tác Kinh doanh
alter table public.services
  add column if not exists business_partner_id uuid references public.business_partners(id) on delete set null,
  add column if not exists description text;

create index if not exists idx_services_business_partner on public.services(business_partner_id);

-- Chuyển toàn bộ dữ liệu gói dịch vụ Nha khoa trước đây cho "Nha Khoa Toàn Mỹ"
update public.services
set business_partner_id = (
  select id from public.business_partners where code = 'NKTM' limit 1
)
where business_partner_id is null;

-- 4. Mở rộng bảng visits: ghi nhận lịch sử chi tiêu tại Đối tác Kinh doanh nào
alter table public.visits
  add column if not exists business_partner_id uuid references public.business_partners(id) on delete set null,
  add column if not exists business_partner_name text;

create index if not exists idx_visits_business_partner on public.visits(business_partner_id);

-- Chuyển toàn bộ dữ liệu lượt khám/chi tiêu trước đây của Nha khoa cho "Nha Khoa Toàn Mỹ"
update public.visits
set
  business_partner_id = (
    select id from public.business_partners where code = 'NKTM' limit 1
  ),
  business_partner_name = coalesce(business_partner_name, 'Nha Khoa Toàn Mỹ')
where business_partner_id is null;

-- 5. Chuẩn hóa Mã ID khách hàng đồng nhất gắn với Mã REF của CTV ban đầu (<MÃ_REF>-KH<SỐ>)
with existing_max as (
  select
    c.owner_partner_id,
    coalesce(max(
      case
        when c.code ~ ('^' || regexp_replace(p.code, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '-KH[0-9]+$')
        then substring(c.code from '-KH([0-9]+)$')::int
        else 0
      end
    ), 0) as base_seq
  from public.customers c
  join public.partners p on p.id = c.owner_partner_id
  group by c.owner_partner_id
),
to_update as (
  select
    c.id,
    p.code as partner_code,
    em.base_seq + row_number() over (
      partition by c.owner_partner_id
      order by c.created_at asc, c.id asc
    ) as next_seq
  from public.customers c
  join public.partners p on p.id = c.owner_partner_id
  join existing_max em on em.owner_partner_id = c.owner_partner_id
  where c.code is null
     or c.code !~ ('^' || regexp_replace(p.code, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '-KH[0-9]+$')
)
update public.customers c
set code = tu.partner_code || '-KH' || lpad(tu.next_seq::text, 4, '0')
from to_update tu
where c.id = tu.id;

-- 6. Hàm xác định cấp bậc Đặc Quyền Thành Viên 5 hạng theo tổng chi tiêu tích lũy toàn hệ sinh thái
--    - Classic (CLASSIC):     < 5.000.000 ₫
--    - Gold (GOLD):           5.000.000 ₫ - < 10.000.000 ₫
--    - Platinum (PLATINUM):   10.000.000 ₫ - 100.000.000 ₫
--    - Signature (SIGNATURE): > 100.000.000 ₫ - 1.000.000.000 ₫
--    - Infinite (INFINITE):   > 1.000.000.000 ₫ (> 1 tỷ đồng)
create or replace function public.customer_vip_tier(p_total_spend bigint)
returns text
language sql
immutable
as $$
  select case
    when coalesce(p_total_spend, 0) > 1000000000 then 'INFINITE'
    when coalesce(p_total_spend, 0) > 100000000  then 'SIGNATURE'
    when coalesce(p_total_spend, 0) >= 10000000  then 'PLATINUM'
    when coalesce(p_total_spend, 0) >= 5000000   then 'GOLD'
    else 'CLASSIC'
  end;
$$;

revoke execute on function public.customer_vip_tier(bigint) from public;
grant execute on function public.customer_vip_tier(bigint) to anon, authenticated, service_role;

commit;
