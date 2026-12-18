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
                    ->orWhere('plate_number', 'like', "%{$search}%")
                    ->orWhere('qr_token', $search);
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
            'vip' => $query->where('total_washes', '>=', max(1, (int) $settings->vip_washes_threshold)),
            default => null,
        };

        $vehicles = $query
            ->orderByDesc('updated_at')
            ->get();

        // Compute multi-vehicle count per normalized phone number cleanly in memory
        $phoneCounts = [];
        foreach ($vehicles as $v) {
            $norm = Vehicle::normalizePhone($v->owner_phone);
            if ($norm !== '') {
                $phoneCounts[$norm] = ($phoneCounts[$norm] ?? 0) + 1;
            }
        }
        foreach ($vehicles as $v) {
            $norm = Vehicle::normalizePhone($v->owner_phone);
            $v->customer_vehicles_count = $norm !== '' ? ($phoneCounts[$norm] ?? 1) : 1;
        }

        return VehicleResource::collection($vehicles);
    }

    /**
     * GET /api/admin/vehicles/scan/{tokenOrQuery}
     * Fast cashier QR token or plate/phone lookup for instant scanning workflow.
     */
    public function fastLookup(string $token): JsonResponse
    {
        $clean = trim($token);

        // Extract token if full URL was scanned or pasted (e.g. https://carwash-azure.vercel.app/c/<token>)
        if (str_contains($clean, '/c/')) {
            $parts = explode('/c/', $clean);
            $clean = trim( strtok(end($parts), '?#/') ?: $clean );
        }

        $vehicle = Vehicle::query()
            ->withCount('pushSubscriptions')
            ->where('qr_token', $clean)
            ->orWhere('plate_number', $clean)
            ->orWhere('owner_phone', $clean)
            ->first();

        if (!$vehicle) {
            return response()->json([
                'message' => 'لم يتم العثور على سيارة مطابقة لهذا الكود أو الرقم.',
            ], 404);
        }

        $siblingsCount = $vehicle->siblingVehicles()->count() + 1;
        $vehicle->customer_vehicles_count = $siblingsCount;

        return response()->json([
            'vehicle' => new VehicleResource($vehicle),
            'duplicate_today' => $vehicle->hasWashLoggedToday(),
        ]);
    }

    public function store(StoreVehicleRequest $request): JsonResponse
    {
        $vehicle = Vehicle::query()->create($request->validated());
        $vehicle->loadCount('pushSubscriptions');
        $vehicle->customer_vehicles_count = $vehicle->siblingVehicles()->count() + 1;

        return (new VehicleResource($vehicle))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Vehicle $vehicle): JsonResponse
    {
        $vehicle->loadCount('pushSubscriptions');
        $settings = LoyaltySetting::current();
        $siblings = $vehicle->siblingVehicles();
        $vehicle->customer_vehicles_count = $siblings->count() + 1;

        $recentWashes = $vehicle->washes()
            ->limit(15)
            ->get()
            ->map(fn ($w) => $this->loyalty->formatReceipt($w, $vehicle, $settings));

        return response()->json([
            'data' => new VehicleResource($vehicle),
            'recent_washes' => $recentWashes,
            'sibling_vehicles' => VehicleResource::collection($siblings),
        ]);
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle): VehicleResource
    {
        $vehicle->update($request->validated());
        $vehicle->loadCount('pushSubscriptions');
        $vehicle->customer_vehicles_count = $vehicle->siblingVehicles()->count() + 1;

        return new VehicleResource($vehicle);
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        $vehicle->delete();

        return response()->json(['message' => 'تم حذف السيارة بنجاح.']);
    }

    public function logWash(LogWashRequest $request, Vehicle $vehicle): JsonResponse
    {
        // Cashier Duplicate Guard: warn if a wash was already logged for this vehicle today unless overridden
        $forceDuplicate = $request->boolean('force_duplicate', false);
        if (!$forceDuplicate) {
            $todayWash = $vehicle->washes()->whereDate('created_at', today())->first();
            if ($todayWash) {
                $washEnum = WashType::tryFrom($todayWash->wash_type);
                return response()->json([
                    'duplicate_warning' => true,
                    'message' => sprintf(
                        'تنبيه: تم تسجيل غسلة لهذه السيارة اليوم بالفعل الساعة %s (%s). هل تريد تسجيل غسلة ثانية لنفس اليوم؟',
                        $todayWash->created_at?->timezone(config('app.timezone', 'Africa/Cairo'))->format('h:i A'),
                        $washEnum?->labelAr() ?? $todayWash->wash_type
                    ),
                    'existing_wash' => $this->loyalty->formatReceipt($todayWash, $vehicle),
                ], 409);
            }
        }

        $result = $this->loyalty->logPaidWash(
            vehicle: $vehicle,
            washType: WashType::from($request->string('wash_type')->toString()),
            actor: $request->user(),
            notes: $request->input('notes'),
        );

        $result['vehicle']->loadCount('pushSubscriptions');
        $result['vehicle']->customer_vehicles_count = $result['vehicle']->siblingVehicles()->count() + 1;

        return response()->json([
            'message' => $result['reward_unlocked']
                ? 'تم تسجيل الغسلة وفتح غسلة مجانية للعميل!'
                : ($result['off_peak_applied'] ? 'تم تسجيل الغسلة مع مكافأة الأوقات الهادئة!' : 'تم تسجيل الغسلة بنجاح.'),
            'reward_unlocked' => $result['reward_unlocked'],
            'off_peak_applied' => $result['off_peak_applied'],
            'receipt' => $this->loyalty->formatReceipt($result['wash'], $result['vehicle']),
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
        $result['vehicle']->customer_vehicles_count = $result['vehicle']->siblingVehicles()->count() + 1;

        return response()->json([
            'message' => 'تم استبدال الغسلة المجانية وتصفير الطوابع بنجاح.',
            'receipt' => $this->loyalty->formatReceipt($result['wash'], $result['vehicle']),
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
