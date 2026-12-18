import { AlertTriangle, Droplets, Gift, X } from 'lucide-react';
import { useState } from 'react';
import { WASH_TYPE_LABELS, type Vehicle, type WashType } from '../types/api';

interface WashLogModalProps {
  vehicle: Vehicle;
  isSubmitting: boolean;
  duplicateWarning?: string | null;
  onClose: () => void;
  onLogWash: (washType: WashType, notes: string, forceDuplicate?: boolean) => void;
  onRedeemFree: (washType: WashType, notes: string) => void;
}

const WASH_TYPES: WashType[] = ['exterior', 'interior', 'full', 'steam'];

export function WashLogModal({
  vehicle,
  isSubmitting,
  duplicateWarning,
  onClose,
  onLogWash,
  onRedeemFree,
}: WashLogModalProps) {
  const [washType, setWashType] = useState<WashType>(vehicle.last_wash_type || 'full');
  const [notes, setNotes] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4">
      <div className="surface-card w-full max-w-md p-5">
        <div className="flex items-start justify-between border-b border-hairline pb-3">
          <div>
            <h3 className="text-base font-bold text-charcoal">تسجيل غسلة جديدة</h3>
            <p className="mt-0.5 text-xs text-slateMuted">
              {vehicle.owner_name} — {vehicle.car_model}
              {vehicle.plate_number ? ` (${vehicle.plate_number})` : ''}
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

        <div className="mt-4 space-y-4">
          {/* Pre-warn badge if vehicle already washed today */}
          {(vehicle.washed_today || duplicateWarning) && (
            <div className="rounded-control border border-terracotta/40 bg-terracotta-soft p-3 text-xs text-terracotta">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-bold">تنبيه منع التكرار لنفس اليوم</div>
                  <p className="mt-0.5 leading-relaxed text-charcoal/85">
                    {duplicateWarning ||
                      'تم تسجيل غسلة لهذه السيارة اليوم بالفعل. تأكد قبل تسجيل غسلة ثانية لنفس اليوم.'}
                  </p>
                </div>
              </div>
              {duplicateWarning && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onLogWash(washType, notes, true)}
                  className="btn-danger mt-2.5 w-full py-1.5 text-xs"
                >
                  <span>تأكيد التسجيل رغم التكرار (تجاوز التحذير)</span>
                </button>
              )}
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-semibold text-charcoal">نوع الغسيل</label>
            <div className="grid grid-cols-2 gap-2">
              {WASH_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setWashType(type)}
                  className={`rounded-control border px-3 py-2.5 text-sm font-medium transition-colors ${
                    washType === type
                      ? 'border-asphalt bg-asphalt text-alabaster'
                      : 'border-hairline bg-alabaster text-charcoal hover:bg-stoneBg'
                  }`}
                >
                  {WASH_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-charcoal">
              ملاحظات (اختياري)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: تلميع تابلوه أو تنظيف فرش"
              className="input-field"
            />
          </div>

          {vehicle.free_washes_available > 0 && (
            <div className="rounded-control border border-amberBrush/40 bg-amberBrush-soft p-3 text-xs text-amberBrush">
              <div className="font-semibold">
                هذه السيارة لديها {vehicle.free_washes_available} غسلة مجانية جاهزة!
              </div>
              <p className="mt-1 text-charcoal/80">
                يمكنك استبدال الغسلة المجانية الآن وتصفير طوابع الدورة الحالية.
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onRedeemFree(washType, notes)}
                className="btn-amber mt-2.5 w-full py-2 text-xs"
              >
                <Gift className="h-4 w-4" />
                <span>تأكيد استبدال الغسلة المجانية</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onLogWash(washType, notes, false)}
              className="btn-primary"
            >
              <Droplets className="h-4 w-4" />
              <span>{isSubmitting ? 'جاري التسجيل...' : 'تسجيل غسلة مدفوعة'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
