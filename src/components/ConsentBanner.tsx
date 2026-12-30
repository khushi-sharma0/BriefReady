import { CONSENT_TEXT } from '../types';

interface ConsentBannerProps {
  accepted: boolean;
  onToggle: (checked: boolean) => void;
}

export function ConsentBanner({ accepted, onToggle }: ConsentBannerProps) {
  return (
    <section
      aria-label="Privacy and processing consent"
      className={`border ${
        accepted
          ? 'border-rule bg-surface'
          : 'border-navy bg-surface-muted'
      } px-5 py-4 sm:px-6`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <input
            id="consent-checkbox"
            type="checkbox"
            checked={accepted}
            onChange={(e) => onToggle(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-teal"
          />
          <label
            htmlFor="consent-checkbox"
            className="text-base leading-snug text-navy cursor-pointer"
          >
            {CONSENT_TEXT}
          </label>
        </div>

        <span className="text-sm font-medium text-slate-ink whitespace-nowrap shrink-0 pl-8 sm:pl-0">
          {accepted ? 'Confirmed' : 'Required'}
        </span>
      </div>
    </section>
  );
}
