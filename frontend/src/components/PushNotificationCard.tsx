import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Compass,
  Copy,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Smartphone,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  detectPushEnvironment,
  getNotificationPermission,
  sendLocalTestNotification,
  type NotificationPermissionState,
  type PushEnvironment,
} from '../lib/push';

interface GeofenceInfo {
  enabled: boolean;
  radius_meters: number;
}

interface PushNotificationCardProps {
  carModel: string;
  hasActiveSubscription: boolean;
  pushStatus: 'idle' | 'loading' | 'subscribed' | 'error';
  pushError: string | null;
  appleWalletConfigured: boolean;
  geofence?: GeofenceInfo | null;
  geoStatus: 'idle' | 'watching' | 'in_range' | 'denied';
  onEnablePush: () => void;
  onEnableProximity: () => void;
}

async function copyCurrentUrl(): Promise<boolean> {
  const url = typeof window !== 'undefined' ? window.location.href : '';
  if (!url) return false;

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback for restricted in-app WebViews
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function PushNotificationCard({
  carModel,
  hasActiveSubscription,
  pushStatus,
  pushError,
  appleWalletConfigured,
  geofence,
  geoStatus,
  onEnablePush,
  onEnableProximity,
}: PushNotificationCardProps) {
  const [env, setEnv] = useState<PushEnvironment>(() => detectPushEnvironment());
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [copied, setCopied] = useState(false);
  const [testState, setTestState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [showManageHint, setShowManageHint] = useState(false);

  // Keep environment and permission in sync when user returns from Settings or standalone display-mode changes
  useEffect(() => {
    const syncState = () => {
      setEnv(detectPushEnvironment());
      setPermission(getNotificationPermission());
    };

    syncState();
    window.addEventListener('focus', syncState);
    document.addEventListener('visibilitychange', syncState);
    return () => {
      window.removeEventListener('focus', syncState);
      document.removeEventListener('visibilitychange', syncState);
    };
  }, [pushStatus]);

  const isLoading = pushStatus === 'loading';
  const isSubscribed =
    pushStatus === 'subscribed' || (hasActiveSubscription && permission === 'granted');
  const isDenied = !isSubscribed && permission === 'denied';
  const isIosGuide = !isSubscribed && (env === 'ios_in_app' || env === 'ios_safari');
  const isUnsupportedNonIos = !isSubscribed && env === 'unsupported';

  const handleCopy = async () => {
    const ok = await copyCurrentUrl();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleSendTest = async () => {
    setTestState('sending');
    const ok = await sendLocalTestNotification(carModel);
    if (ok) {
      setTestState('sent');
      setTimeout(() => setTestState('idle'), 2600);
    } else {
      setTestState('idle');
      setShowManageHint(true);
    }
  };

  const handleRecheckPermission = () => {
    const nextPerm = getNotificationPermission();
    setPermission(nextPerm);
    setEnv(detectPushEnvironment());
    if (nextPerm === 'default' || nextPerm === 'granted') {
      onEnablePush();
    }
  };

  return (
    <section
      aria-label="إشعارات جاهزية السيارة"
      className="surface-card overflow-hidden transition-all duration-200 ease-snappy"
    >
      {/* State Content */}
      <div className="p-4">
        {isSubscribed ? (
          /* STATE 3: SUBSCRIBED / ACTIVE */
          <div className="animate-state-swap space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux">
                  <BellRing className="h-4 w-4" />
                  <span className="absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-full bg-emeraldLux ring-2 ring-carbon" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2.5 py-0.5 text-[11px] font-bold text-emeraldLux">
                      الإشعارات مفعّلة ✓
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-silver">
                    هيوصلك تنبيه فوري أول ما عربيتك تجهز للاستلام أو عند توفر عرض حصري جديد.
                  </p>
                </div>
              </div>
            </div>

            {/* Subtle Optional Actions: Test Notification & Status Sync */}
            <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
              <button
                type="button"
                disabled={testState === 'sending'}
                onClick={handleSendTest}
                className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-control border border-hairline bg-obsidian/65 px-3 py-1.5 text-[11px] font-semibold text-ivory transition-all duration-150 ease-snappy hover:border-emeraldLux-border hover:bg-emeraldLux-soft/40 active:scale-[0.985] disabled:opacity-60"
              >
                {testState === 'sending' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emeraldLux" />
                ) : testState === 'sent' ? (
                  <Check className="h-3.5 w-3.5 text-emeraldLux" />
                ) : (
                  <Send className="h-3.5 w-3.5 text-emeraldLux" />
                )}
                <span>{testState === 'sent' ? 'تم إرسال إشعار تجريبي ✓' : 'إشعار تجريبي'}</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={onEnablePush}
                className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-control border border-hairline bg-obsidian/45 px-3 py-1.5 text-[11px] font-medium text-silver transition-all duration-150 ease-snappy hover:border-hairlineStrong hover:text-ivory active:scale-[0.985] disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                <span>تحديث الربط</span>
              </button>
            </div>

            {showManageHint && (
              <p className="text-[11px] leading-relaxed text-pewter">
                تأكد من عدم تفعيل وضع «عدم الإزعاج» على هاتفك لظهور الإشعارات الفورية.
              </p>
            )}
          </div>
        ) : isIosGuide ? (
          /* STATE: iOS NOT IN STANDALONE PWA MODE (In-App Browser or Safari) */
          <div className="animate-state-swap space-y-3.5">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                  <Bell className="h-4 w-4 animate-bell-subtle" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-bold text-ivory">تفعيل الإشعارات على آيفون</h2>
                    <span className="rounded-full border border-champagne/30 bg-champagne-soft px-2 py-0.5 text-[10px] font-semibold text-champagne-light">
                      {env === 'ios_in_app' ? 'مفتوح داخل تطبيق' : 'Safari'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-silver">
                    اعرف أول ما عربيتك تجهز + عروض حصرية في 3 خطوات سريعة:
                  </p>
                </div>
              </div>
            </div>

            {/* Polished 3-Step Arabic Mini-Guide */}
            <ol className="space-y-2.5 rounded-card border border-white/[0.07] bg-obsidian/70 p-3.5 text-xs">
              {/* Step 1: Open in Safari + Quick Copy Link Button */}
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-champagne-border bg-champagne-soft text-[10px] font-bold text-champagne-light num-tabular">
                  1
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="leading-relaxed text-silver">
                    افتح الصفحة في متصفح{' '}
                    <strong className="font-bold text-ivory">Safari</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-control border px-3 py-1 text-[11px] font-semibold transition-all duration-150 ease-snappy active:scale-[0.985] ${
                      copied
                        ? 'border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux'
                        : 'border-champagne/35 bg-graphite/90 text-champagne-light hover:border-champagne hover:bg-slateSurface'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>تم النسخ ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </>
                    )}
                  </button>
                </div>
              </li>

              {/* Step 2: Tap Share -> Add to Home Screen */}
              <li className="flex items-start gap-2.5 border-t border-white/[0.05] pt-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-champagne-border bg-champagne-soft text-[10px] font-bold text-champagne-light num-tabular">
                  2
                </span>
                <div className="leading-relaxed text-silver">
                  اضغط زر المشاركة <span aria-hidden="true">⬆️</span> ثم اختر{' '}
                  <strong className="font-semibold text-ivory" dir="ltr">
                    Add to Home Screen
                  </strong>{' '}
                  <span className="text-ivory/90">(إضافة للشاشة الرئيسية)</span> وتأكد أن خيار{' '}
                  <strong className="font-semibold text-champagne-light" dir="ltr">
                    Open as Web App
                  </strong>{' '}
                  مفعّل ثم اضغط <strong className="text-ivory">Add</strong>.
                </div>
              </li>

              {/* Step 3: Open from Home Screen & Enable */}
              <li className="flex items-start gap-2.5 border-t border-white/[0.05] pt-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emeraldLux-border bg-emeraldLux-soft text-[10px] font-bold text-emeraldLux num-tabular">
                  3
                </span>
                <div className="leading-relaxed text-silver">
                  أغلق Safari وافتح الكارت من <strong className="text-ivory">الأيقونة الجديدة على الشاشة الرئيسية</strong>، ثم اضغط{' '}
                  <strong className="font-bold text-ivory">فعّل الإشعارات الآن</strong> لتظهر لك رسالة{' '}
                  <strong className="text-emeraldLux" dir="ltr">
                    Allow
                  </strong>
                  .
                </div>
              </li>
            </ol>

            {/* Unobtrusive Apple Wallet Fallback Note */}
            {!appleWalletConfigured && (
              <p className="px-0.5 text-[11px] leading-relaxed text-pewter">
                ملاحظة: يتم حالياً تجهيز بطاقة Apple Wallet، وحتى تفعيلها تمنحك إضافة الكارت
                للشاشة الرئيسية نفس سرعة الوصول والإشعارات الفورية.
              </p>
            )}
          </div>
        ) : isDenied ? (
          /* STATE 4: BLOCKED / DENIED */
          <div className="animate-state-swap space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-crimsonLux-border bg-crimsonLux-soft text-crimsonLux">
                <BellOff className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ivory">الإشعارات محظورة على هذا الجهاز</h2>
                <p className="mt-1 text-xs leading-relaxed text-silver">
                  {env === 'ios_pwa'
                    ? 'لإعادة تفعيلها: افتح الإعدادات (Settings) ⬅ الإشعارات (Notifications) ⬅ بطاقة الغسيل ⬅ فعّل السماح بالإشعارات.'
                    : 'لإعادة تفعيلها: اضغط على أيقونة القفل أو الإعدادات بجانب رابط الموقع بالأعلى ⬅ الأذونات ⬅ الإشعارات ⬅ سماح (Allow).'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRecheckPermission}
              className="btn-secondary w-full text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5 text-champagne" />
              <span>أعدت تفعيلها — تحقق الآن</span>
            </button>
          </div>
        ) : isUnsupportedNonIos ? (
          /* FALLBACK: NON-iOS IN-APP WEBVIEW WITHOUT NOTIFICATION API */
          <div className="animate-state-swap space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                <Compass className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ivory">افتح البطاقة في المتصفح لتفعيل الإشعارات</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-silver">
                  انسخ الرابط وافتحه في متصفح <strong className="text-ivory">Chrome</strong> لتصلك
                  تنبيهات جاهزية سيارتك والعروض الحصرية.
                </p>
              </div>
            </div>

            <button type="button" onClick={handleCopy} className="btn-secondary w-full text-xs">
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emeraldLux" />
                  <span className="text-emeraldLux">تم النسخ ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-champagne" />
                  <span>نسخ الرابط</span>
                </>
              )}
            </button>
          </div>
        ) : (
          /* STATE 1 & 2: DEFAULT / READY TO ENABLE + LOADING */
          <div className="animate-state-swap space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-petrol-accent/30 bg-gradient-to-br from-petrol-hover/40 to-obsidian text-champagne-light shadow-specular">
                <Bell className={`h-4 w-4 ${isLoading ? '' : 'animate-bell-subtle'}`} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-ivory">تنبيهات جاهزية السيارة</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-silver">
                  اعرف أول ما عربيتك تجهز + عروض حصرية
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={onEnablePush}
              className="btn-primary w-full text-xs"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-champagne-light" />
                  <span>جاري تفعيل الإشعارات...</span>
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4 text-champagne-light" />
                  <span>فعّل الإشعارات الآن</span>
                </>
              )}
            </button>

            {pushError && (
              <div className="rounded-control border border-crimsonLux-border bg-crimsonLux-soft px-3 py-2 text-xs leading-relaxed text-crimsonLux">
                {pushError}
              </div>
            )}
          </div>
        )}

        {/* Optional PWA Proximity Alert Toggle (~100m around Car Wash) */}
        {geofence?.enabled && (
          <div className="mt-3.5 border-t border-hairline pt-3">
            {geoStatus === 'in_range' ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emeraldLux num-tabular">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>أنت الآن ضمن نطاق المغسلة ({geofence.radius_meters} متر) — أهلاً بك!</span>
              </div>
            ) : geoStatus === 'watching' ? (
              <div className="flex items-center gap-2 text-xs text-silver num-tabular">
                <MapPin className="h-4 w-4 shrink-0 text-emeraldLux" />
                <span>تنبيه الاقتراب الذكي ({geofence.radius_meters}م) مفعّل ✓</span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-silver num-tabular">
                  <Smartphone className="h-4 w-4 shrink-0 text-petrol-accent" />
                  <span>تذكير ذكي عند الاقتراب من المغسلة ({geofence.radius_meters}م)</span>
                </div>
                <button
                  type="button"
                  onClick={onEnableProximity}
                  className="btn-secondary min-h-[34px] shrink-0 px-3 py-1.5 text-[11px]"
                >
                  <MapPin className="h-3.5 w-3.5 text-champagne" />
                  <span>تفعيل</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
