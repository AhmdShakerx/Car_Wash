<?php

namespace App\Services;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\Wash;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LoyaltyService
{
    public function __construct(
        private readonly NotificationService $notifications,
    ) {}

    /**
     * Log a paid wash, increment stamps, and unlock free wash if threshold is reached.
     *
     * @return array{vehicle: Vehicle, wash: Wash, reward_unlocked: bool}
     */
    public function logPaidWash(
        Vehicle $vehicle,
        WashType $washType,
        ?User $actor = null,
        ?string $notes = null
    ): array {
        $settings = LoyaltySetting::current();
        $rewardUnlocked = false;

        $wash = DB::transaction(function () use ($vehicle, $washType, $actor, $notes, $settings, &$rewardUnlocked): Wash {
            /** @var Vehicle $locked */
            $locked = Vehicle::query()->lockForUpdate()->findOrFail($vehicle->id);

            $wash = Wash::query()->create([
                'vehicle_id' => $locked->id,
                'wash_type' => $washType->value,
                'is_free' => false,
                'notes' => $notes,
                'logged_by_user_id' => $actor?->id,
                'created_at' => now(),
            ]);

            $locked->total_washes += 1;
            $locked->last_wash_at = $wash->created_at;
            $locked->last_wash_type = $washType->value;

            // Advance stamps; if vehicle already reached threshold, unlock free wash(es)
            $locked->current_stamps += 1;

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

        return [
            'vehicle' => $vehicle,
            'wash' => $wash,
            'reward_unlocked' => $rewardUnlocked,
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

        return [
            'vehicle' => $vehicle,
            'wash' => $wash,
        ];
    }

    /**
     * Update loyalty rules without resetting or corrupting existing customers' stamps.
     * Any vehicle that now meets or exceeds the new paid_washes_required unlocks its free wash immediately.
     */
    public function updateSettings(array $attributes): LoyaltySetting
    {
        $settings = LoyaltySetting::current();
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

        return $settings;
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
