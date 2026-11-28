import React, { useRef, useState, useEffect } from 'react';
import {
  QrCode,
  Upload,
  ZoomIn,
  Trash2,
  RefreshCw,
  Loader2,
  AlertTriangle,
  X,
  CheckCircle2
} from 'lucide-react';
import { apiUploadPartnerIdCard } from '../../services/api';
import { isValidImageSource } from '../../utils/imageUpload';

export default function PartnerBankQrUploader({
  partnerId,
  qrUrl,
  onChangeQr,
  onUploadingChange,
  disabled = false
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);

  const fileInputRef = useRef(null);
  const hasValidQr = isValidImageSource(qrUrl);

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  useEffect(() => {
    if (!zoomOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setZoomOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  async function processFile(file) {
    if (!file || disabled) return;
    setUploadError('');
    setIsUploading(true);

    try {
      const res = await apiUploadPartnerIdCard(partnerId, 'bank_qr', file);
      if (!res.ok) {
        setUploadError(res.error || 'Không thể tải ảnh QR ngân hàng lên.');
        return;
      }
      onChangeQr?.(res.url);
    } catch (err) {
      setUploadError(err?.message || 'Lỗi xử lý tệp ảnh QR ngân hàng.');
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileInputChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      processFile(file);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  function handleClear() {
    if (disabled || isUploading) return;
    setUploadError('');
    onChangeQr?.(null);
  }

  return (
    <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="font-semibold text-slate-700 text-xs">Ảnh mã QR Ngân hàng (VietQR)</span>
        </div>
        {hasValidQr ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 ring-1 ring-inset ring-emerald-600/20 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3" />
            <span>Đã có mã QR</span>
          </span>
        ) : (
          <span className="text-[10px] text-slate-500">Chưa tải ảnh QR</span>
        )}
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-600" />
          <span>{uploadError}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        disabled={disabled || isUploading}
        onChange={handleFileInputChange}
        className="hidden"
      />

      {hasValidQr ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-lg bg-white border border-slate-200">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="relative w-28 h-28 rounded-lg border border-slate-200 bg-white p-1.5 flex items-center justify-center shrink-0 overflow-hidden hover:border-sky-400 transition-colors cursor-zoom-in"
            title="Bấm để phóng to mã QR"
          >
            <img
              src={qrUrl}
              alt="Mã QR Ngân hàng"
              className="w-full h-full object-contain"
            />
            {isUploading && (
              <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            )}
          </button>

          <div className="space-y-2 min-w-0 flex-1">
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Mã QR chuyển khoản được hiển thị trực tiếp tại bảng Quyết toán giúp Admin/Kế toán quét thanh toán nhanh và chính xác.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5 text-slate-500" />
                <span>Phóng to QR</span>
              </button>
              {!disabled && (
                <>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Thay ảnh QR</span>
                  </button>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-rose-500/10 hover:bg-rose-500/15 text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && !isUploading && fileInputRef.current?.click()}
          onKeyDown={e => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled && !isUploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={e => {
            e.preventDefault();
            if (!disabled && !isDragging) setIsDragging(true);
          }}
          onDragLeave={e => {
            e.preventDefault();
            if (isDragging) setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={`rounded-lg border border-slate-300 p-3.5 flex items-center gap-3 transition-colors ${
            disabled
              ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
              : isDragging
                ? 'border-sky-500 bg-sky-50 text-sky-800 cursor-copy'
                : 'bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-600 cursor-pointer'
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-600 border border-sky-200/80 flex items-center justify-center shrink-0">
            {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800">
              {isUploading ? 'Đang xử lý & tải ảnh QR...' : 'Tải lên hoặc kéo thả ảnh QR Ngân hàng'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Hỗ trợ ảnh chụp mã VietQR từ ứng dụng ngân hàng (JPG, PNG, WEBP)
            </div>
          </div>
        </div>
      )}

      {/* Lightbox phóng to mã QR */}
      {zoomOpen && hasValidQr && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-sm w-full bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                <QrCode className="w-4 h-4 text-sky-600" />
                <span>Mã QR Ngân Hàng Đối Tác</span>
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                title="Đóng (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 bg-slate-50 flex items-center justify-center">
              <img
                src={qrUrl}
                alt="Mã QR Ngân hàng phóng to"
                className="max-w-full max-h-[65vh] object-contain rounded-lg bg-white p-2 border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
