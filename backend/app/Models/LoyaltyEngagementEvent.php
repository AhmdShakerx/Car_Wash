<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoyaltyEngagementEvent extends Model
{
    public const UPDATED_AT = null;

    public const EVENT_PROXIMITY_TRIGGERED = 'proximity_triggered';
    public const EVENT_PROXIMITY_CLICKED = 'proximity_clicked';
    public const EVENT_APPLE_WALLET_ADDED = 'apple_wallet_added';
    public const EVENT_GOOGLE_WALLET_ADDED = 'google_wallet_added';
    public const EVENT_CARD_VIEWED = 'card_viewed';

    protected $fillable = [
        'vehicle_id',
        'event_type',
        'source',
        'distance_meters',
        'meta',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'distance_meters' => 'float',
            'meta' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
