export type WashType = 'exterior' | 'interior' | 'full' | 'steam';

export const WASH_TYPE_LABELS: Record<WashType, string> = {
  exterior: 'غسيل خارجي',
  interior: 'تنظيف داخلي',
  full: 'غسيل شامل',
  steam: 'غسيل بالبخار',
};

export interface AdminUser {
  id: number;
  name: string;
  email: string;
}

export interface DashboardStats {
  today_washes: number;
  total_vehicles: number;
  inactive_count: number;
  free_ready_count: number;
  near_free_count: number;
  inactivity_days: number;
  paid_washes_required: number;
}

export interface Vehicle {
  id: number;
  qr_token: string;
  owner_name: string;
  owner_phone: string;
  car_model: string;
  plate_number: string | null;
  notes: string | null;
  current_stamps: number;
  paid_washes_required: number;
  total_washes: number;
  free_washes_available: number;
  total_free_washes_redeemed: number;
  last_wash_at: string | null;
  last_wash_type: WashType | null;
  last_wash_type_label: string | null;
  days_since_last_wash: number | null;
  is_inactive: boolean;
  is_near_free: boolean;
  has_push_subscription: boolean;
  last_inactivity_notified_at: string | null;
  created_at: string | null;
}

export interface PublicCard {
  qr_token: string;
  owner_name: string;
  car_model: string;
  plate_number: string | null;
  loyalty: {
    current_stamps: number;
    paid_washes_required: number;
    free_washes_granted: number;
    free_washes_available: number;
    total_washes: number;
    total_free_washes_redeemed: number;
    remaining_for_free: number;
    is_one_wash_away: boolean;
  };
  last_wash: {
    at: string;
    type: WashType | null;
    type_label: string | null;
    days_ago: number | null;
  } | null;
  promo: {
    title: string;
    description: string | null;
  } | null;
  push: {
    vapid_public_key: string;
    has_active_subscription: boolean;
  };
}

export interface LoyaltySettings {
  paid_washes_required: number;
  free_washes_granted: number;
  inactivity_days: number;
  inactivity_message_template: string;
  active_promo_title: string | null;
  active_promo_description: string | null;
  is_promo_active: boolean;
  updated_at?: string | null;
}

export type NotificationType = 'inactivity' | 'manual_broadcast' | 'car_ready' | 'reward_unlocked';
export type NotificationStatus = 'queued' | 'sent' | 'failed' | 'no_subscription';

export interface NotificationLogItem {
  id: number;
  vehicle_id: number;
  vehicle?: {
    id: number;
    owner_name: string;
    car_model: string;
    plate_number: string | null;
  };
  type: NotificationType;
  title: string;
  body: string;
  channel: string;
  status: NotificationStatus;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export type VehicleFilter = 'all' | 'inactive' | 'near_free' | 'has_free';
