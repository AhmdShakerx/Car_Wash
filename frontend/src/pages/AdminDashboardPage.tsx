import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  BellOff,
  Car,
  CarFront,
  CheckCircle2,
  Clock,
  Crown,
  Droplets,
  Edit3,
  Gift,
  Loader2,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { BroadcastModal } from '../components/BroadcastModal';
import { DigitalReceiptModal } from '../components/DigitalReceiptModal';
import { QrCardModal } from '../components/QrCardModal';
import { Skeleton } from '../components/Skeleton';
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
      notify('success', 'تم إضافة السيارة وإصدار بطاقة QR بنجاح.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof api.updateVehicle>[1] }) =>
      api.updateVehicle(id, payload),
    onSuccess: () => {
      setFormModalState({ open: false, editing: null, prefillOwner: null });
      refreshAll();
      notify('success', 'تم تحديث بيانات السيارة بنجاح.');
    },
    onError: (err) => notify('error', (err as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteVehicle(id),
    onSuccess: () => {
      refreshAll();
      notify('success', 'تم حذف السيارة من السجل.');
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
      notify('success', `${res.message} (بدون اشتراك: ${res.summary.no_subscription})`);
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
    { key: 'has_free', label: 'مكافآت جاهزة', count: stats?.free_ready_count },
    { key: 'vip', label: 'عملاء VIP ★', count: stats?.vip_count },
  ];

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Top KPI Stat Strip with Loading Skeletons */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {statsQuery.isLoading ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className={`surface-card space-y-2.5 p-4 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}
              >
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))
          ) : (
            <>
              <div className="surface-card p-4">
                <div className="flex items-center justify-between text-xs font-medium text-silver">
                  <span>غسلات اليوم</span>
                  <Droplets className="h-3.5 w-3.5 text-petrol-accent" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-2xl font-bold text-ivory num-tabular">
                    {stats?.today_washes ?? 0}
                  </span>
                  {stats?.is_off_peak_now && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2 py-0.5 text-[10px] font-bold text-emeraldLux">
                      <Clock className="h-2.5 w-2.5" />
                      وقت هادئ
                    </span>
                  )}
                </div>
              </div>

              <div className="surface-card p-4">
                <div className="flex items-center justify-between text-xs font-medium text-silver">
                  <span>إجمالي المركبات</span>
                  <Car className="h-3.5 w-3.5 text-silver" />
                </div>
                <div className="mt-2 text-2xl font-bold text-ivory num-tabular">
                  {stats?.total_vehicles ?? 0}
                </div>
              </div>

              <div className="surface-card p-4">
                <div className="flex items-center justify-between text-xs font-medium text-silver num-tabular">
                  <span>غابوا +{inactivityLabel} يوم</span>
                  <AlertCircle className="h-3.5 w-3.5 text-crimsonLux" />
                </div>
                <div className="mt-2 text-2xl font-bold text-crimsonLux num-tabular">
                  {stats?.inactive_count ?? 0}
                </div>
              </div>

              <div className="surface-card border-champagne/25 p-4">
                <div className="flex items-center justify-between text-xs font-medium text-silver">
                  <span>مكافآت مجانية جاهزة</span>
                  <Gift className="h-3.5 w-3.5 text-champagne" />
                </div>
                <div className="mt-2 text-2xl font-bold text-champagne-light num-tabular">
                  {stats?.free_ready_count ?? 0}
                </div>
              </div>

              <div className="surface-card col-span-2 p-4 lg:col-span-1">
                <div className="flex items-center justify-between text-xs font-medium text-silver">
                  <span>بطاقات Apple/Google Wallet</span>
                  <Wallet className="h-3.5 w-3.5 text-petrol-accent" />
                </div>
                <div className="mt-2 text-2xl font-bold text-petrol-accent num-tabular">
                  {stats?.wallet_passes_count ?? 0}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Fast Cashier QR / Plate / Phone Command Bar */}
        <section className="surface-card border-petrol-accent/25 bg-gradient-to-l from-petrol-deep/35 via-carbon to-carbon p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (fastScanInput.trim()) {
                fastScanMutation.mutate(fastScanInput.trim());
              }
            }}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-champagne-light sm:shrink-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-control border border-champagne/30 bg-champagne-soft text-champagne-light">
                <ScanLine className="h-3.5 w-3.5" />
              </div>
              <span>المسح السريع للكاشير:</span>
            </div>

            <div className="relative flex-1">
              <input
                value={fastScanInput}
                onChange={(e) => setFastScanInput(e.target.value)}
                placeholder="امسح كود QR بالباركود سكانر أو أدخل رقم اللوحة أو الهاتف واضغط Enter..."
                className="input-field bg-obsidian/80 pl-8 text-xs"
              />
              {fastScanInput && (
                <button
                  type="button"
                  onClick={() => setFastScanInput('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-pewter hover:text-ivory"
                  aria-label="مسح الحقل"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!fastScanInput.trim() || fastScanMutation.isPending}
              className="btn-champagne text-xs sm:shrink-0"
            >
              {fastScanMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>جاري البحث...</span>
                </>
              ) : (
                <>
                  <Droplets className="h-3.5 w-3.5" />
                  <span>فتح وتسجيل غسلة</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Controls Bar: Filter Tabs + Search + Add Vehicle */}
        <section className="surface-card p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:pb-0">
              {filterTabs.map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ease-snappy ${
                      active
                        ? 'border-champagne/40 bg-graphite text-champagne-light shadow-specular'
                        : 'border-hairline bg-obsidian/55 text-silver hover:border-hairlineStrong hover:text-ivory'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] num-tabular ${
                          active
                            ? 'bg-champagne/20 text-champagne-light'
                            : 'bg-carbon text-pewter'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pewter" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث بالاسم، الهاتف، الموديل، اللوحة..."
                  className="input-field pr-9 pl-8 text-xs"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-pewter hover:text-ivory"
                    aria-label="مسح البحث"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setFormModalState({ open: true, editing: null, prefillOwner: null })
                }
                className="btn-primary text-xs sm:shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة مركبة</span>
              </button>
            </div>
          </div>

          {/* Bulk Selection Action Bar */}
          {selectedIds.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-control border border-petrol-accent/30 bg-petrol-soft px-3.5 py-2.5">
              <div className="text-xs font-semibold text-petrol-accent num-tabular">
                تم تحديد {selectedIds.length} مركبة
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="btn-secondary min-h-[34px] px-3 py-1 text-xs"
                >
                  إلغاء التحديد
                </button>
                <button
                  type="button"
                  onClick={() => setShowBroadcast(true)}
                  className="btn-primary min-h-[34px] px-3 py-1 text-xs num-tabular"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>إرسال إشعار ({selectedIds.length})</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Vehicles View: Loading Skeletons / Empty State / Mobile Cards + Desktop Table */}
        {vehiclesQuery.isLoading ? (
          <section className="surface-card divide-y divide-hairline overflow-hidden">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-28 rounded-control" />
                  <Skeleton className="h-8 w-24 rounded-control" />
                  <Skeleton className="h-8 w-16 rounded-control" />
                </div>
              </div>
            ))}
          </section>
        ) : vehicles.length === 0 ? (
          <section className="surface-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-hairlineStrong bg-graphite text-silver">
              <Car className="h-5 w-5" />
            </div>
            <div className="text-sm font-bold text-ivory">لا توجد مركبات مطابقة</div>
            <p className="mt-1 text-xs text-silver">
              لم يتم العثور على نتائج لهذا الفلتر أو عبارة البحث الحالية.
            </p>
            {(filter !== 'all' || search) && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                }}
                className="btn-secondary mt-4 text-xs"
              >
                إعادة ضبط الفلاتر
              </button>
            )}
          </section>
        ) : (
          <>
            {/* Mobile & Tablet Cashier Cards (Zero Horizontal Overflow on 375px–430px) */}
            <section className="space-y-3 lg:hidden">
              {vehicles.map((vehicle) => {
                const checked = selectedIds.includes(vehicle.id);
                return (
                  <div
                    key={vehicle.id}
                    className={`surface-card p-4 space-y-3.5 transition-colors ${
                      checked ? 'border-petrol-accent/50 bg-petrol-soft/30' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(vehicle.id)}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-hairline accent-champagne"
                          aria-label={`تحديد ${vehicle.owner_name}`}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-ivory">{vehicle.owner_name}</span>
                            {vehicle.is_vip && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                                <Crown className="h-2.5 w-2.5" />
                                {vehicle.vip_tier_label || 'VIP'}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-silver">
                            {vehicle.car_model}
                            {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ''}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-pewter num-tabular" dir="ltr">
                            {vehicle.owner_phone}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-left text-[11px] num-tabular">
                        <div className={vehicle.is_inactive ? 'font-semibold text-crimsonLux' : 'text-silver'}>
                          {formatRelativeDays(vehicle.days_since_last_wash)}
                        </div>
                        {vehicle.washed_today && (
                          <span className="mt-1 inline-block rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                            غُسلت اليوم
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Stamps & Status Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-hairline bg-obsidian/55 px-3 py-2">
                      <StampGrid
                        compact
                        currentStamps={vehicle.current_stamps}
                        requiredStamps={vehicle.paid_washes_required}
                        freeWashesAvailable={vehicle.free_washes_available}
                      />
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] num-tabular">
                        <span className="text-silver">الزيارات: {vehicle.total_washes}</span>
                        {vehicle.free_washes_available > 0 && (
                          <span className="rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 font-bold text-champagne-light">
                            مجانية ({vehicle.free_washes_available})
                          </span>
                        )}
                        {vehicle.is_near_free && (
                          <span className="rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2 py-0.5 font-semibold text-emeraldLux">
                            باقي غسلة
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Channels + Secondary Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {vehicle.has_push_subscription ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2 py-0.5 text-[10px] font-semibold text-emeraldLux">
                            <Bell className="h-2.5 w-2.5" />
                            Push
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-graphite px-2 py-0.5 text-[10px] text-pewter">
                            <BellOff className="h-2.5 w-2.5" />
                            بدون Push
                          </span>
                        )}
                        {vehicle.has_apple_wallet && (
                          <span className="rounded-full border border-white/15 bg-black px-2 py-0.5 text-[10px] font-semibold text-ivory">
                            Apple
                          </span>
                        )}
                        {vehicle.has_google_wallet && (
                          <span className="rounded-full border border-petrol-accent/30 bg-petrol-soft px-2 py-0.5 text-[10px] font-semibold text-petrol-accent">
                            Google
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQrVehicle(vehicle)}
                          className="btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                        >
                          <QrCode className="h-3.5 w-3.5 text-champagne" />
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
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite text-petrol-accent hover:border-hairlineStrong"
                          title="إضافة مركبة أخرى لنفس العميل"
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
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite text-silver hover:text-ivory"
                          title="تعديل"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`حذف مركبة ${vehicle.owner_name} نهائياً؟`)) {
                              deleteMutation.mutate(vehicle.id);
                            }
                          }}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite text-silver hover:border-crimsonLux-border hover:text-crimsonLux"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Primary Thumb-Friendly Cashier Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDuplicateWarning(null);
                          setWashVehicle(vehicle);
                        }}
                        className={
                          vehicle.free_washes_available > 0
                            ? 'btn-champagne text-xs'
                            : 'btn-primary text-xs'
                        }
                      >
                        <Droplets className="h-3.5 w-3.5" />
                        <span>
                          {vehicle.free_washes_available > 0 ? 'تسجيل / استبدال' : '+ تسجيل غسلة'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={carReadyMutation.isPending}
                        onClick={() => carReadyMutation.mutate(vehicle.id)}
                        className="btn-emerald text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>السيارة جاهزة</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Desktop High-Density Luxury Data Table */}
            <section className="surface-card hidden overflow-hidden lg:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-graphite/60 text-xs font-semibold text-silver">
                      <th className="w-10 px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          className="h-4 w-4 rounded border-hairline accent-champagne"
                          aria-label="تحديد الكل"
                        />
                      </th>
                      <th className="px-4 py-3.5">العميل والمركبة</th>
                      <th className="px-4 py-3.5">طوابع الولاء</th>
                      <th className="px-4 py-3.5">آخر زيارة</th>
                      <th className="px-4 py-3.5">القنوات النشطة</th>
                      <th className="px-4 py-3.5 text-left">إجراءات الخدمة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {vehicles.map((vehicle) => {
                      const checked = selectedIds.includes(vehicle.id);
                      return (
                        <tr
                          key={vehicle.id}
                          className={`transition-colors hover:bg-graphite/40 ${
                            checked ? 'bg-petrol-soft/30' : ''
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOne(vehicle.id)}
                              className="h-4 w-4 rounded border-hairline accent-champagne"
                              aria-label={`تحديد ${vehicle.owner_name}`}
                            />
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-ivory">{vehicle.owner_name}</span>
                              {vehicle.is_vip && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-bold text-champagne-light">
                                  <Crown className="h-2.5 w-2.5" />
                                  {vehicle.vip_tier_label || 'VIP'}
                                </span>
                              )}
                              {(vehicle.customer_vehicles_count ?? 1) > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setSearch(vehicle.owner_phone)}
                                  className="rounded-full border border-petrol-accent/30 bg-petrol-soft px-2 py-0.5 text-[10px] font-semibold text-petrol-accent transition-colors hover:bg-petrol hover:text-ivory num-tabular"
                                  title="عرض كل مركبات هذا العميل"
                                >
                                  {vehicle.customer_vehicles_count} مركبات مرتبطة
                                </button>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs text-silver">
                              {vehicle.car_model}
                              {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ''}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-pewter num-tabular" dir="ltr">
                              {vehicle.owner_phone}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="space-y-1.5">
                              <StampGrid
                                compact
                                currentStamps={vehicle.current_stamps}
                                requiredStamps={vehicle.paid_washes_required}
                                freeWashesAvailable={vehicle.free_washes_available}
                              />
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] num-tabular">
                                <span className="text-pewter">الزيارات: {vehicle.total_washes}</span>
                                {vehicle.free_washes_available > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 font-semibold text-champagne-light">
                                    <Gift className="h-3 w-3" />
                                    مجانية جاهزة ({vehicle.free_washes_available})
                                  </span>
                                )}
                                {vehicle.is_near_free && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2 py-0.5 font-semibold text-emeraldLux">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    باقي غسلة واحدة
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-xs num-tabular">
                            <div
                              className={`font-medium ${
                                vehicle.is_inactive ? 'text-crimsonLux' : 'text-ivory'
                              }`}
                            >
                              {formatRelativeDays(vehicle.days_since_last_wash)}
                            </div>
                            {vehicle.last_wash_type_label && (
                              <div className="mt-0.5 text-[11px] text-pewter">
                                {vehicle.last_wash_type_label}
                              </div>
                            )}
                            {vehicle.washed_today && (
                              <span className="mt-1 inline-block rounded-full border border-champagne-border bg-champagne-soft px-2 py-0.5 text-[10px] font-semibold text-champagne-light">
                                غُسلت اليوم
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-xs">
                            <div className="flex flex-wrap items-center gap-1">
                              {vehicle.has_push_subscription ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emeraldLux-border bg-emeraldLux-soft px-2 py-0.5 text-[10px] font-semibold text-emeraldLux">
                                  <Bell className="h-3 w-3" />
                                  Push
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-obsidian/70 px-2 py-0.5 text-[10px] font-medium text-pewter">
                                  <BellOff className="h-3 w-3" />
                                  بدون Push
                                </span>
                              )}
                              {vehicle.has_apple_wallet && (
                                <span className="rounded-full border border-white/15 bg-black px-2 py-0.5 text-[10px] font-semibold text-ivory">
                                  Apple Wallet
                                </span>
                              )}
                              {vehicle.has_google_wallet && (
                                <span className="rounded-full border border-petrol-accent/30 bg-petrol-soft px-2 py-0.5 text-[10px] font-semibold text-petrol-accent">
                                  Google Wallet
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDuplicateWarning(null);
                                  setWashVehicle(vehicle);
                                }}
                                className={
                                  vehicle.free_washes_available > 0
                                    ? 'btn-champagne min-h-[34px] px-3 py-1.5 text-xs'
                                    : 'btn-primary min-h-[34px] px-3 py-1.5 text-xs'
                                }
                              >
                                <Droplets className="h-3.5 w-3.5" />
                                <span>+ تسجيل غسلة</span>
                              </button>

                              <button
                                type="button"
                                disabled={carReadyMutation.isPending}
                                onClick={() => carReadyMutation.mutate(vehicle.id)}
                                className="btn-emerald min-h-[34px] px-3 py-1.5 text-xs"
                                title="إرسال إشعار فوري للعميل بأن السيارة جاهزة للاستلام"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>السيارة جاهزة</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setQrVehicle(vehicle)}
                                className="btn-secondary min-h-[34px] px-2.5 py-1.5 text-xs"
                                title="عرض وتحميل كود QR"
                              >
                                <QrCode className="h-3.5 w-3.5 text-champagne" />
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
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite/70 text-petrol-accent transition-colors hover:border-hairlineStrong hover:bg-slateSurface"
                                title="إضافة سيارة أخرى لنفس العميل"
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
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite/70 text-silver transition-colors hover:border-hairlineStrong hover:text-ivory"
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
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-control border border-hairline bg-graphite/70 text-silver transition-colors hover:border-crimsonLux-border hover:bg-crimsonLux-soft hover:text-crimsonLux"
                                title="حذف"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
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
