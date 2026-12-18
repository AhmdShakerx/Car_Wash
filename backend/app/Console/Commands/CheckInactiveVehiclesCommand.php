<?php

namespace App\Console\Commands;

use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\Vehicle;
use App\Services\NotificationService;
use Illuminate\Console\Command;

class CheckInactiveVehiclesCommand extends Command
{
    protected $signature = 'loyalty:check-inactive {--dry-run : List matching vehicles without sending notifications}';

    protected $description = 'Find vehicles inactive for N days (default 21) and queue reminder notifications with 14-day anti-spam cooldown.';

    public function handle(NotificationService $notifications): int
    {
        $settings = LoyaltySetting::current();
        $inactivityCutoff = now()->subDays($settings->inactivity_days);
        $cooldownCutoff = now()->subDays(14);

        $vehicles = Vehicle::query()
            ->whereNotNull('last_wash_at')
            ->where('last_wash_at', '<=', $inactivityCutoff)
            ->where(function ($query) use ($cooldownCutoff) {
                $query->whereNull('last_inactivity_notified_at')
                    ->orWhere('last_inactivity_notified_at', '<=', $cooldownCutoff);
            })
            ->get();

        if ($vehicles->isEmpty()) {
            $this->info('No inactive vehicles require notification today.');
            return self::SUCCESS;
        }

        if ($this->option('dry-run')) {
            $this->info("Dry run: {$vehicles->count()} vehicle(s) matched inactivity >= {$settings->inactivity_days} days.");
            foreach ($vehicles as $vehicle) {
                $this->line("- #{$vehicle->id} {$vehicle->owner_name} ({$vehicle->car_model}) | last wash: {$vehicle->last_wash_at}");
            }
            return self::SUCCESS;
        }

        $queued = 0;
        $noSub = 0;

        foreach ($vehicles as $vehicle) {
            $log = $notifications->queueForVehicle(
                vehicle: $vehicle,
                type: NotificationLog::TYPE_INACTIVITY,
                title: 'عربيتك واحشتنا!',
                bodyTemplate: $settings->inactivity_message_template,
                sendNow: false,
            );

            // Update anti-spam timestamp regardless so we don't spam notification_logs daily
            $vehicle->update(['last_inactivity_notified_at' => now()]);

            if ($log->status === NotificationLog::STATUS_NO_SUBSCRIPTION) {
                $noSub++;
            } else {
                $queued++;
            }
        }

        $this->info("Processed {$vehicles->count()} inactive vehicle(s): {$queued} queued, {$noSub} without push subscription.");

        return self::SUCCESS;
    }
}
