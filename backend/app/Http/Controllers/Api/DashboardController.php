<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltySetting;
use App\Models\Vehicle;
use App\Models\Wash;
use Illuminate\Http\JsonResponse;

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

        return response()->json([
            'today_washes' => $todayWashes,
            'total_vehicles' => $totalVehicles,
            'inactive_count' => $inactiveCount,
            'free_ready_count' => $freeReadyCount,
            'near_free_count' => $nearFreeCount,
            'inactivity_days' => $settings->inactivity_days,
            'paid_washes_required' => $settings->paid_washes_required,
        ]);
    }
}
