import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Crown, LocateFixed, MapPin, Save, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { Toast, type ToastMessage } from '../components/Toast';
import { api } from '../lib/api';
import type { LoyaltySettings } from '../types/api';

const WEEK_DAYS: Array<{ value: number; label: string }> = [
  { value: 6, label: 'السبت' },
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الإثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
];

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => api.getSettings(),
  });

  const [form, setForm] = useState<LoyaltySettings>({
    paid_washes_required: 4,
    free_washes_granted: 1,
    vip_washes_threshold: 10,
    vip_tier_label: 'VIP Gold',
    vip_perk_description: 'أولوية خدمة + تعطير داخلي مجاني',

    inactivity_days: 21,
    inactivity_message_template:
      'إزيك يا {customer_name}، عربيتك ({car_model}) محتاجة تاخد دش علشان تفوق!',
    inactivity_stage2_enabled: true,
    inactivity_stage2_days: 35,
    inactivity_stage2_message_template:
      'وحشتنا يا {customer_name}! بقالك أكتر من {days_absent} يوم مازرتناش — ارجع النهاردة بعربيتك ({car_model}) وخد معطر هدية مع الغسلة!',
    inactivity_cooldown_days: 14,

    active_promo_title: '',
    active_promo_description: '',
    is_promo_active: false,

    off_peak_enabled: false,
    off_peak_title: 'عرض الأوقات الهادئة',
    off_peak_days: [0, 1, 2, 3],
    off_peak_start_time: '09:00',
    off_peak_end_time: '13:00',
    off_peak_bonus_type: 'extra_stamp',
    off_peak_bonus_value: 1,

    geofence_enabled: true,
    carwash_latitude: null,
    carwash_longitude: null,
    geofence_radius_meters: 100,
    geofence_cooldown_days: 7,
    geofence_message_ar:
      'قريب من المغسلة! عربيتك تستاهل غسلة سريعة النهاردة — باقي لك {washes_remaining} غسلات على المجانية.',
    geofence_message_en: 'Close by! Your car deserves a wash',
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm({
        ...settingsQuery.data,
        vip_perk_description: settingsQuery.data.vip_perk_description ?? '',
        inactivity_stage2_message_template:
          settingsQuery.data.inactivity_stage2_message_template ?? '',
        active_promo_title: settingsQuery.data.active_promo_title ?? '',
        active_promo_description: settingsQuery.data.active_promo_description ?? '',
        off_peak_title: settingsQuery.data.off_peak_title ?? 'عرض الأوقات الهادئة',
        off_peak_days: settingsQuery.data.off_peak_days ?? [0, 1, 2, 3],
      });
    }
  }, [settingsQuery.data]);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => setToast((c) => (c?.id === id ? null : c)), 4500);
  };

  const handleUseCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      notify('error', 'المتصفح لا يدعم تحديد الموقع الجغرافي.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        setForm((prev) => ({
          ...prev,
          carwash_latitude: Number(pos.coords.latitude.toFixed(7)),
          carwash_longitude: Number(pos.coords.longitude.toFixed(7)),
        }));
        notify('success', 'تم التقاط إحداثيات موقع المغسلة بنجاح.');
      },
      (err) => {
        setDetectingGps(false);
        notify('error', `تعذّر تحديد الموقع: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleOffPeakDay = (day: number) => {
    setForm((prev) => {
      const exists = prev.off_peak_days.includes(day);
      return {
        ...prev,
        off_peak_days: exists
          ? prev.off_peak_days.filter((d) => d !== day)
          : [...prev.off_peak_days, day],
      };
    });
  };

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateSettings({
        ...form,
        vip_perk_description: form.vip_perk_description?.trim() || null,
        inactivity_stage2_message_template:
          form.inactivity_stage2_message_template?.trim() || null,
        active_promo_title: form.active_promo_title?.trim() || null,
        active_promo_description: form.active_promo_description?.trim() || null,
        off_peak_title: form.off_peak_title?.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] });
      notify(
        'success',
        'تم حفظ القواعد والموقع الجغرافي ومزامنة بطاقات Apple & Google Wallet النشطة.'
      );
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  const walletStatus = settingsQuery.data?.wallet_configured;

  return (
    <AdminLayout>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-charcoal">
              قواعد الولاء، النطاق الجغرافي (100م)، والعروض
            </h1>
            <p className="mt-0.5 text-xs text-slateMuted">
              أي تعديل هنا يُطبق فوراً ويُحدّث بطاقات Apple Wallet وGoogle Wallet المحفوظة لدى العملاء.
            </p>
          </div>

          {walletStatus && (
            <div className="flex items-center gap-2 rounded-control border border-hairline bg-alabaster px-3 py-1.5 text-[11px]">
              <Wallet className="h-3.5 w-3.5 text-asphalt" />
              <span>
                Apple Wallet:{' '}
                <strong className={walletStatus.apple ? 'text-sage' : 'text-amberBrush'}>
                  {walletStatus.apple ? 'مفعّل' : 'بانتظار الشهادة'}
                </strong>
              </span>
              <span className="text-hairline">|</span>
              <span>
                Google Wallet:{' '}
                <strong className={walletStatus.google ? 'text-sage' : 'text-amberBrush'}>
                  {walletStatus.google ? 'مفعّل' : 'بانتظار المفتاح'}
                </strong>
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Geofence Proximity Notification (~100m around Car Wash) */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-asphalt" />
                <h2 className="text-sm font-bold text-charcoal">
                  إشعارات الاقتراب الجغرافي من المغسلة (Geofence ~100m)
                </h2>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
                <input
                  type="checkbox"
                  checked={form.geofence_enabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, geofence_enabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-asphalt"
                />
                <span>تفعيل إشعارات الاقتراب</span>
              </label>
            </div>

            <p className="text-xs leading-relaxed text-slateMuted">
              يُدمج موقع المغسلة مباشرة داخل بطاقات <strong>Apple Wallet</strong> و
              <strong>Google Wallet</strong> و<strong>تطبيق الويب PWA</strong> لإظهار تنبيه تلقائي على
              شاشة القفل عندما يقترب العميل لمسافة 100 متر من المغسلة.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  خط العرض (Latitude)
                </label>
                <input
                  type="number"
                  step="any"
                  dir="ltr"
                  placeholder="30.044420"
                  value={form.carwash_latitude ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      carwash_latitude: e.target.value === '' ? null : Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  خط الطول (Longitude)
                </label>
                <input
                  type="number"
                  step="any"
                  dir="ltr"
                  placeholder="31.235712"
                  value={form.carwash_longitude ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      carwash_longitude: e.target.value === '' ? null : Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={detectingGps}
                  onClick={handleUseCurrentLocation}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{detectingGps ? 'جاري التحديد...' : 'استخدام موقعي الحالي'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  نطاق الاقتراب بالمتر (50م – 500م، الافتراضي 100م)
                </label>
                <input
                  type="number"
                  min={30}
                  max={2000}
                  value={form.geofence_radius_meters}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      geofence_radius_meters: Math.max(30, Number(e.target.value) || 100),
                    }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  فترة التهدئة لمنع الإزعاج (بالأيام)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={form.geofence_cooldown_days}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      geofence_cooldown_days: Math.max(1, Number(e.target.value) || 7),
                    }))
                  }
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-slateMuted">
                  مثال: 7 أو 14 يوماً بين كل إشعار اقتراب لنفس العميل.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  نص إشعار الاقتراب (بالعربية)
                </label>
                <textarea
                  rows={2}
                  value={form.geofence_message_ar}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, geofence_message_ar: e.target.value }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  نص إشعار الاقتراب (English)
                </label>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={form.geofence_message_en}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, geofence_message_en: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
            </div>
            <p className="text-[11px] text-slateMuted">
              المتغيرات المتاحة: <code className="text-asphalt">{'{customer_name}'}</code> ،{' '}
              <code className="text-asphalt">{'{car_model}'}</code> ،{' '}
              <code className="text-asphalt">{'{washes_remaining}'}</code>
            </p>
          </section>

          {/* 2. Loyalty Stamps & VIP Tier Rules */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex items-center gap-2 border-b border-hairline pb-2.5">
              <Crown className="h-4 w-4 text-amberBrush" />
              <h2 className="text-sm font-bold text-charcoal">
                نظام الطوابع، الغسلة المجانية، وفئة VIP
              </h2>
            </div>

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

            <div className="grid grid-cols-1 gap-4 border-t border-hairline pt-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  عدد الغسلات للترقية إلى VIP
                </label>
                <input
                  type="number"
                  min={3}
                  max={500}
                  value={form.vip_washes_threshold}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      vip_washes_threshold: Math.max(3, Number(e.target.value) || 10),
                    }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  لقب شارة VIP
                </label>
                <input
                  value={form.vip_tier_label}
                  onChange={(e) => setForm((prev) => ({ ...prev, vip_tier_label: e.target.value }))}
                  placeholder="VIP Gold"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  ميزة أعضاء VIP (تظهر على البطاقة)
                </label>
                <input
                  value={form.vip_perk_description ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, vip_perk_description: e.target.value }))
                  }
                  placeholder="أولوية خدمة + تعطير داخلي مجاني"
                  className="input-field"
                />
              </div>
            </div>
          </section>

          {/* 3. Multi-Stage Configurable Inactivity Alerts (Stage 1 + Stage 2) */}
          <section className="surface-card space-y-4 p-5">
            <h2 className="border-b border-hairline pb-2.5 text-sm font-bold text-charcoal">
              تنبيهات الغياب متعددة المراحل (Multi-Stage Inactivity)
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  المرحلة الأولى: تذكير ودي بعد غياب (أيام)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={form.inactivity_days}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      inactivity_days: Math.max(1, Number(e.target.value) || 21),
                    }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  فترة التهدئة بين رسائل الغياب (أيام)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={form.inactivity_cooldown_days}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      inactivity_cooldown_days: Math.max(1, Number(e.target.value) || 14),
                    }))
                  }
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal">
                قالب رسالة المرحلة الأولى (تذكير ودي)
              </label>
              <textarea
                rows={2}
                required
                value={form.inactivity_message_template}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, inactivity_message_template: e.target.value }))
                }
                className="input-field"
              />
            </div>

            <div className="space-y-3 rounded-control border border-hairline bg-stoneBg/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-charcoal">
                  المرحلة الثانية: عرض أقوى لاستعادة العملاء طويلي الغياب (مثال: يوم 35)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
                  <input
                    type="checkbox"
                    checked={form.inactivity_stage2_enabled}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        inactivity_stage2_enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-asphalt"
                  />
                  <span>تفعيل المرحلة الثانية</span>
                </label>
              </div>

              <div className="max-w-xs">
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  عدد أيام الغياب للمرحلة الثانية
                </label>
                <input
                  type="number"
                  min={form.inactivity_days + 1}
                  max={730}
                  value={form.inactivity_stage2_days}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      inactivity_stage2_days: Math.max(
                        prev.inactivity_days + 1,
                        Number(e.target.value) || 35
                      ),
                    }))
                  }
                  className="input-field bg-alabaster"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  قالب رسالة المرحلة الثانية (عرض تشجيعي)
                </label>
                <textarea
                  rows={2}
                  value={form.inactivity_stage2_message_template ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      inactivity_stage2_message_template: e.target.value,
                    }))
                  }
                  className="input-field bg-alabaster"
                />
              </div>
            </div>

            <p className="text-[11px] text-slateMuted">
              المتغيرات المتاحة: <code className="text-asphalt">{'{customer_name}'}</code> ،{' '}
              <code className="text-asphalt">{'{car_model}'}</code> ،{' '}
              <code className="text-asphalt">{'{days_absent}'}</code> ،{' '}
              <code className="text-asphalt">{'{washes_remaining}'}</code>
            </p>
          </section>

          {/* 4. Off-Peak Promos (Quiet Days & Hours) */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-sage" />
                <h2 className="text-sm font-bold text-charcoal">
                  عروض الأوقات الهادئة (Off-Peak Promos)
                </h2>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
                <input
                  type="checkbox"
                  checked={form.off_peak_enabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, off_peak_enabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-asphalt"
                />
                <span>تفعيل مكافآت الأوقات الهادئة</span>
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal">
                عنوان عرض الأوقات الهادئة
              </label>
              <input
                value={form.off_peak_title ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, off_peak_title: e.target.value }))}
                placeholder="مثال: طابع إضافي في الفترة الصباحية"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-charcoal">
                الأيام المشمولة بالعرض
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map((day) => {
                  const selected = form.off_peak_days.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleOffPeakDay(day.value)}
                      className={`rounded-control border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-asphalt bg-asphalt text-alabaster'
                          : 'border-hairline bg-stoneBg/60 text-charcoal hover:bg-stoneBg'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">من الساعة</label>
                <input
                  type="time"
                  dir="ltr"
                  value={form.off_peak_start_time}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, off_peak_start_time: e.target.value }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">إلى الساعة</label>
                <input
                  type="time"
                  dir="ltr"
                  value={form.off_peak_end_time}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, off_peak_end_time: e.target.value }))
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  نوع المكافأة
                </label>
                <select
                  value={form.off_peak_bonus_type}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      off_peak_bonus_type: e.target.value as 'extra_stamp' | 'discount_percent',
                    }))
                  }
                  className="input-field"
                >
                  <option value="extra_stamp">طوابع إضافية</option>
                  <option value="discount_percent">نسبة خصم %</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  {form.off_peak_bonus_type === 'extra_stamp' ? 'عدد الطوابع الإضافية' : 'نسبة الخصم %'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={form.off_peak_bonus_type === 'extra_stamp' ? 5 : 100}
                  value={form.off_peak_bonus_value}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      off_peak_bonus_value: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="input-field"
                />
              </div>
            </div>
          </section>

          {/* 5. Custom Promo Banner Card */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-2.5">
              <h2 className="text-sm font-bold text-charcoal">
                بانر العرض الترويجي العام (بطاقة الويب + المحفظة)
              </h2>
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
              <span>{updateMutation.isPending ? 'جاري الحفظ والمزامنة...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </form>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AdminLayout>
  );
}
