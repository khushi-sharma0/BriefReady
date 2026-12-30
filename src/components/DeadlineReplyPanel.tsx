import { useState } from 'react';
import { Calendar, Check, Copy, X } from 'lucide-react';
import {
  copyTextToClipboard,
  getTodayLocalIso,
  isPastIsoDate,
} from '../utils/briefFormatters';

interface DeadlineReplyPanelProps {
  selectedDate: string;
  onSelectedDateChange: (isoDate: string) => void;
  replyText: string;
  onReplyTextChange: (text: string) => void;
  dir?: 'ltr' | 'rtl';
  fontFamily?: string;
  onClose?: () => void;
}

export function DeadlineReplyPanel({
  selectedDate,
  onSelectedDateChange,
  replyText,
  onReplyTextChange,
  dir = 'ltr',
  fontFamily,
  onClose,
}: DeadlineReplyPanelProps) {
  const [dateError, setDateError] = useState('');
  const [copied, setCopied] = useState(false);

  const todayIso = getTodayLocalIso();

  function handleDateChange(value: string) {
    setCopied(false);

    if (!value) {
      setDateError('');
      onSelectedDateChange('');
      return;
    }

    if (isPastIsoDate(value)) {
      setDateError('Please choose today or a future date. Past dates cannot be used.');
      onSelectedDateChange('');
      return;
    }

    setDateError('');
    onSelectedDateChange(value);
  }

  async function handleCopy() {
    if (!replyText.trim()) return;
    const ok = await copyTextToClipboard(replyText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <section
      aria-label="Reply for an alternative delivery date"
      className="border border-navy bg-surface p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
        <div className="flex items-start gap-2.5">
          <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-navy" aria-hidden="true" />
          <div>
            <h3 className="text-lg font-semibold text-navy">
              Can&apos;t meet this date
            </h3>
          </div>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deadline reply panel"
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-rule bg-surface text-navy hover:bg-surface-muted"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5">
        <div>
          <label
            htmlFor="alternative-delivery-date"
            className="block text-sm font-semibold text-navy"
          >
            Date you can deliver
          </label>
          <input
            id="alternative-delivery-date"
            type="date"
            min={todayIso}
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="mt-2 min-h-[44px] w-full max-w-xs border border-navy bg-surface px-3 py-2 text-base text-navy tabular-nums"
          />
          {dateError ? (
            <p role="alert" className="mt-2 text-sm font-medium text-missing-ink">
              {dateError}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="deadline-reply-text"
            className="block text-sm font-semibold text-navy"
          >
            Editable polite reply
          </label>
          <textarea
            id="deadline-reply-text"
            rows={4}
            dir={dir}
            style={fontFamily ? { fontFamily } : undefined}
            value={replyText}
            onChange={(e) => {
              onReplyTextChange(e.target.value);
              setCopied(false);
            }}
            placeholder="Choose a delivery date above to generate the reply template."
            className="mt-2 w-full border border-rule bg-paper px-3 py-2.5 text-base leading-relaxed text-navy placeholder:text-slate-ink/70 focus:border-navy"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!replyText.trim()}
            className="inline-flex min-h-[44px] items-center gap-2 border border-teal bg-teal px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:border-rule disabled:bg-surface-muted disabled:text-slate-ink whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Copied reply
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy reply
              </>
            )}
          </button>
          {copied ? (
            <span className="text-sm font-medium text-teal" role="status">
              Reply copied to clipboard.
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
