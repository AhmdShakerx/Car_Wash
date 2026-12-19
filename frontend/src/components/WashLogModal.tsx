import { AlertTriangle, Droplets, Gift, Loader2, X } from 'lucide-react';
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
            <h3 className="text-base font-bold text-ivory">تسجيل خدمة غسيل</h3>
            <p className="mt-0.5 text-xs text-silver">
              {vehicle.owner_name} — {vehicle.car_model}
              {vehicle.plate_number ? ` (${vehicle.plate_number})` : ''}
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

        <div className="mt-4 space-y-4">
          {/* Pre-warn badge if vehicle already washed today */}
          {(vehicle.washed_today || duplicateWarning) && (
            <div className="rounded-card border border-crimsonLux-border bg-crimsonLux-soft p-3.5 text-xs text-crimsonLux">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-bold">تنبيه منع التكرار لنفس اليوم</div>
                  <p className="mt-0.5 leading-relaxed text-ivory/85">
                    {duplicateWarning ||
                      'تم تسجيل غسلة لهذه السيارة اليوم بالفعل. تأكد قبل إضافة غسلة ثانية لنفس اليوم.'}
                  </p>
                </div>
              </div>
              {duplicateWarning && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onLogWash(washType, notes, true)}
                  className="btn-danger mt-3 w-full text-xs"
                >
                  <span>تأكيد التسجيل رغم التكرار</span>
                </button>
              )}
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-semibold text-ivory">نوع الخدمة</label>
            <div className="grid grid-cols-2 gap-2">
              {WASH_TYPES.map((type) => {
                const selected = washType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWashType(type)}
                    className={`min-h-[42px] rounded-control border px-3 py-2 text-xs font-semibold transition-all duration-150 ease-snappy ${
                      selected
                        ? 'border-champagne/45 bg-gradient-to-b from-petrol-hover to-petrol text-ivory shadow-specular'
                        : 'border-hairline bg-obsidian/65 text-silver hover:border-hairlineStrong hover:text-ivory'
                    }`}
                  >
                    {WASH_TYPE_LABELS[type]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">
              ملاحظات الإيصال (اختياري)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: تلميع مقصورة أو تعطير خاص"
              className="input-field"
            />
          </div>

          {vehicle.free_washes_available > 0 && (
            <div className="rounded-card border border-champagne-border bg-gradient-to-br from-champagne/20 via-champagne/10 to-obsidian p-3.5 text-xs shadow-champagneGlow">
              <div className="font-bold text-champagne-light num-tabular">
                يتوفر لهذه السيارة {vehicle.free_washes_available} غسلة مجانية جاهزة ★
              </div>
              <p className="mt-1 text-ivory/80">
                يمكنك استبدال المكافأة المجانية الآن وبدء دورة طوابع جديدة.
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onRedeemFree(washType, notes)}
                className="btn-champagne mt-3 w-full text-xs"
              >
                <Gift className="h-4 w-4" />
                <span>تأكيد استبدال الغسلة المجانية</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3.5">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onLogWash(washType, notes, false)}
              className="btn-primary"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري التسجيل...</span>
                </>
              ) : (
                <>
                  <Droplets className="h-4 w-4" />
                  <span>تسجيل غسلة مدفوعة</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
