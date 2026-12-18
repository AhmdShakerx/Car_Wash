<?php

namespace App\Notifications\Channels;

use App\Models\Vehicle;

interface NotificationChannelInterface
{
    /**
     * Unique channel identifier (e.g., 'web_push', 'whatsapp', 'sms', 'wallet').
     */
    public function name(): string;

    /**
     * Send a notification payload to a specific vehicle's registered endpoints.
     *
     * @param  array<string, mixed>  $data  Extra payload metadata (url, tag, type, etc.)
     */
    public function send(Vehicle $vehicle, string $title, string $body, array $data = []): NotificationDeliveryResult;
}
