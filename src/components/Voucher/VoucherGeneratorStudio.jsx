import React, { useState, useEffect, useRef, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  X,
  Check,
  Download,
  Copy,
  MessageCircle,
  RefreshCw,
  QrCode,
  Barcode,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Building2,
  Tag,
  Percent,
  IdCard,
  Crown,
  UserPlus
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  captureVoucherPng,
  getMobileEnv,
  triggerBlobDownload,
  MobileVoucherSaveModal,
} from '../../utils/voucherExport';
import HumanCard from './HumanCard';
import {
  ensureDefaultBusinessPartner,
  getCustomerVipInfo,
  DEFAULT_BUSINESS_PARTNER_NAME
} from '../../utils/ecosystem';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';

const ONETOUCH_SITE_DOMAIN = 'onetouch-toanmygroup.cloud';
const ONETOUCH_SITE_ORIGIN = `https://${ONETOUCH_SITE_DOMAIN}`;

function vipTierToCardTheme(vipTierId) {
  switch (vipTierId) {
    case 'GOLD':
      return 'gold';
    case 'DIAMOND':
      return 'dark';
    case 'SILVER':
      return 'ivory';
    case 'BRONZE':
    default:
      return 'ivory';
  }
}

/**
 * Studio Tạo Thẻ Thành Viên / Voucher 4K — Copy nguyên bản 100% UX/UI từ https://onetouch-toanmygroup.cloud/tao-voucher
 * Hỗ trợ xác thực cả Mã ID Khách hàng đồng nhất (<MÃ_REF>-KH<SỐ> + Hạng VIP) lẫn Mã REF Cộng tác viên.
 */
