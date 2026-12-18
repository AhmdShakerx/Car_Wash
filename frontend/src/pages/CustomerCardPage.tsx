import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Gift,
  KeyRound,
  MapPin,
  Megaphone,
  Receipt,
  Share,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { DigitalReceiptModal } from '../components/DigitalReceiptModal';
import { StampGrid } from '../components/StampGrid';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { api } from '../lib/api';
import { isPushSupported, subscribeBrowserToPush } from '../lib/push';
import { WASH_TYPE_LABELS, type WashReceipt, type WashType } from '../types/api';

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function detectPlatform(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function CustomerCardPage() {
  const { token = '' } = useParams();
  const [searchParams] = useSearchParams();
  const fromSource = searchParams.get('from') || undefined;
  const queryClient = useQueryClient();
  const pwa = usePwaInstall();
  const platform = useMemo(() => detectPlatform(), []);

  const [pushStatus, setPushStatus] = useState<'idle' | 'loading' | 'subscribed' | 'error'>('idle');
  const [pushError, setPushError] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [geoStatus, setGeoStatus] = useState<'idle' | 'watching' | 'in_range' | 'denied'>('idle');
  const [geoBanner, setGeoBanner] = useState<{ title: string; body: string } | null>(null);
  const geoCheckedRef = useRef(false);

  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [redeemWashType, setRedeemWashType] = useState<WashType>('full');
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<WashReceipt | null>(null);

  const cardQuery = useQuery({
    queryKey: ['public-card', token],
    queryFn: () => api.getPublicCard(token, fromSource),
    enabled: Boolean(token),
    retry: 1,
  });

  const redeemPinMutation = useMutation({
    mutationFn: () => api.redeemWithPin(token, { pin, wash_type: redeemWashType }),
    onSuccess: (res) => {
      setPinMessage(res.message);
      setPin('');
      setShowPinModal(false);
      if (res.receipt) {
        setActiveReceipt(res.receipt);
      }
      queryClient.invalidateQueries({ queryKey: ['public-card', token] });
    },
  });

  // Active PWA Geolocation Proximity Watcher (~100m default, complements Apple/Google Wallet background geofences)
  const triggerProximityCheck = (coords: GeolocationCoordinates) => {
    if (!token) return;
    api
      .checkProximity(token, {
        latitude: coords.latitude,
        longitude: coords.longitude,
        lang: 'ar',
      })
      .then((res) => {
        if (res.in_range) {
          setGeoStatus('in_range');
        }
        if (res.triggered && res.notification) {
          setGeoBanner({ title: res.notification.title, body: res.notification.body });
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            'serviceWorker' in navigator
          ) {
            navigator.serviceWorker.ready
              .then((reg) =>
                reg.showNotification(res.notification!.title, {
                  body: res.notification!.body,
                  icon: '/icon.svg',
                  badge: '/icon.svg',
                  dir: 'rtl',
                  lang: 'ar',
                  tag: `carwash-proximity-${token}`,
                })
              )
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    const card = cardQuery.data;
    if (!card?.geofence?.enabled || geoCheckedRef.current) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    // Auto-check silently ONLY if geolocation permission was already granted previously
    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((perm) => {
          if (perm.state === 'granted') {
            geoCheckedRef.current = true;
            setGeoStatus('watching');
            navigator.geolocation.getCurrentPosition(
              (pos) => triggerProximityCheck(pos.coords),
              () => {},
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
            );
          }
        })
        .catch(() => {});
    }
  }, [cardQuery.data, token]);

  const handleEnableProximity = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('denied');
      return;
    }
    setGeoStatus('watching');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        geoCheckedRef.current = true;
        triggerProximityCheck(pos.coords);
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleAddToAppleWallet = () => {
    const card = cardQuery.data;
    if (!card) return;
    setWalletNotice(null);

    if (!card.wallet?.apple.configured) {
      setWalletNotice(
        'جاري تفعيل شهادة Apple Wallet قريباً — يمكنك حفظ البطاقة الآن على الشاشة الرئيسية وتفعيل الإشعارات.'
      );
      return;
    }

    // Direct navigation to application/vnd.apple.pkpass triggers native iOS Add-to-Apple-Wallet sheet
    window.location.href = api.getAppleWalletPassUrl(token);
  };

  const handleSaveToGoogleWallet = async () => {
    const card = cardQuery.data;
    if (!card) return;
    setWalletNotice(null);

    if (!card.wallet?.google.configured) {
      setWalletNotice(
        'جاري تفعيل ربط Google Wallet قريباً — يمكنك تفعيل الإشعارات بالأسفل وتثبيت البطاقة فوراً.'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const res = await api.createGoogleWalletLink(token);
      if (res.save_url) {
        window.location.href = res.save_url;
      }
    } catch (err) {
      setWalletNotice(err instanceof Error ? err.message : 'تعذّر إنشاء رابط Google Wallet.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEnablePush = async () => {
    const card = cardQuery.data;
    if (!card) return;

    setPushStatus('loading');
    setPushError(null);

    try {
      const sub = await subscribeBrowserToPush(card.push.vapid_public_key);
      await api.subscribePush(token, sub);
      setPushStatus('subscribed');
      queryClient.invalidateQueries({ queryKey: ['public-card', token] });
    } catch (err) {
      setPushStatus('error');
      setPushError(err instanceof Error ? err.message : 'تعذّر تفعيل الإشعارات.');
    }
  };

  if (cardQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stoneBg p-4">
        <div className="surface-card w-full max-w-md p-6 text-center text-sm text-slateMuted">
          جاري تحميل بطاقة الولاء...
        </div>
      </div>
    );
  }

  if (cardQuery.isError || !cardQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stoneBg p-4">
        <div className="surface-card w-full max-w-md p-6 text-center">
          <h1 className="text-base font-bold text-charcoal">البطاقة غير موجودة</h1>
          <p className="mt-1.5 text-sm text-slateMuted">
            تأكد من مسح كود QR الصحيح الخاص بسيارتك أو راجع إدارة المغسلة.
          </p>
        </div>
      </div>
    );
  }

  const card = cardQuery.data;
  const isSubscribed =
    pushStatus === 'subscribed' ||
    (card.push.has_active_subscription &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted');

  const appleConfigured = Boolean(card.wallet?.apple.configured);
  const googleConfigured = Boolean(card.wallet?.google.configured);

  return (
    <div className="min-h-screen bg-stoneBg px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-md space-y-4">
        {/* Top Brand Bar + VIP Status */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-control bg-asphalt text-alabaster">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-charcoal">
                <span>بطاقة الولاء الرقمية</span>
                {card.loyalty.is_vip && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amberBrush px-1.5 py-0.5 text-[10px] font-bold text-alabaster">
                    <Crown className="h-3 w-3" />
                    {card.loyalty.vip_tier_label || 'VIP'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slateMuted">محفظة ذكية + إشعارات تلقائية</div>
            </div>
          </div>

          <span className="rounded-control border border-hairline bg-alabaster px-2.5 py-1 text-xs font-semibold text-asphalt">
            إجمالي الغسلات: {card.loyalty.total_washes}
          </span>
        </div>

        {/* Live Proximity Trigger Banner (~100m Geofence) */}
        {geoBanner && (
          <div className="rounded-card border border-sage bg-sage-soft px-4 py-3 text-sage">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="text-xs font-bold">{geoBanner.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-charcoal/85">{geoBanner.body}</p>
              </div>
            </div>
          </div>
        )}

        {/* PRIMARY WALLET PASS ACTIONS (Immediately after QR Scan) */}
        <section className="surface-card overflow-hidden border-asphalt/30">
          <div className="bg-asphalt/5 px-4 py-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-asphalt" />
              <h2 className="text-xs font-bold text-charcoal">
                أضف البطاقة إلى محفظة هاتفك (Apple / Google Wallet)
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slateMuted">
              احفظ الكارت في محفظة الموبايل ليصلك تحديث تلقائي للطوابع وتنبيه ذكي عند اقترابك من المغسلة.
            </p>
          </div>

          <div className="space-y-2.5 p-4">
            <div
              className={`grid gap-2.5 ${
                platform === 'ios' || platform === 'android' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {/* Add to Apple Wallet (Primary on iOS or Desktop/All) */}
              {(platform === 'ios' || platform === 'other') && (
                <button
                  type="button"
                  onClick={handleAddToAppleWallet}
                  className="flex w-full items-center justify-center gap-2.5 rounded-control bg-charcoal px-4 py-3 text-xs font-bold text-alabaster transition hover:bg-black"
                >
                  <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3z" />
                  </svg>
                  <span dir="ltr">Add to Apple Wallet</span>
                  <span className="text-[11px] font-normal text-alabaster/80">(أضف لمحفظة آيفون)</span>
                </button>
              )}

              {/* Save to Google Wallet (Primary on Android or Desktop/All) */}
              {(platform === 'android' || platform === 'other') && (
                <button
                  type="button"
                  disabled={googleLoading}
                  onClick={handleSaveToGoogleWallet}
                  className="flex w-full items-center justify-center gap-2.5 rounded-control border border-charcoal/20 bg-[#1A73E8] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#1557B0] disabled:opacity-60"
                >
                  <Wallet className="h-4 w-4" />
                  <span dir="ltr">
                    {googleLoading ? 'Opening Wallet...' : 'Save to Google Wallet'}
                  </span>
                  <span className="text-[11px] font-normal text-white/85">(حفظ في محفظة جوجل)</span>
                </button>
              )}
            </div>

            {/* Secondary cross-platform toggle if user wants the other wallet */}
            {platform === 'ios' && googleConfigured && (
              <button
                type="button"
                onClick={handleSaveToGoogleWallet}
                className="w-full text-center text-[11px] font-medium text-asphalt underline"
              >
                أو الحفظ في Google Wallet
              </button>
            )}
            {platform === 'android' && appleConfigured && (
              <button
                type="button"
                onClick={handleAddToAppleWallet}
                className="w-full text-center text-[11px] font-medium text-asphalt underline"
              >
                أو تنزيل بطاقة Apple Wallet (.pkpass)
              </button>
            )}

            {walletNotice && (
              <div className="rounded-control border border-amberBrush/35 bg-amberBrush-soft px-3 py-2 text-[11px] leading-relaxed text-charcoal">
                {walletNotice}
              </div>
            )}
          </div>
        </section>

        {/* Active Promo Banner */}
        {card.promo && (
          <div className="rounded-card border border-amberBrush/35 bg-amberBrush-soft px-4 py-3">
            <div className="flex items-start gap-2.5">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-amberBrush" />
              <div>
                <div className="text-sm font-bold text-charcoal">{card.promo.title}</div>
                {card.promo.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slateMuted">
                    {card.promo.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Off-Peak Promo Strip */}
        {card.off_peak && (
          <div
            className={`rounded-card border px-4 py-2.5 text-xs ${
              card.off_peak.is_active_now
                ? 'border-sage/40 bg-sage-soft text-sage'
                : 'border-hairline bg-alabaster text-slateMuted'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <Clock className="h-4 w-4 shrink-0" />
                <span>{card.off_peak.title}</span>
              </div>
              {card.off_peak.is_active_now && (
                <span className="rounded bg-sage px-2 py-0.5 text-[10px] font-bold text-alabaster">
                  متاح الآن!
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-charcoal/80">
              من {card.off_peak.start_time} إلى {card.off_peak.end_time} —{' '}
              {card.off_peak.bonus_type === 'extra_stamp'
                ? `+${card.off_peak.bonus_value} طابع إضافي مع كل غسلة`
                : `خصم ${card.off_peak.bonus_value}% على الغسيل`}
            </p>
          </div>
        )}

        {/* Main Loyalty Card */}
        <section className="surface-card overflow-hidden">
          {/* Vehicle Identity Header */}
          <div className="border-b border-hairline bg-asphalt px-5 py-4 text-alabaster">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-alabaster/75">أهلاً بك</p>
                <h1 className="mt-0.5 text-lg font-bold leading-snug">{card.owner_name}</h1>
                <p className="mt-1 text-sm text-alabaster/90">{card.car_model}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                {card.plate_number && (
                  <div className="shrink-0 rounded-control border border-alabaster/25 bg-alabaster/10 px-2.5 py-1 text-xs font-semibold tracking-wider">
                    {card.plate_number}
                  </div>
                )}
                {card.loyalty.is_vip && (
                  <span className="inline-flex items-center gap-1 rounded bg-amberBrush px-2 py-0.5 text-[10px] font-bold text-alabaster">
                    <Crown className="h-3 w-3" />
                    {card.loyalty.vip_tier_label}
                  </span>
                )}
              </div>
            </div>
            {card.loyalty.is_vip && card.loyalty.vip_perk_description && (
              <p className="mt-2 rounded bg-alabaster/10 px-2.5 py-1 text-[11px] text-alabaster/90">
                مزايا VIP: {card.loyalty.vip_perk_description}
              </p>
            )}
          </div>

          <div className="space-y-5 p-5">
            {/* Free Wash Ready Banner */}
            {card.loyalty.free_washes_available > 0 && (
              <div className="rounded-card border border-amberBrush bg-amberBrush-soft p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amberBrush">
                    <Gift className="h-5 w-5" />
                    <span className="text-sm font-bold">
                      غسلتك المجانية جاهزة! ({card.loyalty.free_washes_available})
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal/80">
                  اعرض هذه الشاشة للموظف عند زيارتك القادمة لاستبدال غسلتك المجانية.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPinMessage(null);
                    setShowPinModal(true);
                  }}
                  className="btn-amber mt-3 w-full text-xs"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>استبدال الغسلة المجانية (للموظف)</span>
                </button>
              </div>
            )}

            {/* One Wash Away Hint */}
            {card.loyalty.is_one_wash_away && (
              <div className="flex items-center gap-2 rounded-control border border-sage/35 bg-sage-soft px-3.5 py-2.5 text-xs font-semibold text-sage">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>باقي غسلة واحدة فقط على الغسلة المجانية!</span>
              </div>
            )}

            {pinMessage && (
              <div className="flex items-center gap-2 rounded-control border border-sage/35 bg-sage-soft px-3.5 py-2.5 text-xs font-semibold text-sage">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{pinMessage}</span>
              </div>
            )}

            {/* Dynamic Stamp Grid */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-charcoal">طوابع الولاء</span>
                <span className="text-xs font-medium text-slateMuted">
                  {card.loyalty.current_stamps} من {card.loyalty.paid_washes_required} غسلات
                </span>
              </div>
              <StampGrid
                currentStamps={card.loyalty.current_stamps}
                requiredStamps={card.loyalty.paid_washes_required}
                freeWashesAvailable={card.loyalty.free_washes_available}
              />
            </div>

            {/* Last Wash + Digital Receipt Button */}
            <div className="space-y-2 rounded-control border border-hairline bg-stoneBg/70 px-3.5 py-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slateMuted">
                  <Calendar className="h-4 w-4 text-asphalt" />
                  <span>آخر غسلة</span>
                </div>
                {card.last_wash ? (
                  <div className="text-left font-medium text-charcoal">
                    <span>{formatArabicDate(card.last_wash.at)}</span>
                    {card.last_wash.type_label && (
                      <span className="mr-1.5 rounded border border-hairline bg-alabaster px-1.5 py-0.5 text-[11px] text-asphalt">
                        {card.last_wash.type_label}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-slateMuted">لا توجد غسلات مسجلة بعد</span>
                )}
              </div>

              {card.latest_receipt && (
                <button
                  type="button"
                  onClick={() => setActiveReceipt(card.latest_receipt!)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-control border border-hairline bg-alabaster py-1.5 text-[11px] font-semibold text-asphalt hover:bg-stoneBg"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>عرض الإيصال الرقمي لآخر غسلة (#{card.latest_receipt.receipt_number})</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Multi-Vehicle Switcher (Linked Cars under same customer phone) */}
        {card.linked_vehicles && card.linked_vehicles.length > 0 && (
          <section className="surface-card p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-charcoal">
                <Car className="h-4 w-4 text-asphalt" />
                <span>سياراتك الأخرى المرتبطة بنفس الرقم ({card.linked_vehicles.length})</span>
              </div>
            </div>
            <div className="space-y-2">
              {card.linked_vehicles.map((other) => (
                <Link
                  key={other.qr_token}
                  to={`/c/${other.qr_token}`}
                  className="flex items-center justify-between rounded-control border border-hairline bg-stoneBg/60 px-3 py-2.5 text-xs transition hover:border-asphalt hover:bg-alabaster"
                >
                  <div>
                    <div className="font-semibold text-charcoal">
                      {other.car_model}
                      {other.plate_number ? ` · ${other.plate_number}` : ''}
                    </div>
                    <div className="text-[11px] text-slateMuted">
                      إجمالي الغسلات: {other.total_washes}
                    </div>
                  </div>
                  <div className="text-left">
                    {other.free_washes_available > 0 ? (
                      <span className="rounded bg-amberBrush-soft px-2 py-0.5 text-[11px] font-bold text-amberBrush">
                        مجانية جاهزة 🎁
                      </span>
                    ) : (
                      <span className="rounded bg-asphalt-soft px-2 py-0.5 text-[11px] font-semibold text-asphalt">
                        {other.current_stamps} / {other.paid_washes_required} طوابع
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Web Push + Geofence Proximity Opt-In Card */}
        <section className="surface-card space-y-3 p-4">
          {isSubscribed ? (
            <div className="flex items-center gap-3 text-sage">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-sage-soft">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold">الإشعارات الفورية مفعلة ✓</div>
                <p className="text-xs text-slateMuted">
                  هيوصلك إشعار فوري أول ما عربيتك تجهز أو يتفتحلك عرض جديد.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-asphalt-soft text-asphalt">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-charcoal">تنبيهات جاهزية السيارة والعروض</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slateMuted">
                    فعّل الإشعارات عشان تعرف لما عربيتك تجهز للاستلام أو يوصلك عرض خاص.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={pushStatus === 'loading' || !isPushSupported()}
                onClick={handleEnablePush}
                className="btn-primary w-full"
              >
                <Bell className="h-4 w-4" />
                <span>
                  {pushStatus === 'loading'
                    ? 'جاري تفعيل الإشعارات...'
                    : 'فعّل الإشعارات دلوقتي'}
                </span>
              </button>

              {!isPushSupported() && (
                <p className="text-[11px] text-slateMuted">
                  ملاحظة: على آيفون (iOS)، استخدم زر <strong>Add to Apple Wallet</strong> أعلاه أو
                  أضف البطاقة للشاشة الرئيسية لتفعيل إشعارات الويب.
                </p>
              )}

              {pushError && <p className="text-xs font-medium text-terracotta">{pushError}</p>}
            </div>
          )}

          {/* Optional PWA Proximity Alert Toggle (~100m around Car Wash) */}
          {card.geofence?.enabled && (
            <div className="border-t border-hairline pt-3">
              {geoStatus === 'in_range' ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-sage">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span>أنت الآن بالقرب من المغسلة (ضمن نطاق {card.geofence.radius_meters} متر)!</span>
                </div>
              ) : geoStatus === 'watching' ? (
                <div className="flex items-center gap-2 text-xs text-slateMuted">
                  <MapPin className="h-4 w-4 shrink-0 text-asphalt" />
                  <span>تنبيه الاقتراب الذكي ({card.geofence.radius_meters}م) مفعل ✓</span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slateMuted">
                    <Smartphone className="h-4 w-4 shrink-0 text-asphalt" />
                    <span>تذكيري تلقائياً عند الاقتراب من المغسلة ({card.geofence.radius_meters}م)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnableProximity}
                    className="btn-secondary shrink-0 px-2.5 py-1 text-[11px]"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>تفعيل</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Recent Wash History Accordion / List */}
        {card.wash_history && card.wash_history.length > 1 && (
          <section className="surface-card p-4">
            <h3 className="mb-2.5 text-xs font-bold text-charcoal">سجل الغسلات والإيصالات</h3>
            <div className="divide-y divide-hairline text-xs">
              {card.wash_history.slice(0, 5).map((item) => (
                <div key={item.wash_id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-semibold text-charcoal">{item.wash_type_label}</span>
                    {item.is_free && (
                      <span className="mr-1.5 rounded bg-amberBrush-soft px-1.5 py-0.5 text-[10px] font-bold text-amberBrush">
                        مجانية
                      </span>
                    )}
                    <div className="text-[11px] text-slateMuted">
                      {formatArabicDate(item.created_at)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(item)}
                    className="rounded-control border border-hairline px-2 py-1 text-[11px] font-medium text-asphalt hover:bg-stoneBg"
                  >
                    الإيصال
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PWA Add to Home Screen Fallback Prompt */}
        {!pwa.isInstalled && (pwa.canInstallNatively || pwa.isIos) && (
          <section className="surface-card p-4">
            {pwa.canInstallNatively ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-charcoal">تثبيت تطبيق البطاقة (بديل المحفظة)</div>
                  <p className="mt-0.5 text-[11px] text-slateMuted">
                    وصول سريع للبطاقة في أي وقت بدون مسح الكود تاني.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => pwa.promptInstall()}
                  className="btn-secondary shrink-0 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تثبيت</span>
                </button>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 text-xs text-slateMuted">
                <Share className="mt-0.5 h-4 w-4 shrink-0 text-asphalt" />
                <p className="leading-relaxed">
                  بديل لـ Apple Wallet: يمكنك أيضاً الضغط على زر{' '}
                  <strong className="text-charcoal">المشاركة (Share)</strong> ثم اختيار{' '}
                  <strong className="text-charcoal">إضافة إلى الشاشة الرئيسية</strong>.
                </p>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Digital Wash Receipt Modal */}
      {activeReceipt && (
        <DigitalReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}

      {/* Staff PIN Redemption Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4">
          <div className="surface-card w-full max-w-sm p-5">
            <h3 className="text-base font-bold text-charcoal">تأكيد استبدال الغسلة المجانية</h3>
            <p className="mt-1 text-xs text-slateMuted">
              أدخل رمز الموظف المكون من 4 أرقام لتأكيد الغسلة المجانية.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                redeemPinMutation.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">نوع الغسيل</label>
                <select
                  value={redeemWashType}
                  onChange={(e) => setRedeemWashType(e.target.value as WashType)}
                  className="input-field"
                >
                  {(Object.keys(WASH_TYPE_LABELS) as WashType[]).map((wt) => (
                    <option key={wt} value={wt}>
                      {WASH_TYPE_LABELS[wt]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal">
                  رمز الموظف (4 أرقام)
                </label>
                <input
                  required
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  dir="ltr"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="input-field text-center text-lg tracking-[0.5em]"
                />
              </div>

              {redeemPinMutation.isError && (
                <p className="text-xs font-medium text-terracotta">
                  {(redeemPinMutation.error as Error).message}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="btn-secondary"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={pin.length !== 4 || redeemPinMutation.isPending}
                  className="btn-amber"
                >
                  {redeemPinMutation.isPending ? 'جاري التأكيد...' : 'تأكيد الاستبدال'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
