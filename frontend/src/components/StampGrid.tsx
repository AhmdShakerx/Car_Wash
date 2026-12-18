import { Check, Gift } from 'lucide-react';

interface StampGridProps {
  currentStamps: number;
  requiredStamps: number;
  freeWashesAvailable: number;
  compact?: boolean;
}

export function StampGrid({
  currentStamps,
  requiredStamps,
  freeWashesAvailable,
  compact = false,
}: StampGridProps) {
  const totalSlots = Math.max(1, requiredStamps);
  const filledCount = freeWashesAvailable > 0 ? totalSlots : Math.min(currentStamps, totalSlots);

  if (compact) {
    return (
      <div className="flex items-center gap-1.5" dir="ltr">
        {Array.from({ length: totalSlots }).map((_, idx) => {
          const isFilled = idx < filledCount;
          return (
            <span
              key={idx}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold ${
                isFilled
                  ? freeWashesAvailable > 0
                    ? 'border-amberBrush bg-amberBrush text-alabaster'
                    : 'border-asphalt bg-asphalt text-alabaster'
                  : 'border-hairline bg-stoneBg text-slateMuted'
              }`}
            >
              {isFilled ? <Check className="h-3 w-3" strokeWidth={2.75} /> : idx + 1}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
      {Array.from({ length: totalSlots }).map((_, idx) => {
        const isFilled = idx < filledCount;
        return (
          <div
            key={idx}
            className={`flex aspect-square flex-col items-center justify-center rounded-card border transition-colors ${
              isFilled
                ? freeWashesAvailable > 0
                  ? 'border-amberBrush bg-amberBrush-soft text-amberBrush'
                  : 'border-asphalt bg-asphalt text-alabaster'
                : 'border-dashed border-hairline bg-stoneBg/70 text-slateMuted'
            }`}
          >
            {isFilled ? (
              <Check className="h-6 w-6" strokeWidth={2.5} />
            ) : (
              <span className="text-sm font-semibold">{idx + 1}</span>
            )}
            <span className="mt-1 text-[11px] font-medium">
              {isFilled ? 'مختوم' : `غسلة ${idx + 1}`}
            </span>
          </div>
        );
      })}

      {/* Final Free Wash Slot */}
      <div
        className={`flex aspect-square flex-col items-center justify-center rounded-card border ${
          freeWashesAvailable > 0
            ? 'border-amberBrush bg-amberBrush text-alabaster'
            : 'border-dashed border-amberBrush/40 bg-amberBrush-soft/50 text-amberBrush'
        }`}
      >
        <Gift className="h-6 w-6" strokeWidth={2} />
        <span className="mt-1 text-[11px] font-semibold">مجانية</span>
      </div>
    </div>
  );
}
