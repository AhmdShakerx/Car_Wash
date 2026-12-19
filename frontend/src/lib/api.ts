import type {
  AdminAnalytics,
  AdminUser,
  DashboardStats,
  LoyaltySettings,
  NotificationLogItem,
  PaginatedResponse,
  PublicCard,
  Vehicle,
  VehicleFilter,
  WashReceipt,
  WashType,
} from '../types/api';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api')
  .trim()
  .replace(/\/+$/, '');
export const API_BASE = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
const TOKEN_KEY = 'carwash_admin_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  payload?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
    payload?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = false
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (auth) {
    const token = getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && auth) {
      setAuthToken(null);
    }
    const firstFieldError =
      data?.errors && typeof data.errors === 'object'
        ? (Object.values(data.errors).flat()[0] as string | undefined)
        : undefined;
    throw new ApiError(
      firstFieldError || data?.message || 'حدث خطأ أثناء الاتصال بالخادم.',
      res.status,
      data?.errors,
      data
    );
  }

  return data as T;
}

export const api = {
  // Public Customer Card
  getPublicCard: async (qrToken: string, fromSource?: string): Promise<PublicCard> => {
    const qs = fromSource ? `?from=${encodeURIComponent(fromSource)}` : '';
    const res = await request<{ data: PublicCard }>(`/card/${encodeURIComponent(qrToken)}${qs}`);
    return res.data;
  },

  getAppleWalletPassUrl: (qrToken: string): string =>
    `${API_BASE}/card/${encodeURIComponent(qrToken)}/wallet/apple`,

  createGoogleWalletLink: (qrToken: string) =>
    request<{ configured: boolean; save_url: string }>(
      `/card/${encodeURIComponent(qrToken)}/wallet/google`,
      { method: 'POST' }
    ),

  checkProximity: (
    qrToken: string,
    payload: { latitude: number; longitude: number; lang?: 'ar' | 'en' }
  ) =>
    request<{
      in_range: boolean;
      triggered: boolean;
      distance_meters?: number;
      radius_meters?: number;
      reason?: string;
      notification?: { title: string; body: string; url: string };
    }>(`/card/${encodeURIComponent(qrToken)}/proximity-check`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  subscribePush: (
    qrToken: string,
    payload: { endpoint: string; keys: { p256dh: string; auth: string } }
  ) =>
    request<{ message: string; subscribed: boolean }>(
      `/card/${encodeURIComponent(qrToken)}/subscribe`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  redeemWithPin: (qrToken: string, payload: { pin: string; wash_type?: WashType }) =>
    request<{ message: string; receipt: WashReceipt; card: PublicCard }>(
      `/card/${encodeURIComponent(qrToken)}/redeem-pin`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Admin Auth
  login: (email: string, password: string) =>
    request<{ token: string; user: AdminUser }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ message: string }>('/admin/logout', { method: 'POST' }, true),

  me: () => request<{ user: AdminUser }>('/admin/me', {}, true),

  // Dashboard & Analytics
  getStats: () => request<DashboardStats>('/admin/dashboard/stats', {}, true),
  getAnalytics: () => request<AdminAnalytics>('/admin/analytics', {}, true),

  // Vehicles & Fast Cashier Scan
  fastLookupVehicle: (tokenOrQuery: string) => {
    let cleanQuery = tokenOrQuery.trim();
    if (cleanQuery.includes('/c/')) {
      const afterCard = cleanQuery.split('/c/').pop() || cleanQuery;
      cleanQuery = afterCard.split(/[?#/]/)[0]?.trim() || cleanQuery;
    }
    return request<{ vehicle: Vehicle; duplicate_today: boolean }>(
      `/admin/vehicles/scan/${encodeURIComponent(cleanQuery)}`,
      {},
      true
    );
  },

  getVehicleDetail: (id: number) =>
    request<{
      data: Vehicle;
      recent_washes: WashReceipt[];
      sibling_vehicles: { data: Vehicle[] } | Vehicle[];
    }>(`/admin/vehicles/${id}`, {}, true),

  getVehicles: async (filter: VehicleFilter, search: string): Promise<Vehicle[]> => {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('filter', filter);
    if (search.trim()) params.set('search', search.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: Vehicle[] }>(`/admin/vehicles${qs}`, {}, true);
    return res.data;
  },

  createVehicle: async (payload: {
    owner_name: string;
    owner_phone: string;
    car_model: string;
    plate_number?: string;
    notes?: string;
  }): Promise<Vehicle> => {
    const res = await request<{ data: Vehicle }>(
      '/admin/vehicles',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
    return res.data;
  },

  updateVehicle: async (
    id: number,
    payload: Partial<{
      owner_name: string;
      owner_phone: string;
      car_model: string;
      plate_number: string | null;
      notes: string | null;
    }>
  ): Promise<Vehicle> => {
    const res = await request<{ data: Vehicle }>(
      `/admin/vehicles/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      true
    );
    return res.data;
  },

  deleteVehicle: (id: number) =>
    request<{ message: string }>(`/admin/vehicles/${id}`, { method: 'DELETE' }, true),

  logWash: (
    id: number,
    payload: { wash_type: WashType; notes?: string; force_duplicate?: boolean }
  ) =>
    request<{
      message: string;
      reward_unlocked: boolean;
      off_peak_applied?: boolean;
      receipt: WashReceipt;
      vehicle: Vehicle;
    }>(
      `/admin/vehicles/${id}/wash`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  redeemFreeWash: (id: number, payload: { wash_type?: WashType; notes?: string } = {}) =>
    request<{ message: string; receipt: WashReceipt; vehicle: Vehicle }>(
      `/admin/vehicles/${id}/redeem`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  notifyCarReady: (id: number) =>
    request<{ message: string; status: string; log_id: number }>(
      `/admin/vehicles/${id}/car-ready`,
      { method: 'POST' },
      true
    ),

  // Settings
  getSettings: async (): Promise<LoyaltySettings> => {
    const res = await request<{ data: LoyaltySettings }>('/admin/settings', {}, true);
    return res.data;
  },

  updateSettings: async (payload: LoyaltySettings): Promise<LoyaltySettings> => {
    const res = await request<{ data: LoyaltySettings }>(
      '/admin/settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      true
    );
    return res.data;
  },

  // Notifications
  broadcastNotification: (payload: { vehicle_ids: number[]; title: string; body: string }) =>
    request<{
      message: string;
      summary: { queued: number; no_subscription: number; total: number };
    }>('/admin/notifications/broadcast', { method: 'POST', body: JSON.stringify(payload) }, true),

  getNotificationLogs: (page = 1, status = '', type = '') => {
    const params = new URLSearchParams({ page: String(page), per_page: '20' });
    if (status) params.set('status', status);
    if (type) params.set('type', type);
    return request<PaginatedResponse<NotificationLogItem>>(
      `/admin/notifications/logs?${params.toString()}`,
      {},
      true
    );
  },
};
