import { useQuery } from '@tanstack/react-query';
import {
  Crown,
  MapPin,
  RefreshCw,
  RotateCcw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { api } from '../lib/api';
import { WASH_TYPE_LABELS, type WashType } from '../types/api';

function formatDateAr(iso: string | null): string {
  if (!iso) return '—';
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

export function AdminAnalyticsPage() {
  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: () => api.getAnalytics(),
  });

  const data = analyticsQuery.data;

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-charcoal">
              تحليلات العودة، الاقتراب الجغرافي (100م)، وأفضل العملاء
            </h1>
            <p className="mt-0.5 text-xs text-slateMuted">
              قياس أثر إشعارات الغياب، وتفاعل العملاء مع نطاق الـ 100 متر حول المغسلة، ومحافظ الهاتف.
            </p>
          </div>

          <button
            type="button"
            onClick={() => analyticsQuery.refetch()}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث الأرقام</span>
          </button>
        </div>

        {analyticsQuery.isLoading || !data ? (
          <div className="surface-card p-10 text-center text-sm text-slateMuted">
            جاري احتساب التحليلات...
          </div>
        ) : (
          <>
            {/* Top 3 Core Analytics Cards */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* 1. Inactivity Return Rate */}
              <div className="surface-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal">
                    معدل العودة بعد تنبيهات الغياب
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-control bg-sage-soft text-sage">
                    <RotateCcw className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-sage">
                  {data.inactivity_retention.return_rate_percent}%
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs">
                  <div>
                    <div className="text-[11px] text-slateMuted">إجمالي التنبيهات</div>
                    <div className="font-bold text-charcoal">
                      {data.inactivity_retention.total_alerts}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slateMuted">وصلت عبر Push</div>
                    <div className="font-bold text-charcoal">
                      {data.inactivity_retention.delivered_push_alerts}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slateMuted">عادوا خلال 14 يوم</div>
                    <div className="font-bold text-sage">
                      {data.inactivity_retention.returned_within_14d}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. 100m Geofence Proximity Engagement */}
              <div className="surface-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal">
                    التفاعل مع إشعارات الاقتراب ({data.proximity_engagement.radius_meters}م)
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-control bg-asphalt-soft text-asphalt">
                    <MapPin className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold text-asphalt">
                    {data.proximity_engagement.engagement_rate_percent}%
                  </span>
                  <span className="text-xs text-slateMuted">
                    تحول لغسلة خلال 48س:{' '}
                    <strong className="text-charcoal">
                      {data.proximity_engagement.wash_conversion_percent}%
                    </strong>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs">
                  <div>
                    <div className="text-[11px] text-slateMuted">مرات الاقتراب</div>
                    <div className="font-bold text-charcoal">
                      {data.proximity_engagement.alerts_triggered}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slateMuted">فتح البطاقة</div>
                    <div className="font-bold text-charcoal">
                      {data.proximity_engagement.card_opens}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slateMuted">غسلوا خلال 48س</div>
                    <div className="font-bold text-sage">
                      {data.proximity_engagement.washes_within_48h}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Native Apple & Google Wallet Adoption */}
              <div className="surface-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal">
                    اعتماد بطاقات Apple & Google Wallet
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-control bg-amberBrush-soft text-amberBrush">
                    <Wallet className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-charcoal">
                  {data.wallet_adoption.apple_wallet_passes +
                    data.wallet_adoption.google_wallet_passes}
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3 text-xs">
                  <div>
                    <div className="text-[11px] text-slateMuted">Apple Wallet (.pkpass)</div>
                    <div className="font-bold text-charcoal">
                      {data.wallet_adoption.apple_wallet_passes}{' '}
                      <span className="text-[10px] font-normal text-slateMuted">
                        ({data.wallet_adoption.apple_configured ? 'مفعّل' : 'غير مفعّل'})
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slateMuted">Google Wallet</div>
                    <div className="font-bold text-charcoal">
                      {data.wallet_adoption.google_wallet_passes}{' '}
                      <span className="text-[10px] font-normal text-slateMuted">
                        ({data.wallet_adoption.google_configured ? 'مفعّل' : 'غير مفعّل'})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 30-Day Wash Breakdown */}
            <section className="surface-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-asphalt" />
                <h2 className="text-sm font-bold text-charcoal">
                  توزيع أنواع الغسيل (آخر 30 يوماً)
                </h2>
              </div>
              {data.wash_breakdown_30d.length === 0 ? (
                <p className="text-xs text-slateMuted">لا توجد غسلات مسجلة خلال آخر 30 يوماً.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {data.wash_breakdown_30d.map((row) => (
                    <div
                      key={row.wash_type}
                      className="rounded-control border border-hairline bg-stoneBg/50 p-3"
                    >
                      <div className="text-xs font-semibold text-slateMuted">
                        {WASH_TYPE_LABELS[row.wash_type as WashType] || row.wash_type}
                      </div>
                      <div className="mt-1 text-xl font-bold text-charcoal">{row.total}</div>
                      <div className="mt-0.5 text-[11px] text-amberBrush">
                        منها {row.free_count} مجانية
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Top Active Customers (Aggregated across multi-vehicle accounts) */}
            <section className="surface-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-hairline px-5 py-4">
                <Users className="h-4 w-4 text-asphalt" />
                <h2 className="text-sm font-bold text-charcoal">
                  أكثر العملاء نشاطاً (شامل الحسابات متعددة السيارات)
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-right text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-stoneBg/70 text-xs font-semibold text-slateMuted">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">العميل</th>
                      <th className="px-4 py-3">السيارات المسجلة</th>
                      <th className="px-4 py-3">إجمالي الغسلات</th>
                      <th className="px-4 py-3">المجانية المستبدلة</th>
                      <th className="px-4 py-3">آخر زيارة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {data.top_customers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-slateMuted">
                          لا توجد بيانات عملاء بعد.
                        </td>
                      </tr>
                    ) : (
                      data.top_customers.map((cust, index) => (
                        <tr key={`${cust.owner_phone}-${index}`} className="hover:bg-stoneBg/40">
                          <td className="px-4 py-3 text-xs font-bold text-slateMuted">
                            {index + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 font-semibold text-charcoal">
                              <span>{cust.owner_name}</span>
                              {cust.is_vip && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amberBrush px-1.5 py-0.5 text-[10px] font-bold text-alabaster">
                                  <Crown className="h-2.5 w-2.5" />
                                  VIP
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slateMuted" dir="ltr">
                              {cust.owner_phone}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="space-y-1">
                              {cust.vehicles.map((v) => (
                                <div key={v.id} className="text-charcoal">
                                  {v.car_model}
                                  {v.plate_number ? ` (${v.plate_number})` : ''}{' '}
                                  <span className="text-[11px] text-slateMuted">
                                    — {v.total_washes} غسلة
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-bold text-asphalt">{cust.total_washes}</td>
                          <td className="px-4 py-3 text-xs font-semibold text-amberBrush">
                            {cust.total_free_redeemed}
                          </td>
                          <td className="px-4 py-3 text-xs text-slateMuted">
                            {formatDateAr(cust.last_wash_at)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
