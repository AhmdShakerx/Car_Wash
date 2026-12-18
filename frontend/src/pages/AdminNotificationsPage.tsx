import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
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
  sent: { label: 'تم الإرسال', className: 'bg-sage-soft text-sage' },
  queued: { label: 'في الانتظار', className: 'bg-asphalt-soft text-asphalt' },
  failed: { label: 'فشل', className: 'bg-terracotta-soft text-terracotta' },
  no_subscription: { label: 'غير مشترك', className: 'bg-stoneBg text-slateMuted' },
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-charcoal">سجل الإشعارات المرسلة</h1>
            <p className="mt-0.5 text-xs text-slateMuted">
              متابعة حالة توصيل إشعارات الجاهزية، الغياب، والعروض لكل عميل.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="input-field w-auto text-xs"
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
              className="input-field w-auto text-xs"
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
              onClick={() => logsQuery.refetch()}
              className="btn-secondary py-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <section className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-hairline bg-stoneBg/70 text-xs font-semibold text-slateMuted">
                  <th className="px-4 py-3">العميل</th>
                  <th className="px-4 py-3">النوع</th>
                  <th className="px-4 py-3">المحتوى</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">التوقيت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {logsQuery.isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slateMuted">
                      جاري تحميل السجل...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slateMuted">
                      لا توجد إشعارات مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  logs.map((item) => {
                    const statusBadge = STATUS_META[item.status] ?? {
                      label: item.status,
                      className: 'bg-stoneBg text-slateMuted',
                    };

                    return (
                      <tr key={item.id} className="hover:bg-stoneBg/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-charcoal">
                            {item.vehicle?.owner_name ?? `سيارة #${item.vehicle_id}`}
                          </div>
                          <div className="text-xs text-slateMuted">
                            {item.vehicle?.car_model ?? ''}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-xs font-medium text-asphalt">
                          {TYPE_LABELS[item.type] ?? item.type}
                        </td>

                        <td className="max-w-md px-4 py-3">
                          <div className="text-xs font-semibold text-charcoal">{item.title}</div>
                          <div className="mt-0.5 text-xs text-slateMuted">{item.body}</div>
                          {item.error_message && (
                            <div className="mt-1 text-[11px] text-terracotta">
                              {item.error_message}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-control px-2 py-1 text-xs font-semibold ${statusBadge.className}`}
                          >
                            {statusBadge.label}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slateMuted">
                          {formatDateTime(item.sent_at ?? item.created_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-hairline px-4 py-3 text-xs text-slateMuted">
              <span>
                صفحة {meta.current_page} من {meta.last_page} (إجمالي {meta.total})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary px-2.5 py-1 text-xs"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary px-2.5 py-1 text-xs"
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
