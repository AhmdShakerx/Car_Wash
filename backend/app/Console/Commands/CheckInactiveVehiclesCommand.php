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

    protected $description = 'Run multi-stage inactivity notifications (Stage 1 friendly reminder & Stage 2 stronger offer) with configurable cooldown.';

    public function handle(NotificationService $notifications): int
    {
        $settings = LoyaltySetting::current();
        $cooldownDays = max(1, (int) ($settings->inactivity_cooldown_days ?: 14));
        $cooldownCutoff = now()->subDays($cooldownDays);

        $stage1Days = max(1, (int) $settings->inactivity_days);
        $stage1Cutoff = now()->subDays($stage1Days);

        $stage2Enabled = (bool) $settings->inactivity_stage2_enabled;
        $stage2Days = max($stage1Days + 1, (int) ($settings->inactivity_stage2_days ?: 35));
        $stage2Cutoff = now()->subDays($stage2Days);

        $candidates = Vehicle::query()
            ->whereNotNull('last_wash_at')
            ->where('last_wash_at', '<=', $stage1Cutoff)
            ->get();

        if ($candidates->isEmpty()) {
            $this->info('No inactive vehicles require notification today.');
            return self::SUCCESS;
        }

        $queuedStage1 = 0;
        $queuedStage2 = 0;
        $noSub = 0;
        $matchedCount = 0;

        foreach ($candidates as $vehicle) {
            $isStage2Candidate = $stage2Enabled
                && $vehicle->last_wash_at
                && $vehicle->last_wash_at->lte($stage2Cutoff);

            if ($isStage2Candidate) {
                $stage2OnCooldown = $vehicle->last_stage2_inactivity_notified_at
                    && $vehicle->last_stage2_inactivity_notified_at->gt($cooldownCutoff);
                $stage1Recent = $vehicle->last_inactivity_notified_at
                    && $vehicle->last_inactivity_notified_at->gt(now()->subDays(min(7, $cooldownDays)));

                if ($stage2OnCooldown || $stage1Recent) {
                    continue;
                }

                $matchedCount++;
                if ($this->option('dry-run')) {
                    $this->line("[Stage 2 >= {$stage2Days}d] #{$vehicle->id} {$vehicle->owner_name} ({$vehicle->car_model}) | last wash: {$vehicle->last_wash_at}");
                    continue;
                }

                $template = $settings->inactivity_stage2_message_template ?: LoyaltySetting::DEFAULT_INACTIVITY_STAGE2_TEMPLATE;
                $log = $notifications->queueForVehicle(
                    vehicle: $vehicle,
                    type: NotificationLog::TYPE_INACTIVITY_STAGE2,
                    title: 'عرض خاص لرجوعك للمغسلة!',
                    bodyTemplate: $template,
                    sendNow: false,
                );

                $vehicle->update([
                    'last_stage2_inactivity_notified_at' => now(),
                    'last_inactivity_notified_at' => now(),
                ]);

                if ($log->status === NotificationLog::STATUS_NO_SUBSCRIPTION) {
                    $noSub++;
                } else {
                    $queuedStage2++;
                }

                continue;
            }

            // Stage 1 (friendly reminder at N days)
            $stage1OnCooldown = $vehicle->last_inactivity_notified_at
                && $vehicle->last_inactivity_notified_at->gt($cooldownCutoff);

            if ($stage1OnCooldown) {
                continue;
            }

            $matchedCount++;
            if ($this->option('dry-run')) {
                $this->line("[Stage 1 >= {$stage1Days}d] #{$vehicle->id} {$vehicle->owner_name} ({$vehicle->car_model}) | last wash: {$vehicle->last_wash_at}");
                continue;
            }

            $log = $notifications->queueForVehicle(
                vehicle: $vehicle,
                type: NotificationLog::TYPE_INACTIVITY,
                title: 'عربيتك واحشتنا!',
                bodyTemplate: $settings->inactivity_message_template,
                sendNow: false,
            );

            $vehicle->update(['last_inactivity_notified_at' => now()]);

            if ($log->status === NotificationLog::STATUS_NO_SUBSCRIPTION) {
                $noSub++;
            } else {
                $queuedStage1++;
            }
        }

        if ($this->option('dry-run')) {
            $this->info("Dry run matched {$matchedCount} vehicle(s).");
            return self::SUCCESS;
        }

        $this->info("Processed {$matchedCount} inactive vehicle(s): Stage1={$queuedStage1}, Stage2={$queuedStage2}, NoSubscription={$noSub}.");

        return self::SUCCESS;
    }
}
