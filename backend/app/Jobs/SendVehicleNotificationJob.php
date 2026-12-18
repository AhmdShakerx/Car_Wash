<?php

namespace App\Jobs;

use App\Models\NotificationLog;
use App\Notifications\Channels\NotificationChannelInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class SendVehicleNotificationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [15, 60, 180];

    public function __construct(
        public readonly int $notificationLogId,
    ) {}

    public function handle(NotificationChannelInterface $channel): void
    {
        $log = NotificationLog::query()->with('vehicle')->find($this->notificationLogId);

        if (!$log || !$log->vehicle) {
            return;
        }

        $result = $channel->send(
            vehicle: $log->vehicle,
            title: $log->title,
            body: $log->body,
            data: ['type' => $log->type],
        );

        $log->update([
            'channel' => $channel->name(),
            'status' => $result->status,
            'error_message' => $result->errorMessage,
            'sent_at' => $result->status === NotificationLog::STATUS_SENT ? now() : null,
        ]);
    }
}
