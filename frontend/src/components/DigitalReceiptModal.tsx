import { CheckCircle2, Crown, Gift, Printer, Receipt, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';
import type { WashReceipt } from '../types/api';

interface DigitalReceiptModalProps {
  receipt: WashReceipt;
  onClose: () => void;
}

function formatDateTimeAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DigitalReceiptModal({ receipt, onClose }: DigitalReceiptModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-backdrop-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-sheet-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="print-receipt-sheet animate-sheet-up w-full max-w-md overflow-hidden rounded-t-[24px] border border-hairlineStrong bg-carbon shadow-cardLux sm:rounded-panel"
      >
        {/* Mobile Slide-Up Grab Handle */}
        <div className="no-print flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* Luxury Ticket Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-gradient-to-l from-petrol-deep/80 via-graphite to-carbon px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-control border border-champagne/30 bg-champagne-soft text-champagne-light">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h3 id="receipt-sheet-title" className="text-sm font-bold text-ivory">
                إيصال الخدمة الرقمي
              </h3>
              <p className="mt-0.5 font-mono text-[11px] text-silver num-tabular" dir="ltr">
                #{receipt.receipt_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="no-print flex h-8 w-8 items-center justify-center rounded-control border border-hairline bg-obsidian/50 text-silver transition-colors hover:border-hairlineStrong hover:text-ivory"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Receipt Content */}
        <div className="max-h-[80vh] overflow-y-auto p-5 space-y-4 text-xs">
          {/* Status Pill */}
          <div
            className={`flex items-center gap-2.5 rounded-control border px-3.5 py-2.5 ${
              receipt.is_free
                ? 'border-champagne-border bg-champagne-soft text-champagne-light'
                : 'border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux'
            }`}
          >
            {receipt.is_free ? (
              <Gift className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="font-semibold">
              {receipt.is_free
                ? 'تم استبدال مكافأة الغسلة المجانية بنجاح'
                : 'تم توثيق الغسلة وتحديث رصيد بطاقة الولاء'}
            </span>
          </div>

          {/* Line Items */}
          <div className="divide-y divide-hairline rounded-card border border-hairline bg-obsidian/55 px-4">
            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">اسم العميل</span>
              <span className="flex items-center gap-1.5 font-semibold text-ivory">
                <span>{receipt.owner_name}</span>
                {receipt.is_vip && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                    <Crown className="h-3 w-3" />
                    {receipt.vip_tier_label || 'VIP'}
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">المركبة</span>
              <span className="font-medium text-ivory">
                {receipt.car_model}
                {receipt.plate_number && (
                  <span className="mr-1.5 rounded border border-hairline bg-graphite px-1.5 py-0.5 font-mono text-[11px] text-silver num-tabular">
                    {receipt.plate_number}
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">نوع الخدمة</span>
              <span className="font-bold text-petrol-accent">
                {receipt.wash_type_label}
                {receipt.is_free ? ' · مكافأة مجانية' : ''}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">التاريخ والتوقيت</span>
              <span className="font-medium text-ivory num-tabular">
                {formatDateTimeAr(receipt.created_at)}
              </span>
            </div>

            {!receipt.is_free && (
              <div className="flex items-center justify-between gap-2 py-3">
                <span className="text-silver">الطوابع المضافة</span>
                <span className="font-semibold text-emeraldLux num-tabular">
                  +{receipt.stamps_awarded} طابع
                  {receipt.is_off_peak_bonus ? ' (شامل مكافأة الأوقات الهادئة)' : ''}
                </span>
              </div>
            )}

            {receipt.discount_percent > 0 && !receipt.is_free && (
              <div className="flex items-center justify-between gap-2 py-3">
                <span className="text-silver">خصم الأوقات الهادئة</span>
                <span className="font-bold text-champagne-light num-tabular">
                  {receipt.discount_percent}%
                </span>
              </div>
            )}

            {receipt.notes && (
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="shrink-0 text-silver">ملاحظات الخدمة</span>
                <span className="text-left text-ivory/90">{receipt.notes}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">رصيد الدورة الحالية</span>
              <span className="font-bold text-ivory num-tabular">
                {receipt.current_stamps} / {receipt.paid_washes_required} طوابع
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-silver">حالة المكافأة القادمة</span>
              {receipt.free_washes_available > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-champagne-light num-tabular">
                  <Gift className="h-3.5 w-3.5" />
                  <span>غسلة مجانية جاهزة ({receipt.free_washes_available})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-petrol-accent num-tabular">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>متبقي {receipt.remaining_for_free} غسلات</span>
                </span>
              )}
            </div>
          </div>

          {/* Perforated Ticket Divider */}
          <div className="no-print border-t border-dashed border-hairlineStrong pt-3.5 pb-1">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary flex-1 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة / حفظ PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="btn-primary flex-1 text-xs"
              >
                <span>إغلاق الإيصال</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
