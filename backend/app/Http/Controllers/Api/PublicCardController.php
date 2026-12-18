<?php

namespace App\Http\Controllers\Api;

use App\Enums\WashType;
use App\Http\Controllers\Controller;
use App\Http\Requests\RedeemPinRequest;
use App\Http\Requests\StorePushSubscriptionRequest;
use App\Http\Resources\PublicCardResource;
use App\Models\PushSubscription;
use App\Models\Vehicle;
use App\Services\LoyaltyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class PublicCardController extends Controller
{
    public function __construct(
        private readonly LoyaltyService $loyalty,
    ) {}

    public function show(string $qr_token): PublicCardResource
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();

        return new PublicCardResource($vehicle);
    }

    public function subscribe(StorePushSubscriptionRequest $request, string $qr_token): JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();
        $endpoint = $request->string('endpoint')->toString();
        $endpointHash = hash('sha256', $endpoint);

        PushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => $endpointHash],
            [
                'vehicle_id' => $vehicle->id,
                'endpoint' => $endpoint,
                'p256dh_key' => $request->input('keys.p256dh'),
                'auth_token' => $request->input('keys.auth'),
                'user_agent' => substr((string) $request->userAgent(), 0, 512),
            ]
        );

        return response()->json([
            'message' => 'تم تفعيل الإشعارات بنجاح.',
            'subscribed' => true,
        ]);
    }

    public function redeemWithPin(RedeemPinRequest $request, string $qr_token): JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();
        $staffUser = $this->loyalty->findStaffByPin($request->string('pin')->toString());

        if (!$staffUser) {
            throw ValidationException::withMessages([
                'pin' => ['رمز الموظف غير صحيح.'],
            ]);
        }

        $washType = WashType::from($request->string('wash_type', WashType::Full->value)->toString());

        $result = $this->loyalty->redeemFreeWash(
            vehicle: $vehicle,
            washType: $washType,
            actor: $staffUser,
            notes: 'استبدال غسلة مجانية عبر رمز الموظف من بطاقة العميل',
        );

        return response()->json([
            'message' => 'تم تأكيد استبدال الغسلة المجانية بنجاح.',
            'card' => new PublicCardResource($result['vehicle']),
        ]);
    }
}
