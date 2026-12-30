import React, { useEffect } from 'react';
import { Download, Share2, X, CheckCircle2, Smartphone } from 'lucide-react';
import { generateQrMatrix } from './qrcode';

/**
 * Nhận diện thiết bị di động (iPhone, iPad, Android) và trình duyệt nhúng (Zalo, Messenger, Facebook)
 */
export function getMobileEnv() {
  if (typeof navigator === 'undefined') {
    return { isMobile: false, isIOS: false, isInAppWebView: false };
  }
  const ua = navigator.userAgent || navigator.vendor || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInAppWebView = /Zalo|FBAN|FBAV|Messenger|Instagram|TikTok|Line\//i.test(ua);
  const isMobile = isIOS || isAndroid || isInAppWebView;

  return { isMobile, isIOS, isAndroid, isInAppWebView };
}

/**
 * Kích hoạt tải xuống bằng Blob URL gắn trực tiếp vào DOM
 */
export function triggerBlobDownload(blob, fileName) {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 30000);
}

/**
 * 5 Bảng màu Vector 4K tương ứng 1-1 với 5 hạng thành viên:
 * Classic (ivory) → Gold (gold) → Platinum (white) → Signature (terracotta) → Infinite (dark)
 */
const CARD_4K_THEMES = {
  ivory: {
    bgStops: ['#FAF8F4', '#F7F5F0', '#F1EDE4'],
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#64748B',
    dotColor: '#FF5722',
    badgeFill: 'rgba(15, 23, 42, 0.055)',
    badgeStroke: 'rgba(15, 23, 42, 0.16)',
    badgeText: '#0F172A',
    watermarkColor: 'rgba(15, 23, 42, 0.05)',
    borderStroke: 'rgba(15, 23, 42, 0.14)',
    innerSheen: 'rgba(255, 255, 255, 0.65)',
    qrFg: '#0F172A',
    barcodeColor: '#0F172A',
  },
  gold: {
    bgStops: ['#221D15', '#15120E', '#0D0B08'],
    textPrimary: '#F6E3B4',
    textSecondary: '#DEC993',
    textMuted: '#A78B55',
    dotColor: '#CFB06C',
    badgeFill: 'rgba(207, 176, 108, 0.16)',
    badgeStroke: 'rgba(207, 176, 108, 0.42)',
    badgeText: '#F6E3B4',
    watermarkColor: 'rgba(207, 176, 108, 0.085)',
    borderStroke: 'rgba(207, 176, 108, 0.52)',
    innerSheen: 'rgba(246, 227, 180, 0.16)',
    qrFg: '#1C1813',
    barcodeColor: '#F6E3B4',
  },
  white: {
    bgStops: ['#FFFFFF', '#FCFDFE', '#F4F7F9'],
    textPrimary: '#020617',
    textSecondary: '#1E293B',
    textMuted: '#64748B',
    dotColor: '#0D9488',
    badgeFill: 'rgba(13, 148, 136, 0.10)',
    badgeStroke: 'rgba(13, 148, 136, 0.30)',
    badgeText: '#134E4A',
    watermarkColor: 'rgba(15, 23, 42, 0.045)',
    borderStroke: 'rgba(15, 23, 42, 0.14)',
    innerSheen: 'rgba(255, 255, 255, 0.9)',
    qrFg: '#020617',
    barcodeColor: '#020617',
  },
  terracotta: {
    bgStops: ['#FF7152', '#F45A38', '#E24624'],
    textPrimary: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.95)',
    textMuted: 'rgba(255, 255, 255, 0.82)',
    dotColor: '#FFFFFF',
    badgeFill: 'rgba(255, 255, 255, 0.16)',
    badgeStroke: 'rgba(255, 255, 255, 0.34)',
    badgeText: '#FFFFFF',
    watermarkColor: 'rgba(255, 255, 255, 0.095)',
    borderStroke: 'rgba(255, 255, 255, 0.35)',
    innerSheen: 'rgba(255, 255, 255, 0.22)',
    qrFg: '#E84D2B',
    barcodeColor: '#FFFFFF',
  },
  dark: {
    bgStops: ['#1C1F26', '#121317', '#090A0D'],
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    dotColor: '#F59E0B',
    badgeFill: 'rgba(255, 255, 255, 0.10)',
    badgeStroke: 'rgba(245, 158, 11, 0.38)',
    badgeText: '#FCD34D',
    watermarkColor: 'rgba(255, 255, 255, 0.055)',
    borderStroke: 'rgba(255, 255, 255, 0.22)',
    innerSheen: 'rgba(255, 255, 255, 0.10)',
    qrFg: '#121317',
    barcodeColor: '#FFFFFF',
  },
};

