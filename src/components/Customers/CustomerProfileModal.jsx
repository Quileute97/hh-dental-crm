import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  User,
  Phone,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Clock,
  Gift,
  Plus,
  Sparkles,
  Stethoscope,
  Check,
  Crown,
  Building2,
  QrCode,
  Ticket,
  Ban
} from 'lucide-react';
import { formatVND, formatDate } from '../../utils/formatters';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';
import { getPresetStepsForService, PAYMENT_STATUSES, parseVisitStepAndStatus } from '../../utils/treatmentSteps';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  ensureDefaultBusinessPartner,
  getCustomerVipInfo,
  summarizeCustomerSpendByBusiness,
  VIP_TIERS,
  getBusinessCategoryBadgeClass
} from '../../utils/ecosystem';
import HumanCard from '../Voucher/HumanCard';

export default function CustomerProfileModal({
  isOpen,
  onClose,
  customer,
  customers = [],
  visits = [],
  partners = [],
  businessPartners = [],
  services = [],
  onAddVisit,
  onOpenCustomerCard,
  onOpenCustomerVoucher
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const defaultBp =
    allBusinessPartners.find(bp => bp.isDefault) ||
    allBusinessPartners[0];

  const [showAddVisitForm, setShowAddVisitForm] = useState(false);
  const [visitBpId, setVisitBpId] = useState(defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID);
  const [visitPackage, setVisitPackage] = useState('');
  const [visitStep, setVisitStep] = useState('');
  const [visitAmount, setVisitAmount] = useState('5000000');
  const [visitPaymentStatus, setVisitPaymentStatus] = useState('paid');
  const [visitNote, setVisitNote] = useState('');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().substring(0, 10));
  const [visitError, setVisitError] = useState('');

  useEffect(() => {
    if (customer) {
      const pkg = customer.treatment || '';
      const matchedS = services.find(s => s.name === pkg);
      const targetBpId = matchedS?.businessPartnerId || defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID;
      const targetBp = allBusinessPartners.find(b => b.id === targetBpId) || defaultBp;
      const bpServices = services.filter(
        s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === targetBpId
      );
      const chosenSvc =
        matchedS ||
        bpServices[0] || {
          name: pkg || `Dịch vụ tại ${targetBp?.name || DEFAULT_BUSINESS_PARTNER_NAME}`,
          defaultPrice: 1000000
        };

      setVisitBpId(targetBpId);
      setVisitPackage(chosenSvc.name);
      const steps = getPresetStepsForService(chosenSvc.name, targetBp?.category);
      const defaultStep = steps[1]?.name || steps[0]?.name || 'Thực hiện dịch vụ';
      setVisitStep(defaultStep);

      const stepPrice = chosenSvc.defaultPrice
        ? Math.round(chosenSvc.defaultPrice * (steps[1]?.defaultShare || steps[0]?.defaultShare || 0.25))
        : 1000000;
      setVisitAmount(String(stepPrice > 0 ? stepPrice : 1000000));
      setVisitPaymentStatus('paid');
      setVisitNote('');
      setVisitDate(new Date().toISOString().substring(0, 10));
      setVisitError('');
    }
  }, [customer, services, showAddVisitForm, allBusinessPartners, defaultBp]);

  if (!isOpen || !customer) return null;

  const ownerPartner = partners.find(p => p.id === customer.ownerPartnerId);
  const parentCustomer = customer.referrerCustomerId
    ? customers.find(c => c.id === customer.referrerCustomerId)
    : null;

  const custVisits = visits
    .filter(v => v.customerId === customer.id)
    .sort((a, b) => new Date(a.occurredAt || 0) - new Date(b.occurredAt || 0));

  const totalPaid = custVisits.reduce((sum, v) => sum + (v.amount || 0), 0);
  const vipInfo = getCustomerVipInfo(totalPaid);
  const spendByBusiness = summarizeCustomerSpendByBusiness(custVisits, allBusinessPartners);

  const { ctvRate } = getCommissionRatesByCustomerDepth(customer.depth || 1);
  const referredChildren = customers.filter(c => c.referrerCustomerId === customer.id);

  const selectedVisitBp =
    allBusinessPartners.find(b => b.id === visitBpId) || defaultBp;
  const bpServices = services.filter(
    s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === visitBpId
  );
  const currentPresetSteps = getPresetStepsForService(visitPackage, selectedVisitBp?.category);
  const matchedVisitServiceObj =
    bpServices.find(s => s.name === visitPackage) ||
    services.find(s => s.name === visitPackage);

  function handleBpChange(nextBpId) {
    setVisitBpId(nextBpId);
    const nextBp = allBusinessPartners.find(b => b.id === nextBpId) || defaultBp;
    const nextSvcs = services.filter(
      s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === nextBpId
    );
    const first = nextSvcs[0] || {
      name: `Dịch vụ tại ${nextBp?.name || 'Đối tác'}`,
      defaultPrice: 500000
    };
    setVisitPackage(first.name);
    const steps = getPresetStepsForService(first.name, nextBp?.category);
    setVisitStep(steps[0]?.name || 'Thực hiện dịch vụ');
    const stepPrice = first.defaultPrice
      ? Math.round(first.defaultPrice * (steps[0]?.defaultShare || 1))
      : 500000;
    setVisitAmount(String(stepPrice > 0 ? stepPrice : 500000));
  }

  function handlePackageChange(packageName) {
    setVisitPackage(packageName);
    const steps = getPresetStepsForService(packageName, selectedVisitBp?.category);
    const defaultStep = steps[0]?.name || 'Thực hiện dịch vụ';
    setVisitStep(defaultStep);

    const s =
      bpServices.find(item => item.name === packageName) ||
      services.find(item => item.name === packageName);
    if (s) {
      const stepPrice = Math.round(s.defaultPrice * (steps[0]?.defaultShare || 0.5));
      if (stepPrice > 0) setVisitAmount(String(stepPrice));
    }
  }

  function handleSelectStep(stepObj) {
    setVisitStep(stepObj.name);
    if (matchedVisitServiceObj) {
      const calculated = Math.round(
        matchedVisitServiceObj.defaultPrice * (stepObj.defaultShare || 0.25)
      );
      if (calculated > 0) setVisitAmount(String(calculated));
    }
  }

  function handleSaveNewVisit(e) {
    e.preventDefault();
    setVisitError('');

    const num = parseInt(visitAmount, 10);
    if (isNaN(num) || num <= 0) {
      setVisitError('Vui lòng nhập số tiền chi tiêu hợp lệ lớn hơn 0.');
      return;
    }
    if (!visitStep.trim()) {
      setVisitError('Vui lòng nhập hoặc chọn Nội dung thực hiện (Step).');
      return;
    }

    const statusLabel =
      visitPaymentStatus === 'paid'
        ? 'Đã thanh toán'
        : visitPaymentStatus === 'partial'
          ? 'Thanh toán một phần'
          : 'Chưa thanh toán';

    const bpName = selectedVisitBp?.name || DEFAULT_BUSINESS_PARTNER_NAME;
    const composedNote = `[${visitStep.trim()}] ${visitPackage} (${bpName}) - ${statusLabel}${
      visitNote ? ` • ${visitNote.trim()}` : ''
    }`;

    if (onAddVisit) {
      onAddVisit({
        customerId: customer.id,
        amount: num,
        package: visitPackage,
        serviceName: visitPackage,
        step: visitStep.trim(),
        treatmentStep: visitStep.trim(),
        businessPartnerId: selectedVisitBp?.id || DEFAULT_BUSINESS_PARTNER_ID,
        businessPartnerName: bpName,
        paymentStatus: visitPaymentStatus,
        status: visitPaymentStatus,
        note: composedNote,
        occurredAt: new Date(visitDate).toISOString()
      });
    }

    setShowAddVisitForm(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full my-4 sm:my-6 max-h-[94vh] sm:max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-100">
        {/* HEADER HỒ SƠ KHÁCH HÀNG HỆ SINH THÁI */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-sky-600 text-white font-bold flex items-center justify-center text-sm shadow-xs shrink-0">
              {customer.name?.charAt(0)?.toUpperCase() || 'K'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">{customer.name}</h2>
                <span
                  className="font-mono text-xs px-2 py-0.5 bg-sky-50 border border-sky-300 text-sky-900 rounded font-bold"
                  title="Mã ID khách hàng đồng nhất toàn hệ sinh thái (gắn REF CTV ban đầu)"
                >
                  {customer.code || customer.id}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full font-extrabold border ${vipInfo.badgeClass}`}>
                  <span className={`w-2 h-2 rounded-full ${vipInfo.dotClass}`} />
                  <span>{vipInfo.name}</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>Hồ sơ Khách hàng Hệ sinh thái Toàn Mỹ</span>
                <span>&bull;</span>
                <span>Ngày gia nhập: {formatDate(customer.createdAt)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
            {onOpenCustomerCard && (
              <button
                type="button"
                onClick={() => onOpenCustomerCard(customer)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                title="Tải Thẻ Thành Viên 4K định danh của khách hàng này"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Thẻ Thành Viên</span>
              </button>
            )}
            {onOpenCustomerVoucher && (
              <button
                type="button"
                onClick={() => onOpenCustomerVoucher(customer)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                title="Tạo Voucher giảm giá mời khách mới kèm Link đặt hẹn theo form"
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>Voucher Mời Khách</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BODY NỘI DUNG HỒ SƠ */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-5">
          {/* THẺ THÀNH VIÊN 3D HUMANCARD CHUẨN /TAO-VOUCHER */}
          <div className="rounded-2xl bg-[#090D14] p-4 sm:p-6 border border-slate-800 space-y-3 relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
              <span className="font-bold flex items-center gap-1.5 text-white">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>
                  Thẻ Thành Viên Hạng {vipInfo.name} — Màu {vipInfo.cardThemeLabel} (Di chuột nghiêng 3D)
                </span>
              </span>
              {onOpenCustomerVoucher && (
                <button
                  type="button"
                  onClick={() => onOpenCustomerVoucher(customer)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5722] hover:bg-[#ff6d3d] text-white font-bold text-[11px] transition-colors cursor-pointer shadow-md"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Mở Studio Tùy Chỉnh &amp; Tải PNG 4K</span>
                </button>
              )}
            </div>

            <HumanCard
              partnerId={customer.code || customer.id}
              holderName={customer.name || customer.code || customer.id}
              idLabel={`${vipInfo.name.toUpperCase()} MEMBER`}
              branchName={(spendByBusiness[0]?.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME).toUpperCase()}
              voucherName={`THẺ THÀNH VIÊN • ${vipInfo.name.toUpperCase()}`}
              discount={vipInfo.discountLabel.toUpperCase()}
              url={`onetouch-toanmygroup.cloud/the-thanh-vien?id=${customer.code || customer.id}`}
              qrValue={`https://onetouch-toanmygroup.cloud/the-thanh-vien?id=${encodeURIComponent(customer.code || customer.id)}`}
              theme={vipInfo.cardTheme || 'ivory'}
              codeType="qr"
            />
          </div>

          {/* HÀNG 1: THẺ ĐẶC QUYỀN VIP 4 HẠNG & TIẾN TRÌNH TÍCH LŨY CHI TIÊU */}
          <div className={`bg-gradient-to-br ${vipInfo.cardBgClass} border rounded-xl p-4 sm:p-5 space-y-4 shadow-2xs`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/90 border border-slate-200 flex items-center justify-center text-amber-600 shadow-2xs shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">{vipInfo.fullName}</h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/80 text-slate-800 border border-slate-200">
                      {vipInfo.discountLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Mốc hạng hiện tại: <strong>{vipInfo.thresholdRuleText}</strong>
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <span className="text-[11px] text-slate-600 block font-medium">Tổng chi tiêu tích lũy Hệ sinh thái</span>
                <span className="text-lg sm:text-xl font-black text-slate-900">{formatVND(totalPaid)}</span>
              </div>
            </div>

            {/* Bậc thang 5 hạng Thành viên: Classic → Gold → Platinum → Signature → Infinite */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
              {VIP_TIERS.map(t => {
                const isCurrent = t.id === vipInfo.id;
                return (
                  <div
                    key={t.id}
                    className={`p-2.5 rounded-lg border transition-all ${
                      isCurrent
                        ? 'bg-white border-slate-900 shadow-xs ring-1 ring-slate-900/15'
                        : 'bg-white/60 border-slate-200/80 opacity-80'
                    }`}
                  >
                    <div className="font-bold text-slate-900 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 truncate">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 ${t.swatchClass}`} />
                        <span>{t.name}</span>
                      </span>
                      {isCurrent && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{t.shortRule}</div>
                  </div>
                );
              })}
            </div>

            {/* Thanh tiến trình lên hạng tiếp theo */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap justify-between items-center text-xs gap-1">
                {vipInfo.nextTier ? (
                  <span className="font-medium text-slate-700">
                    Chi tiêu thêm <strong className="text-sky-800">{formatVND(vipInfo.amountToNext)}</strong> để nâng cấp lên{' '}
                    <strong>{vipInfo.nextTier.fullName}</strong> (Thẻ {vipInfo.nextTier.cardThemeLabel})
                  </span>
                ) : (
                  <span className="font-bold text-slate-900">
                    Đã chinh phục đỉnh cao Thượng khách Infinite (&gt; 1.000.000.000 ₫)
                  </span>
                )}
                <span className="font-bold text-slate-800">{vipInfo.progressPercent}%</span>
              </div>
              <div className="w-full bg-white/80 rounded-full h-2.5 overflow-hidden border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${vipInfo.progressBarClass}`}
                  style={{ width: `${vipInfo.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Danh sách Đặc quyền VIP đang hưởng */}
            <div className="bg-white/80 rounded-lg p-3 border border-slate-200/70 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-800">
                Quyền lợi {vipInfo.fullName} trên toàn Hệ sinh thái:
              </div>
              <ul className="space-y-1 text-[11px] text-slate-700">
                {vipInfo.perks.map((perk, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* HÀNG 2: THÔNG TIN CHUỖI KHÁCH HÀNG & CTV BAN ĐẦU (GÁN CỨNG) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-sky-600" />
                  <span>Định Danh &amp; Chuỗi Khách Hàng</span>
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                  Chuỗi khách: Tầng F{customer.depth || 1}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Mã ID đồng nhất:</span>
                  <span className="font-mono font-bold text-sky-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {customer.code}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Số điện thoại:</span>
                  <span className="font-semibold text-slate-900 font-mono flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {customer.phone || 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Khách giới thiệu (Cha):</span>
                  {parentCustomer ? (
                    <span className="font-semibold text-slate-800">
                      {parentCustomer.name}{' '}
                      <span className="text-slate-500 font-mono">({parentCustomer.code})</span>
                    </span>
                  ) : (
                    <span className="text-slate-500 italic">Khách trực tiếp từ CTV (F1)</span>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Quyền hưởng hoa hồng:</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-slate-700 bg-slate-200/80 border border-slate-300">
                    <Ban className="w-3 h-3 text-slate-500" />
                    <span>Không nhận hoa hồng (0%)</span>
                  </span>
                </div>

                <div className="flex justify-between items-center text-[11px] text-slate-500 pt-1 border-t border-slate-200/50">
                  <span>Khách mới đã giới thiệu vào chuỗi (CTV hưởng HH):</span>
                  <span className="font-semibold text-slate-800">{referredChildren.length} khách</span>
                </div>
              </div>
            </div>

            {/* Cộng tác viên trực thuộc (Gán cứng) */}
            <div className="bg-sky-50/50 border border-sky-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-sky-200/70">
                <span className="font-bold text-xs text-sky-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-600" />
                  <span>Cộng Tác Viên Ban Đầu (CTV)</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-2xs">
                  <Lock className="w-2.5 h-2.5" />
                  <span>NHẬN HOA HỒNG</span>
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-sky-800">CTV hưởng hoa hồng:</span>
                  <span className="font-bold text-slate-900 text-xs">
                    {ownerPartner ? ownerPartner.name : 'Chưa chỉ định'}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sky-800">Mã REF gốc của CTV:</span>
                  <span className="font-mono font-semibold text-sky-900 bg-white px-1.5 py-0.5 rounded border border-sky-200">
                    {ownerPartner?.code || customer.ownerPartnerId}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sky-800">Mức chiết khấu hoa hồng:</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    F{customer.depth || 1}: {ctvRate}% (Mọi dịch vụ Hệ sinh thái)
                  </span>
                </div>

                <div className="text-[10px] text-sky-700 italic pt-1 border-t border-sky-200/50 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-sky-500 shrink-0" />
                  <span>
                    Dù khách chi tiêu tại Nha Khoa Toàn Mỹ hay Salon tóc Newhair, hoa hồng {ctvRate}% luôn tính về CTV {ownerPartner?.code || 'ban đầu'}.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* HÀNG 2.5: THỐNG KÊ CHI TIÊU THEO TỪNG ĐỐI TÁC KINH DOANH */}
          {spendByBusiness.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-sky-600" />
                  <span>Phân Bổ Chi Tiêu Tại Các Đối Tác Kinh Doanh ({spendByBusiness.length} đơn vị)</span>
                </h4>
                <span className="text-[11px] text-slate-500">Tích lũy chung 1 ID khách hàng</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {spendByBusiness.map(item => (
                  <div
                    key={item.businessPartnerId}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs truncate">
                        {item.businessPartnerName}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded border font-medium ${getBusinessCategoryBadgeClass(
                            item.category
                          )}`}
                        >
                          {item.category}
                        </span>
                        <span className="text-[10px] text-slate-500">{item.visitCount} lần sử dụng</span>
                      </div>
                    </div>
                    <div className="font-bold text-emerald-700 text-xs sm:text-sm shrink-0">
                      {formatVND(item.totalAmount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HÀNG 3: NHẬT KÝ LỊCH SỬ CHI TIÊU ĐA ĐỐI TÁC */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                    Lịch Sử Chi Tiêu &amp; Sử Dụng Dịch Vụ ({custVisits.length} lần)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Lưu vết đầy đủ Đối tác Kinh doanh, Gói dịch vụ và số tiền tích lũy VIP
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddVisitForm(!showAddVisitForm)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors shadow-2xs self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddVisitForm ? 'Đóng form thêm' : '+ Thêm lượt chi tiêu'}</span>
              </button>
            </div>

            {showAddVisitForm && (
              <form
                onSubmit={handleSaveNewVisit}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3.5 text-xs animate-in fade-in duration-150"
              >
                <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-sky-600" />
                  <span>Ghi nhận chi tiêu dịch vụ mới cho {customer.name}</span>
                </div>

                {visitError && (
                  <div className="p-2 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {visitError}
                  </div>
                )}

                {/* Chọn Đối tác Kinh doanh & Gói */}
                <div className="p-3 bg-white border border-sky-200 rounded-lg space-y-2.5">
                  <div className="font-bold text-sky-800 text-xs">
                    1. CHỌN ĐỐI TÁC KINH DOANH &amp; GÓI DỊCH VỤ
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {allBusinessPartners.map(bp => (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => handleBpChange(bp.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border flex items-center gap-1 ${
                          visitBpId === bp.id
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <Building2 className="w-3 h-3" />
                        <span>{bp.name}</span>
                      </button>
                    ))}
                  </div>

                  {bpServices.length > 0 && (
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pt-1">
                      {bpServices.map(s => {
                        const isSelected = visitPackage === s.name;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handlePackageChange(s.name)}
                            className={`px-2 py-0.5 rounded text-[11px] transition-all border flex items-center gap-1 ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                            }`}
                          >
                            <span>{s.name}</span>
                            {isSelected && <Check className="w-3 h-3 text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <input
                    type="text"
                    required
                    value={visitPackage}
                    onChange={e => setVisitPackage(e.target.value)}
                    placeholder="Tên gói dịch vụ..."
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-semibold text-base sm:text-xs bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                </div>

                {/* Bước thực hiện & Chi phí */}
                <div className="p-3 bg-white border border-emerald-200 rounded-lg space-y-3">
                  <div className="font-bold text-emerald-800 text-xs">
                    2. NỘI DUNG THỰC HIỆN (STEP) &amp; SỐ TIỀN CHI TIÊU
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {currentPresetSteps.map((st, idx) => {
                      const isCurrent = visitStep === st.name;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectStep(st)}
                          className={`px-2 py-0.5 rounded text-[11px] transition-all border flex items-center gap-1 ${
                            isCurrent
                              ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <span>{st.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Nội dung dịch vụ <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={visitStep}
                        onChange={e => setVisitStep(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-semibold text-base sm:text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Chi phí (VNĐ) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min="1000"
                        step="1000"
                        value={visitAmount}
                        onChange={e => setVisitAmount(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-bold text-base sm:text-xs bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_STATUSES.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setVisitPaymentStatus(item.id)}
                        className={`py-1 px-2 rounded-md border text-center text-[11px] font-semibold ${
                          visitPaymentStatus === item.id
                            ? `${item.badgeClass} ring-2 ring-emerald-500/30`
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Ngày thực hiện</label>
                      <input
                        type="date"
                        value={visitDate}
                        onChange={e => setVisitDate(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-md text-base sm:text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Ghi chú</label>
                      <input
                        type="text"
                        value={visitNote}
                        onChange={e => setVisitNote(e.target.value)}
                        placeholder="Ghi chú dịch vụ..."
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-md text-base sm:text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddVisitForm(false)}
                    className="px-3 py-1 font-semibold text-slate-600 hover:bg-slate-200 rounded-md"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md shadow-xs inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu chi tiêu</span>
                  </button>
                </div>
              </form>
            )}

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[38rem]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-10">#</th>
                    <th className="py-2.5 px-3">Đối tác Kinh doanh</th>
                    <th className="py-2.5 px-4">Nội dung dịch vụ &amp; Gói</th>
                    <th className="py-2.5 px-3 text-center">Ngày</th>
                    <th className="py-2.5 px-4 text-right">Số tiền</th>
                    <th className="py-2.5 px-3 text-center">Thanh toán</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {custVisits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Chưa có lịch sử chi tiêu nào được ghi nhận cho khách hàng này.
                      </td>
                    </tr>
                  ) : (
                    custVisits.map((v, index) => {
                      const details = parseVisitStepAndStatus(v);
                      const isPaid = details.status === 'paid';
                      const isPartial = details.status === 'partial';
                      const bpName = v.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME;

                      return (
                        <tr key={v.id || index} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-400">
                            {index + 1}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                              <Building2 className="w-3 h-3 text-sky-600" />
                              <span>{bpName}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-bold text-slate-900 text-xs">
                              {details.step || 'Dịch vụ'}
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                              {v.serviceName || v.package || customer.treatment}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-600 text-[11px] whitespace-nowrap">
                            {formatDate(v.occurredAt)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-700 text-xs whitespace-nowrap">
                            {formatVND(v.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                                isPaid
                                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                  : isPartial
                                    ? 'text-amber-700 bg-amber-50 border-amber-200'
                                    : 'text-slate-600 bg-slate-100 border-slate-200'
                              }`}
                            >
                              {isPaid && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                              <span>{isPaid ? 'Đã thu' : isPartial ? 'Thu 1 phần' : 'Chưa thu'}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {custVisits.length > 0 && (
                  <tfoot className="bg-slate-50 font-bold border-t border-slate-200 text-slate-900">
                    <tr>
                      <td colSpan={4} className="py-2.5 px-4 text-right">
                        Tổng chi tiêu tích lũy toàn Hệ sinh thái ({vipInfo.fullName}):
                      </td>
                      <td className="py-2.5 px-4 text-right text-emerald-800 text-sm">
                        {formatVND(totalPaid)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-sky-600" />
            <span>Hồ sơ Khách hàng chung Hệ sinh thái Toàn Mỹ — Tích lũy VIP &amp; Hoa hồng chuỗi tự động</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors shadow-2xs"
          >
            Đóng hồ sơ
          </button>
        </div>
      </div>
    </div>
  );
}
