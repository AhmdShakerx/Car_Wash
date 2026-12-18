import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { useRef, useState } from 'react';
import type { Vehicle } from '../types/api';

interface QrCardModalProps {
  vehicle: Vehicle;
  onClose: () => void;
}

export function QrCardModal({ vehicle, onClose }: QrCardModalProps) {
  const [copied, setCopied] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const svgWrapRef = useRef<HTMLDivElement>(null);

  const publicAppUrl = (
    import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin
  )
    .trim()
    .replace(/\/+$/, '');
  const cardUrl = `${publicAppUrl}/c/${vehicle.qr_token}`;
  const isLocalhostUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(cardUrl);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(cardUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPng = () => {
    const qrCanvas = canvasWrapRef.current?.querySelector('canvas');
    if (!qrCanvas) return;

    const width = 440;
    const height = 560;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // Editorial printable card layout
    ctx.fillStyle = '#FCFBF9';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#DDD8CE';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, width - 24, height - 24);

    // Header band
    ctx.fillStyle = '#1F4E5F';
    ctx.fillRect(12, 12, width - 24, 72);

    ctx.fillStyle = '#FCFBF9';
    ctx.font = 'bold 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('بطاقة الولاء الرقمية', width / 2, 56);

    // QR Code centered
    ctx.drawImage(qrCanvas, (width - 240) / 2, 114, 240, 240);

    // Owner & Car details
    ctx.fillStyle = '#181A1B';
    ctx.font = 'bold 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(vehicle.owner_name, width / 2, 405);

    ctx.fillStyle = '#5C6266';
    ctx.font = '18px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(vehicle.car_model, width / 2, 438);

    if (vehicle.plate_number) {
      ctx.fillStyle = '#1F4E5F';
      ctx.font = 'bold 16px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(vehicle.plate_number, width / 2, 468);
    }

    ctx.fillStyle = '#5C6266';
    ctx.font = '14px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('امسح الكود لمتابعة طوابع الغسيل وتفعيل الإشعارات', width / 2, 515);

    const link = document.createElement('a');
    link.download = `qr-card-${vehicle.id}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const handleDownloadSvg = () => {
    const svgEl = svgWrapRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `qr-code-${vehicle.id}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4">
      <div className="surface-card w-full max-w-md p-5">
        <div className="flex items-start justify-between border-b border-hairline pb-3">
          <div>
            <h3 className="text-base font-bold text-charcoal">بطاقة QR للعميل</h3>
            <p className="mt-0.5 text-xs text-slateMuted">
              {vehicle.owner_name} — {vehicle.car_model}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-control p-1 text-slateMuted hover:bg-stoneBg hover:text-charcoal"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-card border border-hairline bg-stoneBg/60 p-5">
          <div ref={canvasWrapRef} className="rounded-control border border-hairline bg-alabaster p-3">
            <QRCodeCanvas value={cardUrl} size={200} bgColor="#FCFBF9" fgColor="#181A1B" level="M" />
          </div>
          <div ref={svgWrapRef} className="hidden">
            <QRCodeSVG value={cardUrl} size={240} bgColor="#FCFBF9" fgColor="#181A1B" level="M" />
          </div>

          <div className="mt-3 text-center">
            <div className="text-sm font-bold text-charcoal">{vehicle.owner_name}</div>
            <div className="text-xs text-slateMuted">
              {vehicle.car_model}
              {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ''}
            </div>
          </div>

          <div className="mt-3 flex w-full items-center gap-2 rounded-control border border-hairline bg-alabaster px-2.5 py-1.5">
            <input
              readOnly
              dir="ltr"
              value={cardUrl}
              className="w-full bg-transparent text-xs text-slateMuted focus:outline-none"
            />
            <button onClick={handleCopy} className="btn-secondary px-2.5 py-1 text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-sage" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>

          {isLocalhostUrl && (
            <p className="mt-2.5 w-full rounded-control border border-amberBrush/35 bg-amberBrush-soft px-2.5 py-1.5 text-[11px] leading-relaxed text-amberBrush">
              تنبيه: الرابط الحالي يشير إلى <code dir="ltr">localhost</code> ولن يعمل عند المسح من
              الهاتف. اضبط <code dir="ltr">VITE_PUBLIC_APP_URL</code> أو افتح النظام عبر رابط HTTPS
              عام.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <a
            href={cardUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>فتح البطاقة</span>
          </a>

          <div className="flex items-center gap-2">
            <button onClick={handleDownloadSvg} className="btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>SVG</span>
            </button>
            <button onClick={handleDownloadPng} className="btn-primary text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>تحميل بطاقة PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