const BARCODE_SPEC = [
  [0, 2.5], [4.5, 1.2], [8, 3], [13, 1.2], [16, 2], [20, 4],
  [26.5, 1.2], [30, 3.2], [35.5, 1.5], [39, 2.5], [43.5, 3.5],
  [49, 1.2], [52, 2.2], [56, 3], [61, 1.2], [64.5, 2], [68, 2]
];

/**
 * Vẽ đường cong bo tròn đều tuyệt đối cả 4 góc bằng cung tròn chuẩn hình học (arcTo)
 */
function traceRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Tự động co cỡ chữ mượt để văn bản luôn hiển thị đầy đủ 100%, không bị cắt hay "..."
 */
function fitFontSize(ctx, text, maxWidth, startPx, minPx, weightAndFamily) {
  let size = startPx;
  while (size > minPx) {
    ctx.font = `${weightAndFamily.replace('{SIZE}', String(size))}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  ctx.font = `${weightAndFamily.replace('{SIZE}', String(minPx))}`;
  return minPx;
}

/**
 * Vẽ chữ có giãn cách chữ (letter-spacing) chính xác trên mọi trình duyệt
 */
function drawTrackedTextRight(ctx, text, rightX, y, trackingPx) {
  const chars = Array.from(String(text || ''));
  let cursorX = rightX;
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    const w = ctx.measureText(ch).width;
    cursorX -= w;
    ctx.fillText(ch, cursorX, y);
    if (i > 0) cursorX -= trackingPx;
  }
  return rightX - cursorX;
}

/**
 * Vẽ biểu tượng Vector Globe sắc nét ở độ phân giải 4K
 */
function drawVectorGlobe(ctx, cx, cy, radius, strokeColor, lineWidth) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Vòng tròn ngoài
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Đường xích đạo ngang
  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.stroke();

  // Vĩ tuyến phụ trên & dưới
  const latOffset = radius * 0.48;
  const latHalfChord = Math.sqrt(radius * radius - latOffset * latOffset);
  ctx.beginPath();
  ctx.moveTo(cx - latHalfChord, cy - latOffset);
  ctx.lineTo(cx + latHalfChord, cy - latOffset);
  ctx.moveTo(cx - latHalfChord, cy + latOffset);
  ctx.lineTo(cx + latHalfChord, cy + latOffset);
  ctx.stroke();

  // Kinh tuyến elip dọc ở tâm
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * 0.46, radius, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Vẽ QR Matrix căn khít biên pixel nguyên (integer-pixel-snapped) — sắc nét tuyệt đối khi zoom 400%
 */
function drawCrispQr4K(ctx, qrText, boxX, boxY, boxSize, fgColor) {
  const matrix = generateQrMatrix(qrText);
  const n = matrix.length;
  const quietZone = 2;
  const totalModules = n + quietZone * 2;
  const cell = boxSize / totalModules;

  ctx.fillStyle = fgColor;
  for (let r = 0; r < n; r++) {
    const y0 = Math.round(boxY + (r + quietZone) * cell);
    const y1 = Math.round(boxY + (r + quietZone + 1) * cell);
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        const x0 = Math.round(boxX + (c + quietZone) * cell);
        const x1 = Math.round(boxX + (c + quietZone + 1) * cell);
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      }
    }
  }
}

/**
 * Đảm bảo Google Fonts (Plus Jakarta Sans & JetBrains Mono) đã nạp trước khi vẽ Canvas 4K
 */
async function ensureCardFontsLoaded() {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('italic 800 120px "Plus Jakarta Sans"'),
        document.fonts.load('800 240px "Plus Jakarta Sans"'),
        document.fonts.load('700 80px "Plus Jakarta Sans"'),
        document.fonts.load('800 200px "JetBrains Mono"'),
        document.fonts.load('700 80px "JetBrains Mono"'),
        document.fonts.load('500 80px "JetBrains Mono"'),
      ]),
      new Promise((resolve) => setTimeout(resolve, 1400)),
    ]);
  } catch {
    // Fallback an toàn sang system fonts nếu mạng ngoại tuyến
  }
}

/**
 * Kết xuất trực tiếp Thẻ Thành Viên / Voucher lên Canvas Vector 4K UHD (3840 × 2430 px)
 * - Bo tròn đều tuyệt đối cả 4 góc (R = 200px tại 4K), nền ngoài 4 góc trong suốt 100%
 * - Không bao giờ bị lệch lề mx-auto hay lem bóng đổ
 */
function renderCardTo4KCanvas(meta, targetWidth = 3840) {
  const S = targetWidth / 3840;
  const W = Math.round(3840 * S);
  const H = Math.round(2430 * S); // Chuẩn tỷ lệ 1.58 : 1 của thẻ ID / Visa Infinite
  const R = Math.round(204 * S);  // Bán kính bo tròn đều cả 4 góc
  const P = Math.round(210 * S);  // Padding lề chuẩn đối xứng

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ kết xuất đồ họa 2D Canvas.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 0. Xóa sạch toàn bộ vùng ngoài 4 góc bo tròn (Alpha = 0 hoàn toàn trong suốt)
  ctx.clearRect(0, 0, W, H);

  const theme = CARD_4K_THEMES[meta.theme] || CARD_4K_THEMES.ivory;
  const sansStack = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif';
  const monoStack = '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace';

  // 1. Cắt khung bo tròn đều 4 góc chính xác tuyệt đối
  ctx.save();
  traceRoundedRect(ctx, 0, 0, W, H, R);
  ctx.clip();

  // 2. Nền thẻ Gradient cao cấp
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, theme.bgStops[0]);
  bgGrad.addColorStop(0.52, theme.bgStops[1]);
  bgGrad.addColorStop(1, theme.bgStops[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Ánh sáng ambient mịn góc trên trái tăng chiều sâu vật liệu thẻ
  const ambient = ctx.createRadialGradient(W * 0.18, H * 0.12, 10 * S, W * 0.18, H * 0.12, W * 0.65);
  ambient.addColorStop(0, theme.innerSheen);
  ambient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, W, H);

  // 3. Chữ ký chìm khổng lồ "HH." nghiêng -2 độ ở hậu cảnh phải
  ctx.save();
  ctx.translate(W - Math.round(700 * S), Math.round(H * 0.54));
  ctx.rotate((-2 * Math.PI) / 180);
  ctx.font = `italic 800 ${Math.round(1240 * S)}px ${sansStack}`;
  ctx.fillStyle = theme.watermarkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HH.', 0, 0);
  ctx.restore();

  // 4. Hàng trên: Brand Mark "HH" + Chấm tròn đặc trưng bên trái & ID Metadata bên phải
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 800 ${Math.round(216 * S)}px ${sansStack}`;
  ctx.fillStyle = theme.textPrimary;
  const brandY = Math.round(365 * S);
  ctx.fillText('HH', P, brandY);
  const hhWidth = ctx.measureText('HH').width;

  // Chấm màu thương hiệu cạnh chữ HH
  const dotRadius = Math.round(37 * S);
  ctx.beginPath();
  ctx.arc(P + hhWidth + Math.round(44 * S), brandY - Math.round(34 * S), dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = theme.dotColor;
  ctx.fill();

  // Góc trên phải: <ID_LABEL>  #<CLEAN_ID>
  const displayHashId = `#${meta.cleanId}`;
  const metaY = Math.round(315 * S);
  ctx.font = `700 ${Math.round(84 * S)}px ${monoStack}`;
  ctx.fillStyle = theme.textPrimary;
  const hashUsedW = drawTrackedTextRight(ctx, displayHashId, W - P, metaY, Math.round(5 * S));

  ctx.font = `600 ${Math.round(80 * S)}px ${monoStack}`;
  ctx.fillStyle = theme.textMuted;
  drawTrackedTextRight(
    ctx,
    meta.idLabel.toUpperCase(),
    W - P - hashUsedW - Math.round(52 * S),
    metaY,
    Math.round(8 * S)
  );

  // 5. Trung tâm thẻ: TÊN KHÁCH HÀNG IN HOA cỡ lớn (Mã #REF giữ nguyên ở Header góc phải)
  const maxHeroWidth = W - P * 2;
  const heroTitle = String(meta.holderName || meta.cleanId).trim().toLocaleUpperCase('vi-VN');
  fitFontSize(
    ctx,
    heroTitle,
    maxHeroWidth,
    Math.round(272 * S),
    Math.round(124 * S),
    `800 {SIZE}px ${sansStack}`
  );
  ctx.fillStyle = theme.textPrimary;
  const heroY = Math.round(1065 * S);
  ctx.fillText(heroTitle, P, heroY);

  // Dòng "Human at <DISPLAY_BRANCH>"
  const branchY = Math.round(1245 * S);
  ctx.font = `500 ${Math.round(92 * S)}px ${monoStack}`;
  ctx.fillStyle = theme.textMuted;
  const humanAtPrefix = 'Human at ';
  ctx.fillText(humanAtPrefix, P, branchY);
  const prefixW = ctx.measureText(humanAtPrefix).width;

  fitFontSize(
    ctx,
    meta.branchName,
    maxHeroWidth - prefixW,
    Math.round(94 * S),
    Math.round(56 * S),
    `700 {SIZE}px ${monoStack}`
  );
  ctx.fillStyle = theme.textPrimary;
  ctx.fillText(meta.branchName, P + prefixW, branchY);

  // Dòng Pill Badge (<VOUCHER_NAME>) + Mức Discount (<DISCOUNT>)
  const pillTop = Math.round(1355 * S);
  const pillH = Math.round(146 * S);
  const pillPadX = Math.round(64 * S);
  ctx.font = `700 ${Math.round(74 * S)}px ${sansStack}`;
  const voucherTextW = ctx.measureText(meta.voucherName).width;
  const pillW = Math.min(Math.round(1600 * S), voucherTextW + pillPadX * 2);

  traceRoundedRect(ctx, P, pillTop, pillW, pillH, Math.round(50 * S));
  ctx.fillStyle = theme.badgeFill;
  ctx.fill();
  ctx.lineWidth = Math.max(2, Math.round(4 * S));
  ctx.strokeStyle = theme.badgeStroke;
  ctx.stroke();

  ctx.fillStyle = theme.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.voucherName, P + pillPadX, pillTop + pillH / 2 + Math.round(3 * S));

  // Discount text ngay bên phải Pill (hoặc xuống dòng gọn gàng nếu pill quá dài)
  ctx.textBaseline = 'alphabetic';
  const discStartX = P + pillW + Math.round(54 * S);
  const availDiscW = W - P - discStartX;
  if (availDiscW >= Math.round(900 * S)) {
    fitFontSize(
      ctx,
      meta.discount,
      availDiscW,
      Math.round(82 * S),
      Math.round(48 * S),
      `700 {SIZE}px ${monoStack}`
    );
    ctx.fillStyle = theme.textPrimary;
    ctx.fillText(meta.discount, discStartX, pillTop + Math.round(100 * S));
  } else {
    fitFontSize(
      ctx,
      meta.discount,
      maxHeroWidth,
      Math.round(78 * S),
      Math.round(48 * S),
      `700 {SIZE}px ${monoStack}`
    );
    ctx.fillStyle = theme.textPrimary;
    ctx.fillText(meta.discount, P, pillTop + pillH + Math.round(96 * S));
  }

  // 6. Hàng dưới cùng: Mã QR / Barcode góc phải & Icon Globe + Full URL góc trái
  let rightCodeLeftEdge = W - P;

  if (meta.codeType === 'barcode') {
    const bcW = Math.round(560 * S);
    const bcH = Math.round(256 * S);
    const bcX = W - P - bcW;
    const bcY = H - P - bcH;
    rightCodeLeftEdge = bcX;

    ctx.fillStyle = theme.barcodeColor;
    const scaleX = bcW / 70;
    for (const [bx, bw] of BARCODE_SPEC) {
      ctx.fillRect(
        Math.round(bcX + bx * scaleX),
        bcY,
        Math.max(2, Math.round(bw * scaleX)),
        bcH
      );
    }
  } else {
    const qrCardSize = Math.round(520 * S);
    const qrCardX = W - P - qrCardSize;
    const qrCardY = H - P - qrCardSize;
    const qrCardRadius = Math.round(84 * S);
    rightCodeLeftEdge = qrCardX;

    // Đổ bóng mềm cho khung QR trắng
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = Math.round(32 * S);
    ctx.shadowOffsetY = Math.round(10 * S);
    traceRoundedRect(ctx, qrCardX, qrCardY, qrCardSize, qrCardSize, qrCardRadius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Viền mảnh sắc nét quanh khung QR
    traceRoundedRect(ctx, qrCardX, qrCardY, qrCardSize, qrCardSize, qrCardRadius);
    ctx.lineWidth = Math.max(2, Math.round(3.5 * S));
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
    ctx.stroke();

    const qrInnerPad = Math.round(34 * S);
    drawCrispQr4K(
      ctx,
      meta.qrValue,
      qrCardX + qrInnerPad,
      qrCardY + qrInnerPad,
      qrCardSize - qrInnerPad * 2,
      theme.qrFg
    );
  }

  // Góc dưới trái: Vector Globe + Toàn bộ URL (không bao giờ cắt "...")
  const globeRadius = Math.round(52 * S);
  const bottomBaseY = H - P - Math.round(54 * S);
  const globeCx = P + globeRadius;
  const globeCy = bottomBaseY - Math.round(26 * S);

  drawVectorGlobe(ctx, globeCx, globeCy, globeRadius, theme.textPrimary, Math.max(2, Math.round(7.5 * S)));

  const urlStartX = P + globeRadius * 2 + Math.round(42 * S);
  const maxUrlWidth = rightCodeLeftEdge - urlStartX - Math.round(72 * S);
  fitFontSize(
    ctx,
    meta.displayUrl,
    maxUrlWidth,
    Math.round(80 * S),
    Math.round(44 * S),
    `500 {SIZE}px ${monoStack}`
  );
  ctx.fillStyle = theme.textSecondary;
  ctx.fillText(meta.displayUrl, urlStartX, bottomBaseY);

  // 7. Đường viền hoàn thiện bo tròn đều cả 4 góc ngay sát mép thẻ
  const borderInset = Math.round(4 * S);
  traceRoundedRect(
    ctx,
    borderInset,
    borderInset,
    W - borderInset * 2,
    H - borderInset * 2,
    R - borderInset
  );
  ctx.lineWidth = Math.max(2, Math.round(8 * S));
  ctx.strokeStyle = theme.borderStroke;
  ctx.stroke();

  ctx.restore();
  return canvas;
}

function extractCardMetadataFromNode(node) {
  const ds = node?.dataset || {};
  const cleanId = String(ds.partnerId || 'REF-N5JY').trim().toUpperCase();
  const holderName = String(ds.holderName || cleanId).trim().toLocaleUpperCase('vi-VN');
  const displayUrl = ds.url || `onetouch-toanmygroup.cloud/dat-lich?ref=${cleanId}`;
  return {
    cleanId,
    holderName,
    idLabel: ds.idLabel || 'PARTNER ID',
    branchName: String(ds.branchName || 'NHA KHOA TOÀN MỸ').toUpperCase(),
    voucherName: String(ds.voucherName || 'VOUCHER KHÁM 0Đ').toUpperCase(),
    discount: String(ds.discount || 'GIẢM 500.000Đ').toUpperCase(),
    displayUrl,
    qrValue: ds.qrValue || (displayUrl.startsWith('http') ? displayUrl : `https://${displayUrl}`),
    theme: ds.theme || 'ivory',
    codeType: ds.codeType || 'qr',
  };
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể đóng gói dữ liệu PNG từ Canvas 4K.'));
      },
      'image/png',
      1.0
    );
  });
}

