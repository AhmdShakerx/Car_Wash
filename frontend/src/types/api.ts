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
  vip_count?: number;
  wallet_passes_count?: number;
  inactivity_days: number;
  paid_washes_required: number;
  is_off_peak_now?: boolean;
}

export interface WashReceipt {
  receipt_number: string;
  wash_id: number;
  wash_type: WashType;
  wash_type_label: string;
  is_free: boolean;
  stamps_awarded: number;
  is_off_peak_bonus: boolean;
  discount_percent: number;
  notes: string | null;
  created_at: string;
  owner_name: string;
  car_model: string;
  plate_number: string | null;
  current_stamps: number;
  paid_washes_required: number;
  free_washes_available: number;
  remaining_for_free: number;
  is_vip: boolean;
  vip_tier_label: string | null;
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
  remaining_for_free?: number;
  total_washes: number;
  free_washes_available: number;
  total_free_washes_redeemed: number;
  is_vip?: boolean;
  vip_tier_label?: string | null;
  washed_today?: boolean;
  customer_vehicles_count?: number;
  has_apple_wallet?: boolean;
  has_google_wallet?: boolean;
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

export interface LinkedVehicleSummary {
  qr_token: string;
  car_model: string;
  plate_number: string | null;
  current_stamps: number;
  paid_washes_required: number;
  free_washes_available: number;
  total_washes: number;
  is_vip: boolean;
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
    is_vip?: boolean;
    vip_tier_label?: string;
    vip_washes_threshold?: number;
    vip_perk_description?: string | null;
  };
  last_wash: {
    at: string;
    type: WashType | null;
    type_label: string | null;
    days_ago: number | null;
  } | null;
  latest_receipt?: WashReceipt | null;
  wash_history?: WashReceipt[];
  linked_vehicles?: LinkedVehicleSummary[];
  promo: {
    title: string;
    description: string | null;
  } | null;
  off_peak?: {
    is_active_now: boolean;
    title: string;
    days: number[];
    start_time: string;
    end_time: string;
    bonus_type: 'extra_stamp' | 'discount_percent';
    bonus_value: number;
  } | null;
  wallet?: {
    apple: {
      enabled: boolean;
      configured: boolean;
      pass_url: string;
      added_at: string | null;
    };
    google: {
      enabled: boolean;
      configured: boolean;
      save_endpoint: string;
      added_at: string | null;
    };
  };
  geofence?: {
    enabled: boolean;
    latitude: number | null;
    longitude: number | null;
    radius_meters: number;
    cooldown_days: number;
    message_ar: string;
    message_en: string;
  };
  push: {
    vapid_public_key: string;
    has_active_subscription: boolean;
  };
}

export interface LoyaltySettings {
  paid_washes_required: number;
  free_washes_granted: number;
  vip_washes_threshold: number;
  vip_tier_label: string;
  vip_perk_description: string | null;

  inactivity_days: number;
  inactivity_message_template: string;
  inactivity_stage2_enabled: boolean;
  inactivity_stage2_days: number;
  inactivity_stage2_message_template: string | null;
  inactivity_cooldown_days: number;

  active_promo_title: string | null;
  active_promo_description: string | null;
  is_promo_active: boolean;

  off_peak_enabled: boolean;
  off_peak_title: string | null;
  off_peak_days: number[];
  off_peak_start_time: string;
  off_peak_end_time: string;
  off_peak_bonus_type: 'extra_stamp' | 'discount_percent';
  off_peak_bonus_value: number;
  is_off_peak_now?: boolean;

  geofence_enabled: boolean;
  carwash_latitude: number | null;
  carwash_longitude: number | null;
  geofence_radius_meters: number;
  geofence_cooldown_days: number;
  geofence_message_ar: string;
  geofence_message_en: string;

  wallet_configured?: {
    apple: boolean;
    google: boolean;
  };

  updated_at?: string | null;
}

export type NotificationType =
  | 'inactivity'
  | 'inactivity_stage2'
  | 'proximity'
  | 'manual_broadcast'
  | 'car_ready'
  | 'reward_unlocked';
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

export interface AdminAnalytics {
  inactivity_retention: {
    total_alerts: number;
    delivered_push_alerts: number;
    returned_within_14d: number;
    return_rate_percent: number;
  };
  proximity_engagement: {
    geofence_enabled: boolean;
    radius_meters: number;
    alerts_triggered: number;
    card_opens: number;
    washes_within_48h: number;
    engagement_rate_percent: number;
    wash_conversion_percent: number;
  };
  wallet_adoption: {
    apple_wallet_passes: number;
    google_wallet_passes: number;
    apple_configured: boolean;
    google_configured: boolean;
  };
  top_customers: Array<{
    owner_name: string;
    owner_phone: string;
    vehicles_count: number;
    vehicles: Array<{
      id: number;
      car_model: string;
      plate_number: string | null;
      total_washes: number;
      current_stamps: number;
    }>;
    total_washes: number;
    total_free_redeemed: number;
    is_vip: boolean;
    last_wash_at: string | null;
  }>;
  wash_breakdown_30d: Array<{
    wash_type: WashType;
    total: number;
    free_count: number;
  }>;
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

export type VehicleFilter = 'all' | 'inactive' | 'near_free' | 'has_free' | 'vip';
