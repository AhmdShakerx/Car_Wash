<?php

namespace App\Services;

use App\Jobs\SendVehicleNotificationJob;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\Vehicle;
use App\Notifications\Channels\NotificationChannelInterface;
use Illuminate\Support\Collection;

class NotificationService
{
    public function __construct(
        private readonly NotificationChannelInterface $channel,
    ) {}

    public function renderTemplate(string $template, Vehicle $vehicle, ?LoyaltySetting $settings = null): string
    {
        $settings ??= LoyaltySetting::current();
        $remaining = $vehicle->remainingWashesForFree($settings->paid_washes_required);
        $daysAbsent = $vehicle->daysSinceLastWash() ?? 0;

        return str_replace(
            [
                '{customer_name}',
                '{car_model}',
                '{plate_number}',
                '{washes_remaining}',
                '{days_absent}',
                '{total_washes}',
            ],
            [
                $vehicle->owner_name,
                $vehicle->car_model,
                $vehicle->plate_number ?? '',
                (string) $remaining,
                (string) $daysAbsent,
                (string) $vehicle->total_washes,
            ],
            $template
        );
    }

    /**
     * Queue a notification to a single vehicle and create a tracking log entry.
     */
    public function queueForVehicle(
        Vehicle $vehicle,
        string $type,
        string $title,
        string $bodyTemplate,
        bool $sendNow = false
    ): NotificationLog {
        $settings = LoyaltySetting::current();
        $resolvedTitle = $this->renderTemplate($title, $vehicle, $settings);
        $resolvedBody = $this->renderTemplate($bodyTemplate, $vehicle, $settings);

        $hasSubscription = $vehicle->pushSubscriptions()->exists();

        if (!$hasSubscription) {
            return NotificationLog::query()->create([
                'vehicle_id' => $vehicle->id,
                'type' => $type,
                'title' => $resolvedTitle,
                'body' => $resolvedBody,
                'channel' => $this->channel->name(),
                'status' => NotificationLog::STATUS_NO_SUBSCRIPTION,
                'error_message' => 'العميل لم يفعّل الإشعارات على جهازه بعد.',
            ]);
        }

        $log = NotificationLog::query()->create([
            'vehicle_id' => $vehicle->id,
            'type' => $type,
            'title' => $resolvedTitle,
            'body' => $resolvedBody,
            'channel' => $this->channel->name(),
            'status' => NotificationLog::STATUS_QUEUED,
        ]);

        if ($sendNow) {
            SendVehicleNotificationJob::dispatchSync($log->id);
            $log->refresh();
        } else {
            SendVehicleNotificationJob::dispatch($log->id);
        }

        return $log;
    }

    /**
     * Queue a manual broadcast to multiple vehicles.
     *
     * @param  Collection<int, Vehicle>  $vehicles
     * @return array{queued: int, no_subscription: int, total: int}
     */
    public function broadcast(Collection $vehicles, string $title, string $bodyTemplate): array
    {
        $queued = 0;
        $noSubscription = 0;

        foreach ($vehicles as $vehicle) {
            $log = $this->queueForVehicle(
                vehicle: $vehicle,
                type: NotificationLog::TYPE_MANUAL_BROADCAST,
                title: $title,
                bodyTemplate: $bodyTemplate,
                sendNow: false,
            );

            if ($log->status === NotificationLog::STATUS_NO_SUBSCRIPTION) {
                $noSubscription++;
            } else {
                $queued++;
            }
        }

        return [
            'queued' => $queued,
            'no_subscription' => $noSubscription,
            'total' => $vehicles->count(),
        ];
    }
}
