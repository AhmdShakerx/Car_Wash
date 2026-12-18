<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BroadcastNotificationRequest;
use App\Http\Resources\NotificationLogResource;
use App\Models\NotificationLog;
use App\Models\Vehicle;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class NotificationController extends Controller
{
    public function __construct(
        private readonly NotificationService $notifications,
    ) {}

    public function broadcast(BroadcastNotificationRequest $request): JsonResponse
    {
        $vehicles = Vehicle::query()
            ->whereIn('id', $request->input('vehicle_ids'))
            ->get();

        $summary = $this->notifications->broadcast(
            vehicles: $vehicles,
            title: $request->string('title')->toString(),
            bodyTemplate: $request->string('body')->toString(),
        );

        return response()->json([
            'message' => "تمت جدولة {$summary['queued']} إشعار للإرسال.",
            'summary' => $summary,
        ]);
    }

    public function logs(Request $request): AnonymousResourceCollection
    {
        $query = NotificationLog::query()
            ->with('vehicle:id,owner_name,car_model,plate_number')
            ->latest('created_at');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('type')) {
            $query->where('type', $request->string('type')->toString());
        }

        $perPage = min(100, max(10, (int) $request->integer('per_page', 25)));

        return NotificationLogResource::collection($query->paginate($perPage));
    }
}
