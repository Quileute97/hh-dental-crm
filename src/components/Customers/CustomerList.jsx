import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  DollarSign,
  History,
  FileText,
  CheckCircle2,
  Crown,
  Ticket,
  Building2,
  CreditCard,
  Award,
  Sparkles,
  Star,
  List,
  LayoutGrid,
  Phone,
  Ban,
  ShieldCheck,
  UserPlus
} from 'lucide-react';
import { formatVND, formatDate } from '../../utils/formatters';
import { COMMISSION_POLICY } from '../../services/commissionEngine';
import { parseVisitStepAndStatus } from '../../utils/treatmentSteps';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/permissions';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  getCustomerVipInfo,
  VIP_TIERS
} from '../../utils/ecosystem';

/**
 * Biểu tượng nhận diện riêng cho từng cấp bậc: Classic → Gold → Platinum → Signature → Infinite
 */
export function TierEmblemIcon({ tierId, className = 'w-3.5 h-3.5' }) {
  switch (tierId) {
    case 'INFINITE':
      return <Crown className={className} />;
    case 'SIGNATURE':
      return <Star className={className} />;
    case 'PLATINUM':
      return <Sparkles className={className} />;
    case 'GOLD':
      return <Award className={className} />;
    case 'CLASSIC':
    default:
      return <CreditCard className={className} />;
  }
}

function getInitial(name = '') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'K';
  return trimmed.charAt(0).toLocaleUpperCase('vi');
}