export default function VoucherGeneratorStudio({
  initialCustomer = null,
  initialPartner = null,
  customers = [],
  partners = [],
  businessPartners = [],
  visits = [],
  onClose = null,
  onUseVoucherForNewCustomer = null,
  isEmbeddedTab = false
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const defaultBranchName = (
    allBusinessPartners.find(bp => bp.isDefault)?.name ||
    DEFAULT_BUSINESS_PARTNER_NAME
  ).toUpperCase();

  // 4 BƯỚC CHUẨN 1HUMAN (/tao-voucher)
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;

  const initialCode =
    initialCustomer?.code ||
    initialPartner?.code ||
    customers[0]?.code ||
    partners[0]?.code ||
    'REF-N5JY';

  const [partnerIdInput, setPartnerIdInput] = useState(initialCode);
  const [branchName, setBranchName] = useState(defaultBranchName);
  const [voucherName, setVoucherName] = useState('VOUCHER KHÁM 0Đ');
  const [discount, setDiscount] = useState('GIẢM 500.000Đ DỊCH VỤ SỨ & NIỀNG RĂNG');

  // 5 swatches chuẩn 1Human: 'ivory', 'terracotta', 'white', 'dark', 'gold'
  const [selectedStyle, setSelectedStyle] = useState('ivory');
  const [codeType, setCodeType] = useState('qr'); // 'qr' | 'barcode'

  // Kết quả xác thực Thành viên (Customer) hoặc Cộng tác viên (Partner)
  const [verifiedEntity, setVerifiedEntity] = useState(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [verifiedStep1, setVerifiedStep1] = useState(false);

  // Xuất ảnh & chia sẻ
  const [isDownloading, setIsDownloading] = useState(false);
  const [mobileExportData, setMobileExportData] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedZaloMsg, setCopiedZaloMsg] = useState(false);
  const [toast, setToast] = useState(null);

  const cardRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // Tính tổng chi tiêu của một khách hàng để suy ra hạng Đặc Quyền VIP
  const getCustomerSpend = (customerId) =>
    (visits || [])
      .filter(v => v.customerId === customerId)
      .reduce((sum, v) => sum + Number(v.amount || 0), 0);

  // Xác thực Mã ID Khách hàng đồng nhất / SĐT hoặc Mã REF CTV trên CRM & Supabase
  const handleVerifyIdentity = async (inputVal, triggerConfetti = true) => {
    const raw = String(inputVal ?? partnerIdInput ?? '').trim();
    if (!raw) {
      setErrorMessage('Vui lòng nhập Mã Thành viên (VD: REF-N5JY-KH0001), Mã CTV hoặc Số điện thoại.');
      setVerifiedStep1(false);
      return false;
    }

    setLoadingLookup(true);
    setErrorMessage('');
    const upper = raw.toUpperCase();

    // 1. Tra cứu trong danh sách Khách hàng chung toàn hệ sinh thái
    const matchedCust = (customers || []).find(
      c =>
        String(c.code || '').trim().toUpperCase() === upper ||
        (c.legacyCode && String(c.legacyCode).trim().toUpperCase() === upper) ||
        (c.phone && c.phone.replace(/\s+/g, '') === raw.replace(/\s+/g, ''))
    );

    if (matchedCust) {
      const spend = getCustomerSpend(matchedCust.id);
      const vip = getCustomerVipInfo(spend);
      const ownerCtv = (partners || []).find(p => p.id === matchedCust.ownerPartnerId);
      const nextDepth = (parseInt(matchedCust.depth, 10) || 1) + 1;
      const { ctvRate } = getCommissionRatesByCustomerDepth(nextDepth);

      setVerifiedEntity({
        kind: 'customer',
        code: matchedCust.code,
        name: matchedCust.name,
        vip,
        nextDepth,
        ctvRate,
        ownerPartnerCode: ownerCtv?.code || ''
      });
      setPartnerIdInput(matchedCust.code);
      setVerifiedStep1(true);
      setLoadingLookup(false);

      if (vip.id === 'GOLD' || vip.id === 'DIAMOND') {
        setSelectedStyle(vipTierToCardTheme(vip.id));
      }

      if (triggerConfetti) {
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        } catch {
          // ignore in headless test
        }
        showToast(`Đã xác thực Thẻ Thành viên: ${matchedCust.code} (VIP ${vip.name})`);
      }
      return true;
    }

    // 2. Tra cứu trong danh sách Cộng tác viên (CTV) đã tải sẵn
    const matchedPartner = (partners || []).find(
      p =>
        String(p.code || '').trim().toUpperCase() === upper ||
        (p.phone && p.phone.replace(/\s+/g, '') === raw.replace(/\s+/g, ''))
    );

    if (matchedPartner) {
      setVerifiedEntity({
        kind: 'partner',
        code: matchedPartner.code,
        name: matchedPartner.name,
        nextDepth: 1,
        ctvRate: 8
      });
      setPartnerIdInput(matchedPartner.code);
      setVerifiedStep1(true);
      setLoadingLookup(false);

      if (triggerConfetti) {
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        } catch {
          // ignore
        }
        showToast(`Đã xác thực Cộng tác viên Mã: ${matchedPartner.code}`);
      }
      return true;
    }

    // 3. Fallback truy vấn trực tiếp Supabase (partners & customers)
    try {
      const cleanInput = raw.replace(/[,()]/g, '');
      const { data: pData } = await supabase
        .from('partners')
        .select('id, code, name, phone, status')
        .or(`code.eq.${upper},code.eq.${cleanInput},phone.eq.${cleanInput}`)
        .eq('status', 'ACTIVE')
        .limit(1);

      if (Array.isArray(pData) && pData.length > 0) {
        const p = pData[0];
        setVerifiedEntity({
          kind: 'partner',
          code: p.code,
          name: p.name,
          nextDepth: 1,
          ctvRate: 8
        });
        setPartnerIdInput(p.code);
        setVerifiedStep1(true);
        setLoadingLookup(false);
        if (triggerConfetti) {
          try {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
          } catch {
            // ignore
          }
          showToast(`Đã xác thực Đối tác CTV Mã: ${p.code}`);
        }
        return true;
      }
    } catch {
      // ignore network error
    }

    setLoadingLookup(false);
    const errMsg = 'Mã Thành viên / Mã CTV hoặc Số điện thoại chưa có trong hệ thống CRM.';
    setErrorMessage(errMsg);
    setVerifiedStep1(false);
    showToast(errMsg, 'error');
    return false;
  };

  useEffect(() => {
    const startCode =
      initialCustomer?.code ||
      initialPartner?.code ||
      customers[0]?.code ||
      partners[0]?.code ||
      '';
    if (startCode) {
      setPartnerIdInput(startCode);
      handleVerifyIdentity(startCode, false);
    }
    if (initialCustomer) {
      const spend = getCustomerSpend(initialCustomer.id);
      const vip = getCustomerVipInfo(spend);
      setSelectedStyle(vipTierToCardTheme(vip.id));
      setVoucherName(`VIP ${vip.name.toUpperCase()} • VOUCHER ĐẶC QUYỀN`);
    }
  }, [initialCustomer?.id, initialPartner?.id]);

  const activeCode = (verifiedEntity?.code || partnerIdInput || 'REF-N5JY').trim().toUpperCase();
  const actualBookingUrl = `${ONETOUCH_SITE_ORIGIN}/dat-lich?ref=${encodeURIComponent(activeCode)}`;
  const displayShortLink = `${ONETOUCH_SITE_DOMAIN}/dat-lich?ref=${activeCode}`;

  const zaloShareContent = `${branchName} đang tặng ${voucherName} (${discount}) nè! Bạn bấm link này đặt lịch hoặc đọc mã #${activeCode} ủng hộ mình nha: ${actualBookingUrl}`;

  const handleDownloadImage = async () => {
    if (!cardRef.current || isDownloading) return;
    setIsDownloading(true);

    try {
      const fileName = `Voucher_${activeCode}.png`;
      const exported = await captureVoucherPng(cardRef.current, fileName);
      const { isMobile, isIOS, isInAppWebView } = getMobileEnv();

      if (isMobile) {
        if (!isIOS && !isInAppWebView) {
          triggerBlobDownload(exported.blob, fileName);
        }
        setMobileExportData(exported);
      } else {
        triggerBlobDownload(exported.blob, fileName);
        showToast(`Đã tải ảnh Thẻ / Voucher ${fileName} về máy!`);
      }

      try {
        confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    } catch (err) {
      console.error('Lỗi khi xuất ảnh:', err);
      showToast('Lỗi xuất ảnh: ' + (err.message || 'Thử lại sau'), 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(actualBookingUrl);
      setCopiedLink(true);
      showToast('Đã copy link đặt lịch vào Clipboard!');
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      showToast('Không thể sao chép link tự động.', 'error');
    }
  };

  const handleShareZalo = async () => {
    try {
      await navigator.clipboard.writeText(zaloShareContent);
      setCopiedZaloMsg(true);
      showToast('Đã copy tin nhắn! Đang mở Zalo...');
      setTimeout(() => setCopiedZaloMsg(false), 3000);
      const zaloUrl = `https://zalo.me/share?url=${encodeURIComponent(actualBookingUrl)}&title=${encodeURIComponent(`${voucherName} - ${branchName}`)}`;
      window.open(zaloUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error(err);
    }
  };

  // Gợi ý động cho Step 1 từ dữ liệu thật trong CRM
  const step1Suggestions = useMemo(() => {
    const items = [];
    (customers || []).slice(0, 3).forEach(c => {
      if (c.code) items.push({ label: `KH: ${c.code}`, value: c.code });
    });
    (partners || []).slice(0, 2).forEach(p => {
      if (p.code) items.push({ label: `CTV: ${p.code}`, value: p.code });
    });
    if (items.length === 0) {
      items.push(
        { label: 'Mã: REF-N5JY', value: 'REF-N5JY' },
        { label: 'Mã: REF-YRW43C', value: 'REF-YRW43C' }
      );
    }
    return items;
  }, [customers, partners]);

  // Gợi ý động cho Step 2 từ toàn bộ Đối tác Kinh doanh trong Hệ sinh thái
  const step2Suggestions = useMemo(() => {
    const bpChips = allBusinessPartners.map(bp => ({
      label: bp.name,
      value: bp.name.toUpperCase()
    }));
    const extraBranches = [
      { label: 'Toàn Hệ Sinh Thái Toàn Mỹ', value: 'HỆ SINH THÁI TOÀN MỸ' },
      { label: 'HH Dental - Phố Huế', value: 'HH DENTAL - PHỐ HUẾ' },
      { label: 'HH Dental - TP.HCM', value: 'HH DENTAL - TP.HCM' },
    ];
    const seen = new Set();
    return [...bpChips, ...extraBranches].filter(item => {
      if (seen.has(item.value)) return false;
      seen.add(item.value);
      return true;
    });
  }, [allBusinessPartners]);

  const steps = [
    {
      step: 1,
      title: 'Step 1: Nhập ID Thành viên / Cộng tác viên',
      subtitle: 'Tự động kiểm tra Mã ID Khách hàng đồng nhất (VIP) hoặc Mã REF Cộng tác viên trên CRM.',
      label: 'Mã ID Thành viên (Khách hàng), Mã CTV hoặc Số điện thoại',
      placeholder: 'Ví dụ: REF-N5JY-KH0001 hoặc REF-N5JY...',
      value: partnerIdInput,
      setValue: (val) => {
        setPartnerIdInput(val);
        setVerifiedStep1(false);
        if (errorMessage) setErrorMessage('');
      },
      icon: IdCard,
      suggestions: step1Suggestions,
    },
    {
      step: 2,
      title: 'Step 2: Tên Đối tác Kinh doanh / Chi nhánh',
      subtitle: 'Chọn thương hiệu trong Hệ sinh thái Toàn Mỹ áp dụng Thẻ Thành viên & Voucher.',
      label: 'Tên Đối tác Kinh doanh hoặc Chi nhánh',
      placeholder: 'Ví dụ: NHA KHOA TOÀN MỸ hoặc SALON TÓC NEWHAIR',
      value: branchName,
      setValue: setBranchName,
      icon: Building2,
      suggestions: step2Suggestions,
    },
    {
      step: 3,
      title: 'Step 3: Tên Thẻ Thành viên / Voucher',
      subtitle: 'Tiêu đề loại Thẻ Thành viên VIP hoặc vé Voucher ưu đãi dành tặng bạn bè.',
      label: 'Tên chương trình Thẻ / Voucher',
      placeholder: 'Ví dụ: VOUCHER KHÁM 0Đ hoặc SPECIAL VIP TICKET',
      value: voucherName,
      setValue: setVoucherName,
      icon: Tag,
      suggestions: [
        { label: 'VOUCHER KHÁM 0Đ', value: 'VOUCHER KHÁM 0Đ' },
        { label: 'SPECIAL VIP TICKET', value: 'SPECIAL VIP TICKET' },
        { label: 'THẺ ĐẶC QUYỀN VIP', value: 'THẺ ĐẶC QUYỀN VIP' },
        { label: 'VOUCHER NỤ CƯỜI MỚI', value: 'VOUCHER NỤ CƯỜI MỚI' },
        { label: 'TRI ÂN KHÁCH HÀNG', value: 'TRI ÂN KHÁCH HÀNG' },
      ],
    },
    {
      step: 4,
      title: 'Step 4: Mức Discount & Đặc quyền',
      subtitle: 'Quyền lợi giảm giá hoặc quà tặng áp dụng trực tiếp vào dịch vụ trong Hệ sinh thái.',
      label: 'Mức Discount & Quyền lợi',
      placeholder: 'Ví dụ: GIẢM 500.000Đ DỊCH VỤ SỨ & NIỀNG RĂNG',
      value: discount,
      setValue: setDiscount,
      icon: Percent,
      suggestions: [
        { label: 'Giảm 500.000đ dịch vụ Sứ & Niềng', value: 'GIẢM 500.000Đ DỊCH VỤ SỨ & NIỀNG RĂNG' },
        { label: 'Khám 0đ + Giảm 500.000đ', value: 'MIỄN PHÍ KHÁM 0Đ & GIẢM 500.000Đ' },
        { label: 'Giảm 20% Combo Salon Tóc / Spa', value: 'GIẢM 20% TẤT CẢ DỊCH VỤ HỆ SINH THÁI' },
        { label: 'Giảm 10% Trồng Răng Implant', value: 'GIẢM 10% TRỒNG RĂNG IMPLANT' },
        { label: 'Voucher 5% Toàn Hóa Đơn', value: 'VOUCHER 5% TOÀN HÓA ĐƠN' },
      ],
    },
  ];

  const currentStepData = steps[currentStep - 1];

  const handleNextStep = async () => {
    if (currentStep === 1) {
      const ok = await handleVerifyIdentity(partnerIdInput);
      if (!ok) return;
    }

    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    } else {
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
      showToast('Đã thiết lập đầy đủ 4 bước! Bạn có thể tải ảnh PNG 4K hoặc chia sẻ ngay.');
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const cardIdLabel =
    verifiedEntity?.kind === 'customer'
      ? `VIP ${verifiedEntity.vip?.name?.toUpperCase() || 'MEMBER'} ID`
      : 'PARTNER ID';

  return (
    <div
      className={`relative ${
        isEmbeddedTab ? 'min-h-[calc(100vh-4rem)] rounded-2xl' : 'min-h-screen'
      } overflow-x-hidden overflow-y-auto flex flex-col justify-between select-none bg-[#090D14] text-white`}
    >
      {/* ===================== HÌNH NỀN MOODY WORKSPACE (1HUMAN.AT AESTHETIC) ===================== */}
      <div
        className="absolute inset-0 bg-cover bg-center z-0 pointer-events-none"
        style={{
          backgroundImage: "url('/desk-bg.jpg')",
          filter: 'brightness(0.35) contrast(1.15) saturate(1.1)',
          transform: 'scale(1.05)',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090D14] via-black/60 to-black/75 z-0 backdrop-blur-[6px] pointer-events-none" />

      {/* Modal lưu ảnh chuyên dụng cho Điện thoại (iOS / Android / Zalo / Messenger) */}
      <MobileVoucherSaveModal
        exportData={mobileExportData}
        onClose={() => setMobileExportData(null)}
        onSaved={(msg) => showToast(msg)}
      />

      {/* ===================== TOAST THÔNG BÁO ===================== */}
      {toast && (
        <div className="fixed top-20 right-6 z-[65] animate-bounce duration-300">
          <div
            className={`px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-xl border flex items-center gap-2.5 text-xs font-semibold ${
              toast.type === 'error'
                ? 'bg-rose-950/90 text-rose-200 border-rose-800/50'
                : 'bg-teal-950/90 text-teal-200 border-teal-700/50'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ===================== TOP HEADER BAR (CHUẨN 1HUMAN PROGRESS) ===================== */}
      <header className="relative z-20 w-full px-4 sm:px-8 py-4 sm:py-5 flex items-center justify-between text-white border-b border-white/5">
        {/* Left: Back button + Step Number + Step Title */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={handlePrevStep}
            disabled={currentStep === 1}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all shrink-0 ${
              currentStep === 1
                ? 'opacity-25 cursor-not-allowed text-slate-500'
                : 'hover:bg-white/10 text-white active:scale-95'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="w-6 h-6 rounded-full bg-white text-slate-950 font-bold text-xs flex items-center justify-center font-mono shrink-0">
            {currentStep}
          </div>

          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight leading-none truncate">
              {currentStepData.title}
            </h2>
            <p className="text-[11px] sm:text-xs text-white/50 tracking-tight mt-1 hidden sm:block truncate">
              {currentStepData.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Verified Badge + Step Counter "X / 4" + 4 Segmented Progress Bar + Close */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {verifiedEntity && (
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/15 text-teal-300 border border-teal-500/30">
              {verifiedEntity.kind === 'customer' ? (
                <Crown className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              )}
              <span>
                {verifiedEntity.kind === 'customer'
                  ? `THÀNH VIÊN VIP ${verifiedEntity.vip?.name?.toUpperCase()}: ${verifiedEntity.code}`
                  : `MÃ ĐỐI TÁC: ${verifiedEntity.code}`}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-white/70 font-medium">
              {currentStep} / {totalSteps}
            </span>

            {/* 4 Vạch Tiến Trình (4-segment Progress Bar) */}
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  onClick={() => {
                    if (s > 1 && !verifiedStep1) {
                      handleVerifyIdentity(partnerIdInput);
                    }
                    setCurrentStep(s);
                  }}
                  className={`h-1.5 w-6 sm:w-10 rounded-full cursor-pointer transition-all duration-300 ${
                    s <= currentStep ? 'bg-[#FF5722]' : 'bg-white/20'
                  }`}
                />
              ))}
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors ml-1"
                title="Đóng trình tạo Thẻ / Voucher"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ===================== TRUNG TÂM: LIVE CARD PREVIEW ===================== */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-6">
        {/* Chuyển đổi kiểu mã quét: Mã QR vs Barcode */}
        <div className="flex items-center gap-1.5 mb-4 bg-black/40 backdrop-blur-xl px-2 py-1 rounded-full border border-white/10">
          <button
            type="button"
            onClick={() => setCodeType('qr')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
              codeType === 'qr'
                ? 'bg-white text-slate-950 font-bold shadow-md'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Mã QR Quét Lịch</span>
          </button>

          <button
            type="button"
            onClick={() => setCodeType('barcode')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
              codeType === 'barcode'
                ? 'bg-white text-slate-950 font-bold shadow-md'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" />
            <span>Mã Vạch Barcode</span>
          </button>
        </div>

        {/* Khung thẻ sống động trung tâm (1Human.at Style) */}
        <div className="w-full max-w-[560px] transform transition-transform duration-300 hover:scale-[1.01]">
          <HumanCard
            ref={cardRef}
            partnerId={activeCode}
            idLabel={cardIdLabel}
            branchName={branchName}
            voucherName={voucherName}
            discount={discount}
            url={displayShortLink}
            qrValue={actualBookingUrl}
            theme={selectedStyle}
            codeType={codeType}
          />
        </div>

        {/* 5 Vòng Tròn Chọn Màu Sắc (Style Swatches) Chuẩn 1Human */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedStyle('ivory')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F7F5F0] text-slate-950 font-black text-[11px] italic flex items-center justify-center transition-all ${
              selectedStyle === 'ivory'
                ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
            title="Ivory Classic"
          >
            1H.
          </button>

          <button
            type="button"
            onClick={() => setSelectedStyle('terracotta')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#E84D2B] text-white font-black text-[11px] italic flex items-center justify-center transition-all ${
              selectedStyle === 'terracotta'
                ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
            title="Terracotta Orange"
          >
            1H.
          </button>

          <button
            type="button"
            onClick={() => setSelectedStyle('white')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-slate-950 font-black text-[11px] italic flex items-center justify-center transition-all ${
              selectedStyle === 'white'
                ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
            title="Studio White"
          >
            1H.
          </button>

          <button
            type="button"
            onClick={() => setSelectedStyle('dark')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#16181F] text-white border border-white/20 font-black text-[11px] italic flex items-center justify-center transition-all ${
              selectedStyle === 'dark'
                ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
            title="Matte Obsidian"
          >
            1H.
          </button>

          <button
            type="button"
            onClick={() => setSelectedStyle('gold')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-[#1C1813] to-[#CFB06C] text-[#F6E3B4] border border-[#CFB06C]/40 font-black text-[11px] italic flex items-center justify-center transition-all ${
              selectedStyle === 'gold'
                ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
            title="Luxury Gold"
          >
            1H.
          </button>
        </div>

        {/* Chỉ dẫn mã QR thật */}
        <div className="mt-3 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/40 border border-white/10 text-[11px] text-white/80 shadow-md max-w-full">
            <QrCode className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span className="text-white/50 shrink-0">Mã QR thật:</span>
            <a
              href={actualBookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-teal-300 hover:text-teal-200 hover:underline flex items-center gap-1 font-semibold truncate"
              title="Nhấn để mở liên kết đặt lịch tương ứng"
            >
              <span className="truncate">{actualBookingUrl}</span>
              <ExternalLink className="w-3 h-3 text-teal-400 shrink-0" />
            </a>
          </div>
        </div>
      </main>

      {/* ===================== BOTTOM CONTROLS (PILL INPUT THEO BƯỚC) ===================== */}
      <footer className="relative z-20 w-full pb-6 sm:pb-8 pt-2 px-4 flex flex-col items-center">
        <div className="w-full max-w-xl mx-auto flex flex-col items-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white/80 mb-2">
            <currentStepData.icon className="w-3.5 h-3.5 text-[#FF5722]" />
            <span>{currentStepData.label}</span>
          </div>

          {/* Khung Input dạng Viên thuốc (Pill Bar) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleNextStep();
            }}
            className="w-full relative flex items-center"
          >
            <div className="w-full relative flex items-center rounded-full bg-black/60 border border-white/25 backdrop-blur-2xl px-5 sm:px-6 py-2 shadow-2xl focus-within:border-white/50 focus-within:ring-2 focus-within:ring-white/20 transition-all">
              <input
                type="text"
                required
                value={currentStepData.value}
                onChange={(e) => currentStepData.setValue(e.target.value)}
                placeholder={currentStepData.placeholder}
                className="w-full bg-transparent text-white text-sm sm:text-base font-medium placeholder-white/40 focus:outline-none py-2 font-sans"
              />

              {currentStep === 1 && loadingLookup && (
                <RefreshCw className="w-4 h-4 text-teal-400 animate-spin mr-2 shrink-0" />
              )}

              <button
                type="submit"
                disabled={loadingLookup}
                className="w-10 h-10 rounded-full bg-white text-slate-950 font-bold flex items-center justify-center ml-2 hover:scale-105 active:scale-95 transition-all shadow-md shrink-0 cursor-pointer disabled:opacity-50"
                title="Tiếp tục"
              >
                <ArrowRight className="w-4 h-4 text-slate-950" />
              </button>
            </div>
          </form>

          {/* Gợi ý chọn nhanh cho từng bước */}
          {currentStepData.suggestions && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
              <span className="text-white/40 mr-1">Gợi ý:</span>
              {currentStepData.suggestions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    currentStepData.setValue(item.value);
                    if (currentStep === 1) {
                      handleVerifyIdentity(item.value);
                    }
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 border border-white/10 transition-colors font-sans"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Báo lỗi nếu Step 1 không tìm thấy */}
          {currentStep === 1 && errorMessage && (
            <div className="mt-3 p-2.5 px-4 rounded-full bg-rose-950/80 border border-rose-800/50 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Báo thành công nếu Step 1 đã xác thực */}
          {currentStep === 1 && verifiedStep1 && verifiedEntity && !errorMessage && (
            <div className="mt-3 p-2 px-4 rounded-full bg-teal-950/80 border border-teal-700/50 text-teal-200 text-xs flex flex-wrap items-center justify-center gap-2">
              <Check className="w-4 h-4 text-teal-400 shrink-0" />
              {verifiedEntity.kind === 'customer' ? (
                <span>
                  Thành viên <strong>{verifiedEntity.name}</strong> (<strong>{verifiedEntity.code}</strong>) •{' '}
                  <strong>VIP {verifiedEntity.vip?.name}</strong> • Khách được mời xếp F{verifiedEntity.nextDepth} (Hoa hồng CTV {verifiedEntity.ctvRate}%)
                </span>
              ) : (
                <span>
                  Đã xác thực Cộng tác viên: <strong>{verifiedEntity.name}</strong> (<strong>{verifiedEntity.code}</strong>) • Hoa hồng F1 (8%)
                </span>
              )}
            </div>
          )}
        </div>

        {/* ===================== BỘ NÚT HÀNH ĐỘNG 1-CLICK (XUẤT ẢNH & CHIA SẺ) ===================== */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={isDownloading}
            className="px-5 py-2.5 rounded-full bg-white text-slate-950 font-bold text-xs tracking-wide hover:bg-slate-200 active:scale-95 transition-all flex items-center gap-1.5 shadow-lg shadow-black/50 disabled:opacity-50 cursor-pointer"
          >
            {isDownloading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>📸 Tải Ảnh Voucher (PNG 4K)</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-xs tracking-wide border border-white/15 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Đã Copy!' : '🔗 Copy Link Đặt Lịch'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareZalo}
            className="px-4 py-2.5 rounded-full bg-[#0068FF]/30 hover:bg-[#0068FF]/45 text-white font-semibold text-xs tracking-wide border border-[#0068FF]/50 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-blue-300" />
            <span>{copiedZaloMsg ? 'Đã Soạn Tin!' : '💬 Gửi Qua Zalo'}</span>
          </button>

          {onUseVoucherForNewCustomer && (
            <button
              type="button"
              onClick={() => {
                if (onClose) onClose();
                onUseVoucherForNewCustomer(activeCode);
              }}
              className="px-4 py-2.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-xs tracking-wide border border-emerald-500/40 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
              title="Mở ngay form Tiếp nhận khách hàng mới từ Mã Voucher này trên CRM"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tiếp nhận KH từ Voucher</span>
            </button>
          )}

          <a
            href={actualBookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-full bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 font-semibold text-xs tracking-wide border border-teal-500/40 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            <span>Trải nghiệm Đặt Lịch</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </footer>
    </div>
  );
}
