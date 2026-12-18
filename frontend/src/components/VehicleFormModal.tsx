import { X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4">
      <div className="surface-card w-full max-w-md p-5">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <div>
            <h3 className="text-base font-bold text-charcoal">
              {initial
                ? 'تعديل بيانات السيارة'
                : prefillOwner
                ? `إضافة سيارة جديدة لـ ${prefillOwner.owner_name}`
                : 'إضافة سيارة وعميل جديد'}
            </h3>
            {prefillOwner && !initial && (
              <p className="mt-0.5 text-[11px] text-sage">
                سيتم ربط هذه السيارة تلقائياً برقم هاتف العميل مع سجل غسيل وطوابع مستقلة.
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-control p-1 text-slateMuted hover:bg-stoneBg hover:text-charcoal"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">اسم العميل *</label>
            <input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="مثال: محمود عبد الرحمن"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">رقم الهاتف *</label>
            <input
              required
              dir="ltr"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="01012345678"
              className="input-field text-right"
            />
            <p className="mt-1 text-[11px] text-slateMuted">
              استخدم نفس رقم الهاتف لربط أكثر من سيارة لنفس العميل.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">
              موديل السيارة ولونها *
            </label>
            <input
              required
              value={carModel}
              onChange={(e) => setCarModel(e.target.value)}
              placeholder="مثال: تويوتا كورولا 2022 - فضي"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">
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
            <label className="mb-1 block text-xs font-semibold text-charcoal">
              ملاحظات (اختياري)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تفضيلات العميل أو ملاحظات خاصة بالسيارة"
              className="input-field"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? 'جاري الحفظ...' : initial ? 'حفظ التعديلات' : 'إضافة وتوليد QR'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
