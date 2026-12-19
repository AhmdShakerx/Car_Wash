import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { Skeleton } from '../components/Skeleton';
import { api } from '../lib/api';
import type { NotificationStatus, NotificationType } from '../types/api';

const TYPE_LABELS: Record<NotificationType, string> = {
  inactivity: 'تذكير غياب (مرحلة 1)',
  inactivity_stage2: 'عرض غياب (مرحلة 2)',
  proximity: 'اقتراب جغرافي (100م)',
  manual_broadcast: 'إشعار جماعي',
  car_ready: 'السيارة جاهزة',
  reward_unlocked: 'فتح غسلة مجانية',
};

const STATUS_META: Record<NotificationStatus, { label: string; className: string }> = {
  sent: {
    label: 'تم الإرسال',
    className: 'border-emeraldLux-border bg-emeraldLux-soft text-emeraldLux',
  },
  queued: {
    label: 'في الانتظار',
    className: 'border-petrol-accent/30 bg-petrol-soft text-petrol-accent',
  },
  failed: {
    label: 'فشل',
    className: 'border-crimsonLux-border bg-crimsonLux-soft text-crimsonLux',
  },
  no_subscription: {
    label: 'غير مشترك',
    className: 'border-hairline bg-obsidian/70 text-pewter',
  },
};

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminNotificationsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');

  const logsQuery = useQuery({
    queryKey: ['admin', 'notification-logs', page, status, type],
    queryFn: () => api.getNotificationLogs(page, status, type),
  });

  const logs = logsQuery.data?.data ?? [];
  const meta = logsQuery.data?.meta;

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-ivory">سجل الإشعارات والتنبيهات</h1>
            <p className="mt-0.5 text-xs text-silver">
              متابعة حالة توصيل إشعارات الجاهزية، الاقتراب الجغرافي، والعروض لكل عميل.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="input-field min-h-[36px] w-auto py-1.5 text-xs"
            >
              <option value="">كل الحالات</option>
              <option value="sent">تم الإرسال</option>
              <option value="queued">في الانتظار</option>
              <option value="failed">فشل</option>
              <option value="no_subscription">غير مشترك</option>
            </select>

            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="input-field min-h-[36px] w-auto py-1.5 text-xs"
            >
              <option value="">كل الأنواع</option>
              <option value="car_ready">السيارة جاهزة</option>
              <option value="proximity">اقتراب جغرافي (100م)</option>
              <option value="manual_broadcast">إشعار جماعي</option>
              <option value="inactivity">تذكير غياب (مرحلة 1)</option>
              <option value="inactivity_stage2">عرض غياب (مرحلة 2)</option>
              <option value="reward_unlocked">فتح غسلة مجانية</option>
            </select>

            <button
              type="button"
              disabled={logsQuery.isFetching}
              onClick={() => logsQuery.refetch()}
              className="btn-secondary min-h-[36px] px-3 py-1.5 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-champagne ${
                  logsQuery.isFetching ? 'animate-spin' : ''
                }`}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <section className="surface-card overflow-hidden">
          {logsQuery.isLoading ? (
            <div className="divide-y divide-hairline">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-3/4" />
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="p-10 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-hairlineStrong bg-graphite text-silver">
                <Bell className="h-5 w-5" />
              </div>
              <div className="text-sm font-bold text-ivory">لا توجد إشعارات مسجلة</div>
              <p className="mt-1 text-xs text-silver">
                ستظهر هنا كافة الإشعارات المرسلة للعملاء مع حالة توصيلها وتوقيتها.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Notification Cards (Zero Horizontal Overflow) */}
              <div className="divide-y divide-hairline md:hidden">
                {logs.map((item) => {
                  const statusBadge = STATUS_META[item.status] ?? {
                    label: item.status,
                    className: 'border-hairline bg-obsidian/70 text-pewter',
                  };
                  return (
                    <div key={item.id} className="space-y-2 p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-ivory">
                            {item.vehicle?.owner_name ?? `مركبة #${item.vehicle_id}`}
                          </div>
                          <div className="text-[11px] text-pewter">
                            {item.vehicle?.car_model ?? ''}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-petrol-accent">
                          {TYPE_LABELS[item.type] ?? item.type}
                        </span>
                        <span className="text-pewter num-tabular">
                          {formatDateTime(item.sent_at ?? item.created_at)}
                        </span>
                      </div>

                      <div className="rounded-control border border-hairline bg-obsidian/55 px-3 py-2">
                        <div className="font-semibold text-ivory">{item.title}</div>
                        <div className="mt-0.5 leading-relaxed text-silver">{item.body}</div>
                        {item.error_message && (
                          <div className="mt-1 text-[11px] text-crimsonLux">
                            {item.error_message}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-right text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-graphite/60 text-xs font-semibold text-silver">
                      <th className="px-4 py-3.5">العميل</th>
                      <th className="px-4 py-3.5">النوع</th>
                      <th className="px-4 py-3.5">المحتوى</th>
                      <th className="px-4 py-3.5">الحالة</th>
                      <th className="px-4 py-3.5">التوقيت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {logs.map((item) => {
                      const statusBadge = STATUS_META[item.status] ?? {
                        label: item.status,
                        className: 'border-hairline bg-obsidian/70 text-pewter',
                      };

                      return (
                        <tr key={item.id} className="transition-colors hover:bg-graphite/40">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-ivory">
                              {item.vehicle?.owner_name ?? `مركبة #${item.vehicle_id}`}
                            </div>
                            <div className="text-xs text-silver">
                              {item.vehicle?.car_model ?? ''}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-xs font-semibold text-petrol-accent">
                            {TYPE_LABELS[item.type] ?? item.type}
                          </td>

                          <td className="max-w-md px-4 py-3.5">
                            <div className="text-xs font-semibold text-ivory">{item.title}</div>
                            <div className="mt-0.5 text-xs text-silver">{item.body}</div>
                            {item.error_message && (
                              <div className="mt-1 text-[11px] text-crimsonLux">
                                {item.error_message}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-silver num-tabular">
                            {formatDateTime(item.sent_at ?? item.created_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {meta && meta.last_page > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-3 text-xs text-silver num-tabular">
              <span>
                صفحة {meta.current_page} من {meta.last_page} (إجمالي {meta.total})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
