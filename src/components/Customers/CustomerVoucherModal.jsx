import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Ticket,
  Download,
  Copy,
  Check,
  MessageCircle,
  UserPlus,
  Building2,
  Crown,
  Sparkles,
  QrCode
} from 'lucide-react';
import { drawQrToCanvas } from '../../utils/qrcode';
import {
  buildCustomerVoucherLink,
  ensureDefaultBusinessPartner,
  getCustomerVipInfo
} from '../../utils/ecosystem';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';

const VOUCHER_THEMES = [
  {
    id: 'gold',
    label: 'Obsidian Gold',
    swatchBg: 'bg-gradient-to-tr from-slate-950 to-amber-500',
    bgStart: '#121318',
    bgEnd: '#231e15',
    border: '#d4af37',
    accent: '#f5d061',
    textMain: '#ffffff',
    textMuted: '#cbd5e1',
    badgeBg: 'rgba(245, 208, 97, 0.16)',
    qrDark: '#121318',
    qrLight: '#ffffff'
  },
  {
    id: 'ivory',
    label: 'Studio Ivory',
    swatchBg: 'bg-[#F7F5F0] border border-slate-300',
    bgStart: '#FAF8F3',
    bgEnd: '#EFECE4',
    border: '#cbd5e1',
    accent: '#0284c7',
    textMain: '#0f172a',
    textMuted: '#475569',
    badgeBg: 'rgba(2, 132, 199, 0.12)',
    qrDark: '#0f172a',
    qrLight: '#ffffff'
  },
  {
    id: 'emerald',
    label: 'Royal Emerald',
    swatchBg: 'bg-gradient-to-tr from-emerald-950 to-emerald-500',
    bgStart: '#042f2e',
    bgEnd: '#064e3b',
    border: '#34d399',
    accent: '#6ee7b7',
    textMain: '#ffffff',
    textMuted: '#a7f3d0',
    badgeBg: 'rgba(110, 231, 183, 0.16)',
    qrDark: '#042f2e',
    qrLight: '#ffffff'
  },
  {
    id: 'ocean',
    label: 'Toàn Mỹ Sapphire',
    swatchBg: 'bg-gradient-to-tr from-sky-950 to-sky-500',
    bgStart: '#0c2444',
    bgEnd: '#0369a1',
    border: '#7dd3fc',
    accent: '#bae6fd',
    textMain: '#ffffff',
    textMuted: '#e0f2fe',
    badgeBg: 'rgba(186, 230, 253, 0.18)',
    qrDark: '#0c2444',
    qrLight: '#ffffff'
  }
];

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export default function CustomerVoucherModal({
  isOpen,
  onClose,
  customer,
  partners = [],
  businessPartners = [],
  visits = [],
  onUseVoucherForNewCustomer
}) {
  const allBusinessPartners = useMemo(
    () => ensureDefaultBusinessPartner(businessPartners),
    [businessPartners]
  );

  const [targetBpId, setTargetBpId] = useState('ALL');
  const [voucherTitle, setVoucherTitle] = useState('VOUCHER ĐẶC QUYỀN HỆ SINH THÁI');
  const [discountText, setDiscountText] = useState('GIẢM 500.000Đ TRẢI NGHIỆM DỊCH VỤ NHA KHOA & LÀM ĐẸP');
  const [themeId, setThemeId] = useState('gold');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedZalo, setCopiedZalo] = useState(false);

  const canvasRef = useRef(null);

  const totalCustomerSpend = useMemo(() => {
    if (!customer) return 0;
    return (visits || [])
      .filter(v => v.customerId === customer.id)
      .reduce((sum, v) => sum + Number(v.amount || 0), 0);
  }, [customer, visits]);

  const vipInfo = useMemo(() => getCustomerVipInfo(totalCustomerSpend), [totalCustomerSpend]);
  const ownerPartner = useMemo(
    () => (customer ? partners.find(p => p.id === customer.ownerPartnerId) : null),
    [customer, partners]
  );

  const nextDepth = (parseInt(customer?.depth, 10) || 1) + 1;
  const { ctvRate: nextCtvRate } = getCommissionRatesByCustomerDepth(nextDepth);

  const selectedBp = useMemo(
    () => (targetBpId === 'ALL' ? null : allBusinessPartners.find(b => b.id === targetBpId)),
    [targetBpId, allBusinessPartners]
  );

  const brandDisplay = selectedBp
    ? `${selectedBp.name.toUpperCase()} • ${selectedBp.category.toUpperCase()}`
    : 'HỆ SINH THÁI ĐỐI TÁC TOÀN MỸ';

  const voucherUrl = customer ? buildCustomerVoucherLink(customer.code) : '';

  // Tự động gợi ý ưu đãi phù hợp khi đổi Đối tác Kinh doanh
  function handleChangeTargetBp(nextId) {
    setTargetBpId(nextId);
    if (nextId === 'ALL') {
      setVoucherTitle('VOUCHER ĐẶC QUYỀN HỆ SINH THÁI');
      setDiscountText('GIẢM 500.000Đ TRẢI NGHIỆM DỊCH VỤ NHA KHOA & LÀM ĐẸP');
      return;
    }
    const bp = allBusinessPartners.find(b => b.id === nextId);
    if (!bp) return;
    const cat = (bp.category || '').toLowerCase();
    if (cat.includes('tóc') || cat.includes('salon')) {
      setVoucherTitle(`VOUCHER TẠO MẪU TÓC VIP — ${bp.name.toUpperCase()}`);
      setDiscountText('GIẢM 20% COMBO CẮT UỐN NHUỘM & PHỤC HỒI KERATIN');
    } else if (cat.includes('nha khoa')) {
      setVoucherTitle(`VOUCHER KHÁM 0Đ — ${bp.name.toUpperCase()}`);
      setDiscountText('MIỄN PHÍ KHÁM TỔNG QUÁT & GIẢM 500.000Đ RĂNG SỨ / NIỀNG');
    } else {
      setVoucherTitle(`VOUCHER ƯU ĐÃI ĐẶC QUYỀN — ${bp.name.toUpperCase()}`);
      setDiscountText(`GIẢM 15% GÓI DỊCH VỤ TẠI ${bp.name.toUpperCase()}`);
    }
  }

  // Vẽ Thẻ Voucher độ phân giải 4K (1600x960) trực tiếp lên Canvas
  useEffect(() => {
    if (!isOpen || !customer || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const W = 1600;
    const H = 960;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = VOUCHER_THEMES.find(t => t.id === themeId) || VOUCHER_THEMES[0];

    // 1. Nền thẻ bo góc + Gradient
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);

    drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 44);
    ctx.fillStyle = grad;
    ctx.fill();

    // Viền sang trọng
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    // Đường chỉ viền trong tinh tế
    drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 30);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.badgeBg;
    ctx.stroke();

    // 2. Nhãn Thương hiệu Đối tác Kinh doanh ở góc trên trái
    ctx.font = '700 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.accent;
    ctx.fillText(brandDisplay, 92, 124);

    // Huy hiệu Hạng VIP người tặng
    const vipText = `THẺ GIỚI THIỆU TỪ THÀNH VIÊN VIP ${vipInfo.name.toUpperCase()}`;
    ctx.font = '600 22px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(vipText, 92, 166);

    // 3. Tiêu đề Voucher lớn
    ctx.font = '900 54px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.textMain;
    const titleLines = wrapCanvasText(ctx, voucherTitle.toUpperCase(), 960, 2);
    let cursorY = 270;
    for (const line of titleLines) {
      ctx.fillText(line, 92, cursorY);
      cursorY += 66;
    }

    // 4. Khung Quyền lợi / Mức Discount
    cursorY += 14;
    drawRoundedRect(ctx, 92, cursorY - 40, 940, 126, 22);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();

    ctx.font = '800 34px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.accent;
    const discLines = wrapCanvasText(ctx, discountText.toUpperCase(), 880, 2);
    let discY = cursorY + 10;
    for (const dl of discLines) {
      ctx.fillText(dl, 122, discY);
      discY += 44;
    }

    // 5. Thông tin Mã ID Khách hàng đồng nhất & Người gửi tặng ở đáy trái
    const footerTop = 665;
    ctx.font = '600 22px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('MÃ ID VOUCHER GIỚI THIỆU ĐỒNG NHẤT (QUÉT HOẶC ĐỌC MÃ KHI ĐẾN):', 92, footerTop);

    // Khung Mã ID nổi bật
    drawRoundedRect(ctx, 92, footerTop + 20, 620, 82, 16);
    ctx.fillStyle = theme.accent;
    ctx.fill();

    ctx.font = '900 40px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillStyle = theme.qrDark;
    ctx.fillText(customer.code || '', 124, footerTop + 75);

    ctx.font = '600 24px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.textMain;
    ctx.fillText(
      `Người tặng: ${customer.name}  •  Mã CTV gốc: ${ownerPartner?.code || 'TOANMY'}`,
      92,
      footerTop + 148
    );

    ctx.font = '500 20px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(
      'Áp dụng liên thông trên Hệ sinh thái Toàn Mỹ — Tích lũy Đặc Quyền VIP',
      92,
      footerTop + 186
    );

    // 6. Khối Mã QR thật quét trực tiếp bên phải
    const qrBoxSize = 370;
    const qrX = W - qrBoxSize - 115;
    const qrY = 235;

    drawRoundedRect(ctx, qrX - 24, qrY - 24, qrBoxSize + 48, qrBoxSize + 96, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    drawQrToCanvas(ctx, voucherUrl || customer.code, qrX, qrY, qrBoxSize, {
      darkColor: theme.qrDark,
      lightColor: '#ffffff',
      quietZone: 2
    });

    ctx.font = '800 22px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(customer.code || '', qrX + qrBoxSize / 2, qrY + qrBoxSize + 42);
    ctx.textAlign = 'left';
  }, [isOpen, customer, themeId, voucherTitle, discountText, brandDisplay, vipInfo, ownerPartner, voucherUrl]);

  if (!isOpen || !customer) return null;

  function handleDownloadPng() {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Voucher_${customer.code || 'KhachHang'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    }, 'image/png');
  }

  async function handleCopyVoucherLink() {
    try {
      await navigator.clipboard.writeText(voucherUrl || customer.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // ignore
    }
  }

  async function handleCopyZaloInvite() {
    const targetName = selectedBp ? selectedBp.name : 'Hệ sinh thái Toàn Mỹ';
    const msg = `Mình gửi tặng bạn ${voucherTitle} (${discountText}) tại ${targetName}! Khi đến sử dụng dịch vụ bạn đọc Mã Voucher "${customer.code}" hoặc mở link này nhé: ${voucherUrl}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedZalo(true);
      setTimeout(() => setCopiedZalo(false), 2500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full my-4 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-100 flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Tạo Thẻ Voucher Giới Thiệu Chuỗi Khách Hàng (QR / PNG 4K)
              </h3>
              <p className="text-[11px] text-slate-500">
                Mã ID <strong>{customer.code}</strong> gắn liền với CTV ban đầu ({ownerPartner?.code}) — Khách được mời tự động xếp Tầng F{nextDepth} ({nextCtvRate}%)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {/* Live Preview Canvas */}
          <div className="bg-slate-900 rounded-xl p-3 sm:p-5 flex flex-col items-center space-y-3 shadow-inner">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[600px] aspect-[5/3] rounded-xl shadow-2xl"
            />

            {/* Chọn màu sắc thẻ */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {VOUCHER_THEMES.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    themeId === t.id
                      ? 'bg-white text-slate-900 shadow-md ring-2 ring-amber-400'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${t.swatchBg}`} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form tùy chỉnh nội dung Voucher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-sky-600" />
                <span>Đối tác Kinh doanh áp dụng Voucher:</span>
              </label>
              <select
                value={targetBpId}
                onChange={e => handleChangeTargetBp(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
              >
                <option value="ALL">Toàn bộ Hệ sinh thái Toàn Mỹ (Tất cả Đối tác Kinh doanh)</option>
                {allBusinessPartners.map(bp => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name} — Ngành: {bp.category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tiêu đề Thẻ Voucher</label>
              <input
                type="text"
                value={voucherTitle}
                onChange={e => setVoucherTitle(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mức Ưu Đãi / Quyền Lợi Tặng Bạn Bè</label>
              <input
                type="text"
                value={discountText}
                onChange={e => setDiscountText(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Tóm tắt cơ chế Chuỗi khách hàng & Hoa hồng */}
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-bold text-sky-950 flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-sky-600" />
                <span>Cơ chế ghi nhận Chuỗi Khách Hàng từ Mã ID {customer.code}</span>
              </div>
              <p className="text-[11px] text-sky-800">
                Khi khách hàng mới sử dụng Voucher này tại bất kỳ Đối tác Kinh doanh nào, hệ thống tự động nối làm khách Tầng{' '}
                <strong>F{nextDepth}</strong> (hoa hồng <strong>{nextCtvRate}%</strong> về CTV{' '}
                <strong>{ownerPartner?.name || ownerPartner?.code}</strong>) và cộng Credit giới thiệu cho{' '}
                <strong>{customer.name}</strong>.
              </p>
            </div>

            {onUseVoucherForNewCustomer && (
              <button
                type="button"
                onClick={() => {
                  const code = customer.code;
                  onClose();
                  onUseVoucherForNewCustomer(code);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shrink-0 shadow-xs transition-colors cursor-pointer"
                title="Mở ngay form Tiếp nhận khách hàng mới được giới thiệu từ Voucher này"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Tiếp nhận KH từ Voucher này</span>
              </button>
            )}
          </div>
        </div>

        {/* Footer 1-Click Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Tải Ảnh Voucher (PNG 4K)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyVoucherLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs transition-colors cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-sky-600" />}
              <span>{copiedCode ? 'Đã chép Link!' : 'Copy Link Voucher'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyZaloInvite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              {copiedZalo ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
              <span>{copiedZalo ? 'Đã chép lời mời!' : 'Copy Lời Mời Zalo'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
