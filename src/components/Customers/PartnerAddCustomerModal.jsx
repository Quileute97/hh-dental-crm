import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserPlus,
  Check,
  IdCard,
  ShieldCheck,
  Building2,
  Ban,
  Ticket,
  Phone,
  User,
  GitFork,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { generateUuid, isUuid } from '../../utils/uuid';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  ensureDefaultBusinessPartner,
  generateUnifiedCustomerCode
} from '../../utils/ecosystem';
import HumanCard from '../Voucher/HumanCard';

/**
 * Modal chuyên biệt để Cộng tác viên (CTV) tự thêm Khách hàng vào ĐÚNG nhánh của mình
 * (Hoặc Admin/Lễ tân bấm "+ KH" trên 1 CTV cụ thể để thêm nhanh vào nhánh CTV đó).
 *
 * Nguyên tắc nghiệp vụ hiển thị rõ ràng:
 * - Cộng tác viên (CTV): NHẬN HOA HỒNG (8% / 6% / 4% / 3%)
 * - Khách hàng: KHÔNG NHẬN HOA HỒNG (0%) — nhận Mã ID đồng nhất (<MÃ_REF>-KH<SỐ>) & Thẻ Thành Viên / Voucher riêng
 */
export default function PartnerAddCustomerModal({
  isOpen,
  onClose,
  partner = null,
  partners = [],
  customers = [],
  businessPartners = [],
  services = [],
  lockPartner = false,
  onSaveBranchCustomer
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const defaultBp = useMemo(
    () => allBusinessPartners.find(bp => bp.isDefault) || allBusinessPartners[0],
    [allBusinessPartners]
  );

  const [selectedPartnerId, setSelectedPartnerId] = useState(partner?.id || '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [referrerCustomerId, setReferrerCustomerId] = useState('');
  const [businessPartnerId, setBusinessPartnerId] = useState(
    defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID
  );
  const [treatment, setTreatment] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const resolvedPartnerId = partner?.id || partners[0]?.id || '';
    setSelectedPartnerId(resolvedPartnerId);
    setName('');
    setPhone('');
    setReferrerCustomerId('');
    setBusinessPartnerId(defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID);
    setTreatment('');
    setIsSaving(false);
    setError('');
  }, [isOpen, partner?.id, defaultBp?.id]);

  const activePartner = useMemo(() => {
    if (lockPartner && partner) return partner;
    return (
      partners.find(p => p.id === selectedPartnerId) ||
      partner ||
      partners[0] ||
      null
    );
  }, [lockPartner, partner, partners, selectedPartnerId]);

  // Chỉ hiển thị danh sách khách hàng thuộc ĐÚNG nhánh của CTV đang chọn
  const branchCustomers = useMemo(() => {
    if (!activePartner) return [];
    return (customers || []).filter(
      c => c.ownerPartnerId === activePartner.id && c.status !== 'lead'
    );
  }, [customers, activePartner]);

  const selectedReferrer = useMemo(
    () => branchCustomers.find(c => c.id === referrerCustomerId) || null,
    [branchCustomers, referrerCustomerId]
  );

  const effectiveDepth = selectedReferrer
    ? (parseInt(selectedReferrer.depth, 10) || 1) + 1
    : 1;
  const { ctvRate } = getCommissionRatesByCustomerDepth(effectiveDepth);

  // Tự động tính trước Mã ID khách hàng đồng nhất gắn với Mã REF của CTV
  const previewUnifiedCode = useMemo(() => {
    return generateUnifiedCustomerCode(activePartner || 'REF-ROOT', customers);
  }, [activePartner, customers]);

  const selectedBpObj = useMemo(
    () =>
      allBusinessPartners.find(bp => bp.id === businessPartnerId) || defaultBp,
    [allBusinessPartners, businessPartnerId, defaultBp]
  );

  const bpServices = useMemo(
    () =>
      (services || []).filter(
        s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === businessPartnerId
      ),
    [services, businessPartnerId]
  );

  if (!isOpen) return null;

  const previewUpperName = String(name || 'TÊN KHÁCH HÀNG')
    .trim()
    .toLocaleUpperCase('vi-VN');
  const previewBranchLabel = String(
    selectedBpObj?.name || DEFAULT_BUSINESS_PARTNER_NAME
  ).toUpperCase();

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSaving) return;
    setError('');

    if (!activePartner?.id) {
      setError('Không xác định được Cộng tác viên sở hữu nhánh.');
      return;
    }
    if (!name.trim()) {
      setError('Vui lòng nhập họ và tên khách hàng.');
      return;
    }
    if (!phone.trim()) {
      setError('Vui lòng nhập số điện thoại khách hàng.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        id: generateUuid(),
        code: previewUnifiedCode,
        name: name.trim(),
        phone: phone.trim(),
        ownerPartnerId: isUuid(activePartner.id) ? activePartner.id : activePartner.id,
        referrerCustomerId:
          referrerCustomerId && isUuid(referrerCustomerId) ? referrerCustomerId : null,
        depth: effectiveDepth,
        treatment:
          treatment.trim() ||
          `Quan tâm dịch vụ tại ${selectedBpObj?.name || DEFAULT_BUSINESS_PARTNER_NAME}`,
        status: 'arrived',
        createdAt: new Date().toISOString()
      };

      const res = await onSaveBranchCustomer(payload);
      if (res && res.ok === false) {
        setError(res.error || 'Không thể thêm khách hàng vào nhánh.');
        return;
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full my-4 shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Thêm Khách Hàng Vào Nhánh CTV &amp; Cấp Thẻ Thành Viên
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Khách hàng sau khi thêm sẽ được cấp ngay <strong>Mã ID đồng nhất</strong> và{' '}
                <strong>Thẻ Thành Viên / Voucher 4K</strong> tương ứng.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung 2 cột: Form trái + Live 3D Card phải */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Thanh phân biệt vai trò rõ ràng */}
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-emerald-900">
                  Cộng tác viên (CTV): NHẬN HOA HỒNG
                </div>
                <div className="text-emerald-700 truncate">
                  {activePartner
                    ? `${activePartner.name} (${activePartner.code}) hưởng ${ctvRate}% (F${effectiveDepth})`
                    : 'Hưởng 8% / 6% / 4% / 3% khi khách chi tiêu'}
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-600 text-white flex items-center justify-center shrink-0">
                <Ban className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900">
                  Khách hàng: KHÔNG nhận hoa hồng (0%)
                </div>
                <div className="text-slate-600 truncate">
                  Nhận Mã ID &amp; Thẻ Thành Viên để tích lũy hạng VIP
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Cột trái: Form nhập thông tin khách hàng */}
            <div className="lg:col-span-6 space-y-3.5 text-xs">
              {/* Chọn CTV sở hữu nhánh (nếu Admin/Frontdesk mở) */}
              {!lockPartner && partners.length > 1 ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nhánh Cộng tác viên (CTV nhận hoa hồng) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={activePartner?.id || ''}
                    onChange={e => {
                      setSelectedPartnerId(e.target.value);
                      setReferrerCustomerId('');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  >
                    {partners.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-between">
                  <span className="text-sky-800 font-medium">Thuộc nhánh CTV:</span>
                  <span className="font-bold text-sky-950 font-mono">
                    {activePartner?.name} ({activePartner?.code})
                  </span>
                </div>
              )}

              {/* Tên khách hàng */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    Họ và tên khách hàng <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="VD: Nguyễn Thị Lan Anh"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm sm:text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Tên này sẽ tự động in hoa nổi bật ở <strong>chính giữa Thẻ Thành Viên</strong>.
                </p>
              </div>

              {/* Số điện thoại */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    Số điện thoại khách hàng <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm sm:text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>

              {/* Gắn trực tiếp CTV (F1) hoặc theo chuỗi khách hàng trong nhánh (F2+) */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <GitFork className="w-3.5 h-3.5 text-sky-600" />
                  <span>Vị trí trong chuỗi khách hàng của nhánh</span>
                </label>
                <select
                  value={referrerCustomerId}
                  onChange={e => setReferrerCustomerId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                >
                  <option value="">Khách trực tiếp của CTV (Tầng F1 — CTV nhận 8%)</option>
                  {branchCustomers.map(c => {
                    const nextD = (parseInt(c.depth, 10) || 1) + 1;
                    const rate = getCommissionRatesByCustomerDepth(nextD).ctvRate;
                    return (
                      <option key={c.id} value={c.id}>
                        Được GT bởi KH: {c.name} ({c.code}) → Xếp F{nextD} (CTV nhận {rate}%)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Đối tác Kinh doanh / Dịch vụ quan tâm (tùy chọn) */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <label className="block font-semibold text-slate-700 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-sky-600" />
                  <span>Đối tác Kinh doanh dự kiến trải nghiệm (tùy chọn)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allBusinessPartners.map(bp => {
                    const active = bp.id === businessPartnerId;
                    return (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => {
                          setBusinessPartnerId(bp.id);
                          setTreatment('');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        {bp.name}
                      </button>
                    );
                  })}
                </div>

                {bpServices.length > 0 && (
                  <select
                    value={treatment}
                    onChange={e => setTreatment(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white text-xs focus:outline-none focus:ring-1 focus:ring-sky-500"
                  >
                    <option value="">-- Chọn dịch vụ quan tâm (hoặc bỏ trống) --</option>
                    {bpServices.map(s => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Mã ID đồng nhất được cấp */}
              <div className="p-3 rounded-xl bg-sky-50/80 border border-sky-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <IdCard className="w-4 h-4 text-sky-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-sky-700 font-semibold uppercase tracking-wide">
                      Mã ID đồng nhất sẽ cấp cho KH
                    </div>
                    <div className="font-mono font-extrabold text-sm text-sky-950 truncate">
                      {previewUnifiedCode}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-emerald-700 shrink-0">
                  Tầng F{effectiveDepth} • CTV {ctvRate}%
                </span>
              </div>
            </div>

            {/* Cột phải: Live Preview Thẻ Thành Viên 3D sẽ được cấp */}
            <div className="lg:col-span-6 rounded-2xl bg-[#090D14] p-4 sm:p-5 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-white font-bold flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-amber-400" />
                  <span>Xem trước Thẻ Thành Viên sẽ cấp</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-stone-200 border border-white/15">
                  Hạng Classic • Ivory
                </span>
              </div>

              <HumanCard
                partnerId={previewUnifiedCode}
                holderName={previewUpperName}
                idLabel="CLASSIC MEMBER"
                branchName={previewBranchLabel}
                voucherName="THẺ THÀNH VIÊN • CLASSIC"
                discount="TÍCH ĐIỂM HỆ SINH THÁI"
                url={`onetouch-toanmygroup.cloud/the-thanh-vien?id=${previewUnifiedCode}`}
                qrValue={`https://onetouch-toanmygroup.cloud/the-thanh-vien?id=${encodeURIComponent(previewUnifiedCode)}`}
                theme="ivory"
                codeType="qr"
              />

              <p className="text-[11px] text-slate-300 text-center leading-relaxed">
                Sau khi lưu, hệ thống sẽ tự động mở <strong>Studio Thẻ / Voucher 4K</strong> để bạn tải ảnh PNG bo đều 4 góc hoặc gửi Zalo ngay cho khách hàng.
              </p>
            </div>
          </div>

          {/* Footer buttons */}
          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors shadow-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>
                {isSaving ? 'Đang thêm vào nhánh...' : 'Thêm vào nhánh & Cấp Thẻ 4K ngay'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
