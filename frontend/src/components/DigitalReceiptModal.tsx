import { CheckCircle2, Crown, Gift, Printer, Receipt, Sparkles, X } from 'lucide-react';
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4">
      <div className="surface-card w-full max-w-sm overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-asphalt px-5 py-4 text-alabaster">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-bold">إيصال الغسيل الرقمي</h3>
              <p className="text-[11px] text-alabaster/75" dir="ltr">
                #{receipt.receipt_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1 text-alabaster/80 hover:bg-alabaster/15 hover:text-alabaster"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="space-y-4 p-5 text-xs">
          <div className="flex items-center gap-2 rounded-control border border-sage/30 bg-sage-soft px-3 py-2 text-sage">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="font-semibold">
              {receipt.is_free ? 'تم استبدال غسلة مجانية بنجاح' : 'تم تسجيل الغسلة وتحديث المحفظة'}
            </span>
          </div>

          <div className="divide-y divide-hairline rounded-control border border-hairline bg-stoneBg/60 px-3.5">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">العميل</span>
              <span className="flex items-center gap-1.5 font-semibold text-charcoal">
                {receipt.owner_name}
                {receipt.is_vip && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amberBrush-soft px-1.5 py-0.5 text-[10px] font-bold text-amberBrush">
                    <Crown className="h-3 w-3" />
                    {receipt.vip_tier_label || 'VIP'}
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">السيارة</span>
              <span className="font-medium text-charcoal">
                {receipt.car_model}
                {receipt.plate_number ? ` · ${receipt.plate_number}` : ''}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">نوع الغسيل</span>
              <span className="font-bold text-asphalt">
                {receipt.wash_type_label}
                {receipt.is_free ? ' (مجانية 🎁)' : ''}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">التاريخ والوقت</span>
              <span className="font-medium text-charcoal">
                {formatDateTimeAr(receipt.created_at)}
              </span>
            </div>

            {!receipt.is_free && (
              <div className="flex items-center justify-between py-2.5">
                <span className="text-slateMuted">الطوابع المضافة</span>
                <span className="font-semibold text-sage">
                  +{receipt.stamps_awarded} طابع
                  {receipt.is_off_peak_bonus ? ' (شامل مكافأة الأوقات الهادئة)' : ''}
                </span>
              </div>
            )}

            {receipt.discount_percent > 0 && !receipt.is_free && (
              <div className="flex items-center justify-between py-2.5">
                <span className="text-slateMuted">خصم الأوقات الهادئة</span>
                <span className="font-bold text-amberBrush">{receipt.discount_percent}%</span>
              </div>
            )}

            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">الرصيد الحالي</span>
              <span className="font-bold text-charcoal">
                {receipt.current_stamps} / {receipt.paid_washes_required} طوابع
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-slateMuted">المتبقي للغسلة المجانية</span>
              {receipt.free_washes_available > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-amberBrush">
                  <Gift className="h-3.5 w-3.5" />
                  غسلة مجانية جاهزة ({receipt.free_washes_available})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-asphalt">
                  <Sparkles className="h-3.5 w-3.5" />
                  {receipt.remaining_for_free} غسلات
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary flex-1 py-2 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة / PDF</span>
            </button>
            <button type="button" onClick={onClose} className="btn-primary flex-1 py-2 text-xs">
              تم
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
