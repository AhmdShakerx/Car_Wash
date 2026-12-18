<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NotificationLog extends Model
{
    public const TYPE_INACTIVITY = 'inactivity';
    public const TYPE_INACTIVITY_STAGE2 = 'inactivity_stage2';
    public const TYPE_PROXIMITY = 'proximity';
    public const TYPE_MANUAL_BROADCAST = 'manual_broadcast';
    public const TYPE_CAR_READY = 'car_ready';
    public const TYPE_REWARD_UNLOCKED = 'reward_unlocked';

    public const STATUS_QUEUED = 'queued';
    public const STATUS_SENT = 'sent';
    public const STATUS_FAILED = 'failed';
    public const STATUS_NO_SUBSCRIPTION = 'no_subscription';

    protected $fillable = [
        'vehicle_id',
        'type',
        'title',
        'body',
        'channel',
        'status',
        'error_message',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
