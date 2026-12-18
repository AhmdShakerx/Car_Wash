import { CheckCircle2, AlertCircle, X } from 'lucide-react';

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
    <div className="fixed bottom-5 left-5 z-50 max-w-sm">
      <div
        className={`flex items-center gap-2.5 rounded-card border px-4 py-3 text-sm font-medium ${
          isError
            ? 'border-terracotta/40 bg-terracotta-soft text-terracotta'
            : 'border-sage/40 bg-alabaster text-charcoal'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-terracotta" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sage" />
        )}
        <span className="flex-1">{toast.text}</span>
        <button onClick={onDismiss} className="text-slateMuted hover:text-charcoal">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
