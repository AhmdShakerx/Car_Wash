import { Loader2, Send, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

interface BroadcastModalProps {
  selectedCount: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSend: (title: string, body: string) => void;
}

const PRESETS = [
  {
    label: 'المغسلة متاحة الآن',
    title: 'المغسلة فاضية دلوقتي!',
    body: 'يا {customer_name}، المغسلة متاحة الآن بدون انتظار — تفضل بزيارتنا بسيارتك ({car_model})!',
  },
  {
    label: 'تذكير باقي غسلة واحدة',
    title: 'باقي غسلة واحدة على المجانية ★',
    body: 'يا {customer_name}، سيارتك ({car_model}) على بُعد زيارة واحدة فقط من الغسلة المجانية!',
  },
  {
    label: 'عرض خاص اليوم',
    title: 'عرض خاص لعملائنا المميزين',
    body: 'أهلاً يا {customer_name}، استمتع بعرض خاص اليوم على الغسيل الشامل والبخار لسيارتك ({car_model}).',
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
    'يا {customer_name}، المغسلة متاحة الآن بدون انتظار — تفضل بزيارتنا!'
  );

  const insertToken = (token: string) => {
    setBody((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSend(title.trim(), body.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-backdrop-fade"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-lg rounded-t-[24px] border border-hairlineStrong bg-carbon p-5 shadow-cardLux sm:rounded-panel"
      >
        <div className="mb-1 flex justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        <div className="flex items-start justify-between border-b border-hairline pb-3.5">
          <div>
            <h3 className="text-base font-bold text-ivory num-tabular">
              إرسال إشعار جماعي ({selectedCount} عميل)
            </h3>
            <p className="mt-0.5 text-xs text-silver">
              يُرسل الإشعار الفوري مباشرة للمشتركين ويُوثّق في سجل الإشعارات.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1.5 text-silver hover:bg-graphite hover:text-ivory"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ivory">
              <Sparkles className="h-3.5 w-3.5 text-champagne" />
              <span>قوالب جاهزة</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTitle(preset.title);
                    setBody(preset.body);
                  }}
                  className="rounded-control border border-hairline bg-graphite/80 px-3 py-1.5 text-xs font-medium text-ivory transition-colors hover:border-champagne/40 hover:text-champagne-light"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">عنوان الإشعار</label>
            <input
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
              <label className="text-xs font-semibold text-ivory">نص الرسالة</label>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-pewter">متغيرات:</span>
                <button
                  type="button"
                  onClick={() => insertToken('{customer_name}')}
                  className="rounded border border-hairline bg-graphite px-1.5 py-0.5 font-mono text-[11px] text-champagne-light hover:border-champagne/40"
                >
                  {'{customer_name}'}
                </button>
                <button
                  type="button"
                  onClick={() => insertToken('{car_model}')}
                  className="rounded border border-hairline bg-graphite px-1.5 py-0.5 font-mono text-[11px] text-champagne-light hover:border-champagne/40"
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

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-3.5">
            <button type="button" onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary num-tabular">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري الإرسال...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>إرسال لـ {selectedCount} عميل</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
