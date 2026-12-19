import { Check, Gift, Sparkles } from 'lucide-react';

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
  const rewardUnlocked = freeWashesAvailable > 0;
  const filledCount = rewardUnlocked ? totalSlots : Math.min(currentStamps, totalSlots);

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 num-tabular" dir="ltr">
        {Array.from({ length: totalSlots }).map((_, idx) => {
          const isFilled = idx < filledCount;
          return (
            <span
              key={idx}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold transition-all duration-200 ${
                isFilled
                  ? rewardUnlocked
                    ? 'border-champagne bg-gradient-to-b from-champagne-light to-champagne text-obsidian shadow-[0_0_10px_rgba(212,175,112,0.35)]'
                    : 'border-petrol-accent/50 bg-gradient-to-b from-petrol-hover to-petrol-deep text-ivory'
                  : 'border-hairline bg-obsidian/70 text-pewter'
              }`}
            >
              {isFilled ? <Check className="h-3 w-3" strokeWidth={2.8} /> : idx + 1}
            </span>
          );
        })}
        <span
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] transition-all duration-200 ${
            rewardUnlocked
              ? 'border-champagne-light bg-champagne text-obsidian shadow-[0_0_12px_rgba(212,175,112,0.5)]'
              : 'border-champagne/30 bg-champagne-soft text-champagne'
          }`}
          title="الغسلة المجانية"
        >
          <Gift className="h-2.5 w-2.5" strokeWidth={2.4} />
        </span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
      {Array.from({ length: totalSlots }).map((_, idx) => {
        const isFilled = idx < filledCount;
        const isLatestStamp = isFilled && idx === filledCount - 1;

        return (
          <div
            key={idx}
            style={isFilled ? { animationDelay: `${idx * 45}ms` } : undefined}
            className={`group relative flex aspect-square flex-col items-center justify-center rounded-card border transition-all duration-200 ease-snappy ${
              isFilled
                ? rewardUnlocked
                  ? 'animate-stamp-pop border-champagne-border bg-gradient-to-br from-champagne/25 via-champagne/10 to-obsidian text-champagne-light shadow-[inset_0_1px_0_rgba(234,208,161,0.25),0_0_18px_-6px_rgba(212,175,112,0.35)]'
                  : 'animate-stamp-pop border-petrol-accent/40 bg-gradient-to-br from-petrol-hover/90 via-petrol to-petrol-deep text-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_18px_-8px_rgba(18,51,63,0.85)]'
                : 'border-hairline bg-obsidian/55 text-pewter shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]'
            }`}
          >
            {isFilled ? (
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  rewardUnlocked
                    ? 'bg-champagne/20 text-champagne-light ring-1 ring-champagne/40'
                    : 'bg-white/10 text-ivory ring-1 ring-white/20'
                } ${isLatestStamp && !rewardUnlocked ? 'ring-2 ring-petrol-accent/60' : ''}`}
              >
                <Check className="h-4 w-4" strokeWidth={2.75} />
              </div>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-white/10 bg-white/[0.02] text-xs font-semibold num-tabular text-silver/70">
                {idx + 1}
              </div>
            )}

            <span
              className={`mt-1.5 text-[10px] font-medium tracking-tight num-tabular ${
                isFilled
                  ? rewardUnlocked
                    ? 'text-champagne-light'
                    : 'text-ivory/90'
                  : 'text-pewter'
              }`}
            >
              {isFilled ? 'مختوم' : `غسلة ${idx + 1}`}
            </span>
          </div>
        );
      })}

      {/* Final Free Wash Reward Medallion */}
      <div
        style={rewardUnlocked ? { animationDelay: `${totalSlots * 45}ms` } : undefined}
        className={`relative flex aspect-square flex-col items-center justify-center rounded-card border transition-all duration-200 ease-snappy ${
          rewardUnlocked
            ? 'animate-stamp-pop border-champagne-light bg-gradient-to-br from-champagne-light via-champagne to-champagne-deep text-obsidian shadow-champagneGlow'
            : 'border-dashed border-champagne/35 bg-champagne-soft/60 text-champagne'
        }`}
      >
        {rewardUnlocked && (
          <Sparkles className="absolute right-1.5 top-1.5 h-3 w-3 text-obsidian/75" />
        )}
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full ${
            rewardUnlocked
              ? 'bg-obsidian/15 text-obsidian ring-1 ring-obsidian/20'
              : 'bg-champagne/15 text-champagne ring-1 ring-champagne/25'
          }`}
        >
          <Gift className="h-4 w-4" strokeWidth={2.25} />
        </div>
        <span
          className={`mt-1.5 text-[10px] font-bold tracking-tight ${
            rewardUnlocked ? 'text-obsidian' : 'text-champagne-light'
          }`}
        >
          {rewardUnlocked ? 'جاهزة!' : 'مجانية'}
        </span>
      </div>
    </div>
  );
}