/**
 * Kết xuất Thẻ Thành Viên / Voucher sang PNG 4K UHD (3840 × 2430 px) bo đều 4 góc:
 * - Chất lượng Vector 4K siêu nét (9.3 Megapixels)
 * - Bo tròn đối xứng hoàn hảo cả 4 góc với vùng ngoài trong suốt (không bị cắt góc hay lem bóng)
 * - Tương thích 100% Desktop, iPhone Safari, Android, Zalo & Messenger WebView
 */
export async function captureVoucherPng(node, fileName = 'Voucher_ToanMyGroup_4K.png') {
  if (!node) {
    throw new Error('Không tìm thấy khung thẻ Voucher để xuất ảnh.');
  }

  await ensureCardFontsLoaded();
  const meta = extractCardMetadataFromNode(node);
  const { isMobile } = getMobileEnv();

  // Ưu tiên chuẩn 4K UHD (3840×2430); trên WebView di động RAM thấp tự động fallback 2.5K QHD (2560×1620) nếu cần
  let canvas;
  try {
    canvas = renderCardTo4KCanvas(meta, isMobile ? 3200 : 3840);
  } catch {
    canvas = renderCardTo4KCanvas(meta, 2560);
  }

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob = await canvasToPngBlob(canvas);

  let file = null;
  try {
    file = new File([blob], fileName, { type: 'image/png' });
  } catch {
    // Một số WebView cũ không hỗ trợ File constructor
  }

  return { dataUrl, blob, file, fileName, width: canvas.width, height: canvas.height };
}

