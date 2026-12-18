import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  Calendar,
  Car,
  CheckCircle2,
  Download,
  Gift,
  KeyRound,
  Megaphone,
  Share,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { StampGrid } from '../components/StampGrid';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { api } from '../lib/api';
import { isPushSupported, subscribeBrowserToPush } from '../lib/push';
import { WASH_TYPE_LABELS, type WashType } from '../types/api';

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

export function CustomerCardPage() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const pwa = usePwaInstall();

  const [pushStatus, setPushStatus] = useState<'idle' | 'loading' | 'subscribed' | 'error'>('idle');
  const [pushError, setPushError] = useState<string | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [redeemWashType, setRedeemWashType] = useState<WashType>('full');
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  const cardQuery = useQuery({
    queryKey: ['public-card', token],
    queryFn: () => api.getPublicCard(token),
    enabled: Boolean(token),
    retry: 1,
  });

  const redeemPinMutation = useMutation({
    mutationFn: () => api.redeemWithPin(token, { pin, wash_type: redeemWashType }),
    onSuccess: (res) => {
      setPinMessage(res.message);
      setPin('');
      setShowPinModal(false);
      queryClient.invalidateQueries({ queryKey: ['public-card', token] });
    },
  });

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

  return (
    <div className="min-h-screen bg-stoneBg px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-md space-y-4">
        {/* Top Editorial Brand Bar */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-control bg-asphalt text-alabaster">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-wide text-charcoal">
                بطاقة الولاء الرقمية
              </div>
              <div className="text-[11px] text-slateMuted">بدون تسجيل دخول</div>
            </div>
          </div>

          <span className="rounded-control border border-hairline bg-alabaster px-2.5 py-1 text-xs font-semibold text-asphalt">
            إجمالي الغسلات: {card.loyalty.total_washes}
          </span>
        </div>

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
              {card.plate_number && (
                <div className="shrink-0 rounded-control border border-alabaster/25 bg-alabaster/10 px-2.5 py-1 text-xs font-semibold tracking-wider">
                  {card.plate_number}
                </div>
              )}
            </div>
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

            {/* Last Wash Info */}
            <div className="flex items-center justify-between rounded-control border border-hairline bg-stoneBg/70 px-3.5 py-3 text-xs">
              <div className="flex items-center gap-2 text-slateMuted">
                <Calendar className="h-4 w-4 text-asphalt" />
                <span>آخر غسلة</span>
              </div>
              {card.last_wash ? (
                <div className="text-left font-medium text-charcoal">
                  <span>{formatArabicDate(card.last_wash.at)}</span>
                  {card.last_wash.type_label && (
                    <span className="mr-1.5 rounded bg-alabaster px-1.5 py-0.5 text-[11px] text-asphalt border border-hairline">
                      {card.last_wash.type_label}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-slateMuted">لا توجد غسلات مسجلة بعد</span>
              )}
            </div>
          </div>
        </section>

        {/* Web Push Opt-In Card */}
        <section className="surface-card p-4">
          {isSubscribed ? (
            <div className="flex items-center gap-3 text-sage">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-sage-soft">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold">الإشعارات مفعلة ✓</div>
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
                  <div className="text-sm font-bold text-charcoal">تنبيهات جاهزية السيارة</div>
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
                  ملاحظة: على آيفون (iOS)، أضف البطاقة للشاشة الرئيسية أولاً لتفعيل الإشعارات.
                </p>
              )}

              {pushError && <p className="text-xs font-medium text-terracotta">{pushError}</p>}
            </div>
          )}
        </section>

        {/* PWA Add to Home Screen Prompt */}
        {!pwa.isInstalled && (pwa.canInstallNatively || pwa.isIos) && (
          <section className="surface-card p-4">
            {pwa.canInstallNatively ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-charcoal">أضف البطاقة للشاشة الرئيسية</div>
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
                  لحفظ البطاقة على شاشة الآيفون وتفعيل الإشعارات: اضغط على زر{' '}
                  <strong className="text-charcoal">المشاركة (Share)</strong> بالأسفل ثم اختر{' '}
                  <strong className="text-charcoal">إضافة إلى الشاشة الرئيسية</strong>.
                </p>
              </div>
            )}
          </section>
        )}
      </div>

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
