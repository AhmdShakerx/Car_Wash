import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-5 z-50 mx-auto max-w-sm sm:inset-x-auto sm:left-6 sm:mx-0 animate-toast-in"
    >
      <div
        className={`flex items-center gap-3 rounded-card border px-4 py-3 text-xs font-semibold backdrop-blur-md shadow-cardLux ${
          isError
            ? 'border-crimsonLux-border bg-carbon/95 text-ivory'
            : 'border-emeraldLux-border bg-carbon/95 text-ivory'
        }`}
      >
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-control ${
            isError
              ? 'bg-crimsonLux-soft text-crimsonLux'
              : 'bg-emeraldLux-soft text-emeraldLux'
          }`}
        >
          {isError ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
        </div>
        <span className="flex-1 leading-relaxed">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-control p-1 text-silver transition-colors hover:bg-graphite hover:text-ivory"
          aria-label="إغلاق التنبيه"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