export function canNativeShareFile(file) {
  if (!file || typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Modal lưu ảnh Voucher 4K chuyên dụng cho Điện thoại (iPhone / Android / Zalo / Messenger WebView)
 */
export function MobileVoucherSaveModal({ exportData, onClose, onSaved }) {
  useEffect(() => {
    if (!exportData) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [exportData, onClose]);

  if (!exportData) return null;

  const supportsFileShare = canNativeShareFile(exportData.file);

  const handleNativeShareOrSave = async () => {
    if (supportsFileShare) {
      try {
        await navigator.share({
          files: [exportData.file],
          title: 'Thẻ Thành Viên / Voucher 4K Toàn Mỹ Group',
          text: 'Thẻ Thành Viên & Voucher ưu đãi Toàn Mỹ Group',
        });
        if (onSaved) onSaved('Đã mở menu Lưu / Chia sẻ ảnh 4K trên điện thoại!');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    triggerBlobDownload(exportData.blob, exportData.fileName);
    if (onSaved) onSaved(`Đã tải ${exportData.fileName} về máy!`);
  };

  const handleDirectDownload = () => {
    triggerBlobDownload(exportData.blob, exportData.fileName);
    if (onSaved) onSaved(`Đã tải tệp ${exportData.fileName}!`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lưu ảnh Voucher 4K về điện thoại"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-auto"
    >
      <div onClick={onClose} className="absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#0B111E] p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">Ảnh Thẻ / Voucher 4K đã sẵn sàng!</h3>
              <p className="text-[11px] text-slate-400">
                Ultra-HD ({exportData.width || 3840}×{exportData.height || 2430}) · Bo tròn đều 4 góc
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex w-8 h-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-2xl border border-white/15 bg-black/50 p-3 flex flex-col items-center">
          <img
            src={exportData.dataUrl}
            alt="Thẻ Thành Viên / Voucher 4K Toàn Mỹ Group"
            className="w-full h-auto object-contain max-h-[48vh] pointer-events-auto select-auto drop-shadow-2xl"
            style={{ WebkitTouchCallout: 'default', WebkitUserSelect: 'auto' }}
          />
          <p className="mt-2.5 text-[11.5px] text-amber-200/95 text-center leading-snug flex items-center justify-center gap-1.5 px-2">
            <Smartphone className="w-3.5 h-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              Mẹo nhanh: Bạn cũng có thể <strong>nhấn giữ vào ảnh trên 1 giây</strong> rồi chọn{' '}
              <strong>&ldquo;Lưu vào Ảnh&rdquo;</strong>.
            </span>
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {supportsFileShare && (
            <button
              type="button"
              onClick={handleNativeShareOrSave}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF5722] to-[#F4511E] hover:brightness-110 px-5 py-3 text-sm font-bold text-white shadow-lg transition-all"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lưu vào Ảnh / Gửi Zalo, Messenger</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDirectDownload}
            className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              supportsFileShare
                ? 'border border-white/15 bg-white/10 hover:bg-white/15 text-white'
                : 'bg-white hover:bg-slate-200 text-slate-950 shadow-lg'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tải tệp ảnh PNG 4K xuống máy</span>
          </button>
        </div>
      </div>
    </div>
  );
}
