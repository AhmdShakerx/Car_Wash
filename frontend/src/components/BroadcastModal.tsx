import { Send, X } from 'lucide-react';
import { useState } from 'react';

interface BroadcastModalProps {
  selectedCount: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSend: (title: string, body: string) => void;
}

const PRESETS = [
  {
    label: 'المغسلة فاضية دلوقتي',
    title: 'المغسلة فاضية دلوقتي!',
    body: 'يا {customer_name}، المغسلة فاضية دلوقتي، تعالَ بعربيتك ({car_model}) من غير أي انتظار!',
  },
  {
    label: 'تذكير غسلة قريبة من المجانية',
    title: 'باقي غسلة واحدة على المجانية',
    body: 'يا {customer_name}، عربيتك ({car_model}) قربت تاخد غسلتها المجانية! مستنيينك النهاردة.',
  },
  {
    label: 'عرض خاص اليوم',
    title: 'عرض خاص لعملائنا المميزين',
    body: 'إزيك يا {customer_name}، خصم خاص اليوم على غسيل البخار والتنظيف الداخلي لعربيتك ({car_model}).',
  },
];

export function BroadcastModal({
  selectedCount,
  isSubmitting,
  onClose,
  onSend,
}: BroadcastModalProps) {
  const [title, setTitle] = useState('المغسلة فاضية دلوقتي!');
  const [body, setBody] = useState(
    'يا {customer_name}، المغسلة فاضية دلوقتي، تعالَ من غير انتظار.'
  );

  const insertToken = (token: string) => {
    setBody((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSend(title.trim(), body.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4">
      <div className="surface-card w-full max-w-lg p-5">
        <div className="flex items-start justify-between border-b border-hairline pb-3">
          <div>
            <h3 className="text-base font-bold text-charcoal">
              إرسال إشعار جماعي ({selectedCount} عميل)
            </h3>
            <p className="mt-0.5 text-xs text-slateMuted">
              يُرسل الإشعار مباشرة للمشتركين ويُسجّل في سجل الإشعارات.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-control p-1 text-slateMuted hover:bg-stoneBg hover:text-charcoal"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-charcoal">قوالب سريعة</div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTitle(preset.title);
                    setBody(preset.body);
                  }}
                  className="rounded-control border border-hairline bg-stoneBg px-2.5 py-1 text-xs font-medium text-charcoal transition-colors hover:border-asphalt hover:bg-asphalt-soft"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">عنوان الإشعار</label>
            <input
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-charcoal">نص الرسالة</label>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-slateMuted">إدراج متغير:</span>
                <button
                  type="button"
                  onClick={() => insertToken('{customer_name}')}
                  className="rounded border border-hairline bg-stoneBg px-1.5 py-0.5 font-mono text-[11px] text-asphalt hover:bg-asphalt-soft"
                >
                  {'{customer_name}'}
                </button>
                <button
                  type="button"
                  onClick={() => insertToken('{car_model}')}
                  className="rounded border border-hairline bg-stoneBg px-1.5 py-0.5 font-mono text-[11px] text-asphalt hover:bg-asphalt-soft"
                >
                  {'{car_model}'}
                </button>
              </div>
            </div>
            <textarea
              required
              rows={3}
              maxLength={600}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              <Send className="h-4 w-4" />
              <span>{isSubmitting ? 'جاري الإرسال...' : `إرسال لـ ${selectedCount} عميل`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
