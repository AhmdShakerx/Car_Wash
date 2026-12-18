<?php

namespace App\Services;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\Wash;
use App\Services\Wallet\WalletPassSyncService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LoyaltyService
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly WalletPassSyncService $walletSync,
    ) {}

    /**
     * Log a paid wash, apply off-peak bonuses if active, increment stamps,
     * unlock free wash if threshold is reached, and push live Wallet updates.
     *
     * @return array{vehicle: Vehicle, wash: Wash, reward_unlocked: bool, off_peak_applied: bool}
     */
    public function logPaidWash(
        Vehicle $vehicle,
        WashType $washType,
        ?User $actor = null,
        ?string $notes = null
    ): array {
        $settings = LoyaltySetting::current();
        $rewardUnlocked = false;
        $isOffPeak = $settings->isOffPeakNow();

        $stampsAwarded = 1;
        $discountPercent = 0;

        if ($isOffPeak) {
            if ($settings->off_peak_bonus_type === 'extra_stamp') {
                $stampsAwarded += max(1, (int) $settings->off_peak_bonus_value);
            } elseif ($settings->off_peak_bonus_type === 'discount_percent') {
                $discountPercent = min(100, max(1, (int) $settings->off_peak_bonus_value));
            }
        }

        $wash = DB::transaction(function () use (
            $vehicle,
            $washType,
            $actor,
            $notes,
            $settings,
            $isOffPeak,
            $stampsAwarded,
            $discountPercent,
            &$rewardUnlocked
        ): Wash {
            /** @var Vehicle $locked */
            $locked = Vehicle::query()->lockForUpdate()->findOrFail($vehicle->id);

            $wash = Wash::query()->create([
                'vehicle_id' => $locked->id,
                'wash_type' => $washType->value,
                'is_free' => false,
                'stamps_awarded' => $stampsAwarded,
                'is_off_peak_bonus' => $isOffPeak,
                'discount_percent' => $discountPercent,
                'notes' => $notes,
                'logged_by_user_id' => $actor?->id,
                'created_at' => now(),
            ]);

            $locked->total_washes += 1;
            $locked->last_wash_at = $wash->created_at;
            $locked->last_wash_type = $washType->value;

            // Advance stamps; if vehicle reached threshold, unlock free wash(es)
            $locked->current_stamps += $stampsAwarded;

            if ($locked->free_washes_available === 0 && $locked->current_stamps >= $settings->paid_washes_required) {
                $locked->free_washes_available += $settings->free_washes_granted;
                $locked->current_stamps = $settings->paid_washes_required;
                $rewardUnlocked = true;
            }

            $locked->save();

            return $wash;
        });

        $vehicle->refresh();

        if ($rewardUnlocked) {
            $this->notifications->queueForVehicle(
                vehicle: $vehicle,
                type: NotificationLog::TYPE_REWARD_UNLOCKED,
                title: 'مبروك! غسلتك المجانية جاهزة',
                bodyTemplate: 'يا {customer_name}، أكملت طوابع الولاء لعربيتك ({car_model})! غسلتك المجانية جاهزة للاستخدام في زيارتك الجاية.',
                sendNow: false,
            );
        }

        // Push live update to Apple Wallet (APNs) & Google Wallet (REST PATCH)
        $remaining = $vehicle->remainingWashesForFree($settings->paid_washes_required);
        $walletHeader = $rewardUnlocked ? 'غسلتك المجانية جاهزة!' : 'تم تسجيل غسلة جديدة';
        $walletBody = $rewardUnlocked
            ? "مبروك يا {$vehicle->owner_name}! لديك غسلة مجانية جاهزة لسيارتك ({$vehicle->car_model})."
            : "رصيدك الحالي {$vehicle->current_stamps}/{$settings->paid_washes_required} — باقي {$remaining} غسلات على المجانية.";
        $this->walletSync->dispatchPassSync($vehicle, $walletHeader, $walletBody);

        return [
            'vehicle' => $vehicle,
            'wash' => $wash,
            'reward_unlocked' => $rewardUnlocked,
            'off_peak_applied' => $isOffPeak,
        ];
    }

    /**
     * Redeem an available free wash (either via Admin Dashboard or 4-digit Staff PIN).
     *
     * @return array{vehicle: Vehicle, wash: Wash}
     */
    public function redeemFreeWash(
        Vehicle $vehicle,
        WashType $washType = WashType::Full,
        ?User $actor = null,
        ?string $notes = null
    ): array {
        $settings = LoyaltySetting::current();

        $wash = DB::transaction(function () use ($vehicle, $washType, $actor, $notes, $settings): Wash {
            /** @var Vehicle $locked */
            $locked = Vehicle::query()->lockForUpdate()->findOrFail($vehicle->id);

            if ($locked->free_washes_available < 1) {
                throw ValidationException::withMessages([
                    'free_wash' => ['لا توجد غسلة مجانية متاحة لهذه السيارة حالياً.'],
                ]);
            }

            $wash = Wash::query()->create([
                'vehicle_id' => $locked->id,
                'wash_type' => $washType->value,
                'is_free' => true,
                'stamps_awarded' => 0,
                'is_off_peak_bonus' => false,
                'discount_percent' => 100,
                'notes' => $notes ?? 'استبدال غسلة مجانية',
                'logged_by_user_id' => $actor?->id,
                'created_at' => now(),
            ]);

            $locked->free_washes_available = max(0, $locked->free_washes_available - 1);
            $locked->total_free_washes_redeemed += 1;
            $locked->total_washes += 1;
            $locked->last_wash_at = $wash->created_at;
            $locked->last_wash_type = $washType->value;

            // Reset current stamp cycle cleanly without corrupting extra stamps if rule changed
            if ($locked->free_washes_available === 0) {
                $locked->current_stamps = max(0, $locked->current_stamps - $settings->paid_washes_required);
            }

            $locked->save();

            return $wash;
        });

        $vehicle->refresh();

        $this->walletSync->dispatchPassSync(
            $vehicle,
            'تم استبدال الغسلة المجانية',
            "شكراً لزيارتك يا {$vehicle->owner_name}! بدأت دورة طوابع جديدة لسيارتك ({$vehicle->car_model})."
        );

        return [
            'vehicle' => $vehicle,
            'wash' => $wash,
        ];
    }

    /**
     * Build a structured Digital Receipt for a logged or redeemed wash.
     */
    public function formatReceipt(Wash $wash, Vehicle $vehicle, ?LoyaltySetting $settings = null): array
    {
        $settings ??= LoyaltySetting::current();
        $washEnum = WashType::tryFrom($wash->wash_type);

        return [
            'receipt_number' => $wash->receipt_number ?? ('CW-' . $wash->id),
            'wash_id' => $wash->id,
            'wash_type' => $wash->wash_type,
            'wash_type_label' => $washEnum?->labelAr() ?? $wash->wash_type,
            'is_free' => (bool) $wash->is_free,
            'stamps_awarded' => (int) ($wash->stamps_awarded ?? ($wash->is_free ? 0 : 1)),
            'is_off_peak_bonus' => (bool) ($wash->is_off_peak_bonus ?? false),
            'discount_percent' => (int) ($wash->discount_percent ?? 0),
            'notes' => $wash->notes,
            'created_at' => ($wash->created_at ?? now())->toIso8601String(),
            'owner_name' => $vehicle->owner_name,
            'car_model' => $vehicle->car_model,
            'plate_number' => $vehicle->plate_number,
            'current_stamps' => $vehicle->current_stamps,
            'paid_washes_required' => $settings->paid_washes_required,
            'free_washes_available' => $vehicle->free_washes_available,
            'remaining_for_free' => $vehicle->remainingWashesForFree($settings->paid_washes_required),
            'is_vip' => $vehicle->isVip($settings->vip_washes_threshold),
            'vip_tier_label' => $vehicle->isVip($settings->vip_washes_threshold) ? $settings->vip_tier_label : null,
        ];
    }

    /**
     * Update loyalty rules, geofence coordinates, inactivity templates, or promos
     * without resetting or corrupting existing customers' stamps, and sync active Wallet passes.
     */
    public function updateSettings(array $attributes): LoyaltySetting
    {
        $settings = LoyaltySetting::current();
        $previousPromoTitle = $settings->is_promo_active ? $settings->active_promo_title : null;

        $settings->fill($attributes);
        $settings->save();

        // Rule Integrity: unlock free wash for vehicles that already reached the new threshold
        $newlyEligible = Vehicle::query()
            ->where('free_washes_available', 0)
            ->where('current_stamps', '>=', $settings->paid_washes_required)
            ->get();

        foreach ($newlyEligible as $vehicle) {
            $vehicle->free_washes_available += $settings->free_washes_granted;
            $vehicle->save();

            $this->notifications->queueForVehicle(
                vehicle: $vehicle,
                type: NotificationLog::TYPE_REWARD_UNLOCKED,
                title: 'غسلتك المجانية اتفتحت!',
                bodyTemplate: 'يا {customer_name}، بعد تحديث نظام النقاط عربيتك ({car_model}) بقت مؤهلة لغسلة مجانية دلوقتي!',
                sendNow: false,
            );
        }

        // Propagate promo / geofence / loyalty rule updates to Apple & Google Wallet passes
        $newPromoTitle = $settings->is_promo_active ? $settings->active_promo_title : null;
        $promoChanged = $newPromoTitle && $newPromoTitle !== $previousPromoTitle;

        $this->walletSync->syncAllActivePassesOnSettingsChange(
            $settings,
            $promoChanged ? 'عرض جديد من المغسلة!' : null,
            $promoChanged ? ($settings->active_promo_title . ($settings->active_promo_description ? ' — ' . $settings->active_promo_description : '')) : null
        );

        return $settings;
    }

    /**
     * Calculate Haversine distance in meters between two GPS coordinates.
     */
    public function calculateDistanceMeters(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371000.0; // meters
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * (sin($dLng / 2) ** 2);

        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return round($earthRadius * $c, 2);
    }

    /**
     * Verify a 4-digit staff PIN against any admin/staff account.
     */
    public function findStaffByPin(string $pin): ?User
    {
        foreach (User::query()->whereNotNull('staff_pin')->cursor() as $user) {
            if ($user->verifyStaffPin($pin)) {
                return $user;
            }
        }

        return null;
    }
}
