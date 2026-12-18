<?php

namespace App\Notifications\Channels;

use App\Models\NotificationLog;

final readonly class NotificationDeliveryResult
{
    public function __construct(
        public string $status,
        public ?string $errorMessage = null,
        public int $deliveredCount = 0,
    ) {}

    public static function sent(int $deliveredCount = 1): self
    {
        return new self(NotificationLog::STATUS_SENT, null, $deliveredCount);
    }

    public static function noSubscription(): self
    {
        return new self(NotificationLog::STATUS_NO_SUBSCRIPTION, 'العميل لم يفعّل الإشعارات على جهازه بعد.', 0);
    }

    public static function failed(string $errorMessage): self
    {
        return new self(NotificationLog::STATUS_FAILED, $errorMessage, 0);
    }
}
