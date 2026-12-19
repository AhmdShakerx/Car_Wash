import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Clock,
  Crown,
  Loader2,
  LocateFixed,
  MapPin,
  Megaphone,
  Save,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { Skeleton } from '../components/Skeleton';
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
      notify('error', 'المتصفح الحالي لا يدعم تحديد الموقع الجغرافي.');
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
        notify('success', 'تم التقاط إحداثيات موقع المغسلة بدقة عالية.');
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
        'تم حفظ الإعدادات والموقع الجغرافي ومزامنة بطاقات المحفظة الرقمية بنجاح.'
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
      <div className="mx-auto max-w-3xl space-y-5 pb-10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-ivory">
              قواعد الولاء، النطاق الجغرافي (GPS)، والعروض الترويجية
            </h1>
            <p className="mt-0.5 text-xs text-silver">
              أي تعديل يُحفظ هنا يُطبّق فوراً ويُحدّث بطاقات Apple Wallet وGoogle Wallet لدى العملاء.
            </p>
          </div>

          {walletStatus && (
            <div className="flex flex-wrap items-center gap-2 rounded-full border border-hairline bg-carbon px-3.5 py-1.5 text-[11px] shadow-specular">
              <Wallet className="h-3.5 w-3.5 text-champagne" />
              <span className="text-silver">
                Apple:{' '}
                <strong className={walletStatus.apple ? 'text-emeraldLux' : 'text-champagne-light'}>
                  {walletStatus.apple ? 'مفعّل' : 'قيد الشهادة'}
                </strong>
              </span>
              <span className="text-white/15">|</span>
              <span className="text-silver">
                Google:{' '}
                <strong
                  className={walletStatus.google ? 'text-emeraldLux' : 'text-champagne-light'}
                >
                  {walletStatus.google ? 'مفعّل' : 'قيد المفتاح'}
                </strong>
              </span>
            </div>
          )}
        </div>

        {settingsQuery.isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="surface-card space-y-4 p-5">
                <Skeleton className="h-5 w-56" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 1. Geofence Proximity Notification (~100m around Car Wash) */}
            <section className="surface-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-control border border-petrol-accent/30 bg-petrol-soft text-petrol-accent">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-ivory">
                      النطاق الجغرافي الذكي للمغسلة (Geofence ~100m)
                    </h2>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-hairline bg-obsidian/70 px-3 py-1 text-xs font-semibold text-ivory">
                  <input
                    type="checkbox"
                    checked={form.geofence_enabled}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, geofence_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-champagne"
                  />
                  <span>تفعيل تنبيه الاقتراب</span>
                </label>
              </div>

              <p className="text-xs leading-relaxed text-silver">
                يُدمج موقع المغسلة مباشرة داخل بطاقات <strong className="text-ivory">Apple Wallet</strong>{' '}
                و<strong className="text-ivory">Google Wallet</strong> وتطبيق الويب لإظهار تذكير
                ذكي على شاشة القفل عند اقتراب العميل من المغسلة.
              </p>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field font-mono text-xs num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field font-mono text-xs num-tabular"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={detectingGps}
                    onClick={handleUseCurrentLocation}
                    className="btn-secondary w-full text-xs"
                  >
                    {detectingGps ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-champagne" />
                        <span>جاري الالتقاط...</span>
                      </>
                    ) : (
                      <>
                        <LocateFixed className="h-3.5 w-3.5 text-champagne" />
                        <span>التقاط موقعي الحالي</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    نطاق التفعيل بالمتر (50م – 500م)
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
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    فترة التهدئة بين الإشعارات (أيام)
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
                    className="input-field num-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    رسالة الاقتراب (بالعربية)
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
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    رسالة الاقتراب (English)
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
              <p className="text-[11px] text-pewter">
                المتغيرات المتاحة:{' '}
                <code className="font-mono text-champagne-light">{'{customer_name}'}</code> ،{' '}
                <code className="font-mono text-champagne-light">{'{car_model}'}</code> ،{' '}
                <code className="font-mono text-champagne-light">{'{washes_remaining}'}</code>
              </p>
            </section>

            {/* 2. Loyalty Stamps & VIP Tier Rules */}
            <section className="surface-card space-y-4 p-5">
              <div className="flex items-center gap-2.5 border-b border-hairline pb-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                  <Crown className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-ivory">
                  قواعد الطوابع، المكافأة المجانية، وعضوية VIP
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field num-tabular"
                  />
                  <p className="mt-1 text-[11px] text-pewter">
                    مثال: 4 غسلات مدفوعة تمنح الغسلة الخامسة مجاناً.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field num-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-hairline pt-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    إجمالي الزيارات لترقية VIP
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
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    لقب شارة VIP
                  </label>
                  <input
                    value={form.vip_tier_label}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, vip_tier_label: e.target.value }))
                    }
                    placeholder="VIP Gold"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    امتيازات أعضاء VIP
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

            {/* 3. Multi-Stage Inactivity Retention */}
            <section className="surface-card space-y-4 p-5">
              <div className="flex items-center gap-2.5 border-b border-hairline pb-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-control border border-crimsonLux-border bg-crimsonLux-soft text-crimsonLux">
                  <BellRing className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-ivory">
                  تنبيهات استعادة العملاء الغائبين (مرحلتان)
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    المرحلة الأولى: تذكير بعد غياب (أيام)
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
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field num-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ivory">
                  رسالة المرحلة الأولى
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

              <div className="space-y-3.5 rounded-card border border-hairline bg-obsidian/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ivory">
                    المرحلة الثانية: عرض خاص لاستعادة العملاء طويلي الغياب
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-hairline bg-carbon px-3 py-1 text-xs font-semibold text-ivory">
                    <input
                      type="checkbox"
                      checked={form.inactivity_stage2_enabled}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          inactivity_stage2_enabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-champagne"
                    />
                    <span>تفعيل المرحلة الثانية</span>
                  </label>
                </div>

                <div className="max-w-xs">
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    قالب رسالة المرحلة الثانية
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
                    className="input-field"
                  />
                </div>
              </div>

              <p className="text-[11px] text-pewter">
                المتغيرات المتاحة:{' '}
                <code className="font-mono text-champagne-light">{'{customer_name}'}</code> ،{' '}
                <code className="font-mono text-champagne-light">{'{car_model}'}</code> ،{' '}
                <code className="font-mono text-champagne-light">{'{days_absent}'}</code> ،{' '}
                <code className="font-mono text-champagne-light">{'{washes_remaining}'}</code>
              </p>
            </section>

            {/* 4. Off-Peak Promos (Quiet Days & Hours) */}
            <section className="surface-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-control border border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux">
                    <Clock className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-bold text-ivory">
                    مكافآت الأوقات الهادئة (Off-Peak)
                  </h2>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-hairline bg-obsidian/70 px-3 py-1 text-xs font-semibold text-ivory">
                  <input
                    type="checkbox"
                    checked={form.off_peak_enabled}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, off_peak_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-champagne"
                  />
                  <span>تفعيل العرض</span>
                </label>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ivory">
                  عنوان عرض الأوقات الهادئة
                </label>
                <input
                  value={form.off_peak_title ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, off_peak_title: e.target.value }))
                  }
                  placeholder="مثال: طابع إضافي في الفترة الصباحية"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-ivory">
                  الأيام المشمولة
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.map((day) => {
                    const selected = form.off_peak_days.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleOffPeakDay(day.value)}
                        className={`rounded-control border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                          selected
                            ? 'border-champagne/45 bg-graphite text-champagne-light shadow-specular'
                            : 'border-hairline bg-obsidian/60 text-silver hover:border-hairlineStrong hover:text-ivory'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">من الساعة</label>
                  <input
                    type="time"
                    dir="ltr"
                    value={form.off_peak_start_time}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, off_peak_start_time: e.target.value }))
                    }
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    إلى الساعة
                  </label>
                  <input
                    type="time"
                    dir="ltr"
                    value={form.off_peak_end_time}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, off_peak_end_time: e.target.value }))
                    }
                    className="input-field num-tabular"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                  <label className="mb-1.5 block text-xs font-semibold text-ivory">
                    {form.off_peak_bonus_type === 'extra_stamp'
                      ? 'الطوابع الإضافية'
                      : 'نسبة الخصم %'}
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
                    className="input-field num-tabular"
                  />
                </div>
              </div>
            </section>

            {/* 5. Custom Promo Banner Manager */}
            <section className="surface-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-bold text-ivory">
                    بانر العرض الترويجي المخصص (بطاقة العميل + المحفظة)
                  </h2>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-hairline bg-obsidian/70 px-3 py-1 text-xs font-semibold text-ivory">
                  <input
                    type="checkbox"
                    checked={form.is_promo_active}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, is_promo_active: e.target.checked }))
                    }
                    className="h-4 w-4 accent-champagne"
                  />
                  <span>إظهار العرض</span>
                </label>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ivory">
                  عنوان العرض الترويجي
                </label>
                <input
                  value={form.active_promo_title ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, active_promo_title: e.target.value }))
                  }
                  placeholder="مثال: خصم 50% على غسيل البخار والتلميع هذا الأسبوع"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ivory">
                  تفاصيل وشروط العرض (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={form.active_promo_description ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, active_promo_description: e.target.value }))
                  }
                  placeholder="مواعيد أو تفاصيل إضافية للعرض..."
                  className="input-field"
                />
              </div>
            </section>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="btn-champagne px-7 py-2.5 text-sm"
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري الحفظ والمزامنة...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>حفظ وتطبيق الإعدادات</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AdminLayout>
  );
}
