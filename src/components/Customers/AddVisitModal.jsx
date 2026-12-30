import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  DollarSign,
  Check,
  Stethoscope,
  CheckCircle2,
  Building2,
  Sparkles,
  Crown
} from 'lucide-react';
import { formatVND } from '../../utils/formatters';
import { getPresetStepsForService, PAYMENT_STATUSES } from '../../utils/treatmentSteps';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_NAME,
  ensureDefaultBusinessPartner,
  getCustomerVipInfo
} from '../../utils/ecosystem';

export default function AddVisitModal({
  isOpen,
  onClose,
  customer,
  currentTotalRevenue = 0,
  onSaveVisit,
  services = [],
  businessPartners = []
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const defaultBp =
    allBusinessPartners.find(bp => bp.isDefault) ||
    allBusinessPartners[0];

  const [selectedBpId, setSelectedBpId] = useState(defaultBp?.id || DEFAULT_BUSINESS_PARTNER_ID);
  const [selectedService, setSelectedService] = useState('');
  const [step, setStep] = useState('');
  const [amount, setAmount] = useState('5000000');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [note, setNote] = useState('');
  const [occurredAt, setOccurredAt] = useState(new Date().toISOString().substring(0, 10));
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && customer) {
      const custPackage = customer.treatment || '';
      const matchedCustSvc = (services || []).find(s => s.name === custPackage);
      const targetBpId =
        matchedCustSvc?.businessPartnerId ||
        defaultBp?.id ||
        DEFAULT_BUSINESS_PARTNER_ID;
      const targetBp = allBusinessPartners.find(b => b.id === targetBpId) || defaultBp;

      const bpServices = (services || []).filter(
        s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === targetBpId
      );
      const activeSvcObj =
        matchedCustSvc ||
        bpServices[0] || {
          name: custPackage || `Dịch vụ tại ${targetBp?.name || DEFAULT_BUSINESS_PARTNER_NAME}`,
          defaultPrice: 1000000
        };

      setSelectedBpId(targetBpId);
      setSelectedService(activeSvcObj.name);

      const steps = getPresetStepsForService(activeSvcObj.name, targetBp?.category);
      const chosenStep = steps[1] || steps[0] || { name: 'Thực hiện dịch vụ', defaultShare: 1 };
      setStep(chosenStep.name);

      const stepPrice = activeSvcObj.defaultPrice
        ? Math.round(activeSvcObj.defaultPrice * (chosenStep.defaultShare || 0.25))
        : 1000000;
      setAmount(String(stepPrice > 0 ? stepPrice : 1000000));
      setPaymentStatus('paid');
      setNote('');
      setOccurredAt(new Date().toISOString().substring(0, 10));
      setError('');
    }
  }, [isOpen, customer, services, allBusinessPartners, defaultBp]);

  if (!isOpen || !customer) return null;

  const selectedBpObj =
    allBusinessPartners.find(b => b.id === selectedBpId) || defaultBp;

  const bpServices = (services || []).filter(
    s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === selectedBpId
  );

  const currentPresetSteps = getPresetStepsForService(
    selectedService,
    selectedBpObj?.category
  );
  const matchedServiceObj =
    bpServices.find(s => s.name === selectedService) ||
    services.find(s => s.name === selectedService);

  const currentVip = getCustomerVipInfo(currentTotalRevenue);
  const addedNum = Math.max(0, parseInt(amount, 10) || 0);
  const projectedVip = getCustomerVipInfo(currentTotalRevenue + addedNum);
  const isVipUpgraded = projectedVip.id !== currentVip.id;

  function handleBusinessPartnerSelect(nextBpId) {
    setSelectedBpId(nextBpId);
    const nextBp = allBusinessPartners.find(b => b.id === nextBpId) || defaultBp;
    const nextSvcs = (services || []).filter(
      s => (s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID) === nextBpId
    );
    const firstSvc = nextSvcs[0] || {
      name: `Dịch vụ tại ${nextBp?.name || 'Đối tác'}`,
      defaultPrice: 500000
    };
    setSelectedService(firstSvc.name);
    const steps = getPresetStepsForService(firstSvc.name, nextBp?.category);
    const firstStep = steps[0] || { name: 'Thực hiện dịch vụ', defaultShare: 1 };
    setStep(firstStep.name);
    const stepPrice = firstSvc.defaultPrice
      ? Math.round(firstSvc.defaultPrice * (firstStep.defaultShare || 1))
      : 500000;
    setAmount(String(stepPrice > 0 ? stepPrice : 500000));
  }

  function handlePackageChange(serviceName) {
    setSelectedService(serviceName);
    const steps = getPresetStepsForService(serviceName, selectedBpObj?.category);
    const defaultStepObj = steps[0] || { name: 'Thực hiện dịch vụ', defaultShare: 1 };
    setStep(defaultStepObj.name);

    const s =
      bpServices.find(item => item.name === serviceName) ||
      services.find(item => item.name === serviceName);
    if (s) {
      const stepPrice = Math.round(s.defaultPrice * (defaultStepObj.defaultShare || 0.5));
      if (stepPrice > 0) setAmount(String(stepPrice));
    }
  }

  function handleSelectStep(stepObj) {
    setStep(stepObj.name);
    if (matchedServiceObj) {
      const calculated = Math.round(matchedServiceObj.defaultPrice * (stepObj.defaultShare || 0.25));
      if (calculated > 0) setAmount(String(calculated));
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const num = parseInt(amount, 10);
    if (isNaN(num) || num <= 0) {
      setError('Vui lòng nhập số tiền chi tiêu hợp lệ lớn hơn 0.');
      return;
    }
    if (!selectedService.trim()) {
      setError('Vui lòng chọn hoặc nhập tên gói dịch vụ.');
      return;
    }
    if (!step.trim()) {
      setError('Vui lòng nhập hoặc chọn Nội dung thực hiện (Step).');
      return;
    }

    const statusLabel =
      paymentStatus === 'paid'
        ? 'Đã thanh toán'
        : paymentStatus === 'partial'
          ? 'Thanh toán một phần'
          : 'Chưa thanh toán';

    const bpName = selectedBpObj?.name || DEFAULT_BUSINESS_PARTNER_NAME;
    const composedNote = `[${step.trim()}] ${selectedService.trim()} (${bpName}) - ${statusLabel}${
      note ? ` • ${note.trim()}` : ''
    }`;

    onSaveVisit({
      customerId: customer.id,
      amount: num,
      package: selectedService.trim(),
      serviceName: selectedService.trim(),
      step: step.trim(),
      treatmentStep: step.trim(),
      businessPartnerId: selectedBpObj?.id || DEFAULT_BUSINESS_PARTNER_ID,
      businessPartnerName: bpName,
      paymentStatus,
      status: paymentStatus,
      note: composedNote,
      occurredAt: new Date(occurredAt).toISOString()
    });

    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full my-4 sm:my-6 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-100 flex flex-col max-h-[94vh] sm:max-h-[92vh]">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Ghi Nhận Chi Tiêu Hệ Sinh Thái (+ Doanh thu)</span>
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Cộng dồn lịch sử chi tiêu nâng cấp Đặc Quyền VIP &amp; tính hoa hồng CTV ban đầu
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

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 text-xs overflow-y-auto flex-1">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Thông tin khách hàng & Preview nâng hạng VIP */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-900 text-sm">{customer.name}</span>
                <span className="text-[11px] text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded font-mono ml-2 font-semibold">
                  {customer.code}
                </span>
              </div>
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${currentVip.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${currentVip.dotClass}`} />
                <span>Hiện tại: {currentVip.name}</span>
              </span>
            </div>

            <div className="text-[11px] text-slate-500 flex justify-between items-center pt-1.5 border-t border-slate-200/60">
              <span>Chi tiêu tích lũy trước giao dịch:</span>
              <strong className="text-emerald-700 font-bold">{formatVND(currentTotalRevenue)}</strong>
            </div>

            {isVipUpgraded && (
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Sau giao dịch này khách nâng cấp lên <strong>{projectedVip.fullName}</strong> — Thẻ màu <strong>{projectedVip.cardThemeLabel}</strong> ({formatVND(currentTotalRevenue + addedNum)})!
                </span>
              </div>
            )}
          </div>

          {/* PHẦN 1: CHỌN ĐỐI TÁC KINH DOANH & GÓI DỊCH VỤ */}
          <div className="p-3.5 bg-sky-50/50 rounded-lg border border-sky-200 space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
              <div className="w-5 h-5 rounded bg-sky-600 text-white flex items-center justify-center text-[10px] shrink-0">
                1
              </div>
              <span>PHẦN 1: ĐỐI TÁC KINH DOANH &amp; GÓI DỊCH VỤ</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {allBusinessPartners.map(bp => {
                const isSelected = selectedBpId === bp.id;
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => handleBusinessPartnerSelect(bp.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all border flex items-center gap-1 ${
                      isSelected
                        ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <Building2 className="w-3 h-3 shrink-0" />
                    <span>{bp.name}</span>
                  </button>
                );
              })}
            </div>

            {bpServices.length > 0 && (
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pt-1">
                {bpServices.map(s => {
                  const isSelected = selectedService === s.name;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handlePackageChange(s.name)}
                      className={`px-2 py-1 rounded text-[11px] font-medium transition-all border flex items-center gap-1 ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50'
                      }`}
                    >
                      <span>{s.name}</span>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </button>
                  );
                })}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Tên gói dịch vụ tại {selectedBpObj?.name}:
              </label>
              <input
                type="text"
                required
                value={selectedService}
                onChange={e => setSelectedService(e.target.value)}
                placeholder="Nhập hoặc chọn gói dịch vụ..."
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md font-semibold text-slate-800 text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {/* PHẦN 2: NỘI DUNG THỰC HIỆN & CHI PHÍ */}
          <div className="p-3.5 bg-emerald-50/40 rounded-lg border border-emerald-200 space-y-3">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
              <div className="w-5 h-5 rounded bg-emerald-600 text-white flex items-center justify-center text-[10px] shrink-0">
                2
              </div>
              <span>PHẦN 2: NỘI DUNG THỰC HIỆN (STEP) &amp; CHI PHÍ</span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Stethoscope className="w-3 h-3 text-emerald-600" />
                <span>Gợi ý bước thực hiện (Bấm để chọn nhanh):</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {currentPresetSteps.map((st, idx) => {
                  const isCurrent = step === st.name;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectStep(st)}
                      className={`px-2 py-0.5 rounded text-[11px] transition-all border flex items-center gap-1 ${
                        isCurrent
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      <span>{st.name}</span>
                      {isCurrent && <Check className="w-3 h-3 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nội dung dịch vụ đợt này (Step) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={step}
                onChange={e => setStep(e.target.value)}
                placeholder="VD: Gắn mắc cài / Uốn phục hồi Keratin / Chăm sóc da..."
                className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md font-semibold text-slate-800 text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Số tiền chi tiêu đợt này (VNĐ) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="1000"
                  step="1000"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="VD: 1500000"
                  className="w-full pl-3 pr-12 py-2 sm:py-1.5 border border-slate-300 rounded-md font-bold text-base sm:text-sm bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-[11px]">
                  VNĐ
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                <span>
                  Tương đương: <strong className="text-emerald-700">{formatVND(addedNum)}</strong>
                </span>
                <span>
                  Sau cộng dồn: <strong>{formatVND(currentTotalRevenue + addedNum)}</strong>
                </span>
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trạng thái thanh toán:</label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_STATUSES.map(item => {
                  const isChosen = paymentStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPaymentStatus(item.id)}
                      className={`py-1.5 sm:py-1 px-2 rounded-md border text-center transition-all text-[11px] font-semibold flex items-center justify-center gap-1 ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ngày sử dụng dịch vụ</label>
                <input
                  type="date"
                  value={occurredAt}
                  onChange={e => setOccurredAt(e.target.value)}
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ghi chú bổ sung</label>
                <input
                  type="text"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Ghi chú dịch vụ..."
                  className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded-md text-base sm:text-xs bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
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
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Lưu chi tiêu</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
