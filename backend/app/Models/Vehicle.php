<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Vehicle extends Model
{
    protected $fillable = [
        'qr_token',
        'wallet_auth_token',
        'owner_name',
        'owner_phone',
        'car_model',
        'plate_number',
        'notes',
        'current_stamps',
        'total_washes',
        'free_washes_available',
        'total_free_washes_redeemed',
        'last_wash_at',
        'last_wash_type',
        'last_inactivity_notified_at',
        'last_stage2_inactivity_notified_at',
        'last_proximity_notified_at',
        'apple_wallet_added_at',
        'google_wallet_added_at',
    ];

    protected function casts(): array
    {
        return [
            'current_stamps' => 'integer',
            'total_washes' => 'integer',
            'free_washes_available' => 'integer',
            'total_free_washes_redeemed' => 'integer',
            'last_wash_at' => 'datetime',
            'last_inactivity_notified_at' => 'datetime',
            'last_stage2_inactivity_notified_at' => 'datetime',
            'last_proximity_notified_at' => 'datetime',
            'apple_wallet_added_at' => 'datetime',
            'google_wallet_added_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Vehicle $vehicle) {
            if (empty($vehicle->qr_token)) {
                $vehicle->qr_token = bin2hex(random_bytes(16));
            }
            if (empty($vehicle->wallet_auth_token)) {
                $vehicle->wallet_auth_token = bin2hex(random_bytes(24));
            }
        });
    }

    public function ensureWalletAuthToken(): string
    {
        if (empty($this->wallet_auth_token)) {
            $this->wallet_auth_token = bin2hex(random_bytes(24));
            $this->saveQuietly();
        }

        return $this->wallet_auth_token;
    }

    public function washes(): HasMany
    {
        return $this->hasMany(Wash::class)->latest('created_at');
    }

    public function pushSubscriptions(): HasMany
    {
        return $this->hasMany(PushSubscription::class);
    }

    public function notificationLogs(): HasMany
    {
        return $this->hasMany(NotificationLog::class)->latest('created_at');
    }

    public function walletRegistrations(): HasMany
    {
        return $this->hasMany(WalletPassRegistration::class);
    }

    public function engagementEvents(): HasMany
    {
        return $this->hasMany(LoyaltyEngagementEvent::class)->latest('created_at');
    }

    public function siblingVehicles()
    {
        $normalized = self::normalizePhone($this->owner_phone);
        if ($normalized === '') {
            return collect();
        }

        return self::query()
            ->where('id', '!=', $this->id)
            ->where(function ($q) use ($normalized) {
                $q->where('owner_phone', $this->owner_phone)
                    ->orWhere('owner_phone', 'like', '%' . substr($normalized, -9));
            })
            ->orderByDesc('total_washes')
            ->get()
            ->filter(fn (self $other) => self::normalizePhone($other->owner_phone) === $normalized)
            ->values();
    }

    public static function normalizePhone(?string $phone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone) ?? '';
        // Normalize Egyptian numbers (e.g. +2010... vs 010...)
        if (str_starts_with($digits, '20') && strlen($digits) === 12) {
            return '0' . substr($digits, 2);
        }
        if (str_starts_with($digits, '0020') && strlen($digits) === 14) {
            return '0' . substr($digits, 4);
        }

        return $digits;
    }

    public function isVip(int $vipThreshold): bool
    {
        return $vipThreshold > 0 && $this->total_washes >= $vipThreshold;
    }

    public function remainingWashesForFree(int $paidWashesRequired): int
    {
        if ($this->free_washes_available > 0) {
            return 0;
        }

        return max(0, $paidWashesRequired - $this->current_stamps);
    }

    public function daysSinceLastWash(): ?int
    {
        if (!$this->last_wash_at instanceof Carbon) {
            return null;
        }

        return (int) $this->last_wash_at->diffInDays(now());
    }

    public function isInactive(int $inactivityDays): bool
    {
        if (!$this->last_wash_at) {
            return false;
        }

        return $this->last_wash_at->lte(now()->subDays($inactivityDays));
    }

    public function isOneWashAway(int $paidWashesRequired): bool
    {
        return $this->free_washes_available === 0
            && $this->current_stamps === max(0, $paidWashesRequired - 1);
    }

    public function hasWashLoggedToday(): bool
    {
        return $this->washes()
            ->whereDate('created_at', today())
            ->exists();
    }
}
