<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Vehicle extends Model
{
    protected $fillable = [
        'qr_token',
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
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Vehicle $vehicle) {
            if (empty($vehicle->qr_token)) {
                $vehicle->qr_token = bin2hex(random_bytes(16));
            }
        });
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
}
