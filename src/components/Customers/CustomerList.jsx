import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  DollarSign,
  History,
  Gift,
  FileText,
  CheckCircle2,
  Crown,
  Ticket,
  Building2
} from 'lucide-react';
import { formatVND, formatDate } from '../../utils/formatters';
import { calculateCustomerCredit, COMMISSION_POLICY } from '../../services/commissionEngine';
import { parseVisitStepAndStatus } from '../../utils/treatmentSteps';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/permissions';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  getCustomerVipInfo,
  VIP_TIERS
} from '../../utils/ecosystem';

export default function CustomerList({
  customers = [],
  visits = [],
  partners = [],
  businessPartners = [],
  onNewCustomer,
  onOpenAddVisit,
  onViewCustomerProfile,
  onOpenCustomerVoucher
}) {
  const { role } = useAuth();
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

  // Thống kê nhanh phân bố VIP trên tập khách hiển thị
  const vipSummary = useMemo(() => {
    const counts = { BRONZE: 0, SILVER: 0, GOLD: 0, DIAMOND: 0 };
    customers.forEach(c => {
      const cVisits = visitsByCustomer.get(c.id) || [];
      const total = cVisits.reduce((s, v) => s + (v.amount || 0), 0);
      const vip = getCustomerVipInfo(total);
      counts[vip.id] = (counts[vip.id] || 0) + 1;
    });
    return counts;
  }, [customers, visitsByCustomer]);

  const filteredCustomers = customers.filter(c => {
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

  return (
    <div className="space-y-3">
      {/* Thanh huy hiệu lọc nhanh 4 Hạng Đặc Quyền VIP */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button
          type="button"
          onClick={() => setVipFilter('ALL')}
          className={`p-2.5 rounded-lg border text-left transition-all ${
            vipFilter === 'ALL'
              ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
          }`}
        >
          <div className="text-[10px] opacity-80 font-medium">Toàn bộ khách hàng</div>
          <div className="text-sm font-bold mt-0.5">{customers.length} khách</div>
        </button>

        {VIP_TIERS.map(t => {
          const active = vipFilter === t.id;
          const ruleLabel =
            t.id === 'BRONZE'
              ? '< 5tr'
              : t.id === 'SILVER'
                ? '5tr - < 10tr'
                : t.id === 'GOLD'
                  ? '10tr - 100tr'
                  : '> 100tr';
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setVipFilter(active ? 'ALL' : t.id)}
              className={`p-2.5 rounded-lg border text-left transition-all ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold flex items-center gap-1">
                  <Crown className={`w-3 h-3 ${active ? 'text-amber-400' : 'text-amber-600'}`} />
                  VIP {t.name}
                </span>
                <span className="opacity-75">{ruleLabel}</span>
              </div>
              <div className="text-sm font-bold mt-0.5">{vipSummary[t.id] || 0} khách</div>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-xs">
        {/* Header controls & filter */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm theo Mã ID đồng nhất, Tên, SĐT..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-base sm:text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <select
              value={depthFilter}
              onChange={e => setDepthFilter(e.target.value)}
              className="w-full sm:w-auto text-base sm:text-xs border border-slate-300 rounded-md py-1.5 px-2.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="ALL">Tất cả tầng chuỗi khách</option>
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

          {can(role, 'manageCustomers') && (
            <button
              type="button"
              onClick={onNewCustomer}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors shrink-0 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tiếp nhận khách hàng mới</span>
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[64rem]">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3 sm:px-4">Khách hàng / Mã ID đồng nhất</th>
                <th className="py-2.5 px-3 text-center">Đặc Quyền VIP</th>
                <th className="py-2.5 px-3 text-center">Chuỗi khách</th>
                <th className="py-2.5 px-3">CTV sở hữu ban đầu</th>
                <th className="py-2.5 px-3">Đối tác KD &amp; Dịch vụ</th>
                <th className="py-2.5 px-3 text-right">Tổng chi tiêu VIP</th>
                <th className="py-2.5 px-3 text-center">Credit GT</th>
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

                  // Tập các Đối tác Kinh doanh mà khách hàng này đã trải nghiệm
                  const usedBpNames = Array.from(
                    new Set(
                      custVisits.map(v => v.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME)
                    )
                  );

                  return (
                    <React.Fragment key={cust.id}>
                      <tr className="hover:bg-slate-50 transition-colors">
                        {/* Cột 1: Tên & Mã ID đồng nhất */}
                        <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                          <div
                            onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                            className="font-bold text-slate-900 hover:text-sky-600 cursor-pointer transition-colors"
                            title="Bấm để xem hồ sơ Đặc quyền VIP & Lịch sử chi tiêu"
                          >
                            {cust.name}
                          </div>
                          <div className="text-[11px] mt-0.5 flex items-center gap-1.5">
                            <span
                              onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                              className="font-mono font-bold text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.2 rounded hover:underline cursor-pointer"
                              title="Mã ID đồng nhất toàn hệ thống (dùng tính hoa hồng & tạo Voucher)"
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
                        </td>

                        {/* Cột 2: Hạng Đặc Quyền VIP */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${vip.badgeClass}`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>VIP {vip.name}</span>
                          </span>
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

                        {/* Cột 6: Tổng chi tiêu tích lũy */}
                        <td className="py-3 px-3 text-right font-bold text-emerald-700 text-sm whitespace-nowrap">
                          {formatVND(totalRevenue)}
                        </td>

                        {/* Cột 7: Credit giới thiệu */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {(() => {
                            const credit = calculateCustomerCredit(customers, cust.id);
                            return credit > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                <Gift className="w-3 h-3 text-amber-600" />
                                <span>+{formatVND(credit)}</span>
                              </span>
                            ) : (
                              <span className="text-slate-300 font-mono text-[11px]">0 ₫</span>
                            );
                          })()}
                        </td>

                        {/* Cột 8: Lịch sử chi tiêu */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setExpandedCustomerId(isExpanded ? null : cust.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs text-sky-700 hover:bg-sky-50 font-medium"
                            title="Bấm để xem nhanh lịch sử chi tiêu đa đối tác"
                          >
                            <History className="w-3 h-3" />
                            <span>{custVisits.length} lần</span>
                          </button>
                        </td>

                        {/* Cột 9: Thao tác: Tạo Voucher / Hồ sơ / + Chi tiêu */}
                        <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {onOpenCustomerVoucher && (
                              <button
                                type="button"
                                onClick={() => onOpenCustomerVoucher(cust)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded transition-colors cursor-pointer"
                                title={`Tạo Thẻ Voucher QR/PNG từ mã ${cust.code} để giới thiệu khách tiếp theo`}
                              >
                                <Ticket className="w-3.5 h-3.5 text-amber-600" />
                                <span>Voucher</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded transition-colors cursor-pointer"
                              title="Xem chi tiết Hồ sơ VIP & Lịch sử chi tiêu"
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
                                  Lịch sử chi tiêu Hệ sinh thái ({custVisits.length} lần) — Hạng hiện tại:{' '}
                                  <strong className="text-amber-700">VIP {vip.name}</strong>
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
      </div>
    </div>
  );
}
