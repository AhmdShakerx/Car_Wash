<?php

namespace App\Http\Controllers\Api;

use App\Enums\WashType;
use App\Http\Controllers\Controller;
use App\Http\Requests\LogWashRequest;
use App\Http\Requests\RedeemWashRequest;
use App\Http\Requests\StoreVehicleRequest;
use App\Http\Requests\UpdateVehicleRequest;
use App\Http\Resources\VehicleResource;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\Vehicle;
use App\Services\LoyaltyService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class VehicleController extends Controller
{
    public function __construct(
        private readonly LoyaltyService $loyalty,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $settings = LoyaltySetting::current();
        $filter = $request->string('filter', 'all')->toString();
        $search = trim($request->string('search', '')->toString());

        $query = Vehicle::query()
            ->withCount('pushSubscriptions');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('owner_name', 'like', "%{$search}%")
                    ->orWhere('owner_phone', 'like', "%{$search}%")
                    ->orWhere('car_model', 'like', "%{$search}%")
                    ->orWhere('plate_number', 'like', "%{$search}%");
            });
        }

        match ($filter) {
            'inactive' => $query
                ->whereNotNull('last_wash_at')
                ->where('last_wash_at', '<=', now()->subDays($settings->inactivity_days)),
            'near_free' => $query
                ->where('free_washes_available', 0)
                ->where('current_stamps', max(0, $settings->paid_washes_required - 1)),
            'has_free' => $query->where('free_washes_available', '>', 0),
            default => null,
        };

        $vehicles = $query
            ->orderByDesc('updated_at')
            ->get();

        return VehicleResource::collection($vehicles);
    }

    public function store(StoreVehicleRequest $request): JsonResponse
    {
        $vehicle = Vehicle::query()->create($request->validated());
        $vehicle->loadCount('pushSubscriptions');

        return (new VehicleResource($vehicle))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Vehicle $vehicle): VehicleResource
    {
        $vehicle->loadCount('pushSubscriptions');

        return new VehicleResource($vehicle);
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle): VehicleResource
    {
        $vehicle->update($request->validated());
        $vehicle->loadCount('pushSubscriptions');

        return new VehicleResource($vehicle);
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        $vehicle->delete();

        return response()->json(['message' => 'تم حذف السيارة بنجاح.']);
    }

    public function logWash(LogWashRequest $request, Vehicle $vehicle): JsonResponse
    {
        $result = $this->loyalty->logPaidWash(
            vehicle: $vehicle,
            washType: WashType::from($request->string('wash_type')->toString()),
            actor: $request->user(),
            notes: $request->input('notes'),
        );

        $result['vehicle']->loadCount('pushSubscriptions');

        return response()->json([
            'message' => $result['reward_unlocked']
                ? 'تم تسجيل الغسلة وفتح غسلة مجانية للعميل!'
                : 'تم تسجيل الغسلة بنجاح.',
            'reward_unlocked' => $result['reward_unlocked'],
            'vehicle' => new VehicleResource($result['vehicle']),
        ]);
    }

    public function redeemFreeWash(RedeemWashRequest $request, Vehicle $vehicle): JsonResponse
    {
        $washType = WashType::from($request->string('wash_type', WashType::Full->value)->toString());

        $result = $this->loyalty->redeemFreeWash(
            vehicle: $vehicle,
            washType: $washType,
            actor: $request->user(),
            notes: $request->input('notes'),
        );

        $result['vehicle']->loadCount('pushSubscriptions');

        return response()->json([
            'message' => 'تم استبدال الغسلة المجانية وتصفير الطوابع بنجاح.',
            'vehicle' => new VehicleResource($result['vehicle']),
        ]);
    }

    public function notifyCarReady(Vehicle $vehicle): JsonResponse
    {
        $log = $this->notifications->queueForVehicle(
            vehicle: $vehicle,
            type: NotificationLog::TYPE_CAR_READY,
            title: 'عربيتك جاهزة للاستلام!',
            bodyTemplate: 'يا {customer_name}، عربيتك ({car_model}) خلصت غسيل وجاهزة للاستلام دلوقتي.',
            sendNow: true,
        );

        return response()->json([
            'message' => match ($log->status) {
                NotificationLog::STATUS_SENT => 'تم إرسال إشعار الجاهزية للعميل فوراً.',
                NotificationLog::STATUS_NO_SUBSCRIPTION => 'العميل لم يفعّل الإشعارات بعد (تم تسجيل المحاولة في السجل).',
                default => 'تعذّر إرسال الإشعار: ' . ($log->error_message ?? 'خطأ غير معروف'),
            },
            'status' => $log->status,
            'log_id' => $log->id,
        ]);
    }
}
