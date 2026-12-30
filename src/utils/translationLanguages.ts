export interface TranslationLanguage {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  fontFamily: string;
  googleFontQuery?: string;
}

const BASE_FONT = '"Public Sans", system-ui, sans-serif';

export const TRANSLATION_LANGUAGES: TranslationLanguage[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    dir: 'ltr',
    fontFamily: BASE_FONT,
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    dir: 'ltr',
    fontFamily: '"Noto Sans Devanagari", "Public Sans", system-ui, sans-serif',
    googleFontQuery: 'Noto+Sans+Devanagari:wght@400;500;600;700',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    dir: 'ltr',
    fontFamily: '"Noto Sans Devanagari", "Public Sans", system-ui, sans-serif',
    googleFontQuery: 'Noto+Sans+Devanagari:wght@400;500;600;700',
  },
];

export function getTranslationLanguage(code: string): TranslationLanguage | undefined {
  return TRANSLATION_LANGUAGES.find((lang) => lang.code === code);
}

const loadedFontQueries = new Set<string>();

export async function ensureLanguageFontLoaded(fontQuery?: string, fontFamily?: string): Promise<void> {
  if (typeof document === 'undefined') return;

  if (fontQuery && !loadedFontQueries.has(fontQuery)) {
    loadedFontQueries.add(fontQuery);
    const linkId = `font-${fontQuery.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${fontQuery}&display=swap`;
      await new Promise<void>((resolve) => {
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
        // Never block forever on slow font CDN.
        setTimeout(resolve, 4000);
      });
    }
  }

  if ('fonts' in document && fontFamily) {
    const primary = fontFamily.split(',')[0].trim();
    try {
      await Promise.allSettled([
        document.fonts.load(`400 16px ${primary}`),
        document.fonts.load(`700 16px ${primary}`),
      ]);
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with loaded fonts.
    }
  }
}
