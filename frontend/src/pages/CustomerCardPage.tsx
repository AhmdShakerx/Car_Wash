import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Compass,
  Copy,
  Crown,
  Download,
  Gift,
  KeyRound,
  Loader2,
  MapPin,
  Megaphone,
  PlusSquare,
  Receipt,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { DigitalReceiptModal } from '../components/DigitalReceiptModal';
import { CustomerCardSkeleton } from '../components/Skeleton';
import { StampGrid } from '../components/StampGrid';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ApiError, api } from '../lib/api';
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
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'ios';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for restricted in-app WebViews
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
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
  const [linkCopied, setLinkCopied] = useState(false);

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

  const handleCopyCardLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;
    const ok = await copyTextSafe(url);
    if (ok) {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2400);
    }
  };

  const handleAddToAppleWallet = () => {
    const card = cardQuery.data;
    if (!card) return;
    setWalletNotice(null);

    if (!card.wallet?.apple.configured) {
      setWalletNotice(
        'شهادة Apple Wallet قيد التفعيل حالياً — يمكنك إضافة البطاقة للشاشة الرئيسية الآن عبر Safari لتصلك الإشعارات الفورية.'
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
        'ربط Google Wallet قيد التفعيل حالياً — يمكنك تفعيل الإشعارات بالأسفل وتثبيت البطاقة على الشاشة الرئيسية فوراً.'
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
      if (err instanceof ApiError && err.status === 503) {
        setWalletNotice(
          'خدمة المحفظة الرقمية قيد التحديث حالياً — يمكنك حفظ البطاقة على الشاشة الرئيسية وتفعيل الإشعارات بالأسفل.'
        );
      } else {
        setWalletNotice(err instanceof Error ? err.message : 'تعذّر إنشاء رابط Google Wallet.');
      }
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
    return <CustomerCardSkeleton />;
  }

  if (cardQuery.isError || !cardQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="surface-card w-full max-w-md p-7 text-center shadow-cardLux">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-hairlineStrong bg-graphite text-champagne">
            <Car className="h-5 w-5" />
          </div>
          <h1 className="text-base font-bold text-ivory">تعذّر العثور على البطاقة</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-silver">
            تأكد من مسح رمز QR الخاص بمركبتك بشكل صحيح، أو تواصل مع استقبال المغسلة لإصدار بطاقتك.
          </p>
        </div>
      </div>
    );
  }

  const card = cardQuery.data;
  const pushSupported = isPushSupported();
  const isSubscribed =
    pushStatus === 'subscribed' ||
    (card.push.has_active_subscription &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted');

  const needsIosHomeScreenGuide =
    !isSubscribed && ((platform === 'ios' && !pwa.isInstalled) || !pushSupported);

  const appleConfigured = Boolean(card.wallet?.apple.configured);
  const googleConfigured = Boolean(card.wallet?.google.configured);
  const rewardUnlocked = card.loyalty.free_washes_available > 0;
  const requiredStamps = Math.max(1, card.loyalty.paid_washes_required);
  const progressPercent = rewardUnlocked
    ? 100
    : Math.min(100, Math.round((card.loyalty.current_stamps / requiredStamps) * 100));

  return (
    <div className="min-h-screen px-4 pt-5 pb-12 sm:py-10">
      <div className="mx-auto w-full max-w-md space-y-4">
        {/* Top Concierge Header */}
        <header className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-champagne/30 bg-gradient-to-br from-petrol to-obsidian text-champagne-light shadow-specular">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-ivory">
                <span>بطاقة العضوية الرقمية</span>
                {card.loyalty.is_vip && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                    <Crown className="h-2.5 w-2.5" />
                    <span>{card.loyalty.vip_tier_label || 'VIP'}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-pewter">العناية الفاخرة بالسيارات</p>
            </div>
          </div>

          <div className="rounded-full border border-hairline bg-carbon/90 px-3 py-1 text-[11px] font-medium text-silver shadow-specular num-tabular">
            الزيارات: <strong className="font-bold text-ivory">{card.loyalty.total_washes}</strong>
          </div>
        </header>

        {/* Live Proximity Trigger Banner (~100m Geofence) */}
        {geoBanner && (
          <div className="rounded-card border border-emeraldLux-border bg-emeraldLux-soft px-4 py-3 text-emeraldLux shadow-specular">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="text-xs font-bold">{geoBanner.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-ivory/90">{geoBanner.body}</p>
              </div>
            </div>
          </div>
        )}

        {/* Active Custom Promo Banner */}
        {card.promo && (
          <div className="rounded-card border border-champagne-border bg-gradient-to-l from-champagne/15 via-carbon to-carbon px-4 py-3.5 shadow-specular">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-champagne/30 bg-champagne-soft text-champagne-light">
                <Megaphone className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-champagne-light">{card.promo.title}</div>
                {card.promo.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-silver">
                    {card.promo.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Off-Peak Quiet Hours Strip */}
        {card.off_peak && (
          <div
            className={`rounded-card border px-4 py-3 text-xs shadow-specular ${
              card.off_peak.is_active_now
                ? 'border-emeraldLux-border bg-emeraldLux-soft/80 text-emeraldLux'
                : 'border-hairline bg-carbon/90 text-silver'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-ivory">
                <Clock
                  className={`h-4 w-4 shrink-0 ${
                    card.off_peak.is_active_now ? 'text-emeraldLux' : 'text-petrol-accent'
                  }`}
                />
                <span>{card.off_peak.title}</span>
              </div>
              {card.off_peak.is_active_now && (
                <span className="rounded-full bg-emeraldLux px-2.5 py-0.5 text-[10px] font-bold text-obsidian">
                  نشط الآن
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-silver num-tabular">
              من {card.off_peak.start_time} إلى {card.off_peak.end_time} —{' '}
              {card.off_peak.bonus_type === 'extra_stamp'
                ? `+${card.off_peak.bonus_value} طابع إضافي مع كل غسلة`
                : `خصم ${card.off_peak.bonus_value}% على الخدمة`}
            </p>
          </div>
        )}

        {/* HERO LUXURY DIGITAL MEMBERSHIP CARD */}
        <section
          className={`membership-card rounded-panel border shadow-cardLux transition-all duration-200 ${
            rewardUnlocked ? 'border-champagne/55 shadow-champagneGlow' : 'border-hairlineStrong'
          }`}
        >
          {/* Card Identity Header */}
          <div className="relative border-b border-white/[0.07] px-5 pt-5 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-silver">
                  <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
                  <span>عضوية الولاء المعتمدة</span>
                </div>
                <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-ivory">
                  {card.owner_name}
                </h1>
              </div>

              {/* Metallic Card Chip / VIP Emblem */}
              {card.loyalty.is_vip ? (
                <div className="shrink-0 rounded-control border border-champagne-border bg-gradient-to-b from-champagne/25 to-champagne/10 px-2.5 py-1.5 text-left shadow-specular">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-champagne-light">
                    <Crown className="h-3.5 w-3.5" />
                    <span>{card.loyalty.vip_tier_label || 'VIP Gold'}</span>
                  </div>
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-7 w-10 shrink-0 items-center justify-center rounded-[6px] border border-champagne/25 bg-gradient-to-br from-champagne/25 via-champagne/10 to-transparent"
                >
                  <div className="h-3.5 w-6 rounded-[3px] border border-champagne/30" />
                </div>
              )}
            </div>

            {/* Crisp Car Details & Plate Number Badge */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <div className="inline-flex max-w-full items-center gap-2 rounded-control border border-white/10 bg-obsidian/65 px-3 py-1.5 text-xs shadow-specular">
                <Car className="h-3.5 w-3.5 shrink-0 text-petrol-accent" />
                <span className="truncate font-semibold text-ivory">{card.car_model}</span>
                {card.plate_number && (
                  <>
                    <span className="h-3.5 w-px bg-white/12" />
                    <span className="shrink-0 font-mono text-[11px] font-semibold tracking-wider text-champagne-light num-tabular">
                      {card.plate_number}
                    </span>
                  </>
                )}
              </div>
            </div>

            {card.loyalty.is_vip && card.loyalty.vip_perk_description && (
              <div className="mt-3 flex items-center gap-1.5 rounded-control border border-champagne/20 bg-champagne-soft/60 px-3 py-1.5 text-[11px] text-champagne-light">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-champagne" />
                <span>امتيازات عضويتك: {card.loyalty.vip_perk_description}</span>
              </div>
            )}
          </div>

          {/* Card Body: Reward Callout + Progress + Animated Stamps + Receipt */}
          <div className="space-y-5 p-5">
            {/* Celebratory Unlocked Free Wash Reward State */}
            {rewardUnlocked && (
              <div className="rounded-card border border-champagne-border bg-gradient-to-br from-champagne/20 via-champagne/10 to-obsidian/80 p-4 shadow-champagneGlow">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-champagne text-obsidian">
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-champagne-light num-tabular">
                        مكافأتك جاهزة للاستخدام ({card.loyalty.free_washes_available} غسلة مجانية)
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ivory/80">
                        اعرض البطاقة لمسؤول الخدمة عند زيارتك لاستبدال غسلتك المجانية فوراً.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPinMessage(null);
                    setShowPinModal(true);
                  }}
                  className="btn-champagne mt-3.5 w-full text-xs"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>تأكيد استبدال المكافأة (رمز الموظف)</span>
                </button>
              </div>
            )}

            {/* One Wash Away Momentum Hint */}
            {card.loyalty.is_one_wash_away && !rewardUnlocked && (
              <div className="flex items-center gap-2.5 rounded-control border border-emeraldLux-border bg-emeraldLux-soft px-3.5 py-2.5 text-xs font-semibold text-emeraldLux">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>خطوة أخيرة — غسلة واحدة فقط تفصلك عن الغسلة المجانية!</span>
              </div>
            )}

            {pinMessage && (
              <div className="flex items-center gap-2.5 rounded-control border border-emeraldLux-border bg-emeraldLux-soft px-3.5 py-2.5 text-xs font-semibold text-emeraldLux">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{pinMessage}</span>
              </div>
            )}

            {/* Progress Bar + Stamp Medallions */}
            <div>
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-ivory">طوابع دورة الولاء</span>
                <span className="font-semibold text-silver num-tabular">
                  {rewardUnlocked ? (
                    <span className="text-champagne-light">مكتملة ★</span>
                  ) : (
                    <>
                      <strong className="text-ivory">{card.loyalty.current_stamps}</strong> من{' '}
                      {card.loyalty.paid_washes_required} غسلات
                    </>
                  )}
                </span>
              </div>

              {/* Thin Metallic Progress Track */}
              <div className="mb-3.5 h-1.5 w-full overflow-hidden rounded-full bg-obsidian/80 ring-1 ring-white/[0.05]">
                <div
                  style={{ width: `${progressPercent}%` }}
                  className={`h-full rounded-full transition-all duration-300 ease-snappy ${
                    rewardUnlocked
                      ? 'bg-gradient-to-l from-champagne-light via-champagne to-champagne-deep'
                      : 'bg-gradient-to-l from-petrol-accent to-petrol'
                  }`}
                />
              </div>

              <StampGrid
                currentStamps={card.loyalty.current_stamps}
                requiredStamps={card.loyalty.paid_washes_required}
                freeWashesAvailable={card.loyalty.free_washes_available}
              />
            </div>

            {/* Last Wash & Sleek Digital Receipt Trigger */}
            <div className="space-y-2.5 rounded-card border border-white/[0.07] bg-obsidian/60 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-silver">
                  <Calendar className="h-4 w-4 text-petrol-accent" />
                  <span>آخر زيارة مسجلة</span>
                </div>
                {card.last_wash ? (
                  <div className="flex items-center gap-1.5 font-medium text-ivory num-tabular">
                    <span>{formatArabicDate(card.last_wash.at)}</span>
                    {card.last_wash.type_label && (
                      <span className="rounded-md border border-hairline bg-graphite px-2 py-0.5 text-[11px] font-semibold text-petrol-accent">
                        {card.last_wash.type_label}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-pewter">لا توجد زيارات بعد</span>
                )}
              </div>

              {card.latest_receipt && (
                <button
                  type="button"
                  onClick={() => setActiveReceipt(card.latest_receipt!)}
                  className="group flex min-h-[40px] w-full items-center justify-between rounded-control border border-hairlineStrong bg-graphite/80 px-3.5 py-2 text-xs font-semibold text-ivory transition-all duration-150 ease-snappy hover:border-champagne/40 hover:bg-slateSurface active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2">
                    <Receipt className="h-3.5 w-3.5 text-champagne" />
                    <span>عرض الإيصال الرقمي</span>
                    <span className="font-mono text-[11px] font-normal text-silver num-tabular" dir="ltr">
                      #{card.latest_receipt.receipt_number}
                    </span>
                  </span>
                  <ChevronLeft className="h-4 w-4 text-silver transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-champagne-light" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* SMART DIGITAL WALLET PASSES (Google Wallet + Apple Wallet) */}
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-hairline bg-graphite/40 px-4 py-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-champagne" />
              <h2 className="text-xs font-bold text-ivory">الحفظ في محفظة الهاتف الذكية</h2>
            </div>
            <span className="text-[10px] font-medium text-pewter">تحديث تلقائي للطوابع</span>
          </div>

          <div className="space-y-2.5 p-4">
            <div
              className={`grid gap-2.5 ${
                platform === 'ios' || platform === 'android'
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {/* Add to Apple Wallet (Primary on iOS or Desktop) */}
              {(platform === 'ios' || platform === 'other') && (
                <button
                  type="button"
                  onClick={handleAddToAppleWallet}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-control border border-white/15 bg-[#050608] px-4 py-2.5 text-xs font-bold text-ivory shadow-specular transition-all duration-150 ease-snappy hover:border-white/30 hover:bg-black active:scale-[0.985]"
                >
                  <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3z" />
                  </svg>
                  <div className="flex flex-col items-start leading-tight">
                    <span dir="ltr" className="text-xs font-bold tracking-tight">
                      Add to Apple Wallet
                    </span>
                    <span className="text-[10px] font-normal text-silver">أضف لمحفظة آيفون</span>
                  </div>
                </button>
              )}

              {/* Save to Google Wallet (Primary on Android or Desktop) */}
              {(platform === 'android' || platform === 'other') && (
                <button
                  type="button"
                  disabled={googleLoading}
                  onClick={handleSaveToGoogleWallet}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-control border border-white/15 bg-[#141920] px-4 py-2.5 text-xs font-bold text-ivory shadow-specular transition-all duration-150 ease-snappy hover:border-champagne/40 hover:bg-[#1A212B] active:scale-[0.985] disabled:opacity-65 disabled:pointer-events-none"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-champagne" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect x="2" y="5" width="20" height="14" rx="3.5" fill="#1A73E8" />
                      <path d="M2 8.5C2 6.567 3.567 5 5.5 5H18.5C20.433 5 22 6.567 22 8.5V10H2V8.5Z" fill="#34A853" />
                      <path d="M2 10.5C2 9.119 3.119 8 4.5 8H19.5C20.881 8 22 9.119 22 10.5V13H2V10.5Z" fill="#FBBC04" />
                      <path d="M2 12.5C2 11.119 3.119 10 4.5 10H15.5L18.5 12.5L22 10.5V15.5C22 17.433 20.433 19 18.5 19H5.5C3.567 19 2 17.433 2 15.5V12.5Z" fill="#4285F4" />
                      <path d="M15.5 10H19.5C20.881 10 22 11.119 22 12.5V13.5L18 15.2L15.5 10Z" fill="#EA4335" />
                    </svg>
                  )}
                  <div className="flex flex-col items-start leading-tight">
                    <span dir="ltr" className="text-xs font-bold tracking-tight">
                      {googleLoading ? 'Preparing Wallet Pass...' : 'Save to Google Wallet'}
                    </span>
                    <span className="text-[10px] font-normal text-silver">
                      {googleLoading ? 'جاري تجهيز البطاقة الموقعة...' : 'حفظ في محفظة جوجل'}
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* Cross-platform secondary wallet link */}
            {platform === 'ios' && googleConfigured && (
              <button
                type="button"
                disabled={googleLoading}
                onClick={handleSaveToGoogleWallet}
                className="w-full pt-0.5 text-center text-[11px] font-medium text-petrol-accent transition-colors hover:text-ivory"
              >
                {googleLoading ? 'جاري فتح Google Wallet...' : 'أو الحفظ في Google Wallet'}
              </button>
            )}
            {platform === 'android' && appleConfigured && (
              <button
                type="button"
                onClick={handleAddToAppleWallet}
                className="w-full pt-0.5 text-center text-[11px] font-medium text-petrol-accent transition-colors hover:text-ivory"
              >
                أو تنزيل بطاقة Apple Wallet (.pkpass)
              </button>
            )}

            {walletNotice && (
              <div className="rounded-control border border-champagne-border bg-champagne-soft px-3.5 py-2.5 text-[11px] leading-relaxed text-champagne-light">
                {walletNotice}
              </div>
            )}
          </div>
        </section>

        {/* PUSH NOTIFICATIONS + SMART iOS SAFARI / HOME SCREEN MINI-GUIDE */}
        <section className="surface-card space-y-3.5 p-4">
          {isSubscribed ? (
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-emeraldLux">الإشعارات الفورية مفعّلة ✓</div>
                <p className="mt-0.5 text-xs text-silver">
                  سيصلك إشعار فوري فور جاهزية سيارتك للاستلام أو عند توفر مكافأة جديدة.
                </p>
              </div>
            </div>
          ) : needsIosHomeScreenGuide ? (
            /* Friendly iOS / In-App Browser Mini-Guide (replaces disabled-looking button) */
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-ivory">تفعيل تنبيهات جاهزية السيارة على آيفون</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-silver">
                    لتلقي إشعارات فورية على iPhone عند انتهاء الغسيل، اتبع الخطوات السريعة التالية:
                  </p>
                </div>
              </div>

              {/* Highlighted Step Flow Pill */}
              <div className="rounded-card border border-champagne/25 bg-obsidian/75 p-3.5 space-y-3">
                <div className="rounded-control border border-white/[0.06] bg-graphite/70 px-3 py-2 text-center text-[11px] font-bold tracking-tight text-champagne-light">
                  افتح الرابط في Safari ⬅ Add to Home Screen ⬅ فعّل الإشعارات
                </div>

                <ol className="space-y-2 text-xs text-silver">
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-champagne/35 bg-champagne-soft text-[10px] font-bold text-champagne-light num-tabular">
                      1
                    </span>
                    <Compass className="h-3.5 w-3.5 shrink-0 text-petrol-accent" />
                    <span>
                      افتح رابط البطاقة في متصفح <strong className="text-ivory">Safari</strong>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-champagne/35 bg-champagne-soft text-[10px] font-bold text-champagne-light num-tabular">
                      2
                    </span>
                    <PlusSquare className="h-3.5 w-3.5 shrink-0 text-petrol-accent" />
                    <span>
                      اضغط مشاركة <Share className="mx-0.5 inline h-3 w-3 text-ivory" /> ثم{' '}
                      <strong className="text-ivory" dir="ltr">
                        Add to Home Screen
                      </strong>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-champagne/35 bg-champagne-soft text-[10px] font-bold text-champagne-light num-tabular">
                      3
                    </span>
                    <BellRing className="h-3.5 w-3.5 shrink-0 text-emeraldLux" />
                    <span>
                      افتح البطاقة من شاشتك الرئيسية واضغط{' '}
                      <strong className="text-ivory">فعّل الإشعارات</strong>
                    </span>
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={handleCopyCardLink}
                  className="btn-secondary w-full text-xs"
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emeraldLux" />
                      <span className="text-emeraldLux">تم نسخ الرابط — الصقه في Safari</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-champagne" />
                      <span>نسخ رابط البطاقة لفتحه في Safari</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-petrol-accent/25 bg-petrol-soft text-petrol-accent">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-ivory">تنبيهات جاهزية السيارة والعروض</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-silver">
                    فعّل الإشعارات الفورية ليصلك تنبيه فور انتهاء غسيل سيارتك أو فتح مكافأة مجانية.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={pushStatus === 'loading'}
                onClick={handleEnablePush}
                className="btn-primary w-full text-xs"
              >
                {pushStatus === 'loading' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري تفعيل الإشعارات...</span>
                  </>
                ) : (
                  <>
                    <Bell className="h-4 w-4" />
                    <span>تفعيل الإشعارات الفورية</span>
                  </>
                )}
              </button>

              {pushError && (
                <p className="rounded-control border border-crimsonLux-border bg-crimsonLux-soft px-3 py-2 text-xs font-medium text-crimsonLux">
                  {pushError}
                </p>
              )}
            </div>
          )}

          {/* Optional PWA Proximity Alert Toggle (~100m around Car Wash) */}
          {card.geofence?.enabled && (
            <div className="border-t border-hairline pt-3">
              {geoStatus === 'in_range' ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-emeraldLux num-tabular">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span>أنت الآن ضمن نطاق المغسلة ({card.geofence.radius_meters} متر) — أهلاً بك!</span>
                </div>
              ) : geoStatus === 'watching' ? (
                <div className="flex items-center gap-2 text-xs text-silver num-tabular">
                  <MapPin className="h-4 w-4 shrink-0 text-emeraldLux" />
                  <span>تنبيه الاقتراب الذكي ({card.geofence.radius_meters}م) مفعّل ✓</span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-silver num-tabular">
                    <Smartphone className="h-4 w-4 shrink-0 text-petrol-accent" />
                    <span>تذكير ذكي عند الاقتراب من المغسلة ({card.geofence.radius_meters}م)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnableProximity}
                    className="btn-secondary min-h-[34px] shrink-0 px-3 py-1.5 text-[11px]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-champagne" />
                    <span>تفعيل</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Multi-Vehicle Switcher (Linked Cars under same customer phone) */}
        {card.linked_vehicles && card.linked_vehicles.length > 0 && (
          <section className="surface-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-ivory num-tabular">
                <Car className="h-4 w-4 text-petrol-accent" />
                <span>مركباتك الأخرى المرتبطة ({card.linked_vehicles.length})</span>
              </div>
            </div>
            <div className="space-y-2">
              {card.linked_vehicles.map((other) => (
                <Link
                  key={other.qr_token}
                  to={`/c/${other.qr_token}`}
                  className="flex items-center justify-between gap-2 rounded-control border border-hairline bg-obsidian/55 px-3.5 py-2.5 text-xs transition-all duration-150 hover:border-hairlineStrong hover:bg-graphite"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ivory">
                      {other.car_model}
                      {other.plate_number ? ` · ${other.plate_number}` : ''}
                    </div>
                    <div className="mt-0.5 text-[11px] text-pewter num-tabular">
                      إجمالي الزيارات: {other.total_washes}
                    </div>
                  </div>
                  <div className="shrink-0 text-left num-tabular">
                    {other.free_washes_available > 0 ? (
                      <span className="rounded-full border border-champagne-border bg-champagne-soft px-2.5 py-0.5 text-[11px] font-bold text-champagne-light">
                        مجانية جاهزة ★
                      </span>
                    ) : (
                      <span className="rounded-full border border-petrol-accent/25 bg-petrol-soft px-2.5 py-0.5 text-[11px] font-semibold text-petrol-accent">
                        {other.current_stamps} / {other.paid_washes_required}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Recent Wash History & Receipts */}
        {card.wash_history && card.wash_history.length > 1 && (
          <section className="surface-card p-4">
            <h3 className="mb-3 text-xs font-bold text-ivory">سجل الزيارات والإيصالات السابقة</h3>
            <div className="divide-y divide-hairline text-xs">
              {card.wash_history.slice(0, 5).map((item) => (
                <div key={item.wash_id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-ivory">{item.wash_type_label}</span>
                      {item.is_free && (
                        <span className="rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                          مجانية
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-pewter num-tabular">
                      {formatArabicDate(item.created_at)} ·{' '}
                      <span className="font-mono" dir="ltr">
                        #{item.receipt_number}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(item)}
                    className="btn-secondary min-h-[34px] px-3 py-1 text-[11px]"
                  >
                    <Receipt className="h-3 w-3 text-champagne" />
                    <span>الإيصال</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Native Android/Chrome PWA Install Prompt */}
        {!pwa.isInstalled && pwa.canInstallNatively && (
          <section className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-ivory">تثبيت البطاقة على الشاشة الرئيسية</div>
                <p className="mt-0.5 text-[11px] text-silver">
                  وصول فوري لبطاقة سيارتك وإيصالاتك بضغطة واحدة دون إعادة مسح الكود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => pwa.promptInstall()}
                className="btn-secondary shrink-0 text-xs"
              >
                <Download className="h-3.5 w-3.5 text-champagne" />
                <span>تثبيت</span>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Slide-Up Digital Wash Receipt Sheet */}
      {activeReceipt && (
        <DigitalReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}

      {/* Staff PIN Redemption Slide-Up Modal */}
      {showPinModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-backdrop-fade"
          onClick={() => setShowPinModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-sm rounded-t-[24px] border border-hairlineStrong bg-carbon p-5 shadow-cardLux sm:rounded-panel"
          >
            <div className="mb-1 flex justify-center sm:hidden">
              <span className="h-1 w-10 rounded-full bg-white/15" />
            </div>

            <div className="flex items-start justify-between border-b border-hairline pb-3">
              <div>
                <h3 className="text-base font-bold text-ivory">استبدال الغسلة المجانية</h3>
                <p className="mt-0.5 text-xs text-silver">
                  يُرجى إدخال رمز الموظف المكون من 4 أرقام لتأكيد الخدمة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="rounded-control p-1.5 text-silver hover:bg-graphite hover:text-ivory"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                redeemPinMutation.mutate();
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ivory">نوع الغسيل</label>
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
                <label className="mb-1.5 block text-xs font-semibold text-ivory">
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
                  className="input-field font-mono text-center text-xl tracking-[0.55em] num-tabular"
                />
              </div>

              {redeemPinMutation.isError && (
                <p className="rounded-control border border-crimsonLux-border bg-crimsonLux-soft px-3 py-2 text-xs font-medium text-crimsonLux">
                  {(redeemPinMutation.error as Error).message}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="btn-secondary flex-1"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={pin.length !== 4 || redeemPinMutation.isPending}
                  className="btn-champagne flex-1"
                >
                  {redeemPinMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>جاري التأكيد...</span>
                    </>
                  ) : (
                    <span>تأكيد الاستبدال</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
