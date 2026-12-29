import React, { useEffect } from 'react';
import { toPng } from 'html-to-image';
import { Download, Share2, X, CheckCircle2, Smartphone } from 'lucide-react';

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

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1]);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Kích hoạt tải xuống bằng Blob URL gắn trực tiếp vào DOM (tránh lỗi chặn data: URL dài trên Android/Firefox)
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
 * Kết xuất thẻ Thành viên / Voucher sang PNG an toàn trên mọi trình duyệt di động & máy tính:
 * - Tắt cacheBust để không làm hỏng URL Google Fonts (tránh HTTP 400 / CORS trên iOS Safari)
 * - Phẳng hóa hiệu ứng xoay 3D tạm thời khi chụp để không bị cắt góc trên WebKit <foreignObject>
 * - Tự động fallback sang skipFonts: true nếu WebView (Zalo/Facebook) chặn đọc CSSStyleSheet
 */
export async function captureVoucherPng(node, fileName = 'Voucher_ToanMyGroup.png') {
  if (!node) {
    throw new Error('Không tìm thấy khung thẻ Voucher để xuất ảnh.');
  }

  const { isMobile, isIOS } = getMobileEnv();

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);
  }

  const prevTransform = node.style.transform;
  const prevTransformStyle = node.style.transformStyle;
  const prevTransition = node.style.transition;

  node.style.transition = 'none';
  node.style.transform = 'none';
  node.style.transformStyle = 'flat';

  const baseOptions = {
    cacheBust: false,
    pixelRatio: isMobile ? 2.2 : 3,
    quality: 1,
  };

  let dataUrl = '';
  try {
    if (isIOS) {
      try {
        await toPng(node, { ...baseOptions, pixelRatio: 1 });
      } catch {
        // Bỏ qua bước warm-up nếu lỗi font
      }
    }

    try {
      dataUrl = await toPng(node, baseOptions);
    } catch (firstErr) {
      console.warn('Retrying Voucher capture with skipFonts fallback:', firstErr);
      dataUrl = await toPng(node, {
        ...baseOptions,
        skipFonts: true,
      });
    }
  } finally {
    node.style.transform = prevTransform;
    node.style.transformStyle = prevTransformStyle;
    node.style.transition = prevTransition;
  }

  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    throw new Error('Không thể tạo dữ liệu ảnh PNG trên thiết bị này.');
  }

  const blob = dataUrlToBlob(dataUrl);
  let file = null;
  try {
    file = new File([blob], fileName, { type: 'image/png' });
  } catch {
    // Một số WebView đời cũ không hỗ trợ File constructor
  }

  return { dataUrl, blob, file, fileName };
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
 * Modal lưu ảnh Voucher chuyên dụng cho Điện thoại (iPhone / Android / Zalo / Messenger WebView)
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
          title: 'Thẻ Thành Viên / Voucher Toàn Mỹ Group',
          text: 'Thẻ Thành Viên & Voucher ưu đãi Toàn Mỹ Group',
        });
        if (onSaved) onSaved('Đã mở menu Lưu / Chia sẻ ảnh trên điện thoại!');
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
      aria-label="Lưu ảnh Voucher về điện thoại"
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
              <h3 className="text-sm font-bold text-white">Ảnh Thẻ / Voucher đã sẵn sàng!</h3>
              <p className="text-[11px] text-slate-400">Độ nét cao · Lưu trực tiếp vào điện thoại</p>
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

        <div className="rounded-2xl border border-white/15 bg-black/50 p-2.5 flex flex-col items-center">
          <img
            src={exportData.dataUrl}
            alt="Thẻ Thành Viên / Voucher Toàn Mỹ Group"
            className="w-full h-auto rounded-xl object-contain max-h-[48vh] pointer-events-auto select-auto"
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
            <span>Tải tệp ảnh PNG xuống máy</span>
          </button>
        </div>
      </div>
    </div>
  );
}
