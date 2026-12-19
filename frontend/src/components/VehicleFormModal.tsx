import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import type { Vehicle } from '../types/api';

interface VehicleFormModalProps {
  initial?: Vehicle | null;
  prefillOwner?: { owner_name: string; owner_phone: string } | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: {
    owner_name: string;
    owner_phone: string;
    car_model: string;
    plate_number?: string;
    notes?: string;
  }) => void;
}

export function VehicleFormModal({
  initial,
  prefillOwner,
  isSubmitting,
  onClose,
  onSubmit,
}: VehicleFormModalProps) {
  const [ownerName, setOwnerName] = useState(
    initial?.owner_name ?? prefillOwner?.owner_name ?? ''
  );
  const [ownerPhone, setOwnerPhone] = useState(
    initial?.owner_phone ?? prefillOwner?.owner_phone ?? ''
  );
  const [carModel, setCarModel] = useState(initial?.car_model ?? '');
  const [plateNumber, setPlateNumber] = useState(initial?.plate_number ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      owner_name: ownerName.trim(),
      owner_phone: ownerPhone.trim(),
      car_model: carModel.trim(),
      plate_number: plateNumber.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-backdrop-fade"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[24px] border border-hairlineStrong bg-carbon p-5 shadow-cardLux sm:rounded-panel"
      >
        <div className="mb-1 flex justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        <div className="flex items-start justify-between border-b border-hairline pb-3.5">
          <div>
            <h3 className="text-base font-bold text-ivory">
              {initial
                ? 'تعديل بيانات المركبة'
                : prefillOwner
                ? `إضافة مركبة جديدة لـ ${prefillOwner.owner_name}`
                : 'تسجيل مركبة وعضوية جديدة'}
            </h3>
            {prefillOwner && !initial && (
              <p className="mt-0.5 text-[11px] text-emeraldLux">
                سيتم ربط المركبة تلقائياً برقم هاتف العميل مع بطاقة وطوابع مستقلة.
              </p>
            )}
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">اسم العميل *</label>
            <input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="مثال: محمود عبد الرحمن"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">رقم الهاتف *</label>
            <input
              required
              dir="ltr"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="01012345678"
              className="input-field text-right font-mono num-tabular"
            />
            <p className="mt-1 text-[11px] text-pewter">
              استخدم نفس رقم الهاتف لربط عدة سيارات تحت حساب العميل الواحد.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">
              موديل السيارة ولونها *
            </label>
            <input
              required
              value={carModel}
              onChange={(e) => setCarModel(e.target.value)}
              placeholder="مثال: مرسيدس C200 - أسود"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">
              رقم اللوحة (اختياري)
            </label>
            <input
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="مثال: س م ر 4821"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">
              ملاحظات العناية (اختياري)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تفضيلات العميل أو ملاحظات خاصة بالسيارة"
              className="input-field"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3.5">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : initial ? (
                <span>حفظ التعديلات</span>
              ) : (
                <span>إضافة وإصدار بطاقة QR</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
