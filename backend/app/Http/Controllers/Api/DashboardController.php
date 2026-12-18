<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyEngagementEvent;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\Vehicle;
use App\Models\Wash;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function stats(): JsonResponse
    {
        $settings = LoyaltySetting::current();
        $inactivityCutoff = now()->subDays($settings->inactivity_days);

        $todayWashes = Wash::query()
            ->whereDate('created_at', today())
            ->count();

        $totalVehicles = Vehicle::query()->count();

        $inactiveCount = Vehicle::query()
            ->whereNotNull('last_wash_at')
            ->where('last_wash_at', '<=', $inactivityCutoff)
            ->count();

        $freeReadyCount = Vehicle::query()
            ->where('free_washes_available', '>', 0)
            ->count();

        $nearFreeCount = Vehicle::query()
            ->where('free_washes_available', 0)
            ->where('current_stamps', max(0, $settings->paid_washes_required - 1))
            ->count();

        $vipCount = Vehicle::query()
            ->where('total_washes', '>=', max(1, (int) $settings->vip_washes_threshold))
            ->count();

        $walletPassesCount = Vehicle::query()
            ->where(function ($q) {
                $q->whereNotNull('apple_wallet_added_at')
                    ->orWhereNotNull('google_wallet_added_at');
            })
            ->count();

        return response()->json([
            'today_washes' => $todayWashes,
            'total_vehicles' => $totalVehicles,
            'inactive_count' => $inactiveCount,
            'free_ready_count' => $freeReadyCount,
            'near_free_count' => $nearFreeCount,
            'vip_count' => $vipCount,
            'wallet_passes_count' => $walletPassesCount,
            'inactivity_days' => $settings->inactivity_days,
            'paid_washes_required' => $settings->paid_washes_required,
            'is_off_peak_now' => $settings->isOffPeakNow(),
        ]);
    }

    /**
     * GET /api/admin/analytics
     * Detailed retention & proximity engagement analytics:
     * 1. Return rate after inactivity alerts (Stage 1 & Stage 2)
     * 2. Engagement & wash conversion with 100m geofence proximity alerts + Wallet installs
     * 3. Top active customers (grouped by customer phone & individual vehicles)
     */
    public function analytics(): JsonResponse
    {
        $settings = LoyaltySetting::current();

        // 1. Inactivity Alert Return Rate (vehicles notified that washed within 14 days after alert)
        $inactivityAlerts = NotificationLog::query()
            ->whereIn('type', [NotificationLog::TYPE_INACTIVITY, NotificationLog::TYPE_INACTIVITY_STAGE2])
            ->orderByDesc('created_at')
            ->limit(500)
            ->get(['id', 'vehicle_id', 'type', 'status', 'created_at']);

        $inactivityTotal = $inactivityAlerts->count();
        $inactivitySent = $inactivityAlerts->where('status', NotificationLog::STATUS_SENT)->count();
        $returnedAfterInactivity = 0;

        foreach ($inactivityAlerts as $alert) {
            if (!$alert->created_at) {
                continue;
            }
            $hasReturned = Wash::query()
                ->where('vehicle_id', $alert->vehicle_id)
                ->where('created_at', '>', $alert->created_at)
                ->where('created_at', '<=', $alert->created_at->copy()->addDays(14))
                ->exists();
            if ($hasReturned) {
                $returnedAfterInactivity++;
            }
        }

        $inactivityReturnRate = $inactivityTotal > 0
            ? round(($returnedAfterInactivity / $inactivityTotal) * 100, 1)
            : 0.0;

        // 2. Proximity (~100m Geofence) Engagement & Wallet Pass Adoption
        $proximityTriggers = LoyaltyEngagementEvent::query()
            ->where('event_type', LoyaltyEngagementEvent::EVENT_PROXIMITY_TRIGGERED)
            ->orderByDesc('created_at')
            ->limit(500)
            ->get(['id', 'vehicle_id', 'created_at']);

        $proximityTriggeredCount = $proximityTriggers->count();
        $proximityClickedCount = LoyaltyEngagementEvent::query()
            ->where('event_type', LoyaltyEngagementEvent::EVENT_PROXIMITY_CLICKED)
            ->count();

        $convertedAfterProximity = 0;
        foreach ($proximityTriggers as $trigger) {
            if (!$trigger->created_at) {
                continue;
            }
            $washedWithin48h = Wash::query()
                ->where('vehicle_id', $trigger->vehicle_id)
                ->where('created_at', '>=', $trigger->created_at)
                ->where('created_at', '<=', $trigger->created_at->copy()->addHours(48))
                ->exists();
            if ($washedWithin48h) {
                $convertedAfterProximity++;
            }
        }

        $proximityEngagementRate = $proximityTriggeredCount > 0
            ? round((max($proximityClickedCount, $convertedAfterProximity) / $proximityTriggeredCount) * 100, 1)
            : 0.0;

        $proximityConversionRate = $proximityTriggeredCount > 0
            ? round(($convertedAfterProximity / $proximityTriggeredCount) * 100, 1)
            : 0.0;

        $appleWalletCount = Vehicle::query()->whereNotNull('apple_wallet_added_at')->count();
        $googleWalletCount = Vehicle::query()->whereNotNull('google_wallet_added_at')->count();

        // 3. Top Active Customers (aggregated across multiple linked vehicles per phone)
        $allVehicles = Vehicle::query()
            ->orderByDesc('total_washes')
            ->limit(250)
            ->get();

        $groupedCustomers = [];
        foreach ($allVehicles as $v) {
            $phoneKey = Vehicle::normalizePhone($v->owner_phone) ?: ('vehicle_' . $v->id);
            if (!isset($groupedCustomers[$phoneKey])) {
                $groupedCustomers[$phoneKey] = [
                    'owner_name' => $v->owner_name,
                    'owner_phone' => $v->owner_phone,
                    'vehicles_count' => 0,
                    'vehicles' => [],
                    'total_washes' => 0,
                    'total_free_redeemed' => 0,
                    'is_vip' => false,
                    'last_wash_at' => null,
                ];
            }

            $groupedCustomers[$phoneKey]['vehicles_count']++;
            $groupedCustomers[$phoneKey]['vehicles'][] = [
                'id' => $v->id,
                'car_model' => $v->car_model,
                'plate_number' => $v->plate_number,
                'total_washes' => $v->total_washes,
                'current_stamps' => $v->current_stamps,
            ];
            $groupedCustomers[$phoneKey]['total_washes'] += $v->total_washes;
            $groupedCustomers[$phoneKey]['total_free_redeemed'] += $v->total_free_washes_redeemed;

            if ($v->isVip($settings->vip_washes_threshold)) {
                $groupedCustomers[$phoneKey]['is_vip'] = true;
            }

            if (
                $v->last_wash_at &&
                (!$groupedCustomers[$phoneKey]['last_wash_at'] || $v->last_wash_at->gt($groupedCustomers[$phoneKey]['last_wash_at']))
            ) {
                $groupedCustomers[$phoneKey]['last_wash_at'] = $v->last_wash_at;
            }
        }

        $topCustomers = collect($groupedCustomers)
            ->sortByDesc('total_washes')
            ->take(10)
            ->map(function (array $item) use ($settings) {
                if ($item['total_washes'] >= $settings->vip_washes_threshold) {
                    $item['is_vip'] = true;
                }
                $item['last_wash_at'] = $item['last_wash_at']?->toIso8601String();
                return $item;
            })
            ->values();

        // 4. Wash Type Breakdown (Last 30 Days)
        $washBreakdown = Wash::query()
            ->where('created_at', '>=', now()->subDays(30))
            ->select('wash_type', DB::raw('COUNT(*) as total'), DB::raw('SUM(CASE WHEN is_free = 1 THEN 1 ELSE 0 END) as free_count'))
            ->groupBy('wash_type')
            ->get();

        return response()->json([
            'inactivity_retention' => [
                'total_alerts' => $inactivityTotal,
                'delivered_push_alerts' => $inactivitySent,
                'returned_within_14d' => $returnedAfterInactivity,
                'return_rate_percent' => $inactivityReturnRate,
            ],
            'proximity_engagement' => [
                'geofence_enabled' => (bool) $settings->geofence_enabled && $settings->hasValidCoordinates(),
                'radius_meters' => $settings->geofence_radius_meters ?? 100,
                'alerts_triggered' => $proximityTriggeredCount,
                'card_opens' => $proximityClickedCount,
                'washes_within_48h' => $convertedAfterProximity,
                'engagement_rate_percent' => $proximityEngagementRate,
                'wash_conversion_percent' => $proximityConversionRate,
            ],
            'wallet_adoption' => [
                'apple_wallet_passes' => $appleWalletCount,
                'google_wallet_passes' => $googleWalletCount,
                'apple_configured' => app(\App\Services\Wallet\AppleWalletService::class)->isConfigured(),
                'google_configured' => app(\App\Services\Wallet\GoogleWalletService::class)->isConfigured(),
            ],
            'top_customers' => $topCustomers,
            'wash_breakdown_30d' => $washBreakdown,
        ]);
    }
}