export default function CustomerList({
  customers = [],
  visits = [],
  partners = [],
  businessPartners = [],
  onNewCustomer,
  onPartnerAddCustomer,
  onOpenAddVisit,
  onViewCustomerProfile,
  onOpenCustomerCard,
  onOpenCustomerVoucher
}) {
  const { role } = useAuth();
  const canSeeSystemRev = can(role, 'viewSystemRevenue');

  const [viewMode, setViewMode] = useState('list'); // 'list' | 'cards'
  const [searchTerm, setSearchTerm] = useState('');
  const [depthFilter, setDepthFilter] = useState('ALL');
  const [vipFilter, setVipFilter] = useState('ALL');
  const [bpFilter, setBpFilter] = useState('ALL');
  const [expandedCustomerId, setExpandedCustomerId] = useState(null);

  const partnerMap = useMemo(() => new Map(partners.map(p => [p.id, p])), [partners]);
  const customerMap = useMemo(() => new Map(customers.map(c => [c.id, c])), [customers]);

  const visitsByCustomer = useMemo(() => {
    const map = new Map();
    visits.forEach(v => {
      if (!map.has(v.customerId)) {
        map.set(v.customerId, []);
      }
      map.get(v.customerId).push(v);
    });
    return map;
  }, [visits]);

  // Thống kê số lượng & tổng chi tiêu theo 5 cấp bậc: Classic → Gold → Platinum → Signature → Infinite
  const vipSummary = useMemo(() => {
    const stats = {};
    VIP_TIERS.forEach(t => {
      stats[t.id] = { count: 0, spend: 0 };
    });

    customers.forEach(c => {
      const cVisits = visitsByCustomer.get(c.id) || [];
      const total = cVisits.reduce((s, v) => s + (v.amount || 0), 0);
      const vip = getCustomerVipInfo(total);
      if (!stats[vip.id]) stats[vip.id] = { count: 0, spend: 0 };
      stats[vip.id].count += 1;
      stats[vip.id].spend += total;
    });
    return stats;
  }, [customers, visitsByCustomer]);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.code && c.code.toLowerCase().includes(q)) ||
        (c.treatment && c.treatment.toLowerCase().includes(q));

      let matchesDepth = true;
      const cDepth = Number(c.depth) || 1;
      if (depthFilter === '1') matchesDepth = cDepth === 1;
      else if (depthFilter === '2') matchesDepth = cDepth === 2;
      else if (depthFilter === '3') matchesDepth = cDepth === 3;
      else if (depthFilter === '4+') matchesDepth = cDepth >= 4;

      const custVisits = visitsByCustomer.get(c.id) || [];
      const totalRevenue = custVisits.reduce((sum, v) => sum + (v.amount || 0), 0);
      const vip = getCustomerVipInfo(totalRevenue);
      const matchesVip = vipFilter === 'ALL' || vip.id === vipFilter;

      let matchesBp = true;
      if (bpFilter !== 'ALL') {
        matchesBp = custVisits.some(
          v => (v.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === bpFilter
        );
      }

      return matchesSearch && matchesDepth && matchesVip && matchesBp;
    });
  }, [customers, searchTerm, depthFilter, vipFilter, bpFilter, visitsByCustomer]);

  return (
    <div className="space-y-4">
      {/* Thanh phân biệt rõ Cộng tác viên vs Khách hàng */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="font-bold text-emerald-950">
              Cộng tác viên (CTV) — NHẬN HOA HỒNG
            </div>
            <div className="text-[11px] text-emerald-800">
              {role === 'frontdesk'
                ? 'Hưởng hoa hồng khi khách hàng trong nhánh phát sinh chi tiêu'
                : `Hưởng ${COMMISSION_POLICY.depth1}% (F1) • ${COMMISSION_POLICY.depth2}% (F2) • ${COMMISSION_POLICY.depth3}% (F3) • ${COMMISSION_POLICY.depth4Plus}% (F4-Fn) & được phép thêm KH vào nhánh`}
            </div>
          </div>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-slate-700 text-white flex items-center justify-center shrink-0">
            <Ban className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="font-bold text-slate-900">
              Khách hàng — KHÔNG NHẬN HOA HỒNG (0%)
            </div>
            <div className="text-[11px] text-slate-600">
              Sở hữu Mã ID đồng nhất (&lt;MÃ_REF&gt;-KH) &amp; Thẻ Thành Viên để tích lũy nâng hạng VIP và giới thiệu bạn bè
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DẢI 5 THẺ NHẬN DIỆN CẤP BẬC: CLASSIC → GOLD → PLATINUM → SIGNATURE → INFINITE */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {/* Ô Tất cả */}
        <button
          type="button"
          onClick={() => setVipFilter('ALL')}
          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
            vipFilter === 'ALL'
              ? 'bg-sky-600 text-white border-sky-600 shadow-sm ring-2 ring-sky-600/20'
              : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold">Tất cả hạng</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                vipFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              5 cấp
            </span>
          </div>
          <div className="mt-2">
            <div className="text-base font-black tabular-nums">{customers.length} KH</div>
            <div className={`text-[10px] mt-0.5 ${vipFilter === 'ALL' ? 'text-sky-100' : 'text-slate-500'}`}>
              Toàn hệ sinh thái
            </div>
          </div>
        </button>

        {/* 5 Cấp bậc tương ứng 5 màu Thẻ / Voucher */}
        {VIP_TIERS.map((tier) => {
          const isSelected = vipFilter === tier.id;
          const st = vipSummary[tier.id] || { count: 0, spend: 0 };

          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => setVipFilter(isSelected ? 'ALL' : tier.id)}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between relative overflow-hidden cursor-pointer ${
                isSelected ? tier.filterCardActiveClass : tier.filterCardIdleClass
              }`}
              title={`Lọc hạng ${tier.name} (${tier.shortRule}) — Màu thẻ: ${tier.cardThemeLabel}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-xs tracking-tight">
                  <TierEmblemIcon tierId={tier.id} className="w-3.5 h-3.5 shrink-0" />
                  <span>{tier.name}</span>
                  {tier.id === 'INFINITE' && <span className="font-serif text-sm leading-none">∞</span>}
                </span>

                {/* Chấm tròn mini mô phỏng đúng 5 màu thẻ 1H. */}
                <span
                  className={`w-5 h-5 rounded-full text-[8px] font-black italic flex items-center justify-center shrink-0 shadow-2xs ${tier.swatchClass}`}
                >
                  1H
                </span>
              </div>

              <div className="mt-2">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-base font-black tabular-nums">{st.count} KH</span>
                  <span className="text-[10px] font-semibold opacity-80">{tier.shortRule}</span>
                </div>
                <div className="text-[10px] opacity-75 mt-0.5 truncate tabular-nums">
                  {canSeeSystemRev && st.spend > 0
                    ? `Chi tiêu: ${formatVND(st.spend)}`
                    : tier.discountLabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* KHUNG CHÍNH: THANH LỌC, CHUYỂN ĐỔI BẢNG / THẺ & DANH SÁCH KHÁCH HÀNG  */}
      {/* ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Header controls & filter */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full xl:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm Mã ID đồng nhất, Tên, SĐT..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-base sm:text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <select
              value={vipFilter}
              onChange={e => setVipFilter(e.target.value)}
              className="w-full sm:w-auto text-base sm:text-xs border border-slate-300 rounded-md py-1.5 px-2.5 bg-white font-medium focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="ALL">Tất cả cấp bậc (5 hạng)</option>
              {VIP_TIERS.map(t => (
                <option key={t.id} value={t.id}>
                  Hạng {t.name} ({t.shortRule})
                </option>
              ))}
            </select>

            <select
              value={depthFilter}
              onChange={e => setDepthFilter(e.target.value)}
              className="w-full sm:w-auto text-base sm:text-xs border border-slate-300 rounded-md py-1.5 px-2.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="ALL">Tất cả tầng chuỗi KH</option>
              <option value="1">
                {role === 'frontdesk' ? 'F1: KH trực tiếp' : `F1: KH trực tiếp (${COMMISSION_POLICY.depth1}%)`}
              </option>
              <option value="2">
                {role === 'frontdesk' ? 'F2: KH gián tiếp 1' : `F2: KH gián tiếp 1 (${COMMISSION_POLICY.depth2}%)`}
              </option>
              <option value="3">
                {role === 'frontdesk' ? 'F3: KH gián tiếp 2' : `F3: KH gián tiếp 2 (${COMMISSION_POLICY.depth3}%)`}
              </option>
              <option value="4+">
                {role === 'frontdesk' ? 'F4 - Fn: KH mở rộng' : `F4 - Fn: KH mở rộng (${COMMISSION_POLICY.depth4Plus}%)`}
              </option>
            </select>

            {businessPartners.length > 0 && (
              <select
                value={bpFilter}
                onChange={e => setBpFilter(e.target.value)}
                className="w-full sm:w-auto text-base sm:text-xs border border-slate-300 rounded-md py-1.5 px-2.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
              >
                <option value="ALL">Tất cả Đối tác Kinh doanh</option>
                {businessPartners.map(bp => (
                  <option key={bp.id} value={bp.id}>
                    Đã dùng tại: {bp.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {/* Switcher Dạng Bảng ↔ Dạng Thẻ Thành Viên */}
            <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-md p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-sky-700 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Dạng Bảng</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-sky-700 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Thẻ Thành Viên</span>
              </button>
            </div>

            {can(role, 'manageCustomers') ? (
              <button
                type="button"
                onClick={onNewCustomer}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors shrink-0 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tiếp nhận KH mới</span>
              </button>
            ) : can(role, 'addCustomerToBranch') && onPartnerAddCustomer ? (
              <button
                type="button"
                onClick={onPartnerAddCustomer}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors shrink-0 shadow-xs cursor-pointer"
                title="Thêm khách hàng mới vào nhánh của bạn để cấp Mã ID & Thẻ Thành Viên"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Thêm KH vào nhánh</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* =================================================================== */}
        {/* CHẾ ĐỘ 1: DẠNG THẺ THÀNH VIÊN (5 MÀU THẺ NHẬN DIỆN THEO HẠNG)       */}
        {/* =================================================================== */}
        {viewMode === 'cards' ? (
          <div className="p-4 sm:p-5 bg-slate-50/60">
            {filteredCustomers.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                Không tìm thấy thành viên nào khớp điều kiện lọc.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredCustomers.map((cust) => {
                  const custVisits = visitsByCustomer.get(cust.id) || [];
                  const totalRevenue = custVisits.reduce((sum, v) => sum + (v.amount || 0), 0);
                  const vip = getCustomerVipInfo(totalRevenue);
                  const owner = partnerMap.get(cust.ownerPartnerId);
                  const isDarkCard = vip.id === 'GOLD' || vip.id === 'SIGNATURE' || vip.id === 'INFINITE';
                  const usedBpNames = Array.from(
                    new Set(custVisits.map(v => v.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME))
                  );

                  return (
                    <div
                      key={cust.id}
                      className={`relative rounded-2xl border p-4 flex flex-col justify-between gap-3.5 overflow-hidden transition-transform hover:-translate-y-0.5 ${vip.memberCardClass}`}
                    >
                      {/* Chữ ký chìm HH. đồng bộ phong cách 1Human */}
                      <div
                        aria-hidden="true"
                        className={`absolute -right-2 top-8 pointer-events-none select-none font-black text-7xl italic tracking-tighter ${
                          isDarkCard ? 'text-white opacity-[0.07]' : 'text-black opacity-[0.04]'
                        }`}
                      >
                        HH.
                      </div>

                      {/* Hàng trên: Brand mark bên trái + Hạng & Mã #REF bên phải Header */}
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-black italic text-lg tracking-tighter">HH</span>
                          <span className={`w-2 h-2 rounded-full ${vip.dotClass}`} />
                        </div>

                        <div className="flex items-center gap-1.5 min-w-0 justify-end">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border shrink-0 ${
                              isDarkCard
                                ? 'bg-white/15 text-white border-white/25'
                                : 'bg-black/5 text-slate-900 border-black/10'
                            }`}
                          >
                            <TierEmblemIcon tierId={vip.id} className="w-3 h-3" />
                            <span>{vip.name}</span>
                          </span>
                          <span className="font-mono text-[11px] font-bold opacity-90 truncate">
                            #{cust.code || cust.id}
                          </span>
                        </div>
                      </div>

                      {/* Phần giữa: TÊN KHÁCH HÀNG IN HOA, SĐT & Chi tiêu tích lũy */}
                      <div className="relative z-10 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3
                              onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                              className="font-extrabold text-base uppercase tracking-tight truncate cursor-pointer hover:underline"
                            >
                              {String(cust.name || '').toLocaleUpperCase('vi-VN')}
                            </h3>
                            <div className={`text-xs font-mono flex items-center gap-1.5 mt-0.5 ${vip.memberCardSubTextClass}`}>
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{cust.phone || 'Chưa cập nhật'}</span>
                              <span>&bull;</span>
                              <span>F{cust.depth || 1}</span>
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <span className={`text-[10px] block ${vip.memberCardSubTextClass}`}>
                              Tích lũy hệ sinh thái
                            </span>
                            <strong className="text-sm font-black">{formatVND(totalRevenue)}</strong>
                          </div>
                        </div>

                        {/* Thanh tiến trình nâng hạng */}
                        <div className="space-y-1 pt-1">
                          <div className={`flex items-center justify-between text-[10px] ${vip.memberCardSubTextClass}`}>
                            <span>
                              {vip.nextTier
                                ? `Còn ${formatVND(vip.amountToNext)} → ${vip.nextTier.name}`
                                : 'Đỉnh cao Thượng khách Infinite (> 1 tỷ)'}
                            </span>
                            <span className="font-bold tabular-nums">{vip.progressPercent}%</span>
                          </div>
                          <div
                            className={`w-full h-1.5 rounded-full overflow-hidden ${
                              isDarkCard ? 'bg-white/20' : 'bg-black/10'
                            }`}
                          >
                            <div
                              className={`h-full rounded-full ${
                                isDarkCard ? 'bg-white' : vip.progressBarClass
                              }`}
                              style={{ width: `${vip.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        {/* Thương hiệu đã dùng & CTV gốc */}
                        <div className={`text-[11px] flex flex-wrap items-center justify-between gap-1 pt-1 ${vip.memberCardSubTextClass}`}>
                          <span className="truncate max-w-[55%]">
                            CTV: <strong>{owner?.name || owner?.code || 'N/A'}</strong>
                          </span>
                          <span className="truncate">
                            {(usedBpNames[0] || DEFAULT_BUSINESS_PARTNER_NAME)}
                            {usedBpNames.length > 1 ? ` +${usedBpNames.length - 1}` : ''}
                          </span>
                        </div>
                      </div>

                      {/* Chân thẻ: Thao tác */}
                      <div
                        className={`relative z-10 pt-2.5 border-t flex items-center justify-between gap-1.5 text-xs ${
                          isDarkCard ? 'border-white/15' : 'border-black/10'
                        }`}
                      >
                        <span className={`text-[10px] font-semibold ${vip.memberCardSubTextClass}`}>
                          {vip.discountLabel}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {onOpenCustomerCard && (
                            <button
                              type="button"
                              onClick={() => onOpenCustomerCard(cust)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                isDarkCard
                                  ? 'bg-white text-slate-950 hover:bg-slate-100'
                                  : 'bg-slate-900 text-white hover:bg-slate-800'
                              }`}
                              title="Tải Thẻ Thành Viên định danh 4K của khách hàng này"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Thẻ TV</span>
                            </button>
                          )}

                          {onOpenCustomerVoucher && (
                            <button
                              type="button"
                              onClick={() => onOpenCustomerVoucher(cust)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                                isDarkCard
                                  ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border-amber-300/40'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                              title="Tạo Voucher giảm giá mời khách kèm Link đặt hẹn theo form"
                            >
                              <Ticket className="w-3 h-3" />
                              <span>Voucher</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isDarkCard
                                ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                                : 'bg-white/80 hover:bg-white text-slate-800 border-black/15'
                            }`}
                          >
                            <FileText className="w-3 h-3" />
                            <span>Hồ sơ</span>
                          </button>

                          {can(role, 'recordVisit') && (
                            <button
                              type="button"
                              onClick={() => onOpenAddVisit(cust, totalRevenue)}
                              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                isDarkCard
                                  ? 'bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-200 border-emerald-400/30'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Chi tiêu</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ================================================================= */
          /* CHẾ ĐỘ 2: DẠNG BẢNG (LIST) VỚI VIỀN MÀU & HUY HIỆU 5 HẠNG RIÊNG   */
          /* ================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[66rem]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3 sm:px-4">Thành viên / Mã ID đồng nhất</th>
                  <th className="py-2.5 px-3 text-center">Hạng Thành Viên</th>
                  <th className="py-2.5 px-3 text-center">Chuỗi KH</th>
                  <th className="py-2.5 px-3">CTV sở hữu ban đầu</th>
                  <th className="py-2.5 px-3">Đối tác KD &amp; Dịch vụ</th>
                  <th className="py-2.5 px-3 text-right">Tích lũy &amp; Tiến trình hạng</th>
                  <th className="py-2.5 px-3 text-center">Hoa hồng KH</th>
                  <th className="py-2.5 px-3 text-center">Lịch sử</th>
                  <th className="py-2.5 px-3 sm:px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      Không tìm thấy khách hàng nào khớp điều kiện lọc.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map(cust => {
                    const custVisits = visitsByCustomer.get(cust.id) || [];
                    const totalRevenue = custVisits.reduce((sum, v) => sum + (v.amount || 0), 0);
                    const vip = getCustomerVipInfo(totalRevenue);
                    const owner = partnerMap.get(cust.ownerPartnerId);
                    const parentCust = cust.referrerCustomerId
                      ? customerMap.get(cust.referrerCustomerId)
                      : null;
                    const isExpanded = expandedCustomerId === cust.id;

                    const usedBpNames = Array.from(
                      new Set(
                        custVisits.map(v => v.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME)
                      )
                    );

                    return (
                      <React.Fragment key={cust.id}>
                        <tr className={`hover:bg-slate-50/90 transition-colors ${vip.rowAccentClass}`}>
                          {/* Cột 1: Avatar theo màu hạng + Tên & Mã ID đồng nhất */}
                          <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div
                                onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer ${vip.avatarClass}`}
                                title={`Hạng ${vip.name} — Bấm xem hồ sơ`}
                              >
                                {getInitial(cust.name)}
                              </div>

                              <div>
                                <div
                                  onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                                  className="font-bold text-slate-900 hover:text-sky-600 cursor-pointer transition-colors"
                                >
                                  {cust.name}
                                </div>
                                <div className="text-[11px] mt-0.5 flex items-center gap-1.5">
                                  <span
                                    onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                                    className="font-mono font-bold text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.2 rounded hover:underline cursor-pointer"
                                    title="Mã ID đồng nhất toàn hệ thống"
                                  >
                                    {cust.code || cust.id}
                                  </span>
                                  <span className="text-slate-400 font-mono">{cust.phone}</span>
                                </div>
                                {parentCust && (
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    GT bởi: <strong className="text-slate-700">{parentCust.name}</strong> ({parentCust.code})
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Cột 2: Huy hiệu Hạng Thành Viên đồng bộ 5 màu thẻ */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${vip.badgeClass}`}
                              >
                                <span className={`w-2 h-2 rounded-full shrink-0 ${vip.dotClass}`} />
                                <TierEmblemIcon tierId={vip.id} className="w-3 h-3 shrink-0" />
                                <span>{vip.name}</span>
                              </span>
                              <span className="text-[9px] text-slate-400 font-medium">
                                {vip.discountLabel}
                              </span>
                            </div>
                          </td>

                          {/* Cột 3: Chuỗi khách & Hoa hồng */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                cust.depth === 1
                                  ? 'bg-sky-100 text-sky-800 border border-sky-200'
                                  : cust.depth === 2
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : cust.depth === 3
                                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                      : 'bg-purple-100 text-purple-800 border border-purple-200'
                              }`}
                            >
                              {cust.depth === 1
                                ? role === 'frontdesk'
                                  ? 'F1 (Trực tiếp)'
                                  : `F1 (${COMMISSION_POLICY.depth1}%)`
                                : cust.depth === 2
                                  ? role === 'frontdesk'
                                    ? 'F2 (Gián tiếp 1)'
                                    : `F2 (${COMMISSION_POLICY.depth2}%)`
                                  : cust.depth === 3
                                    ? role === 'frontdesk'
                                      ? 'F3 (Gián tiếp 2)'
                                      : `F3 (${COMMISSION_POLICY.depth3}%)`
                                    : role === 'frontdesk'
                                      ? `F${cust.depth} (Mở rộng)`
                                      : `F${cust.depth} (${COMMISSION_POLICY.depth4Plus}%)`}
                            </span>
                          </td>

                          {/* Cột 4: CTV sở hữu ban đầu */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{owner?.name || 'N/A'}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{owner?.code}</div>
                          </td>

                          {/* Cột 5: Đối tác Kinh doanh đã dùng & Dịch vụ */}
                          <td className="py-3 px-3 max-w-[230px]">
                            <div className="flex flex-wrap gap-1 mb-1">
                              {(usedBpNames.length > 0 ? usedBpNames : [DEFAULT_BUSINESS_PARTNER_NAME]).map(
                                (bpName, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200"
                                  >
                                    <Building2 className="w-2.5 h-2.5 text-sky-600" />
                                    <span className="truncate max-w-[130px]">{bpName}</span>
                                  </span>
                                )
                              )}
                            </div>
                            <div className="font-medium text-slate-800 text-[11px] truncate" title={cust.treatment}>
                              {cust.treatment || 'Chưa chọn gói'}
                            </div>
                          </td>

                          {/* Cột 6: Tổng chi tiêu tích lũy + Thanh tiến trình mini lên hạng kế tiếp */}
                          <td className="py-3 px-3 text-right whitespace-nowrap min-w-[155px]">
                            <div className="font-bold text-emerald-700 text-sm tabular-nums">
                              {formatVND(totalRevenue)}
                            </div>
                            <div className="mt-1 flex flex-col items-end gap-0.5">
                              <div className="w-28 bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200/80">
                                <div
                                  className={`h-full rounded-full ${vip.progressBarClass}`}
                                  style={{ width: `${vip.progressPercent}%` }}
                                />
                              </div>
                              <span className="text-[9px] text-slate-500 tabular-nums">
                                {vip.nextTier
                                  ? `${vip.progressPercent}% → ${vip.nextTier.name}`
                                  : '∞ Đỉnh Infinite'}
                              </span>
                            </div>
                          </td>

                          {/* Cột 7: Hoa hồng KH (Khách hàng KHÔNG nhận hoa hồng — chỉ CTV nhận) */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200"
                              title="Khách hàng không nhận hoa hồng. Hoa hồng chỉ trả cho Cộng tác viên (CTV) sở hữu nhánh."
                            >
                              <Ban className="w-2.5 h-2.5 text-slate-400" />
                              <span>0% • Không HH</span>
                            </span>
                          </td>

                          {/* Cột 8: Lịch sử chi tiêu */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setExpandedCustomerId(isExpanded ? null : cust.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs text-sky-700 hover:bg-sky-50 font-medium cursor-pointer"
                              title="Bấm để xem nhanh lịch sử chi tiêu đa đối tác"
                            >
                              <History className="w-3 h-3" />
                              <span>{custVisits.length} lần</span>
                            </button>
                          </td>

                          {/* Cột 9: Thao tác */}
                          <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {onOpenCustomerCard && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCustomerCard(cust)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-300 rounded transition-colors cursor-pointer"
                                  title={`Cấp / Tải Thẻ Thành Viên 4K màu ${vip.cardThemeLabel} cho khách đã có Data CRM`}
                                >
                                  <CreditCard className="w-3.5 h-3.5 text-sky-600" />
                                  <span>Thẻ TV</span>
                                </button>
                              )}

                              {onOpenCustomerVoucher && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCustomerVoucher(cust)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded transition-colors cursor-pointer"
                                  title="Tạo Voucher giảm giá mời khách mới kèm Link đặt hẹn theo form"
                                >
                                  <Ticket className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Voucher</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded transition-colors cursor-pointer"
                                title="Xem chi tiết Hồ sơ Đặc quyền & Thẻ Thành Viên 3D"
                              >
                                <FileText className="w-3.5 h-3.5 text-sky-600" />
                                <span>Hồ sơ</span>
                              </button>

                              {can(role, 'recordVisit') && (
                                <button
                                  type="button"
                                  onClick={() => onOpenAddVisit(cust, totalRevenue)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded transition-colors cursor-pointer"
                                  title="Ghi nhận chi tiêu dịch vụ mới tại bất kỳ Đối tác Kinh doanh nào"
                                >
                                  <DollarSign className="w-3.5 h-3.5 text-sky-600" />
                                  <span>+ Chi tiêu</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Dòng mở rộng: Chi tiết lịch sử chi tiêu đa đối tác */}
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={9} className="p-3 pl-8">
                              <div className="bg-white border border-slate-200 rounded-md p-3 text-xs space-y-2">
                                <div className="font-bold text-slate-700 flex items-center justify-between pb-1.5 border-b border-slate-100">
                                  <span>
                                    Lịch sử chi tiêu Hệ sinh thái ({custVisits.length} lần) — Cấp bậc hiện tại:{' '}
                                    <strong className="text-sky-800">Hạng {vip.name}</strong> ({vip.cardThemeLabel})
                                  </span>
                                  <span className="text-emerald-700">
                                    Tổng tích lũy: {formatVND(totalRevenue)}
                                  </span>
                                </div>
                                {custVisits.length === 0 ? (
                                  <p className="text-slate-400 py-2 text-center">Chưa có giao dịch chi tiêu.</p>
                                ) : (
                                  <div className="divide-y divide-slate-100">
                                    {custVisits.map((v, i) => {
                                      const details = parseVisitStepAndStatus(v);
                                      const isPaid = details.status === 'paid';
                                      const isPartial = details.status === 'partial';
                                      const bpName = v.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME;

                                      return (
                                        <div key={v.id || i} className="py-2 flex items-center justify-between text-[11px]">
                                          <div className="flex items-center gap-2.5">
                                            <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-bold shrink-0">
                                              {i + 1}
                                            </span>
                                            <div>
                                              <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="px-1.5 py-0.2 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold text-[10px]">
                                                  {bpName}
                                                </span>
                                                <span className="font-bold text-slate-900">
                                                  {details.step || 'Dịch vụ'}
                                                </span>
                                                <span
                                                  className={`text-[9px] px-1.5 py-0.2 rounded font-semibold inline-flex items-center gap-0.5 ${
                                                    isPaid
                                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                      : isPartial
                                                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                                                  }`}
                                                >
                                                  {isPaid && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />}
                                                  <span>
                                                    {isPaid ? 'Đã thu' : isPartial ? 'Thu 1 phần' : 'Chưa thu'}
                                                  </span>
                                                </span>
                                              </div>
                                              <div className="text-slate-400 text-[10px] flex items-center gap-1 mt-0.5">
                                                <span>{v.serviceName || v.package || cust.treatment}</span>
                                                <span>&bull;</span>
                                                <span>Ngày: {formatDate(v.occurredAt)}</span>
                                              </div>
                                            </div>
                                          </div>
                                          <span className="font-bold text-emerald-700 text-xs">
                                            {formatVND(v.amount)}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
