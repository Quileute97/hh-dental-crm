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
  User,
  UserPlus,
  CreditCard,
  Ticket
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
  VIP_TIERS,
  DEFAULT_BUSINESS_PARTNER_NAME
} from '../../utils/ecosystem';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';

const ONETOUCH_SITE_DOMAIN = 'onetouch-toanmygroup.cloud';
const ONETOUCH_SITE_ORIGIN = `https://${ONETOUCH_SITE_DOMAIN}`;

/**
 * Studio 2 chế độ tách biệt rõ ràng:
 * 1. THẺ THÀNH VIÊN (mode = 'card'): Cấp cho Khách hàng ĐÃ CÓ DATA trong CRM (định danh ID + hạng VIP tự động theo chi tiêu).
 * 2. VOUCHER MỜI KHÁCH (mode = 'voucher'): Tạo ưu đãi giảm giá mời khách mới kèm link form đặt hẹn (/dat-lich?ref=...&service=...).
 */
export default function VoucherGeneratorStudio({
  initialMode = null,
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

  // Phân biệt rõ 2 chế độ: 'card' (Thẻ Thành Viên cho KH có Data) | 'voucher' (Voucher giảm giá mời khách kèm link đặt hẹn)
  const resolvedInitialMode = initialMode || (initialCustomer ? 'card' : 'voucher');
  const [studioMode, setStudioMode] = useState(resolvedInitialMode);
  const isCardMode = studioMode === 'card';

  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = isCardMode ? 3 : 5;

  const defaultEntity = isCardMode
    ? (initialCustomer || customers[0] || null)
    : (initialPartner || initialCustomer || partners[0] || customers[0] || null);

  const initialCode = defaultEntity?.code || 'REF-N5JY';
  const initialHolderName = String(
    isCardMode
      ? (defaultEntity?.name || 'KHÁCH HÀNG CRM')
      : 'DÀNH TẶNG QUÝ KHÁCH'
  ).trim().toLocaleUpperCase('vi-VN');

  const [partnerIdInput, setPartnerIdInput] = useState(initialCode);
  const [customerName, setCustomerName] = useState(initialHolderName);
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

  // Xác thực Mã ID Khách hàng (bắt buộc có Data trong CRM ở chế độ Thẻ) hoặc Mã REF nguồn (chế độ Voucher)
  const handleVerifyIdentity = async (inputVal, triggerConfetti = true, targetMode = studioMode) => {
    const raw = String(inputVal ?? partnerIdInput ?? '').trim();
    const checkingCard = targetMode === 'card';
    if (!raw) {
      setErrorMessage(
        checkingCard
          ? 'Vui lòng chọn hoặc nhập Mã ID / SĐT / Tên của Khách hàng đã có Data trong CRM.'
          : 'Vui lòng nhập Mã REF CTV (VD: REF-N5JY) hoặc Mã ID Khách hàng để tạo Voucher mời khách.'
      );
      setVerifiedStep1(false);
      return false;
    }

    setLoadingLookup(true);
    setErrorMessage('');
    const upper = raw.toUpperCase();
    const upperVi = raw.toLocaleUpperCase('vi-VN');

    // 1. Tra cứu trong danh sách Khách hàng đã có Data trong CRM
    const matchedCust = (customers || []).find(
      c =>
        String(c.code || '').trim().toUpperCase() === upper ||
        (c.legacyCode && String(c.legacyCode).trim().toUpperCase() === upper) ||
        (c.phone && c.phone.replace(/\s+/g, '') === raw.replace(/\s+/g, '')) ||
        (c.name && String(c.name).trim().toLocaleUpperCase('vi-VN') === upperVi)
    );

    if (matchedCust) {
      const spend = getCustomerSpend(matchedCust.id);
      const vip = getCustomerVipInfo(spend);
      const ownerCtv = (partners || []).find(p => p.id === matchedCust.ownerPartnerId);
      const nextDepth = (parseInt(matchedCust.depth, 10) || 1) + 1;
      const { ctvRate } = getCommissionRatesByCustomerDepth(nextDepth);
      const upperCustName = String(matchedCust.name || matchedCust.code || '')
        .trim()
        .toLocaleUpperCase('vi-VN');

      setVerifiedEntity({
        kind: 'customer',
        code: matchedCust.code,
        name: matchedCust.name,
        spend,
        vip,
        nextDepth,
        ctvRate,
        ownerPartnerCode: ownerCtv?.code || ''
      });
      setPartnerIdInput(matchedCust.code);
      if (checkingCard && upperCustName) {
        setCustomerName(upperCustName);
      }
      setVerifiedStep1(true);
      setLoadingLookup(false);
      setSelectedStyle(vip.cardTheme || 'ivory');

      if (triggerConfetti) {
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        } catch {
          // ignore in headless test
        }
        showToast(
          checkingCard
            ? `Đã nạp Thẻ Thành viên: ${upperCustName} (#${matchedCust.code} • Hạng ${vip.name})`
            : `Đã gắn nguồn Voucher theo KH ${upperCustName} (#${matchedCust.code})`
        );
      }
      return true;
    }

    // Chế độ Thẻ Thành Viên CHỈ cấp cho Khách hàng đã có Data trong CRM
    if (checkingCard) {
      setLoadingLookup(false);
      setVerifiedEntity(null);
      setVerifiedStep1(false);
      const cardErr = 'Thẻ Thành Viên chỉ cấp cho Khách hàng ĐÃ CÓ DATA trong CRM. Hãy chọn khách có sẵn hoặc chuyển sang "Voucher Mời Khách".';
      setErrorMessage(cardErr);
      showToast(cardErr, 'error');
      return false;
    }

    // 2. Tra cứu trong danh sách Cộng tác viên (CTV) cho chế độ Voucher mời khách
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
        showToast(`Đã xác thực Mã REF CTV: #${matchedPartner.code} — Sẵn sàng tạo Voucher mời khách!`);
      }
      return true;
    }

    // 3. Fallback truy vấn trực tiếp Supabase (partners) cho chế độ Voucher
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
    const errMsg = 'Mã CTV / Mã Thành viên hoặc Số điện thoại chưa có trong hệ thống CRM.';
    setErrorMessage(errMsg);
    setVerifiedStep1(false);
    showToast(errMsg, 'error');
    return false;
  };

  // Chuyển đổi rõ ràng giữa Thẻ Thành Viên và Voucher Mời Khách
  const handleSwitchMode = (nextMode) => {
    setStudioMode(nextMode);
    setCurrentStep(1);
    setErrorMessage('');
    if (nextMode === 'card') {
      const targetCust =
        (verifiedEntity?.kind === 'customer'
          ? (customers || []).find(c => c.code === verifiedEntity.code)
          : null) ||
        initialCustomer ||
        customers[0] ||
        null;
      if (targetCust) {
        const spend = getCustomerSpend(targetCust.id);
        const vip = getCustomerVipInfo(spend);
        setPartnerIdInput(targetCust.code || '');
        setCustomerName(String(targetCust.name || targetCust.code || '').trim().toLocaleUpperCase('vi-VN'));
        setSelectedStyle(vip.cardTheme || 'ivory');
        handleVerifyIdentity(targetCust.code, false, 'card');
      } else {
        setVerifiedEntity(null);
        setVerifiedStep1(false);
      }
    } else {
      const targetCode =
        verifiedEntity?.code ||
        initialPartner?.code ||
        initialCustomer?.code ||
        partners[0]?.code ||
        customers[0]?.code ||
        partnerIdInput;
      setCustomerName('DÀNH TẶNG QUÝ KHÁCH');
      if (targetCode) {
        setPartnerIdInput(targetCode);
        handleVerifyIdentity(targetCode, false, 'voucher');
      }
    }
  };

  useEffect(() => {
    const nextMode = initialMode || (initialCustomer ? 'card' : 'voucher');
    setStudioMode(nextMode);
    setCurrentStep(1);
    const startEntity = nextMode === 'card'
      ? (initialCustomer || customers[0] || null)
      : (initialPartner || initialCustomer || partners[0] || customers[0] || null);
    const startCode = startEntity?.code || '';
    if (nextMode === 'card' && startEntity?.name) {
      setCustomerName(String(startEntity.name).trim().toLocaleUpperCase('vi-VN'));
    } else if (nextMode === 'voucher') {
      setCustomerName('DÀNH TẶNG QUÝ KHÁCH');
    }
    if (startCode) {
      setPartnerIdInput(startCode);
      handleVerifyIdentity(startCode, false, nextMode);
    }
    if (nextMode === 'card' && initialCustomer) {
      const spend = getCustomerSpend(initialCustomer.id);
      const vip = getCustomerVipInfo(spend);
      setSelectedStyle(vip.cardTheme || 'ivory');
      if (initialCustomer.name) {
        setCustomerName(String(initialCustomer.name).trim().toLocaleUpperCase('vi-VN'));
      }
    }
  }, [initialMode, initialCustomer?.id, initialPartner?.id]);

  const activeCode = (verifiedEntity?.code || partnerIdInput || 'REF-N5JY').trim().toUpperCase();
  const activeHolderName = String(
    isCardMode
      ? (verifiedEntity?.kind === 'customer' ? (customerName || verifiedEntity.name) : (customerName || activeCode))
      : (customerName || 'DÀNH TẶNG QUÝ KHÁCH')
  )
    .trim()
    .toLocaleUpperCase('vi-VN');

  const activeVip = verifiedEntity?.kind === 'customer'
    ? verifiedEntity.vip
    : getCustomerVipInfo(0);

  // THẺ THÀNH VIÊN: định danh KH đã có Data trong CRM (màu & đặc quyền theo hạng)
  // VOUCHER MỜI KHÁCH: giảm giá + link đặt hẹn theo form (/dat-lich?ref=...&service=...)
  const cardBadgeLabel = isCardMode
    ? `THẺ THÀNH VIÊN • ${activeVip.name.toUpperCase()}`
    : voucherName;
  const cardDiscountLine = isCardMode
    ? activeVip.discountLabel.toUpperCase()
    : discount;
  const cardIdLabel = isCardMode
    ? `${activeVip.name.toUpperCase()} MEMBER`
    : 'VOUCHER MỜI KHÁCH';

  const actualActionUrl = isCardMode
    ? `${ONETOUCH_SITE_ORIGIN}/the-thanh-vien?id=${encodeURIComponent(activeCode)}`
    : `${ONETOUCH_SITE_ORIGIN}/dat-lich?ref=${encodeURIComponent(activeCode)}${
        voucherName ? `&service=${encodeURIComponent(voucherName)}` : ''
      }`;
  const displayShortLink = isCardMode
    ? `${ONETOUCH_SITE_DOMAIN}/the-thanh-vien?id=${activeCode}`
    : `${ONETOUCH_SITE_DOMAIN}/dat-lich?ref=${activeCode}`;

  const zaloShareContent = isCardMode
    ? `Xin gửi ${activeHolderName} Thẻ Thành Viên ${activeVip.fullName} Toàn Mỹ Group (#${activeCode}) tại ${branchName}. Dùng mã này để tích lũy chi tiêu nâng hạng trên toàn Hệ sinh thái nhé!`
    : `${branchName} đang tặng ${voucherName} (${discount}) nè! Bạn bấm link đặt hẹn theo form này hoặc đọc mã #${activeCode} để nhận ưu đãi nha: ${actualActionUrl}`;

  const handleDownloadImage = async () => {
    if (!cardRef.current || isDownloading) return;
    setIsDownloading(true);

    try {
      const fileName = isCardMode
        ? `TheThanhVien_${activeCode}.png`
        : `Voucher_${activeCode}.png`;
      const exported = await captureVoucherPng(cardRef.current, fileName);
      const { isMobile, isIOS, isInAppWebView } = getMobileEnv();

      if (isMobile) {
        if (!isIOS && !isInAppWebView) {
          triggerBlobDownload(exported.blob, fileName);
        }
        setMobileExportData(exported);
      } else {
        triggerBlobDownload(exported.blob, fileName);
        showToast(
          isCardMode
            ? `Đã tải Thẻ Thành Viên ${fileName} (4K) về máy!`
            : `Đã tải Voucher Mời Khách ${fileName} (4K) về máy!`
        );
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
      await navigator.clipboard.writeText(actualActionUrl);
      setCopiedLink(true);
      showToast(
        isCardMode
          ? 'Đã copy Link định danh Thẻ Thành Viên!'
          : 'Đã copy Link Form Đặt Hẹn kèm mã Voucher!'
      );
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
      const shareTitle = isCardMode
        ? `Thẻ Thành Viên ${activeVip.name} - ${activeHolderName}`
        : `${voucherName} - ${branchName}`;
      const zaloUrl = `https://zalo.me/share?url=${encodeURIComponent(actualActionUrl)}&title=${encodeURIComponent(shareTitle)}`;
      window.open(zaloUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error(err);
    }
  };

  // Gợi ý động cho Step 1 từ dữ liệu thật trong CRM
  const step1Suggestions = useMemo(() => {
    const items = [];
    (customers || []).slice(0, 3).forEach(c => {
      if (c.code) {
        const shortName = c.name ? `${String(c.name).trim().toLocaleUpperCase('vi-VN')} (${c.code})` : c.code;
        items.push({ label: `KH: ${shortName}`, value: c.code });
      }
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

  // Gợi ý động Tên Khách Hàng IN HOA cho Step 2
  const customerNameSuggestions = useMemo(() => {
    const items = [];
    const seen = new Set();
    (customers || []).slice(0, 5).forEach(c => {
      const upperName = String(c.name || '').trim().toLocaleUpperCase('vi-VN');
      if (upperName && !seen.has(upperName)) {
        seen.add(upperName);
        items.push({ label: upperName, value: upperName });
      }
    });
    if (verifiedEntity?.name) {
      const vUpper = String(verifiedEntity.name).trim().toLocaleUpperCase('vi-VN');
      if (vUpper && !seen.has(vUpper)) {
        seen.add(vUpper);
        items.unshift({ label: vUpper, value: vUpper });
      }
    }
    if (items.length === 0) {
      items.push(
        { label: 'KHÁCH HÀNG VIP', value: 'KHÁCH HÀNG VIP' },
        { label: 'THƯỢNG KHÁCH TOÀN MỸ', value: 'THƯỢNG KHÁCH TOÀN MỸ' }
      );
    }
    return items;
  }, [customers, verifiedEntity?.name]);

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

  const cardStep1Suggestions = useMemo(() => {
    const items = [];
    (customers || []).slice(0, 6).forEach(c => {
      if (c.code) {
        const shortName = c.name ? `${String(c.name).trim().toLocaleUpperCase('vi-VN')} (${c.code})` : c.code;
        items.push({ label: shortName, value: c.code });
      }
    });
    return items;
  }, [customers]);

  const cardSteps = [
    {
      step: 1,
      title: 'Thẻ Thành Viên · Bước 1: Chọn Khách hàng ĐÃ CÓ DATA trong CRM',
      subtitle: 'Thẻ định danh gắn cứng Mã ID & Hạng VIP tự động theo tổng chi tiêu tích lũy trong CRM.',
      label: 'Chọn hoặc nhập Mã ID / SĐT / Tên Khách hàng đã có trong CRM',
      placeholder: 'VD: REF-N5JY-KH0001 hoặc SĐT khách hàng...',
      value: partnerIdInput,
      setValue: (val) => {
        setPartnerIdInput(val);
        setVerifiedStep1(false);
        if (errorMessage) setErrorMessage('');
      },
      icon: IdCard,
      suggestions: cardStep1Suggestions,
    },
    {
      step: 2,
      title: 'Thẻ Thành Viên · Bước 2: Tên Chủ Thẻ IN HOA (Giữa thẻ)',
      subtitle: 'Hiển thị nổi bật giữa thẻ — Mã ID #REF & Hạng Thành Viên giữ nguyên ở góc phải Header.',
      label: 'Tên Khách Hàng hiển thị IN HOA trên Thẻ',
      placeholder: 'VD: NGUYỄN THỊ LAN ANH...',
      value: customerName,
      setValue: (val) => setCustomerName(String(val || '').toLocaleUpperCase('vi-VN')),
      icon: User,
      suggestions: customerNameSuggestions,
    },
    {
      step: 3,
      title: 'Thẻ Thành Viên · Bước 3: Đơn vị / Đối tác Kinh doanh chính',
      subtitle: 'Thương hiệu hiển thị trên Thẻ (dùng chung tích lũy trên toàn Hệ sinh thái Toàn Mỹ).',
      label: 'Tên Đối tác Kinh doanh hoặc Toàn Hệ sinh thái',
      placeholder: 'VD: NHA KHOA TOÀN MỸ hoặc HỆ SINH THÁI TOÀN MỸ',
      value: branchName,
      setValue: setBranchName,
      icon: Building2,
      suggestions: step2Suggestions,
    },
  ];

  const voucherSteps = [
    {
      step: 1,
      title: 'Voucher Mời Khách · Bước 1: Mã REF nguồn giới thiệu',
      subtitle: 'Nhập Mã REF CTV (nhận hoa hồng) hoặc Mã ID KH cũ (nối chuỗi dưới CTV gốc) để gắn vào Link đặt hẹn.',
      label: 'Mã REF Cộng tác viên hoặc Mã ID Khách hàng chia sẻ',
      placeholder: 'Ví dụ: REF-N5JY hoặc REF-N5JY-KH0001...',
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
      title: 'Voucher Mời Khách · Bước 2: Tên người được tặng (Tùy chọn)',
      subtitle: 'Để mặc định "DÀNH TẶNG QUÝ KHÁCH" hoặc ghi tên bạn bè được mời (hiển thị IN HOA giữa Voucher).',
      label: 'Tên khách được mời hiển thị IN HOA trên Voucher',
      placeholder: 'VD: DÀNH TẶNG QUÝ KHÁCH hoặc TRẦN VĂN A...',
      value: customerName,
      setValue: (val) => setCustomerName(String(val || '').toLocaleUpperCase('vi-VN')),
      icon: User,
      suggestions: [
        { label: 'DÀNH TẶNG QUÝ KHÁCH', value: 'DÀNH TẶNG QUÝ KHÁCH' },
        { label: 'DÀNH TẶNG BẠN MỚI', value: 'DÀNH TẶNG BẠN MỚI' },
        { label: 'TRI ÂN KHÁCH HÀNG', value: 'TRI ÂN KHÁCH HÀNG' },
        ...customerNameSuggestions.slice(0, 2)
      ],
    },
    {
      step: 3,
      title: 'Voucher Mời Khách · Bước 3: Đối tác Kinh doanh áp dụng',
      subtitle: 'Chọn thương hiệu trong Hệ sinh thái áp dụng phiếu giảm giá này.',
      label: 'Tên Đối tác Kinh doanh áp dụng Voucher',
      placeholder: 'Ví dụ: NHA KHOA TOÀN MỸ hoặc SALON TÓC NEWHAIR',
      value: branchName,
      setValue: setBranchName,
      icon: Building2,
      suggestions: step2Suggestions,
    },
    {
      step: 4,
      title: 'Voucher Mời Khách · Bước 4: Tên chương trình giảm giá',
      subtitle: 'Tiêu đề Voucher sẽ được đính kèm vào Link đặt hẹn theo form (/dat-lich?ref=...&service=...).',
      label: 'Tên Voucher giảm giá',
      placeholder: 'Ví dụ: VOUCHER KHÁM 0Đ hoặc VOUCHER NỤ CƯỜI MỚI',
      value: voucherName,
      setValue: setVoucherName,
      icon: Tag,
      suggestions: [
        { label: 'VOUCHER KHÁM 0Đ', value: 'VOUCHER KHÁM 0Đ' },
        { label: 'SPECIAL VIP TICKET', value: 'SPECIAL VIP TICKET' },
        { label: 'VOUCHER NỤ CƯỜI MỚI', value: 'VOUCHER NỤ CƯỜI MỚI' },
        { label: 'VOUCHER SALON 20%', value: 'VOUCHER SALON 20%' },
        { label: 'TRI ÂN BẠN MỚI', value: 'TRI ÂN BẠN MỚI' },
      ],
    },
    {
      step: 5,
      title: 'Voucher Mời Khách · Bước 5: Mức giảm giá & Đặc quyền',
      subtitle: 'Nội dung ưu đãi hiển thị rõ ràng trên ảnh Voucher PNG 4K gửi cho khách mới.',
      label: 'Mức giảm giá / Quà tặng ưu đãi',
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

  const activeSteps = isCardMode ? cardSteps : voucherSteps;
  const currentStepData = activeSteps[Math.min(currentStep - 1, activeSteps.length - 1)];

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
      showToast(
        isCardMode
          ? 'Hoàn tất cấu hình Thẻ Thành Viên! Bạn có thể tải PNG 4K hoặc gửi cho khách.'
          : 'Hoàn tất Voucher Mời Khách! Tải PNG 4K hoặc gửi Link Đặt Hẹn ngay.'
      );
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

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
                  ? `KHÁCH HÀNG (KHÔNG HH) • ${verifiedEntity.vip?.name?.toUpperCase()}: ${verifiedEntity.code}`
                  : `CTV (NHẬN HOA HỒNG): ${verifiedEntity.code}`}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-white/70 font-medium">
              {currentStep} / {totalSteps}
            </span>

            {/* Vạch Tiến Trình theo bước (Segmented Progress Bar) */}
            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalSteps }, (_, idx) => idx + 1).map((s) => (
                <div
                  key={s}
                  onClick={() => {
                    if (s > 1 && !verifiedStep1) {
                      handleVerifyIdentity(partnerIdInput);
                    }
                    setCurrentStep(s);
                  }}
                  className={`h-1.5 w-5 sm:w-8 rounded-full cursor-pointer transition-all duration-300 ${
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
        {/* BỘ CHUYỂN ĐỔI RÕ RÀNG: THẺ THÀNH VIÊN (CRM) vs VOUCHER MỜI KHÁCH (LINK ĐẶT HẸN) */}
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 shadow-lg">
            <button
              type="button"
              onClick={() => handleSwitchMode('card')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                isCardMode
                  ? 'bg-sky-500 text-white shadow-md'
                  : 'text-white/70 hover:text-white'
              }`}
              title="Cấp cho Khách hàng ĐÃ CÓ DATA trong CRM — tự động khóa hạng & màu theo chi tiêu tích lũy"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Thẻ Thành Viên (KH có Data)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('voucher')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                !isCardMode
                  ? 'bg-[#FF5722] text-white shadow-md'
                  : 'text-white/70 hover:text-white'
              }`}
              title="Tạo ưu đãi giảm giá để mời khách mới kèm Link đặt hẹn theo form (/dat-lich)"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Voucher Mời Khách (Link Đặt Hẹn)</span>
            </button>
          </div>
        </div>

        {/* Chú thích ngắn mục đích của từng chế độ */}
        <p className="mb-3 text-[11px] text-white/70 text-center max-w-xl px-3">
          {isCardMode
            ? 'Thẻ Thành Viên: Chỉ cấp cho Khách hàng đã có Data trong CRM — hiển thị Mã ID, Tên IN HOA & hạng VIP tự động theo chi tiêu.'
            : 'Voucher Mời Khách: Tạo phiếu giảm giá gửi bạn bè / khách mới kèm mã QR & Link form đặt hẹn tự động gắn mã giới thiệu.'}
        </p>

        {/* Chuyển đổi kiểu mã quét: Mã QR vs Barcode */}
        <div className="flex items-center gap-1.5 mb-4 bg-black/40 backdrop-blur-xl px-2 py-1 rounded-full border border-white/10">
          <button
            type="button"
            onClick={() => setCodeType('qr')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              codeType === 'qr'
                ? 'bg-white text-slate-950 font-bold shadow-md'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{isCardMode ? 'Mã QR Thẻ TV' : 'Mã QR Đặt Hẹn'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCodeType('barcode')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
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
            holderName={activeHolderName}
            idLabel={cardIdLabel}
            branchName={branchName}
            voucherName={cardBadgeLabel}
            discount={cardDiscountLine}
            url={displayShortLink}
            qrValue={actualActionUrl}
            theme={isCardMode ? (activeVip.cardTheme || selectedStyle) : selectedStyle}
            codeType={codeType}
          />
        </div>

        {/* 5 Màu Thẻ Thành Viên / Voucher tương ứng 1-1: Classic → Gold → Platinum → Signature → Infinite */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {VIP_TIERS.map((tier) => {
            const activeTheme = isCardMode ? (activeVip.cardTheme || selectedStyle) : selectedStyle;
            const isSelected = activeTheme === tier.cardTheme;
            return (
              <button
                key={tier.id}
                type="button"
                disabled={isCardMode}
                onClick={() => {
                  if (!isCardMode) setSelectedStyle(tier.cardTheme);
                }}
                className={`group flex flex-col items-center gap-1.5 focus:outline-none ${
                  isCardMode ? 'cursor-default' : 'cursor-pointer'
                }`}
                title={
                  isCardMode
                    ? `Chế độ Thẻ Thành Viên tự động khóa màu theo hạng chi tiêu CRM (${activeVip.name})`
                    : `Chọn màu Voucher: ${tier.cardThemeLabel}`
                }
              >
                <span
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full font-black text-[11px] italic flex items-center justify-center transition-all ${tier.swatchClass} ${
                    isSelected
                      ? 'ring-2 ring-[#FF5722] ring-offset-2 ring-offset-black scale-110 shadow-lg'
                      : isCardMode
                        ? 'opacity-30'
                        : 'opacity-80 group-hover:opacity-100 group-hover:scale-105'
                  }`}
                >
                  1H.
                </span>
                <span
                  className={`text-[10px] font-bold tracking-wide uppercase transition-colors ${
                    isSelected ? 'text-[#FF5722]' : 'text-white/50'
                  }`}
                >
                  {tier.name}
                </span>
              </button>
            );
          })}
        </div>

        {isCardMode && (
          <p className="mt-1.5 text-[10px] text-amber-200/80">
            Màu Thẻ Thành Viên tự động khóa theo hạng tích lũy thực tế trong CRM ({activeVip.name} — {activeVip.shortRule}).
          </p>
        )}

        {/* Chỉ dẫn mã QR thật */}
        <div className="mt-3 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/40 border border-white/10 text-[11px] text-white/80 shadow-md max-w-full">
            <QrCode className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span className="text-white/50 shrink-0">
              {isCardMode ? 'Link định danh Thẻ:' : 'Link Form Đặt Hẹn:'}
            </span>
            <a
              href={actualActionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-teal-300 hover:text-teal-200 hover:underline flex items-center gap-1 font-semibold truncate"
              title={isCardMode ? 'Đường dẫn định danh Thẻ Thành Viên' : 'Mở Form đặt hẹn đã gắn sẵn mã giới thiệu'}
            >
              <span className="truncate">{actualActionUrl}</span>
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
                  Khách hàng <strong>{verifiedEntity.name}</strong> (<strong>{verifiedEntity.code}</strong>) •{' '}
                  <strong>Hạng {verifiedEntity.vip?.name}</strong> • <strong>KH không nhận hoa hồng</strong> (khi giới thiệu bạn bè xếp F{verifiedEntity.nextDepth}, hoa hồng {verifiedEntity.ctvRate}% tính cho CTV {verifiedEntity.ownerPartnerCode || 'ban đầu'})
                </span>
              ) : (
                <span>
                  Cộng tác viên (CTV): <strong>{verifiedEntity.name}</strong> (<strong>{verifiedEntity.code}</strong>) • <strong>Nhận hoa hồng F1 (8%)</strong>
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
            <span>{isCardMode ? '📸 Tải Thẻ Thành Viên (PNG 4K)' : '📸 Tải Ảnh Voucher (PNG 4K)'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-xs tracking-wide border border-white/15 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedLink
                ? 'Đã Copy!'
                : isCardMode
                  ? '🔗 Copy Link Thẻ TV'
                  : '🔗 Copy Link Đặt Hẹn'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShareZalo}
            className="px-4 py-2.5 rounded-full bg-[#0068FF]/30 hover:bg-[#0068FF]/45 text-white font-semibold text-xs tracking-wide border border-[#0068FF]/50 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-blue-300" />
            <span>{copiedZaloMsg ? 'Đã Soạn Tin!' : isCardMode ? '💬 Gửi Thẻ Qua Zalo' : '💬 Gửi Voucher Qua Zalo'}</span>
          </button>

          {!isCardMode && onUseVoucherForNewCustomer && (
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

          {!isCardMode && (
            <a
              href={actualActionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-full bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 font-semibold text-xs tracking-wide border border-teal-500/40 active:scale-95 transition-all flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
            >
              <span>Mở Form Đặt Hẹn</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
