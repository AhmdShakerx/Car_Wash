import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  CarFront,
  CheckCircle2,
  Clock,
  Crown,
  Droplets,
  Edit3,
  Gift,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Send,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { BroadcastModal } from '../components/BroadcastModal';
import { DigitalReceiptModal } from '../components/DigitalReceiptModal';
import { QrCardModal } from '../components/QrCardModal';
import { StampGrid } from '../components/StampGrid';
import { Toast, type ToastMessage } from '../components/Toast';
import { VehicleFormModal } from '../components/VehicleFormModal';
import { WashLogModal } from '../components/WashLogModal';
import { ApiError, api } from '../lib/api';
import type { Vehicle, VehicleFilter, WashReceipt, WashType } from '../types/api';

function formatRelativeDays(days: number | null): string {
  if (days === null) return 'لم يغسل بعد';
  if (days === 0) return 'اليوم';
  if (days === 1) return 'منذ يوم';
  if (days === 2) return 'منذ يومين';
  return `منذ ${days} يوم`;
}

export function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<VehicleFilter>('all');
  const [search, setSearch] = useState('');
  const [fastScanInput, setFastScanInput] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [washVehicle, setWashVehicle] = useState<Vehicle | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<WashReceipt | null>(null);

  const [qrVehicle, setQrVehicle] = useState<Vehicle | null>(null);
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    editing: Vehicle | null;
    prefillOwner?: { owner_name: string; owner_phone: string } | null;
  }>({
    open: false,
    editing: null,
    prefillOwner: null,
  });
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4500);
  };

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api.getStats(),
  });

  const vehiclesQuery = useQuery({
    queryKey: ['admin', 'vehicles', filter, search],
    queryFn: () => api.getVehicles(filter, search),
  });

  const vehicles = vehiclesQuery.data ?? [];

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] });
  };

  const fastScanMutation = useMutation({
    mutationFn: (q: string) => api.fastLookupVehicle(q),
    onSuccess: (res) => {
      setFastScanInput('');
      setDuplicateWarning(
        res.duplicate_today
          ? 'تنبيه: تم تسجيل غسلة لهذه السيارة اليوم بالفعل! يمكنك المتابعة أو الإلغاء.'
          : null
      );
      setWashVehicle(res.vehicle);
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const createMutation = useMutation({
    mutationFn: api.createVehicle,
    onSuccess: (created) => {
      setFormModalState({ open: false, editing: null, prefillOwner: null });
      refreshAll();
      setQrVehicle(created);
      notify('success', 'تم إضافة السيارة وتوليد بطاقة QR بنجاح.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof api.updateVehicle>[1] }) =>
      api.updateVehicle(id, payload),
    onSuccess: () => {
      setFormModalState({ open: false, editing: null, prefillOwner: null });
      refreshAll();
      notify('success', 'تم تحديث بيانات السيارة.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteVehicle(id),
    onSuccess: () => {
      refreshAll();
      notify('success', 'تم حذف السيارة.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const logWashMutation = useMutation({
    mutationFn: ({
      id,
      washType,
      notes,
      forceDuplicate,
    }: {
      id: number;
      washType: WashType;
      notes: string;
      forceDuplicate?: boolean;
    }) =>
      api.logWash(id, {
        wash_type: washType,
        notes: notes || undefined,
        force_duplicate: forceDuplicate,
      }),
    onSuccess: (res) => {
      setWashVehicle(null);
      setDuplicateWarning(null);
      refreshAll();
      notify('success', res.message);
      if (res.receipt) {
        setLatestReceipt(res.receipt);
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.payload?.duplicate_warning) {
        setDuplicateWarning(err.message);
        return;
      }
      notify('error', (err as Error).message);
    },
  });

  const redeemMutation = useMutation({
    mutationFn: ({ id, washType, notes }: { id: number; washType: WashType; notes: string }) =>
      api.redeemFreeWash(id, { wash_type: washType, notes: notes || undefined }),
    onSuccess: (res) => {
      setWashVehicle(null);
      setDuplicateWarning(null);
      refreshAll();
      notify('success', res.message);
      if (res.receipt) {
        setLatestReceipt(res.receipt);
      }
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const carReadyMutation = useMutation({
    mutationFn: (id: number) => api.notifyCarReady(id),
    onSuccess: (res) => {
      notify(res.status === 'sent' ? 'success' : 'error', res.message);
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const broadcastMutation = useMutation({
    mutationFn: ({ title, body }: { title: string; body: string }) =>
      api.broadcastNotification({ vehicle_ids: selectedIds, title, body }),
    onSuccess: (res) => {
      setShowBroadcast(false);
      setSelectedIds([]);
      notify(
        'success',
        `${res.message} (بدون اشتراك: ${res.summary.no_subscription})`
      );
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const visibleIds = useMemo(() => vehicles.map((v) => v.id), [vehicles]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const stats = statsQuery.data;
  const inactivityLabel = stats?.inactivity_days ?? 21;

  const filterTabs: Array<{ key: VehicleFilter; label: string; count?: number }> = [
    { key: 'all', label: 'الكل', count: stats?.total_vehicles },
    { key: 'inactive', label: `غابوا +${inactivityLabel} يوم`, count: stats?.inactive_count },
    { key: 'near_free', label: 'قريبين من المجانية', count: stats?.near_free_count },
    { key: 'has_free', label: 'ليهم غسلة مجانية', count: stats?.free_ready_count },
    { key: 'vip', label: 'عملاء VIP ★', count: stats?.vip_count },
  ];

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Top KPI Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slateMuted">غسلات اليوم</div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-2xl font-bold text-charcoal">
                {stats?.today_washes ?? '—'}
              </span>
              {stats?.is_off_peak_now && (
                <span className="inline-flex items-center gap-1 rounded bg-sage-soft px-1.5 py-0.5 text-[10px] font-bold text-sage">
                  <Clock className="h-3 w-3" />
                  وقت هادئ نشط
                </span>
              )}
            </div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slateMuted">إجمالي السيارات</div>
            <div className="mt-1.5 text-2xl font-bold text-charcoal">
              {stats?.total_vehicles ?? '—'}
            </div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slateMuted">
              غابوا +{inactivityLabel} يوم
            </div>
            <div className="mt-1.5 text-2xl font-bold text-terracotta">
              {stats?.inactive_count ?? '—'}
            </div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slateMuted">غسلات مجانية جاهزة</div>
            <div className="mt-1.5 text-2xl font-bold text-amberBrush">
              {stats?.free_ready_count ?? '—'}
            </div>
          </div>
          <div className="surface-card col-span-2 p-4 lg:col-span-1">
            <div className="text-xs font-medium text-slateMuted">بطاقات Apple/Google Wallet</div>
            <div className="mt-1.5 flex items-center gap-2 text-2xl font-bold text-asphalt">
              <Wallet className="h-5 w-5" />
              <span>{stats?.wallet_passes_count ?? 0}</span>
            </div>
          </div>
        </section>

        {/* Fast Cashier Scan Bar (QR Scanner / URL / Plate / Phone -> Instant Wash Modal) */}
        <section className="surface-card border-asphalt/25 bg-asphalt/5 p-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (fastScanInput.trim()) {
                fastScanMutation.mutate(fastScanInput.trim());
              }
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-asphalt sm:shrink-0">
              <ScanLine className="h-4 w-4" />
              <span>مسح سريع للكاشير (QR / لوحة / هاتف):</span>
            </div>
            <input
              value={fastScanInput}
              onChange={(e) => setFastScanInput(e.target.value)}
              placeholder="امسح كود QR بالباركود سكانر أو أدخل رقم اللوحة أو الهاتف واضغط Enter..."
              className="input-field flex-1 bg-alabaster text-xs"
            />
            <button
              type="submit"
              disabled={!fastScanInput.trim() || fastScanMutation.isPending}
              className="btn-primary py-2 text-xs sm:shrink-0"
            >
              <Droplets className="h-3.5 w-3.5" />
              <span>{fastScanMutation.isPending ? 'جاري البحث...' : 'فتح وتسجيل غسلة'}</span>
            </button>
          </form>
        </section>

        {/* Controls Bar: Filter Tabs + Search + Add Button */}
        <section className="surface-card p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {filterTabs.map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-asphalt bg-asphalt text-alabaster'
                        : 'border-hairline bg-stoneBg/70 text-charcoal hover:bg-stoneBg'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] ${
                          active ? 'bg-alabaster/20 text-alabaster' : 'bg-alabaster text-slateMuted'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateMuted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث بالاسم، الهاتف، الموديل، اللوحة..."
                  className="input-field pr-9"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setFormModalState({ open: true, editing: null, prefillOwner: null })
                }
                className="btn-primary"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة سيارة</span>
              </button>
            </div>
          </div>

          {/* Selection Action Bar */}
          {selectedIds.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-asphalt/30 bg-asphalt-soft px-3.5 py-2.5">
              <div className="text-xs font-semibold text-asphalt">
                تم تحديد {selectedIds.length} سيارة
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="btn-secondary py-1.5 text-xs"
                >
                  إلغاء التحديد
                </button>
                <button
                  type="button"
                  onClick={() => setShowBroadcast(true)}
                  className="btn-primary py-1.5 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>إرسال إشعار للمحددين ({selectedIds.length})</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Vehicles Table */}
        <section className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-hairline bg-stoneBg/70 text-xs font-semibold text-slateMuted">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-hairline accent-asphalt"
                      aria-label="تحديد الكل"
                    />
                  </th>
                  <th className="px-4 py-3">العميل والسيارة</th>
                  <th className="px-4 py-3">طوابع الولاء</th>
                  <th className="px-4 py-3">آخر غسلة</th>
                  <th className="px-4 py-3">القنوات المفعلة</th>
                  <th className="px-4 py-3 text-left">إجراءات سريعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {vehiclesQuery.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slateMuted">
                      جاري تحميل السيارات...
                    </td>
                  </tr>
                ) : vehicles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slateMuted">
                      لا توجد سيارات مطابقة لهذا الفلتر حالياً.
                    </td>
                  </tr>
                ) : (
                  vehicles.map((vehicle) => {
                    const checked = selectedIds.includes(vehicle.id);
                    return (
                      <tr
                        key={vehicle.id}
                        className={`transition-colors hover:bg-stoneBg/40 ${
                          checked ? 'bg-asphalt-soft/40' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOne(vehicle.id)}
                            className="h-4 w-4 rounded border-hairline accent-asphalt"
                            aria-label={`تحديد ${vehicle.owner_name}`}
                          />
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-charcoal">
                              {vehicle.owner_name}
                            </span>
                            {vehicle.is_vip && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amberBrush px-1.5 py-0.5 text-[10px] font-bold text-alabaster">
                                <Crown className="h-2.5 w-2.5" />
                                {vehicle.vip_tier_label || 'VIP'}
                              </span>
                            )}
                            {(vehicle.customer_vehicles_count ?? 1) > 1 && (
                              <button
                                type="button"
                                onClick={() => setSearch(vehicle.owner_phone)}
                                className="rounded border border-asphalt/30 bg-asphalt-soft px-1.5 py-0.5 text-[10px] font-semibold text-asphalt hover:bg-asphalt hover:text-alabaster"
                                title="عرض كل سيارات هذا العميل"
                              >
                                {vehicle.customer_vehicles_count} سيارات مرتبطة
                              </button>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slateMuted">
                            {vehicle.car_model}
                            {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ''}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slateMuted" dir="ltr">
                            {vehicle.owner_phone}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="space-y-1.5">
                            <StampGrid
                              compact
                              currentStamps={vehicle.current_stamps}
                              requiredStamps={vehicle.paid_washes_required}
                              freeWashesAvailable={vehicle.free_washes_available}
                            />
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-slateMuted">
                                إجمالي: {vehicle.total_washes}
                              </span>
                              {vehicle.free_washes_available > 0 && (
                                <span className="inline-flex items-center gap-1 rounded bg-amberBrush-soft px-1.5 py-0.5 font-semibold text-amberBrush">
                                  <Gift className="h-3 w-3" />
                                  غسلة مجانية جاهزة ({vehicle.free_washes_available})
                                </span>
                              )}
                              {vehicle.is_near_free && (
                                <span className="rounded bg-sage-soft px-1.5 py-0.5 font-semibold text-sage">
                                  باقي غسلة واحدة
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-xs">
                          <div
                            className={`font-medium ${
                              vehicle.is_inactive ? 'text-terracotta' : 'text-charcoal'
                            }`}
                          >
                            {formatRelativeDays(vehicle.days_since_last_wash)}
                          </div>
                          {vehicle.last_wash_type_label && (
                            <div className="mt-0.5 text-[11px] text-slateMuted">
                              {vehicle.last_wash_type_label}
                            </div>
                          )}
                          {vehicle.washed_today && (
                            <span className="mt-1 inline-block rounded bg-amberBrush-soft px-1.5 py-0.5 text-[10px] font-semibold text-amberBrush">
                              غُسلت اليوم
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs">
                          <div className="flex flex-wrap items-center gap-1">
                            {vehicle.has_push_subscription ? (
                              <span className="inline-flex items-center gap-1 rounded-control bg-sage-soft px-2 py-0.5 text-[11px] font-medium text-sage">
                                <Bell className="h-3 w-3" />
                                Push
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-control bg-stoneBg px-2 py-0.5 text-[11px] font-medium text-slateMuted">
                                <BellOff className="h-3 w-3" />
                                بدون Push
                              </span>
                            )}
                            {vehicle.has_apple_wallet && (
                              <span className="rounded bg-charcoal px-1.5 py-0.5 text-[10px] font-bold text-alabaster">
                                Apple Wallet
                              </span>
                            )}
                            {vehicle.has_google_wallet && (
                              <span className="rounded bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                Google Wallet
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDuplicateWarning(null);
                                setWashVehicle(vehicle);
                              }}
                              className="btn-primary px-2.5 py-1.5 text-xs"
                            >
                              <Droplets className="h-3.5 w-3.5" />
                              <span>+ تسجيل غسلة</span>
                            </button>

                            <button
                              type="button"
                              disabled={carReadyMutation.isPending}
                              onClick={() => carReadyMutation.mutate(vehicle.id)}
                              className="btn-sage px-2.5 py-1.5 text-xs"
                              title="إرسال إشعار فوري للعميل بأن السيارة جاهزة للاستلام"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>العربية جاهزة</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setQrVehicle(vehicle)}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                              title="عرض وتحميل كود QR"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              <span>QR</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setFormModalState({
                                  open: true,
                                  editing: null,
                                  prefillOwner: {
                                    owner_name: vehicle.owner_name,
                                    owner_phone: vehicle.owner_phone,
                                  },
                                })
                              }
                              className="rounded-control border border-hairline p-1.5 text-asphalt hover:bg-asphalt-soft"
                              title="إضافة سيارة أخرى لنفس العميل (نفس رقم الهاتف)"
                            >
                              <CarFront className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setFormModalState({
                                  open: true,
                                  editing: vehicle,
                                  prefillOwner: null,
                                })
                              }
                              className="rounded-control border border-hairline p-1.5 text-slateMuted hover:bg-stoneBg hover:text-charcoal"
                              title="تعديل"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`حذف سيارة ${vehicle.owner_name} نهائياً؟`)) {
                                  deleteMutation.mutate(vehicle.id);
                                }
                              }}
                              className="rounded-control border border-hairline p-1.5 text-slateMuted hover:border-terracotta/40 hover:bg-terracotta-soft hover:text-terracotta"
                              title="حذف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {washVehicle && (
        <WashLogModal
          vehicle={washVehicle}
          duplicateWarning={duplicateWarning}
          isSubmitting={logWashMutation.isPending || redeemMutation.isPending}
          onClose={() => {
            setWashVehicle(null);
            setDuplicateWarning(null);
          }}
          onLogWash={(washType, notes, forceDuplicate) =>
            logWashMutation.mutate({ id: washVehicle.id, washType, notes, forceDuplicate })
          }
          onRedeemFree={(washType, notes) =>
            redeemMutation.mutate({ id: washVehicle.id, washType, notes })
          }
        />
      )}

      {latestReceipt && (
        <DigitalReceiptModal receipt={latestReceipt} onClose={() => setLatestReceipt(null)} />
      )}

      {qrVehicle && <QrCardModal vehicle={qrVehicle} onClose={() => setQrVehicle(null)} />}

      {formModalState.open && (
        <VehicleFormModal
          initial={formModalState.editing}
          prefillOwner={formModalState.prefillOwner}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onClose={() =>
            setFormModalState({ open: false, editing: null, prefillOwner: null })
          }
          onSubmit={(payload) => {
            if (formModalState.editing) {
              updateMutation.mutate({ id: formModalState.editing.id, payload });
            } else {
              createMutation.mutate(payload);
            }
          }}
        />
      )}

      {showBroadcast && (
        <BroadcastModal
          selectedCount={selectedIds.length}
          isSubmitting={broadcastMutation.isPending}
          onClose={() => setShowBroadcast(false)}
          onSend={(title, body) => broadcastMutation.mutate({ title, body })}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AdminLayout>
  );
}
