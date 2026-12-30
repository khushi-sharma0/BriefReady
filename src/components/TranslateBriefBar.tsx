import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Languages, RotateCcw } from 'lucide-react';
import { TRANSLATION_LANGUAGES, type TranslationLanguage } from '../utils/translationLanguages';

interface TranslateBriefBarProps {
  originalLanguageCode: string;
  activeLanguageCode: string | null;
  activeLanguageName: string | null;
  isTranslating: boolean;
  translateError: string;
  onSelectLanguage: (language: TranslationLanguage) => void;
  onShowOriginal: () => void;
}

export function TranslateBriefBar({
  originalLanguageCode,
  activeLanguageCode,
  activeLanguageName,
  isTranslating,
  translateError,
  onSelectLanguage,
  onShowOriginal,
}: TranslateBriefBarProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentCode = activeLanguageCode || originalLanguageCode;

  return (
    <div className="border-b border-rule bg-surface px-5 py-3.5 sm:px-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <div ref={containerRef} className="relative">
          <button
            type="button"
            disabled={isTranslating}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-2 border border-navy bg-surface px-3.5 py-1.5 text-sm font-medium text-navy transition-colors hover:bg-surface-muted disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTranslating
                ? 'Translating...'
                : activeLanguageName
                ? `Translate brief: ${activeLanguageName}`
                : 'Translate brief'}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>

          {open ? (
            <div
              role="dialog"
              aria-label="Translate brief languages"
              className="absolute left-0 top-full z-40 mt-1 w-64 border border-navy bg-surface"
            >
              <ul
                role="listbox"
                aria-label="Languages"
                className="divide-y divide-rule"
              >
                {TRANSLATION_LANGUAGES.map((lang) => {
                  const isSelected = lang.code === currentCode;
                  const isOriginal = lang.code === originalLanguageCode;
                  return (
                    <li key={lang.code} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSelectLanguage(lang);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm transition-colors ${
                          isSelected
                            ? 'bg-teal-tint text-navy font-semibold'
                            : 'bg-surface text-navy hover:bg-surface-muted'
                        }`}
                      >
                        <span className="truncate">{lang.name}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span
                            dir={lang.dir}
                            className="text-xs text-slate-ink"
                          >
                            {lang.nativeName}
                          </span>
                          {isOriginal ? (
                            <span className="text-xs font-medium text-teal">(original)</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>

        {activeLanguageCode ? (
          <button
            type="button"
            disabled={isTranslating}
            onClick={onShowOriginal}
            className="inline-flex min-h-[40px] items-center gap-1.5 border border-rule bg-surface px-3.5 py-1.5 text-sm font-medium text-navy transition-colors hover:border-navy hover:bg-surface-muted disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Show original</span>
          </button>
        ) : null}

        {isTranslating ? (
          <span role="status" className="text-sm text-slate-ink">
            Translating brief...
          </span>
        ) : null}
      </div>

      {translateError ? (
        <p role="alert" className="mt-2.5 text-sm font-medium text-missing-ink">
          {translateError}
        </p>
      ) : null}
    </div>
  );
}
