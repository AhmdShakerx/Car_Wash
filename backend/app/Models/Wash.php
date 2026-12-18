<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Wash extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'receipt_number',
        'vehicle_id',
        'wash_type',
        'is_free',
        'stamps_awarded',
        'is_off_peak_bonus',
        'discount_percent',
        'notes',
        'logged_by_user_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'is_free' => 'boolean',
            'stamps_awarded' => 'integer',
            'is_off_peak_bonus' => 'boolean',
            'discount_percent' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Wash $wash) {
            if (empty($wash->receipt_number)) {
                $wash->receipt_number = 'CW-' . now()->format('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
            }
        });
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function loggedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'logged_by_user_id');
    }
}
