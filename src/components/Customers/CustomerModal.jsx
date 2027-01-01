import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Users,
  Check,
  Plus,
  Stethoscope,
  CheckCircle2,
  Search,
  Building2,
  QrCode,
  Sparkles,
  IdCard
} from 'lucide-react';
import { formatVND } from '../../utils/formatters';
import { getPresetStepsForService, PAYMENT_STATUSES } from '../../utils/treatmentSteps';
import { generateUuid, isUuid } from '../../utils/uuid';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  ensureDefaultBusinessPartner,
  generateUnifiedCustomerCode,
  isUnifiedCustomerCodeForPartner,
  resolveVoucherOrReferralInput,
  getCustomerVipInfo
} from '../../utils/ecosystem';

export default function CustomerModal({
  isOpen,
  onClose,
  onSaveCustomer,
  partners = [],
  businessPartners = [],
  customers = [],
  services = [],
  onOpenManageServices,
  initialData = null,
  initialVoucherCode = ''
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const defaultBp =
    allBusinessPartners.find(bp => bp.isDefault) ||
    allBusinessPartners[0];

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    businessPartnerId: defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID,
    treatment: '',
    packagePrice: 0,
    step: '',
    initialAmount: '0',
    paymentStatus: 'paid',
    ownerPartnerId: partners[0]?.id || '',
    referrerCustomerId: '',
    status: 'treating',
    note: ''
  });

  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [voucherHint, setVoucherHint] = useState(null);
  const [referrerSearch, setReferrerSearch] = useState('');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [error, setError] = useState('');

  // Lọc danh mục gói dịch vụ theo Đối tác Kinh doanh đang chọn
  const servicesForSelectedBp = useMemo(() => {
    const bpId = formData.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
    return (services || []).filter(
      s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === bpId
    );
  }, [services, formData.businessPartnerId]);

  const selectedBpObj = useMemo(
    () =>
      allBusinessPartners.find(bp => bp.id === formData.businessPartnerId) ||
      defaultBp,
    [allBusinessPartners, formData.businessPartnerId, defaultBp]
  );

  useEffect(() => {
    if (!isOpen) return;

    const targetBp =
      allBusinessPartners.find(bp => bp.isDefault) ||
      allBusinessPartners[0];
    const targetBpId = targetBp?.id || DEFAULT_BUSINESS_PARTNER_ID;
    const bpServices = (services || []).filter(
      s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === targetBpId
    );

    if (initialData) {
      const rawTreatment = initialData.treatment || '';
      const bracketIndex = rawTreatment.indexOf('[');
      let cleanTreatment = rawTreatment;
      let appointmentDetail = '';

      if (bracketIndex !== -1) {
        cleanTreatment = rawTreatment.substring(0, bracketIndex).trim();
        appointmentDetail = rawTreatment.substring(bracketIndex).trim();
      }

      // Khớp dịch vụ trên toàn hệ sinh thái (tự chuyển sang đúng Đối tác Kinh doanh của dịch vụ đó nếu khớp)
      const matchedService =
        (services || []).find(
          s =>
            (s.name || '').toLowerCase() === cleanTreatment.toLowerCase() ||
            (cleanTreatment && cleanTreatment.toLowerCase().includes((s.name || '').toLowerCase())) ||
            (cleanTreatment && (s.name || '').toLowerCase().includes(cleanTreatment.toLowerCase()))
        ) ||
        bpServices[0] ||
        services[0] || {
          name: cleanTreatment || 'Tư vấn dịch vụ',
          defaultPrice: 0,
          businessPartnerId: targetBpId
        };

      const matchedBpId = matchedService.businessPartnerId || targetBpId;
      const matchedBp = allBusinessPartners.find(b => b.id === matchedBpId) || targetBp;
      const steps = getPresetStepsForService(matchedService.name, matchedBp?.category);
      const price = matchedService.defaultPrice || 0;
      const defaultStep = steps[0]?.name || 'Tư vấn & Thực hiện dịch vụ';
      const estimatedFirstPayment = Math.round(price * (steps[0]?.defaultShare || 0.3));

      // Tự động bóc tách Mã Voucher khách hàng giới thiệu từ ghi chú đặt lịch OneTouch (VD: "Link mời: #REF-N5JY-KH0001")
      let autoRefCustId = initialData.referrerCustomerId || '';
      let autoOwnerPartnerId = initialData.ownerPartnerId || partners[0]?.id || '';
      let autoLeadHint = null;
      const inviteMatch = appointmentDetail.match(/Link mời:\s*#([A-Z0-9-]+)/i);
      if (!autoRefCustId && inviteMatch && inviteMatch[1]) {
        const resolvedInvite = resolveVoucherOrReferralInput(inviteMatch[1], customers, partners);
        if (resolvedInvite.type === 'customer' && resolvedInvite.customer && resolvedInvite.customer.id !== initialData.id) {
          autoRefCustId = resolvedInvite.customer.id;
          autoOwnerPartnerId = resolvedInvite.customer.ownerPartnerId || autoOwnerPartnerId;
          autoLeadHint = {
            ok: true,
            text: `Tự động nhận diện khách đặt lịch qua Thẻ Voucher #${resolvedInvite.customer.code} (${resolvedInvite.customer.name}) → Xếp Tầng F${resolvedInvite.nextDepth}`
          };
        }
      }

      setFormData({
        name: initialData.name || '',
        phone: initialData.phone || '',
        businessPartnerId: matchedBpId,
        treatment: matchedService.name,
        packagePrice: price,
        step: defaultStep,
        initialAmount: String(estimatedFirstPayment > 0 ? estimatedFirstPayment : price),
        paymentStatus: 'paid',
        ownerPartnerId: autoOwnerPartnerId,
        referrerCustomerId: autoRefCustId,
        status: 'treating',
        note: appointmentDetail ? `Thông tin đặt hẹn: ${appointmentDetail}` : ''
      });
      setVoucherCodeInput(inviteMatch?.[1]?.toUpperCase() || '');
      setVoucherHint(autoLeadHint);
    } else {
      const s =
        bpServices[0] ||
        services[0] || {
          name: 'Tư vấn & Gói dịch vụ tiêu chuẩn',
          defaultPrice: 0,
          businessPartnerId: targetBpId
        };
      const sBpId = s.businessPartnerId || targetBpId;
      const sBp = allBusinessPartners.find(b => b.id === sBpId) || targetBp;
      const steps = getPresetStepsForService(s.name, sBp?.category);

      let nextOwnerId = partners[0]?.id || '';
      let nextRefCustId = '';
      let autoHint = null;

      if (initialVoucherCode) {
        const resolved = resolveVoucherOrReferralInput(initialVoucherCode, customers, partners);
        if (resolved.type === 'customer' && resolved.customer) {
          nextRefCustId = resolved.customer.id;
          nextOwnerId = resolved.customer.ownerPartnerId || nextOwnerId;
          autoHint = {
            ok: true,
            text: `Đã áp mã Voucher khách hàng ${resolved.customer.code} (${resolved.customer.name}) → Tự động xếp Tầng F${resolved.nextDepth}`
          };
        } else if (resolved.type === 'partner' && resolved.partner) {
          nextOwnerId = resolved.partner.id;
          autoHint = {
            ok: true,
            text: `Đã áp mã REF Cộng tác viên ${resolved.partner.code} (${resolved.partner.name}) → Khách trực tiếp F1`
          };
        }
      }

      setFormData({
        name: '',
        phone: '',
        businessPartnerId: sBpId,
        treatment: s.name,
        packagePrice: s.defaultPrice || 0,
        step: steps[0]?.name || 'Tư vấn & Trải nghiệm dịch vụ',
        initialAmount: String(Math.round((s.defaultPrice || 0) * (steps[0]?.defaultShare || 0.3))),
        paymentStatus: 'paid',
        ownerPartnerId: nextOwnerId,
        referrerCustomerId: nextRefCustId,
        status: 'treating',
        note: ''
      });
      setVoucherCodeInput(initialVoucherCode || '');
      setVoucherHint(autoHint);
    }

    setReferrerSearch('');
    setPartnerSearch('');
    setError('');
  }, [isOpen, partners, services, allBusinessPartners, initialData, initialVoucherCode, customers]);

  const filteredReferrerCustomers = useMemo(() => {
    if (!referrerSearch.trim()) return customers;
    const q = referrerSearch.toLowerCase().trim();
    return customers.filter(
      c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.code || '').toLowerCase().includes(q)
    );
  }, [customers, referrerSearch]);

  const displayedReferrerOptions = useMemo(() => {
    if (!formData.referrerCustomerId) return filteredReferrerCustomers;
    const exists = filteredReferrerCustomers.some(c => c.id === formData.referrerCustomerId);
    if (!exists) {
      const selected = customers.find(c => c.id === formData.referrerCustomerId);
      if (selected) return [selected, ...filteredReferrerCustomers];
    }
    return filteredReferrerCustomers;
  }, [filteredReferrerCustomers, formData.referrerCustomerId, customers]);

  const filteredPartners = useMemo(() => {
    if (!partnerSearch.trim()) return partners;
    const q = partnerSearch.toLowerCase().trim();
    return partners.filter(
      p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.phone || '').includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.title || '').toLowerCase().includes(q)
    );
  }, [partners, partnerSearch]);

  const displayedPartnerOptions = useMemo(() => {
    if (!formData.ownerPartnerId) return filteredPartners;
    const exists = filteredPartners.some(p => p.id === formData.ownerPartnerId);
    if (!exists) {
      const selected = partners.find(p => p.id === formData.ownerPartnerId);
      if (selected) return [selected, ...filteredPartners];
    }
    return filteredPartners;
  }, [filteredPartners, formData.ownerPartnerId, partners]);

  if (!isOpen) return null;

  const selectedParentCust = formData.referrerCustomerId
    ? customers.find(c => c.id === formData.referrerCustomerId)
    : null;

  const effectiveOwnerPartnerId = selectedParentCust
    ? selectedParentCust.ownerPartnerId
    : formData.ownerPartnerId;

  const effectiveOwnerPartner = partners.find(p => p.id === effectiveOwnerPartnerId) || null;
  const effectiveDepth = selectedParentCust
    ? (parseInt(selectedParentCust.depth, 10) || 1) + 1
    : (initialData?.depth || 1);

  const { ctvRate } = getCommissionRatesByCustomerDepth(effectiveDepth);

  // Tính trước Mã ID đồng nhất sẽ cấp cho khách hàng này (gắn với Mã REF của CTV ban đầu)
  const previewUnifiedCode = (() => {
    if (
      initialData?.code &&
      effectiveOwnerPartner?.code &&
      isUnifiedCustomerCodeForPartner(initialData.code, effectiveOwnerPartner.code)
    ) {
      return initialData.code;
    }
    const otherCustomers = initialData?.id
      ? customers.filter(c => c.id !== initialData.id)
      : customers;
    return generateUnifiedCustomerCode(effectiveOwnerPartner || 'REF-ROOT', otherCustomers);
  })();

  const previewInitialSpend = Math.max(0, parseInt(formData.initialAmount, 10) || 0);
  const previewVip = getCustomerVipInfo(previewInitialSpend);

  const currentPresetSteps = getPresetStepsForService(
    formData.treatment,
    selectedBpObj?.category
  );

  function handleApplyVoucherCode() {
    const raw = voucherCodeInput.trim();
    if (!raw) {
      setVoucherHint(null);
      return;
    }
    const res = resolveVoucherOrReferralInput(raw, customers, partners);
    if (res.type === 'customer' && res.customer) {
      setFormData(prev => ({
        ...prev,
        referrerCustomerId: res.customer.id,
        ownerPartnerId: res.customer.ownerPartnerId || prev.ownerPartnerId
      }));
      setVoucherHint({
        ok: true,
        text: `Khớp Mã ID Khách hàng: ${res.customer.name} (${res.customer.code}) → Khách mới xếp Tầng F${res.nextDepth}, tính hoa hồng cho CTV ${res.partner?.code || ''}`
      });
    } else if (res.type === 'partner' && res.partner) {
      setFormData(prev => ({
        ...prev,
        referrerCustomerId: '',
        ownerPartnerId: res.partner.id
      }));
      setVoucherHint({
        ok: true,
        text: `Khớp Mã REF Cộng tác viên: ${res.partner.name} (${res.partner.code}) → Khách mới xếp Tầng F1 (8%)`
      });
    } else {
      setVoucherHint({
        ok: false,
        text: `Không tìm thấy Mã Voucher hoặc Mã REF "${raw.toUpperCase()}" trong hệ thống.`
      });
    }
  }

  function handleBusinessPartnerChange(nextBpId) {
    const nextBp = allBusinessPartners.find(b => b.id === nextBpId) || defaultBp;
    const bpSvcs = (services || []).filter(
      s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === nextBpId
    );
    const firstSvc = bpSvcs[0] || {
      name: `Gói dịch vụ tại ${nextBp?.name || 'Đối tác'}`,
      defaultPrice: 0
    };
    const steps = getPresetStepsForService(firstSvc.name, nextBp?.category);
    const price = firstSvc.defaultPrice || 0;
    const firstShare = steps[0]?.defaultShare || 1;
    const estimated = Math.round(price * firstShare);

    setFormData(prev => ({
      ...prev,
      businessPartnerId: nextBpId,
      treatment: firstSvc.name,
      packagePrice: price,
      step: steps[0]?.name || 'Thực hiện dịch vụ',
      initialAmount: String(estimated > 0 ? estimated : price)
    }));
  }

  function handleReferrerChange(refCustId) {
    if (refCustId) {
      const parentCustomer = customers.find(c => c.id === refCustId);
      setFormData(prev => ({
        ...prev,
        referrerCustomerId: refCustId,
        ownerPartnerId: parentCustomer?.ownerPartnerId || prev.ownerPartnerId
      }));
      if (parentCustomer?.code) {
        setVoucherCodeInput(parentCustomer.code);
      }
    } else {
      setFormData(prev => ({
        ...prev,
        referrerCustomerId: ''
      }));
    }
  }

  function handleServiceChange(serviceName) {
    const s = servicesForSelectedBp.find(item => item.name === serviceName) ||
      services.find(item => item.name === serviceName);
    const steps = getPresetStepsForService(serviceName, selectedBpObj?.category);
    const price = s ? s.defaultPrice : 0;
    const defaultStep = steps[0]?.name || 'Tư vấn & Thực hiện dịch vụ';
    const estimatedFirstPayment = Math.round(price * (steps[0]?.defaultShare || 0.3));

    setFormData(prev => ({
      ...prev,
      treatment: serviceName,
      packagePrice: price,
      step: defaultStep,
      initialAmount: String(estimatedFirstPayment > 0 ? estimatedFirstPayment : price)
    }));
  }

  function handleSelectStep(stepObj) {
    const calculatedAmount = Math.round((formData.packagePrice || 0) * (stepObj.defaultShare || 0.25));
    setFormData(prev => ({
      ...prev,
      step: stepObj.name,
      initialAmount: calculatedAmount > 0 ? String(calculatedAmount) : prev.initialAmount
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Vui lòng nhập tên khách hàng.');
      return;
    }
    if (!formData.phone.trim()) {
      setError('Vui lòng nhập số điện thoại.');
      return;
    }
    if (!effectiveOwnerPartnerId) {
      setError('Vui lòng chỉ định Cộng tác viên sở hữu ban đầu (CTV).');
      return;
    }
    if (!formData.treatment.trim()) {
      setError('Vui lòng chọn hoặc nhập tên Gói dịch vụ.');
      return;
    }
    if (!formData.step.trim()) {
      setError('Vui lòng nhập hoặc chọn Nội dung thực hiện (Step).');
      return;
    }

    const customerId = initialData?.id && isUuid(initialData.id) ? initialData.id : generateUuid();

    const newCustomer = {
      id: customerId,
      code: previewUnifiedCode,
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      ownerPartnerId: isUuid(effectiveOwnerPartnerId) ? effectiveOwnerPartnerId : null,
      referrerCustomerId:
        formData.referrerCustomerId && isUuid(formData.referrerCustomerId)
          ? formData.referrerCustomerId
          : null,
      depth: effectiveDepth,
      treatment: formData.treatment.trim(),
      currentStep: formData.step.trim(),
      status: formData.status || 'treating',
      createdAt: initialData?.createdAt || new Date().toISOString()
    };

    const statusLabel =
      formData.paymentStatus === 'paid'
        ? 'Đã thanh toán'
        : formData.paymentStatus === 'partial'
          ? 'Thanh toán một phần'
          : 'Chưa thanh toán';

    const bpName = selectedBpObj?.name || DEFAULT_BUSINESS_PARTNER_NAME;
    const composedNote = `[${formData.step.trim()}] ${formData.treatment.trim()} (${bpName}) - ${statusLabel}${
      formData.note ? ` • Ghi chú: ${formData.note.trim()}` : ''
    }`;

    const initialAmountNum = parseInt(formData.initialAmount, 10) || 0;
    let initialVisit = null;

    if (initialAmountNum > 0) {
      initialVisit = {
        id: generateUuid(),
        customerId,
        amount: initialAmountNum,
        package: formData.treatment.trim(),
        serviceName: formData.treatment.trim(),
        step: formData.step.trim(),
        treatmentStep: formData.step.trim(),
        businessPartnerId: selectedBpObj?.id || DEFAULT_BUSINESS_PARTNER_ID,
        businessPartnerName: bpName,
        paymentStatus: formData.paymentStatus,
        status: formData.paymentStatus,
        note: composedNote,
        occurredAt: new Date().toISOString()
      };
    }

    onSaveCustomer(newCustomer, initialVisit);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full my-4 sm:my-6 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-100 flex flex-col max-h-[94vh] sm:max-h-[90vh]">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                {initialData
                  ? 'Tiếp Nhận Khách Đặt Hẹn Vào Hệ Sinh Thái'
                  : 'Tiếp Nhận Khách Hàng Mới & Cấp Mã ID Đồng Nhất'}
              </span>
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Khách hàng dùng chung toàn hệ sinh thái • Cấp Mã ID gắn REF ban đầu • Tích lũy VIP tự động
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* BANNER PREVIEW MÃ ID KHÁCH HÀNG ĐỒNG NHẤT & HẠNG VIP */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-sky-50 via-indigo-50/50 to-emerald-50/60 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                <IdCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] text-slate-500 font-medium">
                  Mã ID Khách Hàng Đồng Nhất (Gắn REF CTV ban đầu):
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <span className="font-mono font-bold text-sm text-sky-900 bg-white px-2 py-0.5 rounded border border-sky-300 shadow-2xs">
                    {previewUnifiedCode}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                    CTV nhận {ctvRate}% (F{effectiveDepth})
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 border border-slate-300">
                    KH không nhận hoa hồng (0%)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-center">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${previewVip.badgeClass}`}>
                <span className={`w-2 h-2 rounded-full ${previewVip.dotClass}`} />
                <span>Hạng {previewVip.name}</span>
              </span>
            </div>
          </div>

          {/* KHỐI 1: THÔNG TIN KHÁCH HÀNG, MÃ VOUCHER & CTV BẢO TRỢ */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tên khách hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="VD: Nguyễn Văn Nam"
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Số điện thoại <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="09xx xxx xxx"
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Ô quét / nhập nhanh Mã Voucher khách hàng cũ hoặc Mã REF CTV */}
            <div className="p-3 sm:p-3.5 bg-slate-50/90 rounded-xl border border-slate-200 space-y-3">
              <div>
                <label className="block font-semibold text-slate-800 text-xs mb-1 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-sky-600" />
                  <span>Nhập nhanh Mã Voucher Giới Thiệu (Mã ID Khách hàng cũ hoặc Mã REF CTV)</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={voucherCodeInput}
                    onChange={e => setVoucherCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyVoucherCode();
                      }
                    }}
                    placeholder="VD: REF-N5JY-KH0001 (Voucher khách giới thiệu) hoặc REF-N5JY"
                    className="flex-1 px-3 py-1.5 border border-slate-300 rounded-md bg-white font-mono uppercase text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucherCode}
                    className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs shrink-0 transition-colors"
                  >
                    Áp mã
                  </button>
                </div>
                {voucherHint && (
                  <p
                    className={`text-[11px] mt-1.5 font-medium ${
                      voucherHint.ok ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {voucherHint.text}
                  </p>
                )}
              </div>

              {/* Mục 1: Khách hàng giới thiệu (Referrer Customer) */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                <div className="flex items-center justify-between">
                  <label className="block font-semibold text-slate-800 text-xs">
                    Khách hàng giới thiệu trong Chuỗi (Referrer Customer)
                  </label>
                  {referrerSearch && (
                    <span className="text-[10px] text-sky-600 font-medium">
                      Khớp: {filteredReferrerCustomers.length} khách hàng
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={referrerSearch}
                      onChange={e => setReferrerSearch(e.target.value)}
                      placeholder="Tìm nhanh KH (Tên, SĐT, Mã ID)..."
                      className="w-full pl-8 pr-7 py-2 sm:py-1.5 border border-slate-300 rounded-md bg-white text-base sm:text-xs placeholder:text-slate-400 focus:ring-1 focus:ring-sky-500 focus:outline-none"
                    />
                    {referrerSearch && (
                      <button
                        type="button"
                        onClick={() => setReferrerSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <select
                    value={formData.referrerCustomerId}
                    onChange={e => handleReferrerChange(e.target.value)}
                    className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md bg-white text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none truncate"
                  >
                    <option value="">Không có (F1: KH trực tiếp từ CTV — 8%)</option>
                    {displayedReferrerOptions.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} • {c.name} {c.phone ? `(${c.phone})` : ''} (Đang F{c.depth || 1})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedParentCust && (
                  <div className="text-[11px] text-sky-800 bg-sky-50 p-2.5 rounded-lg border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold">{selectedParentCust.name}</span>
                      <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-sky-200">
                        {selectedParentCust.code}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span>
                        Xếp tầng: <strong className="text-emerald-700">F{effectiveDepth} ({ctvRate}%)</strong>
                      </span>
                      <span>
                        &bull; CTV ban đầu:{' '}
                        <strong className="text-sky-900">
                          {effectiveOwnerPartner
                            ? `${effectiveOwnerPartner.name} (${effectiveOwnerPartner.code})`
                            : 'Chưa rõ'}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Mục 2: Chỉ định CTV sở hữu ban đầu (khi không có khách giới thiệu) */}
              {!selectedParentCust && (
                <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700 text-xs">
                      Cộng tác viên sở hữu ban đầu (CTV nhận hoa hồng) <span className="text-rose-500">*</span>
                    </label>
                    {partnerSearch && (
                      <span className="text-[10px] text-sky-600 font-medium">
                        Khớp: {filteredPartners.length} CTV
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={partnerSearch}
                        onChange={e => setPartnerSearch(e.target.value)}
                        placeholder="Tìm nhanh CTV (Tên, SĐT, Mã REF)..."
                        className="w-full pl-8 pr-7 py-2 sm:py-1.5 border border-slate-300 rounded-md bg-white text-base sm:text-xs placeholder:text-slate-400 focus:ring-1 focus:ring-sky-500 focus:outline-none"
                      />
                      {partnerSearch && (
                        <button
                          type="button"
                          onClick={() => setPartnerSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <select
                      value={formData.ownerPartnerId}
                      onChange={e => setFormData({ ...formData, ownerPartnerId: e.target.value })}
                      className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md bg-white text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none truncate"
                    >
                      {displayedPartnerOptions.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name} {p.phone ? `(${p.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ================================================================= */}
          {/* PHẦN 1: CHỌN ĐỐI TÁC KINH DOANH & GÓI DỊCH VỤ */}
          {/* ================================================================= */}
          <div className="p-3.5 sm:p-4 bg-sky-50/50 rounded-xl border border-sky-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-sky-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  1
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                    PHẦN 1: CHỌN ĐỐI TÁC KINH DOANH &amp; GÓI DỊCH VỤ
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Chọn đơn vị thực hiện dịch vụ (VD: Nha Khoa Toàn Mỹ, Salon tóc Newhair...)
                  </p>
                </div>
              </div>
              {onOpenManageServices && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenManageServices(formData.businessPartnerId);
                  }}
                  className="text-[11px] text-sky-600 hover:text-sky-800 hover:underline font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Quản lý gói</span>
                </button>
              )}
            </div>

            {/* Selector Đối tác Kinh doanh */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-sky-600" />
                <span>Đối tác Kinh doanh cung cấp dịch vụ:</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {allBusinessPartners.map(bp => {
                  const isActive = formData.businessPartnerId === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => handleBusinessPartnerChange(bp.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{bp.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {bp.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick chips selector gói dịch vụ riêng của Đối tác Kinh doanh đó */}
            {servicesForSelectedBp.length > 0 ? (
              <div className="p-2 bg-white border border-sky-100 rounded-lg max-h-36 overflow-y-auto space-y-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {servicesForSelectedBp.map(s => {
                    const isSelected = formData.treatment === s.name;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleServiceChange(s.name)}
                        className={`p-2 rounded-md text-left transition-all border flex items-center justify-between ${
                          isSelected
                            ? 'bg-sky-600 text-white border-sky-600 shadow-xs ring-1 ring-sky-600'
                            : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50/60'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-semibold text-[11px] truncate">{s.name}</div>
                          <div
                            className={`text-[10px] font-bold ${
                              isSelected ? 'text-sky-100' : 'text-emerald-700'
                            }`}
                          >
                            {formatVND(s.defaultPrice)}
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-white shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-2.5 bg-white border border-dashed border-sky-200 rounded-lg text-[11px] text-slate-500">
                Đơn vị <strong>{selectedBpObj?.name}</strong> chưa có gói niêm yết sẵn — bạn có thể nhập trực tiếp tên gói dịch vụ bên dưới hoặc bấm &ldquo;Quản lý gói&rdquo; để thêm.
              </div>
            )}

            {/* Tên gói & Giá trị gói niêm yết */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên gói dịch vụ thực hiện</label>
                <input
                  type="text"
                  required
                  value={formData.treatment}
                  onChange={e => setFormData({ ...formData, treatment: e.target.value })}
                  placeholder={`VD: Gói dịch vụ tại ${selectedBpObj?.name || 'Đối tác'}`}
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md bg-white text-base sm:text-xs font-semibold focus:ring-1 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Giá trị gói niêm yết</label>
                <div className="px-3 py-2 sm:py-1.5 bg-white border border-slate-300 rounded-md font-bold text-sky-900 text-base sm:text-xs flex items-center justify-between">
                  <span>{formatVND(formData.packagePrice)}</span>
                  <span className="text-[10px] text-slate-400 font-normal truncate ml-2">
                    {selectedBpObj?.name}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* PHẦN 2: NỘI DUNG THỰC HIỆN ĐỢT NÀY (STEP) & CHI TIÊU */}
          {/* ================================================================= */}
          <div className="p-3.5 sm:p-4 bg-emerald-50/40 rounded-xl border border-emerald-200 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                2
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                  PHẦN 2: NỘI DUNG DỊCH VỤ HÔM NAY &amp; CHI TIÊU TÍCH LŨY VIP
                </h4>
                <p className="text-[11px] text-slate-500">
                  Doanh thu được cộng vào Lịch sử chi tiêu VIP và tính hoa hồng {ctvRate}% cho CTV ban đầu
                </p>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                <span>Gợi ý bước dịch vụ ({selectedBpObj?.category || 'Hệ sinh thái'}):</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {currentPresetSteps.map((st, idx) => {
                  const isCurrent = formData.step === st.name;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectStep(st)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all border flex items-center gap-1 ${
                        isCurrent
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      <span>
                        {idx + 1}. {st.name}
                      </span>
                      {isCurrent && <Check className="w-3 h-3 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nội dung thực hiện (Step) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.step}
                  onChange={e => setFormData({ ...formData, step: e.target.value })}
                  placeholder="VD: Gắn mắc cài / Uốn phục hồi Keratin..."
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md font-semibold text-slate-800 text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Chi phí chi tiêu đợt này (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    required
                    value={formData.initialAmount}
                    onChange={e => setFormData({ ...formData, initialAmount: e.target.value })}
                    className="w-full pl-3 pr-12 py-2 sm:py-1.5 border border-slate-300 rounded-md font-bold text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-[11px]">
                    VNĐ
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5 flex items-center justify-between">
                  <span>
                    Hiển thị: <strong className="text-emerald-700">{formatVND(previewInitialSpend)}</strong>
                  </span>
                  <span className="text-sky-700 font-semibold">Hạng khởi điểm: {previewVip.name}</span>
                </p>
              </div>
            </div>

            <div className="pt-2">
              <label className="block font-semibold text-slate-700 mb-1.5">
                Trạng thái thanh toán đợt này:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_STATUSES.map(item => {
                  const isChosen = formData.paymentStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, paymentStatus: item.id })}
                      className={`py-1.5 px-2 rounded-lg border text-center transition-all text-[11px] font-semibold flex items-center justify-center gap-1.5 ${
                        isChosen
                          ? `${item.badgeClass} ring-2 ring-emerald-500/30 shadow-2xs`
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {item.id === 'paid' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <label className="block font-semibold text-slate-700 mb-1">Ghi chú chuyên môn / Dặn dò khách hàng</label>
              <input
                type="text"
                value={formData.note}
                onChange={e => setFormData({ ...formData, note: e.target.value })}
                placeholder="VD: Khách hẹn chăm sóc định kỳ sau 3 tuần..."
                className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors shadow-xs inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{initialData ? 'Hoàn tất tiếp nhận' : `Tiếp nhận (${previewUnifiedCode})`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
