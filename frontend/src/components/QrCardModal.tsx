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
    try {
      await navigator.clipboard.writeText(cardUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadPng = () => {
    const qrCanvas = canvasWrapRef.current?.querySelector('canvas');
    if (!qrCanvas) return;

    const width = 460;
    const height = 590;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // Deep luxury obsidian background
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#141C24');
    bgGrad.addColorStop(0.5, '#0E1318');
    bgGrad.addColorStop(1, '#090C10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Champagne outer hairline frame
    ctx.strokeStyle = 'rgba(212, 175, 112, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    // Top Petrol-Teal header band
    const hdrGrad = ctx.createLinearGradient(14, 14, width - 14, 94);
    hdrGrad.addColorStop(0, '#184454');
    hdrGrad.addColorStop(1, '#102832');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(15, 15, width - 30, 78);

    ctx.fillStyle = '#EAD0A1';
    ctx.font = 'bold 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('بطاقة العضوية الرقمية', width / 2, 62);

    // Crisp high-contrast white QR frame for instant camera scanning
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect((width - 264) / 2, 118, 264, 264);
    ctx.strokeStyle = '#D4AF70';
    ctx.lineWidth = 2;
    ctx.strokeRect((width - 264) / 2, 118, 264, 264);

    ctx.drawImage(qrCanvas, (width - 236) / 2, 132, 236, 236);

    // Owner & Car details
    ctx.fillStyle = '#F4F3EF';
    ctx.font = 'bold 23px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(vehicle.owner_name, width / 2, 428);

    ctx.fillStyle = '#9CA6B2';
    ctx.font = '18px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(vehicle.car_model, width / 2, 462);

    if (vehicle.plate_number) {
      ctx.fillStyle = '#D4AF70';
      ctx.font = 'bold 17px "IBM Plex Sans Arabic", monospace';
      ctx.fillText(vehicle.plate_number, width / 2, 494);
    }

    ctx.fillStyle = '#68737F';
    ctx.font = '13px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('امسح الكود لمتابعة طوابع الغسيل والحفظ في محفظة الهاتف', width / 2, 542);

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-backdrop-fade"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-[24px] border border-hairlineStrong bg-carbon p-5 shadow-cardLux sm:rounded-panel"
      >
        <div className="mb-1 flex justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        <div className="flex items-start justify-between border-b border-hairline pb-3.5">
          <div>
            <h3 className="text-base font-bold text-ivory">بطاقة QR للعضوية الرقمية</h3>
            <p className="mt-0.5 text-xs text-silver">
              {vehicle.owner_name} — {vehicle.car_model}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1.5 text-silver hover:bg-graphite hover:text-ivory"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-card border border-hairline bg-obsidian/65 p-5">
          {/* High-contrast white frame ensures instant QR scan on all cameras */}
          <div
            ref={canvasWrapRef}
            className="rounded-card border-2 border-champagne/45 bg-white p-3.5 shadow-champagneGlow"
          >
            <QRCodeCanvas value={cardUrl} size={196} bgColor="#FFFFFF" fgColor="#0A0D10" level="M" />
          </div>
          <div ref={svgWrapRef} className="hidden">
            <QRCodeSVG value={cardUrl} size={240} bgColor="#FFFFFF" fgColor="#0A0D10" level="M" />
          </div>

          <div className="mt-3.5 text-center">
            <div className="text-sm font-bold text-ivory">{vehicle.owner_name}</div>
            <div className="mt-0.5 text-xs text-silver">
              {vehicle.car_model}
              {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ''}
            </div>
          </div>

          <div className="mt-3.5 flex w-full items-center gap-2 rounded-control border border-hairline bg-carbon px-3 py-1.5">
            <input
              readOnly
              dir="ltr"
              value={cardUrl}
              className="w-full bg-transparent font-mono text-[11px] text-silver focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="btn-secondary min-h-[32px] shrink-0 px-2.5 py-1 text-xs"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emeraldLux" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-champagne" />
              )}
              <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>

          {isLocalhostUrl && (
            <p className="mt-3 w-full rounded-control border border-champagne-border bg-champagne-soft px-3 py-2 text-[11px] leading-relaxed text-champagne-light">
              تنبيه: الرابط الحالي يشير إلى <code dir="ltr">localhost</code> ولن يعمل عند المسح من
              الهاتف. اضبط <code dir="ltr">VITE_PUBLIC_APP_URL</code> على رابط HTTPS العام.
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
            <ExternalLink className="h-3.5 w-3.5 text-petrol-accent" />
            <span>معاينة البطاقة</span>
          </a>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleDownloadSvg} className="btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>SVG</span>
            </button>
            <button type="button" onClick={handleDownloadPng} className="btn-champagne text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>تحميل بطاقة PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
