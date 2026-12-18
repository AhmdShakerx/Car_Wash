<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class LoyaltySetting extends Model
{
    public const DEFAULT_INACTIVITY_TEMPLATE = 'إزيك يا {customer_name}، عربيتك ({car_model}) محتاجة تاخد دش علشان تفوق!';
    public const DEFAULT_INACTIVITY_STAGE2_TEMPLATE = 'وحشتنا يا {customer_name}! بقالك أكتر من {days_absent} يوم مازرتناش — ارجع النهاردة بعربيتك ({car_model}) وخد معطر هدية مع الغسلة!';
    public const DEFAULT_GEOFENCE_MESSAGE_AR = 'قريب من المغسلة! عربيتك تستاهل غسلة سريعة النهاردة — باقي لك {washes_remaining} غسلات على المجانية.';
    public const DEFAULT_GEOFENCE_MESSAGE_EN = 'Close by! Your car deserves a wash';

    protected $fillable = [
        'paid_washes_required',
        'free_washes_granted',
        'vip_washes_threshold',
        'vip_tier_label',
        'vip_perk_description',
        'inactivity_days',
        'inactivity_message_template',
        'inactivity_stage2_enabled',
        'inactivity_stage2_days',
        'inactivity_stage2_message_template',
        'inactivity_cooldown_days',
        'active_promo_title',
        'active_promo_description',
        'is_promo_active',
        'off_peak_enabled',
        'off_peak_title',
        'off_peak_days',
        'off_peak_start_time',
        'off_peak_end_time',
        'off_peak_bonus_type',
        'off_peak_bonus_value',
        'geofence_enabled',
        'carwash_latitude',
        'carwash_longitude',
        'geofence_radius_meters',
        'geofence_cooldown_days',
        'geofence_message_ar',
        'geofence_message_en',
    ];

    protected function casts(): array
    {
        return [
            'paid_washes_required' => 'integer',
            'free_washes_granted' => 'integer',
            'vip_washes_threshold' => 'integer',
            'inactivity_days' => 'integer',
            'inactivity_stage2_enabled' => 'boolean',
            'inactivity_stage2_days' => 'integer',
            'inactivity_cooldown_days' => 'integer',
            'is_promo_active' => 'boolean',
            'off_peak_enabled' => 'boolean',
            'off_peak_days' => 'array',
            'off_peak_bonus_value' => 'integer',
            'geofence_enabled' => 'boolean',
            'carwash_latitude' => 'float',
            'carwash_longitude' => 'float',
            'geofence_radius_meters' => 'integer',
            'geofence_cooldown_days' => 'integer',
        ];
    }

    public static function current(): self
    {
        return self::query()->firstOrCreate(
            ['id' => 1],
            [
                'paid_washes_required' => 4,
                'free_washes_granted' => 1,
                'vip_washes_threshold' => 10,
                'vip_tier_label' => 'VIP Gold',
                'vip_perk_description' => 'أولوية خدمة + تعطير داخلي مجاني',
                'inactivity_days' => 21,
                'inactivity_message_template' => self::DEFAULT_INACTIVITY_TEMPLATE,
                'inactivity_stage2_enabled' => true,
                'inactivity_stage2_days' => 35,
                'inactivity_stage2_message_template' => self::DEFAULT_INACTIVITY_STAGE2_TEMPLATE,
                'inactivity_cooldown_days' => 14,
                'active_promo_title' => null,
                'active_promo_description' => null,
                'is_promo_active' => false,
                'off_peak_enabled' => false,
                'off_peak_title' => 'عرض الأوقات الهادئة',
                'off_peak_days' => [0, 1, 2, 3],
                'off_peak_start_time' => '09:00',
                'off_peak_end_time' => '13:00',
                'off_peak_bonus_type' => 'extra_stamp',
                'off_peak_bonus_value' => 1,
                'geofence_enabled' => true,
                'carwash_latitude' => null,
                'carwash_longitude' => null,
                'geofence_radius_meters' => 100,
                'geofence_cooldown_days' => 7,
                'geofence_message_ar' => self::DEFAULT_GEOFENCE_MESSAGE_AR,
                'geofence_message_en' => self::DEFAULT_GEOFENCE_MESSAGE_EN,
            ]
        );
    }

    public function hasValidCoordinates(): bool
    {
        return $this->carwash_latitude !== null
            && $this->carwash_longitude !== null
            && abs((float) $this->carwash_latitude) <= 90
            && abs((float) $this->carwash_longitude) <= 180;
    }

    public function isOffPeakNow(?Carbon $moment = null): bool
    {
        if (!$this->off_peak_enabled) {
            return false;
        }

        $now = ($moment ?? now())->copy()->timezone(config('app.timezone', 'Africa/Cairo'));
        $days = is_array($this->off_peak_days) ? array_map('intval', $this->off_peak_days) : [];

        if (!empty($days) && !in_array($now->dayOfWeek, $days, true)) {
            return false;
        }

        $start = $this->off_peak_start_time ?: '09:00';
        $end = $this->off_peak_end_time ?: '13:00';
        $currentHm = $now->format('H:i');

        if ($start <= $end) {
            return $currentHm >= $start && $currentHm <= $end;
        }

        // Overnight window (e.g. 22:00 -> 04:00)
        return $currentHm >= $start || $currentHm <= $end;
    }
}
