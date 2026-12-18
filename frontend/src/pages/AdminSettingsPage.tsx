import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { Toast, type ToastMessage } from '../components/Toast';
import { api } from '../lib/api';
import type { LoyaltySettings } from '../types/api';

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => api.getSettings(),
  });

  const [form, setForm] = useState<LoyaltySettings>({
    paid_washes_required: 4,
    free_washes_granted: 1,
    inactivity_days: 21,
    inactivity_message_template:
      'إزيك يا {customer_name}، عربيتك ({car_model}) محتاجة تاخد دش علشان تفوق!',
    active_promo_title: '',
    active_promo_description: '',
    is_promo_active: false,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm({
        ...settingsQuery.data,
        active_promo_title: settingsQuery.data.active_promo_title ?? '',
        active_promo_description: settingsQuery.data.active_promo_description ?? '',
      });
    }
  }, [settingsQuery.data]);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => setToast((c) => (c?.id === id ? null : c)), 4000);
  };

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateSettings({
        ...form,
        active_promo_title: form.active_promo_title?.trim() || null,
        active_promo_description: form.active_promo_description?.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      notify('success', 'تم حفظ قواعد الولاء والعروض بنجاح بدون تصفير طوابع العملاء.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  return (
    <AdminLayout>
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h1 className="text-lg font-bold text-charcoal">قواعد الولاء والعروض الترويجية</h1>
          <p className="mt-0.5 text-xs text-slateMuted">
            تغيير القواعد لا يؤثر على طوابع العملاء الحاليين — وإذا وصل عميل للحد الجديد تُفتح له
            الغسلة المجانية فوراً.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Loyalty Rule Card */}
          <section className="surface-card space-y-4 p-5">
            <h2 className="border-b border-hairline pb-2.5 text-sm font-bold text-charcoal">
              نظام الطوابع والغسلة المجانية
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  عدد الغسلات المدفوعة المطلوبة
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={form.paid_washes_required}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      paid_washes_required: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-slateMuted">
                  مثال: 4 يعني الغسلة الخامسة مجاناً.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  عدد الغسلات المجانية الممنوحة
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  required
                  value={form.free_washes_granted}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      free_washes_granted: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="input-field"
                />
              </div>
            </div>
          </section>

          {/* Inactivity Reminder Card */}
          <section className="surface-card space-y-4 p-5">
            <h2 className="border-b border-hairline pb-2.5 text-sm font-bold text-charcoal">
              التنبيه التلقائي للعملاء الغائبين
            </h2>

            <div className="max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-charcoal">
                عدد أيام الغياب قبل إرسال التذكير
              </label>
              <input
                type="number"
                min={3}
                max={365}
                required
                value={form.inactivity_days}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    inactivity_days: Math.max(3, Number(e.target.value) || 21),
                  }))
                }
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal">
                قالب رسالة التذكير التلقائية
              </label>
              <textarea
                rows={3}
                required
                value={form.inactivity_message_template}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, inactivity_message_template: e.target.value }))
                }
                className="input-field"
              />
              <p className="mt-1 text-[11px] text-slateMuted">
                المتغيرات المتاحة: <code className="text-asphalt">{'{customer_name}'}</code> و{' '}
                <code className="text-asphalt">{'{car_model}'}</code> — مع فترة تهدئة 14 يوماً لمنع
                الإزعاج.
              </p>
            </div>
          </section>

          {/* Custom Promo Banner Card */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-2.5">
              <h2 className="text-sm font-bold text-charcoal">بانر العرض الترويجي على بطاقة العميل</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
                <input
                  type="checkbox"
                  checked={form.is_promo_active}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_promo_active: e.target.checked }))
                  }
                  className="h-4 w-4 accent-asphalt"
                />
                <span>تفعيل العرض</span>
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal">عنوان العرض</label>
              <input
                value={form.active_promo_title ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, active_promo_title: e.target.value }))
                }
                placeholder="مثال: خصم 50% على غسيل البخار هذا الأسبوع"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal">
                تفاصيل العرض (اختياري)
              </label>
              <textarea
                rows={2}
                value={form.active_promo_description ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, active_promo_description: e.target.value }))
                }
                placeholder="شروط أو مواعيد العرض..."
                className="input-field"
              />
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="btn-primary px-6 py-2.5"
            >
              <Save className="h-4 w-4" />
              <span>{updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </form>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AdminLayout>
  );
}
