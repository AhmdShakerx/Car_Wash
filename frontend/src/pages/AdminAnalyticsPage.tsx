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
import { Skeleton } from '../components/Skeleton';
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
            <h1 className="text-lg font-bold text-ivory">
              تحليلات الاحتفاظ بالعملاء، الاقتراب الجغرافي، والمحافظ الرقمية
            </h1>
            <p className="mt-0.5 text-xs text-silver">
              قياس أثر إشعارات الغياب، التفاعل ضمن نطاق المغسلة، وأكثر العملاء ولاءً.
            </p>
          </div>

          <button
            type="button"
            disabled={analyticsQuery.isFetching}
            onClick={() => analyticsQuery.refetch()}
            className="btn-secondary min-h-[36px] px-3 py-1.5 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-champagne ${
                analyticsQuery.isFetching ? 'animate-spin' : ''
              }`}
            />
            <span>تحديث المؤشرات</span>
          </button>
        </div>

        {analyticsQuery.isLoading || !data ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="surface-card space-y-4 p-5">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-8 w-8 rounded-control" />
                  </div>
                  <Skeleton className="h-9 w-24" />
                  <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-3">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                </div>
              ))}
            </div>
            <div className="surface-card space-y-3 p-5">
              <Skeleton className="h-4 w-48" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-20 rounded-control" />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Top 3 Core Analytics Cards */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* 1. Inactivity Return Rate */}
              <div className="surface-card space-y-3.5 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ivory">
                    معدل العودة بعد تنبيهات الغياب
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux">
                    <RotateCcw className="h-4 w-4" />
                  </div>
                </div>

                <div className="text-3xl font-bold text-emeraldLux num-tabular">
                  {data.inactivity_retention.return_rate_percent}%
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
                  <div
                    style={{
                      width: `${Math.min(100, data.inactivity_retention.return_rate_percent)}%`,
                    }}
                    className="h-full rounded-full bg-emeraldLux transition-all duration-300"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs num-tabular">
                  <div>
                    <div className="text-[11px] text-pewter">إجمالي التنبيهات</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.inactivity_retention.total_alerts}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-pewter">وصلت عبر Push</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.inactivity_retention.delivered_push_alerts}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-pewter">عادوا خلال 14 يوم</div>
                    <div className="mt-0.5 font-bold text-emeraldLux">
                      {data.inactivity_retention.returned_within_14d}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. 100m Geofence Proximity Engagement */}
              <div className="surface-card space-y-3.5 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ivory num-tabular">
                    تفاعل الاقتراب الجغرافي ({data.proximity_engagement.radius_meters}م)
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-petrol-accent/30 bg-petrol-soft text-petrol-accent">
                    <MapPin className="h-4 w-4" />
                  </div>
                </div>

                <div className="flex flex-wrap items-baseline gap-3 num-tabular">
                  <span className="text-3xl font-bold text-petrol-accent">
                    {data.proximity_engagement.engagement_rate_percent}%
                  </span>
                  <span className="text-xs text-silver">
                    تحول لغسلة خلال 48س:{' '}
                    <strong className="text-ivory">
                      {data.proximity_engagement.wash_conversion_percent}%
                    </strong>
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
                  <div
                    style={{
                      width: `${Math.min(100, data.proximity_engagement.engagement_rate_percent)}%`,
                    }}
                    className="h-full rounded-full bg-petrol-accent transition-all duration-300"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs num-tabular">
                  <div>
                    <div className="text-[11px] text-pewter">مرات الاقتراب</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.proximity_engagement.alerts_triggered}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-pewter">فتح البطاقة</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.proximity_engagement.card_opens}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-pewter">غسلوا خلال 48س</div>
                    <div className="mt-0.5 font-bold text-emeraldLux">
                      {data.proximity_engagement.washes_within_48h}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Native Apple & Google Wallet Adoption */}
              <div className="surface-card space-y-3.5 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ivory">
                    بطاقات Apple & Google Wallet
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-champagne-border bg-champagne-soft text-champagne-light">
                    <Wallet className="h-4 w-4" />
                  </div>
                </div>

                <div className="text-3xl font-bold text-champagne-light num-tabular">
                  {data.wallet_adoption.apple_wallet_passes +
                    data.wallet_adoption.google_wallet_passes}
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
                  <div className="h-full w-full rounded-full bg-gradient-to-l from-champagne-light to-champagne-deep opacity-70" />
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3 text-xs num-tabular">
                  <div>
                    <div className="text-[11px] text-pewter">Apple Wallet</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.wallet_adoption.apple_wallet_passes}{' '}
                      <span
                        className={`text-[10px] font-medium ${
                          data.wallet_adoption.apple_configured
                            ? 'text-emeraldLux'
                            : 'text-pewter'
                        }`}
                      >
                        ({data.wallet_adoption.apple_configured ? 'مفعّل' : 'قيد التفعيل'})
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-pewter">Google Wallet</div>
                    <div className="mt-0.5 font-bold text-ivory">
                      {data.wallet_adoption.google_wallet_passes}{' '}
                      <span
                        className={`text-[10px] font-medium ${
                          data.wallet_adoption.google_configured
                            ? 'text-emeraldLux'
                            : 'text-pewter'
                        }`}
                      >
                        ({data.wallet_adoption.google_configured ? 'مفعّل' : 'قيد التفعيل'})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 30-Day Wash Breakdown */}
            <section className="surface-card p-5">
              <div className="mb-3.5 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-champagne" />
                <h2 className="text-sm font-bold text-ivory">
                  توزيع أنواع خدمات الغسيل (آخر 30 يوماً)
                </h2>
              </div>
              {data.wash_breakdown_30d.length === 0 ? (
                <p className="text-xs text-silver">لا توجد غسلات مسجلة خلال آخر 30 يوماً.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {data.wash_breakdown_30d.map((row) => (
                    <div
                      key={row.wash_type}
                      className="rounded-card border border-hairline bg-obsidian/60 p-3.5 num-tabular"
                    >
                      <div className="text-xs font-semibold text-silver">
                        {WASH_TYPE_LABELS[row.wash_type as WashType] || row.wash_type}
                      </div>
                      <div className="mt-1.5 text-2xl font-bold text-ivory">{row.total}</div>
                      <div className="mt-0.5 text-[11px] text-champagne-light">
                        منها {row.free_count} مكافأة مجانية
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Top Active Customers */}
            <section className="surface-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-hairline px-5 py-4">
                <Users className="h-4 w-4 text-petrol-accent" />
                <h2 className="text-sm font-bold text-ivory">
                  أكثر العملاء ولاءً ونشاطاً (شامل الحسابات متعددة المركبات)
                </h2>
              </div>

              {data.top_customers.length === 0 ? (
                <div className="p-8 text-center text-xs text-silver">
                  لا توجد بيانات زيارات كافية بعد.
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="divide-y divide-hairline md:hidden">
                    {data.top_customers.map((cust, index) => (
                      <div key={`${cust.owner_phone}-${index}`} className="space-y-2 p-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-ivory">
                              <span className="text-pewter num-tabular">#{index + 1}</span>
                              <span>{cust.owner_name}</span>
                              {cust.is_vip && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                                  <Crown className="h-2.5 w-2.5" />
                                  VIP
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-pewter num-tabular" dir="ltr">
                              {cust.owner_phone}
                            </div>
                          </div>
                          <div className="text-left num-tabular">
                            <div className="text-sm font-bold text-petrol-accent">
                              {cust.total_washes} غسلة
                            </div>
                            <div className="text-[11px] text-champagne-light">
                              {cust.total_free_redeemed} مجانية
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1 rounded-control border border-hairline bg-obsidian/50 px-3 py-2 text-[11px] text-silver">
                          {cust.vehicles.map((v) => (
                            <div key={v.id} className="flex items-center justify-between gap-2 num-tabular">
                              <span className="truncate text-ivory/90">
                                {v.car_model}
                                {v.plate_number ? ` (${v.plate_number})` : ''}
                              </span>
                              <span className="shrink-0 text-pewter">{v.total_washes} غسلة</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-right text-sm">
                      <thead>
                        <tr className="border-b border-hairline bg-graphite/60 text-xs font-semibold text-silver">
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">العميل</th>
                          <th className="px-4 py-3">المركبات المسجلة</th>
                          <th className="px-4 py-3">إجمالي الغسلات</th>
                          <th className="px-4 py-3">المجانية المستبدلة</th>
                          <th className="px-4 py-3">آخر زيارة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {data.top_customers.map((cust, index) => (
                          <tr
                            key={`${cust.owner_phone}-${index}`}
                            className="transition-colors hover:bg-graphite/40"
                          >
                            <td className="px-4 py-3.5 text-xs font-bold text-pewter num-tabular">
                              {index + 1}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5 font-semibold text-ivory">
                                <span>{cust.owner_name}</span>
                                {cust.is_vip && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                                    <Crown className="h-2.5 w-2.5" />
                                    VIP
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] text-pewter num-tabular" dir="ltr">
                                {cust.owner_phone}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs">
                              <div className="space-y-1 num-tabular">
                                {cust.vehicles.map((v) => (
                                  <div key={v.id} className="text-ivory/90">
                                    {v.car_model}
                                    {v.plate_number ? ` (${v.plate_number})` : ''}{' '}
                                    <span className="text-[11px] text-pewter">
                                      — {v.total_washes} غسلة
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 font-bold text-petrol-accent num-tabular">
                              {cust.total_washes}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-champagne-light num-tabular">
                              {cust.total_free_redeemed}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-silver num-tabular">
                              {formatDateAr(cust.last_wash_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
