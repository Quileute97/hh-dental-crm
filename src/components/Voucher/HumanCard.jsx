import React, { forwardRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Globe } from 'lucide-react';

/**
 * Thẻ Human Card / Thẻ Thành Viên & Voucher VIP chuẩn 100% UX/UI 1Human.at
 * - Gắn đầy đủ data-* attributes để trình kết xuất Vector 4K UHD (3840×2430) vẽ trực tiếp sắc nét tuyệt đối & bo tròn đều cả 4 góc.
 * - Loại bỏ mx-auto trên node thẻ (đã căn giữa bằng flex wrapper) để không bao giờ bị lệch khung.
 */
export const HumanCard = forwardRef(({
  partnerId = 'P102',
  holderName = '',
  idLabel = 'PARTNER ID',
  branchName = 'NHA KHOA TOÀN MỸ',
  voucherName = 'VOUCHER KHÁM 0Đ',
  discount = 'GIẢM 500.000Đ DỊCH VỤ SỨ & NIỀNG RĂNG',
  url = 'onetouch-toanmygroup.cloud/dat-lich?ref=P102',
  qrValue = null,
  theme = 'ivory',
  codeType = 'qr', // 'qr' hoặc 'barcode'
}, ref) => {
  const cleanId = (partnerId || 'P102').trim().toUpperCase();
  const displayId = cleanId ? `#${cleanId}` : '#----';
  const displayHolderName = String(holderName || cleanId).trim().toLocaleUpperCase('vi-VN');
  const displayBranch = (branchName || 'NHA KHOA TOÀN MỸ').toUpperCase();
  const displayVoucher = (voucherName || 'VOUCHER ĐẶC BIỆT').toUpperCase();
  const displayDiscount = (discount || 'GIẢM 500.000Đ').toUpperCase();
  const displayUrl = url || `onetouch-toanmygroup.cloud/dat-lich?ref=${cleanId}`;
  const resolvedQrValue = qrValue || (displayUrl.startsWith('http') ? displayUrl : `https://${displayUrl}`);

  const heroNameSizeClass =
    displayHolderName.length > 24
      ? 'text-base sm:text-xl md:text-[25px]'
      : displayHolderName.length > 18
        ? 'text-lg sm:text-2xl md:text-[30px]'
        : displayHolderName.length > 13
          ? 'text-xl sm:text-3xl md:text-[36px]'
          : 'text-2xl sm:text-4xl md:text-[42px]';

  // Cân chỉnh cỡ chữ link dưới cùng để hiển thị trọn vẹn URL dài không bị cắt "..."
  const urlSizeClass =
    displayUrl.length > 48
      ? 'text-[9.5px] sm:text-[10.5px]'
      : 'text-[10.5px] sm:text-xs';

  // 3D Tilt state
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [glarePosition, setGlarePosition] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rX = ((y - centerY) / centerY) * -9;
    const rY = ((x - centerX) / centerX) * 9;

    setRotateX(rX);
    setRotateY(rY);

    const glareX = (x / rect.width) * 100;
    const glareY = (y / rect.height) * 100;
    setGlarePosition({ x: glareX, y: glareY, opacity: 0.15 });
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
    setGlarePosition({ x: 50, y: 50, opacity: 0 });
  };

  // 5 Bảng màu tương ứng 5 hạng: Classic (ivory) → Gold (gold) → Platinum (white) → Signature (terracotta) → Infinite (dark)
  const themeStyles = {
    ivory: {
      cardBg: 'bg-[#F7F5F0]',
      textPrimary: 'text-[#0F172A]',
      textSecondary: 'text-[#334155]',
      textMuted: 'text-[#64748B]',
      dotColor: 'bg-[#FF5722]',
      badgeBg: 'bg-black/[0.05] text-[#0F172A] border-black/15',
      watermarkColor: 'text-[#000000]',
      watermarkOpacity: 'opacity-[0.05]',
      borderColor: 'border-black/10',
      barcodeColor: '#0F172A',
      shadow: 'shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)]',
      brandMark: 'text-[#0F172A]',
      qrBg: 'bg-white',
      qrFg: '#0F172A',
    },
    terracotta: {
      cardBg: 'bg-gradient-to-br from-[#FF6B4A] to-[#E84D2B]',
      textPrimary: 'text-white',
      textSecondary: 'text-white/95',
      textMuted: 'text-white/80',
      dotColor: 'bg-white',
      badgeBg: 'bg-white/15 text-white border-white/25',
      watermarkColor: 'text-white',
      watermarkOpacity: 'opacity-[0.09]',
      borderColor: 'border-white/25',
      barcodeColor: '#FFFFFF',
      shadow: 'shadow-[0_25px_60px_-15px_rgba(232,77,43,0.45)]',
      brandMark: 'text-white',
      qrBg: 'bg-white',
      qrFg: '#E84D2B',
    },
    white: {
      cardBg: 'bg-[#FFFFFF]',
      textPrimary: 'text-[#000000]',
      textSecondary: 'text-[#1E293B]',
      textMuted: 'text-[#64748B]',
      dotColor: 'bg-[#0D9488]',
      badgeBg: 'bg-teal-500/10 text-teal-900 border-teal-500/25',
      watermarkColor: 'text-[#000000]',
      watermarkOpacity: 'opacity-[0.04]',
      borderColor: 'border-black/10',
      barcodeColor: '#000000',
      shadow: 'shadow-[0_25px_60px_-15px_rgba(0,0,0,0.25)]',
      brandMark: 'text-[#000000]',
      qrBg: 'bg-white',
      qrFg: '#000000',
    },
    dark: {
      cardBg: 'bg-gradient-to-br from-[#181A20] via-[#121317] to-[#0A0B0E]',
      textPrimary: 'text-[#FFFFFF]',
      textSecondary: 'text-slate-300',
      textMuted: 'text-slate-400',
      dotColor: 'bg-[#F59E0B]',
      badgeBg: 'bg-white/10 text-amber-300 border-white/15',
      watermarkColor: 'text-white',
      watermarkOpacity: 'opacity-[0.05]',
      borderColor: 'border-white/15',
      barcodeColor: '#FFFFFF',
      shadow: 'shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)]',
      brandMark: 'text-white',
      qrBg: 'bg-white',
      qrFg: '#121317',
    },
    gold: {
      cardBg: 'bg-gradient-to-br from-[#1C1813] via-[#14120E] to-[#0D0B08]',
      textPrimary: 'text-[#F6E3B4]',
      textSecondary: 'text-[#DEC993]',
      textMuted: 'text-[#A78B55]',
      dotColor: 'bg-[#CFB06C]',
      badgeBg: 'bg-[#CFB06C]/15 text-[#F6E3B4] border-[#CFB06C]/35',
      watermarkColor: 'text-[#CFB06C]',
      watermarkOpacity: 'opacity-[0.08]',
      borderColor: 'border-[#CFB06C]/40',
      barcodeColor: '#F6E3B4',
      shadow: 'shadow-[0_25px_60px_-15px_rgba(207,176,108,0.25)]',
      brandMark: 'text-[#F6E3B4]',
      qrBg: 'bg-white',
      qrFg: '#1C1813',
    },
  };

  const current = themeStyles[theme] || themeStyles.ivory;

  return (
    <div
      style={{ perspective: '1200px' }}
      className="w-full flex justify-center"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div
        ref={ref}
        id="human-card-node"
        data-partner-id={cleanId}
        data-holder-name={displayHolderName}
        data-id-label={idLabel}
        data-branch-name={displayBranch}
        data-voucher-name={displayVoucher}
        data-discount={displayDiscount}
        data-url={displayUrl}
        data-qr-value={resolvedQrValue}
        data-theme={theme}
        data-code-type={codeType}
        className={`relative w-full max-w-[540px] aspect-[1.58/1] rounded-[28px] ${current.cardBg} ${current.borderColor} border ${current.shadow} p-5 sm:p-7 flex flex-col justify-between overflow-hidden select-none transition-transform duration-150 ease-out`}
        style={{
          boxSizing: 'border-box',
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* ===================== ÁNH SÁNG LƯỚT 3D (SPECULAR GLARE) ===================== */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300 z-30 rounded-[28px]"
          style={{
            background: `radial-gradient(circle at ${glarePosition.x}% ${glarePosition.y}%, rgba(255, 255, 255, ${glarePosition.opacity}), transparent 60%)`,
          }}
        />

        {/* ===================== CHỮ KÝ IN CHÌM WATERMARK HH. ===================== */}
        <div
          className={`absolute -right-2 top-1/2 -translate-y-1/2 pointer-events-none select-none font-extrabold text-[130px] sm:text-[170px] tracking-tighter leading-none z-0 font-sans ${current.watermarkColor} ${current.watermarkOpacity} italic`}
          style={{
            transform: 'translateY(-48%) rotate(-2deg)',
          }}
        >
          HH.
        </div>

        {/* ===================== HÀNG TRÊN: BRAND MARK & PARTNER/MEMBER ID ===================== */}
        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex items-center shrink-0">
            <span className={`font-extrabold tracking-tighter text-2xl sm:text-3xl font-sans italic ${current.brandMark}`}>
              HH
            </span>
            <span className={`w-2.5 h-2.5 rounded-full ml-0.5 mt-2 ${current.dotColor} shrink-0`} />
          </div>

          <div className="text-right min-w-0">
            <span className={`font-mono text-[10px] sm:text-xs font-semibold tracking-widest uppercase truncate block ${current.textMuted}`}>
              {idLabel} <span className={`${current.textPrimary} font-bold ml-1`}>{displayId}</span>
            </span>
          </div>
        </div>

        {/* ===================== PHẦN GIỮA: TÊN KHÁCH HÀNG IN HOA & THƯƠNG HIỆU HỆ SINH THÁI ===================== */}
        <div className="relative z-10 my-auto py-1.5">
          <h1
            className={`font-extrabold ${heroNameSizeClass} tracking-tight leading-[1.2] py-0.5 uppercase truncate font-sans ${current.textPrimary}`}
            style={{ letterSpacing: '-0.015em' }}
            title={displayHolderName}
          >
            {displayHolderName}
          </h1>

          <div className={`mt-2 font-mono text-[11px] sm:text-[12.5px] tracking-wide flex items-center gap-1.5 ${current.textSecondary}`}>
            <span className={current.textMuted}>Human at</span>
            <strong className={`font-bold truncate ${current.textPrimary}`}>{displayBranch}</strong>
          </div>

          <div className="mt-2.5 flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border ${current.badgeBg}`}>
              {displayVoucher}
            </span>

            <span className={`font-mono text-[11px] sm:text-xs font-bold tracking-tight truncate max-w-full ${current.textPrimary}`}>
              {displayDiscount}
            </span>
          </div>
        </div>

        {/* ===================== HÀNG DƯỚI: LINK ĐẶT LỊCH & MÃ QR / BARCODE ===================== */}
        <div className="relative z-10 flex items-end justify-between pt-1 gap-3">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 pb-0.5">
            <Globe className={`w-4 h-4 shrink-0 ${current.textPrimary}`} />
            <span className={`font-mono ${urlSizeClass} tracking-tight whitespace-nowrap overflow-hidden text-ellipsis ${current.textSecondary}`}>
              {displayUrl}
            </span>
          </div>

          <div className="shrink-0">
            {codeType === 'barcode' ? (
              <div className="flex flex-col items-end">
                <svg
                  width="78"
                  height="36"
                  viewBox="0 0 70 32"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="opacity-95"
                >
                  <rect x="0" y="0" width="2.5" height="32" fill={current.barcodeColor} />
                  <rect x="4.5" y="0" width="1.2" height="32" fill={current.barcodeColor} />
                  <rect x="8" y="0" width="3" height="32" fill={current.barcodeColor} />
                  <rect x="13" y="0" width="1.2" height="32" fill={current.barcodeColor} />
                  <rect x="16" y="0" width="2" height="32" fill={current.barcodeColor} />
                  <rect x="20" y="0" width="4" height="32" fill={current.barcodeColor} />
                  <rect x="26.5" y="0" width="1.2" height="32" fill={current.barcodeColor} />
                  <rect x="30" y="0" width="3.2" height="32" fill={current.barcodeColor} />
                  <rect x="35.5" y="0" width="1.5" height="32" fill={current.barcodeColor} />
                  <rect x="39" y="0" width="2.5" height="32" fill={current.barcodeColor} />
                  <rect x="43.5" y="0" width="3.5" height="32" fill={current.barcodeColor} />
                  <rect x="49" y="0" width="1.2" height="32" fill={current.barcodeColor} />
                  <rect x="52" y="0" width="2.2" height="32" fill={current.barcodeColor} />
                  <rect x="56" y="0" width="3" height="32" fill={current.barcodeColor} />
                  <rect x="61" y="0" width="1.2" height="32" fill={current.barcodeColor} />
                  <rect x="64.5" y="0" width="2" height="32" fill={current.barcodeColor} />
                  <rect x="68" y="0" width="2" height="32" fill={current.barcodeColor} />
                </svg>
              </div>
            ) : (
              <div className={`p-1.5 rounded-2xl ${current.qrBg} shadow-md border border-black/10 flex items-center justify-center`}>
                <QRCodeSVG
                  value={resolvedQrValue}
                  size={66}
                  level="M"
                  fgColor={current.qrFg}
                  bgColor="transparent"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

HumanCard.displayName = 'HumanCard';
export default HumanCard;
