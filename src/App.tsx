import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Calendar } from 'lucide-react';
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  type User,
} from './firebase';
import {
  type BriefAnalysisResponse,
  type BriefPoint,
  type BriefSummaryFields,
  type ChecklistItem,
  type ClientQuestion,
  type OutputLocale,
  type PointCategory,
  type RateLimitInfo,
  type SupportedLanguage,
  type TranslateBriefResponse,
  type TranslatedLabels,
} from './types';
import { TopBar } from './components/TopBar';
import { AuthGate } from './components/AuthGate';
import { ConsentBanner } from './components/ConsentBanner';
import { RequestInputPanel } from './components/RequestInputPanel';
import { BriefOutputPanel } from './components/BriefOutputPanel';
import { DeadlineReplyPanel } from './components/DeadlineReplyPanel';
import { exportBriefPdf } from './utils/exportBriefPdf';
import { buildDeadlineReply, buildDeadlineReplyFromTemplate } from './utils/briefFormatters';
import {
  getOutputStrings,
  resolveOutputLocale,
  toTranslatedLabels,
} from './utils/outputLocale';
import {
  ensureLanguageFontLoaded,
  type TranslationLanguage,
} from './utils/translationLanguages';

interface CachedTranslation {
  code: string;
  name: string;
  dir: 'ltr' | 'rtl';
  fontFamily: string;
  googleFontQuery?: string;
  labels: TranslatedLabels;
  brief: BriefSummaryFields;
  points: BriefPoint[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  deadlineReplyText: string;
  baseRevision: number;
}

const EMPTY_BRIEF: BriefSummaryFields = {
  projectTitle: 'To be confirmed',
  summary: 'To be confirmed',
  deliverables: 'To be confirmed',
  features: 'To be confirmed',
  constraints: 'To be confirmed',
  targetDate: 'To be confirmed',
  responsibilities: 'To be confirmed',
  nextStep: 'To be confirmed',
};

function renderHighlightedText(source: string, quote: string): ReactNode {
  if (!quote) return source;
  const idx = source.indexOf(quote);
  if (idx === -1) return source;
  return (
    <>
      {source.slice(0, idx)}
      <mark className="bg-teal-tint px-0.5 text-navy border-b-2 border-teal">
        {source.slice(idx, idx + quote.length)}
      </mark>
      {source.slice(idx + quote.length)}
    </>
  );
}

function syncChecklistFromPoints(points: BriefPoint[], previous: ChecklistItem[]): ChecklistItem[] {
  const prevByPointId = new Map(previous.map((item) => [item.pointId, item]));
  return points
    .filter((p) => p.status === 'Confirmed')
    .map((p) => {
      const existing = prevByPointId.get(p.id);
      if (existing) {
        return {
          ...existing,
          text: existing.text === '' ? p.label : existing.text,
        };
      }
      return {
        id: `chk-${p.id}`,
        pointId: p.id,
        text: p.label,
        done: false,
      };
    });
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('auto');
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [analyzedText, setAnalyzedText] = useState('');
  const [hasResult, setHasResult] = useState(false);
  const [showInputInResults, setShowInputInResults] = useState(false);
  const [activeQuote, setActiveQuote] = useState('');

  const [detectedLanguage, setDetectedLanguage] = useState('Unknown');
  const [outputLanguage, setOutputLanguage] = useState<OutputLocale>('en');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [brief, setBrief] = useState<BriefSummaryFields>(EMPTY_BRIEF);
  const [points, setPoints] = useState<BriefPoint[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);

  const [showDeadlinePanel, setShowDeadlinePanel] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState('');
  const [originalDeadlineReply, setOriginalDeadlineReply] = useState('');
  const [deadlineReplyEdited, setDeadlineReplyEdited] = useState(false);

  const [briefRevision, setBriefRevision] = useState(0);
  const [translationCache, setTranslationCache] = useState<Record<string, CachedTranslation>>({});
  const [activeTranslationCode, setActiveTranslationCode] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const deadlineRef = useRef<HTMLDivElement | null>(null);
  const analyzeInFlightRef = useRef(false);
  const translateInFlightRef = useRef(false);
  const pdfInFlightRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setIsGuest(false);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/rate-limit')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: RateLimitInfo | null) => {
        if (active && data && typeof data.remaining === 'number') {
          setRateLimit(data);
        }
      })
      .catch(() => {
        // Ignore silent quota fetch failure.
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignInGoogle() {
    if (authBusy) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in was cancelled before finishing. You can try again or continue as a guest.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('The browser blocked the sign-in popup. Please allow popups for this site or continue as a guest.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not authorized for Google Sign-In in Firebase yet. You can continue as a guest.');
      } else {
        setAuthError('Could not complete Google Sign-In. Please try again or continue as a guest.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signOutUser();
      setIsGuest(false);
      // Clear in-memory workspace state so nothing lingers after sign-out.
      handleClearAll();
      setConsentAccepted(false);
    } catch {
      // Leave state unchanged if sign-out fails.
    } finally {
      setAuthBusy(false);
    }
  }

  function handleClearAll() {
    setDraftText('');
    setAnalysisError('');
    setAnalyzedText('');
    setHasResult(false);
    setShowInputInResults(false);
    setActiveQuote('');
    setOutputLanguage('en');
    setWarnings([]);
    setBrief(EMPTY_BRIEF);
    setPoints([]);
    setChecklist([]);
    setQuestions([]);
    setDeadlineDate('');
    setOriginalDeadlineReply('');
    setDeadlineReplyEdited(false);
    setBriefRevision(0);
    setTranslationCache({});
    setActiveTranslationCode(null);
    setTranslateError('');
  }

  function openDeadlineReply() {
    setShowDeadlinePanel(true);
    requestAnimationFrame(() => {
      deadlineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  async function handleAnalyze() {
    if (analyzeInFlightRef.current || !consentAccepted) return;
    const trimmed = draftText.trim();
    if (!trimmed) {
      setAnalysisError('Please enter a project request before analysing.');
      return;
    }
    if (draftText.length > 2000) {
      setAnalysisError('Please shorten your request to 2,000 characters or fewer before analysing.');
      return;
    }

    analyzeInFlightRef.current = true;
    setIsAnalyzing(true);
    setAnalysisError('');
    setActiveQuote('');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draftText,
          consent: true,
          language,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (Partial<BriefAnalysisResponse> & { error?: string })
        | null;

      if (payload?.rateLimit) {
        setRateLimit(payload.rateLimit);
      }

      if (!response.ok || !payload?.brief || !payload?.points || !payload?.questions) {
        setAnalysisError(
          payload?.error ||
            'Could not analyse this request right now. Your text is still here — please try again.'
        );
        return;
      }

      const nextDetected = payload.detectedLanguage || 'Unknown';
      const nextLocale: OutputLocale =
        payload.outputLanguage ||
        resolveOutputLocale(nextDetected, language, draftText);

      setAnalyzedText(draftText);
      setDetectedLanguage(nextDetected);
      setOutputLanguage(nextLocale);
      setWarnings(payload.warnings || []);
      setBrief(payload.brief);
      setPoints(payload.points);
      setChecklist(syncChecklistFromPoints(payload.points, []));
      setQuestions(payload.questions);
      setTranslationCache({});
      setActiveTranslationCode(null);
      setTranslateError('');
      setBriefRevision((rev) => rev + 1);
      if (deadlineDate && !deadlineReplyEdited) {
        setOriginalDeadlineReply(buildDeadlineReply(deadlineDate, nextLocale));
      }
      setHasResult(true);
      setShowInputInResults(false);
    } catch {
      setAnalysisError(
        'Network error while analysing your request. Your text has been kept — please try again.'
      );
    } finally {
      analyzeInFlightRef.current = false;
      setIsAnalyzing(false);
    }
  }

  const activeTranslation =
    activeTranslationCode ? translationCache[activeTranslationCode] || null : null;

  const originalStrings = getOutputStrings(outputLanguage);
  const originalLabels = toTranslatedLabels(originalStrings);

  const displayLabels = activeTranslation ? activeTranslation.labels : originalLabels;
  const displayBrief = activeTranslation ? activeTranslation.brief : brief;
  const displayPoints = activeTranslation ? activeTranslation.points : points;
  const displayChecklist = activeTranslation ? activeTranslation.checklist : checklist;
  const displayQuestions = activeTranslation ? activeTranslation.questions : questions;
  const displayDeadlineReply = activeTranslation
    ? activeTranslation.deadlineReplyText
    : originalDeadlineReply;
  const textDir: 'ltr' | 'rtl' = activeTranslation ? activeTranslation.dir : 'ltr';
  const contentFontFamily = activeTranslation
    ? activeTranslation.fontFamily
    : outputLanguage === 'hi' || outputLanguage === 'mr'
    ? '"Noto Sans Devanagari", "Public Sans", system-ui, sans-serif'
    : '"Public Sans", "Noto Sans Devanagari", system-ui, sans-serif';
  const contentFontQuery = activeTranslation?.googleFontQuery;
  const displayDateLocaleTag = activeTranslation
    ? activeTranslation.code
    : originalStrings.dateLocaleTag;

  function patchActiveTranslation(updater: (entry: CachedTranslation) => CachedTranslation) {
    if (!activeTranslationCode) return;
    setTranslationCache((prev) => {
      const current = prev[activeTranslationCode];
      if (!current) return prev;
      return {
        ...prev,
        [activeTranslationCode]: updater(current),
      };
    });
  }

  function handleShowOriginal() {
    setTranslateError('');
    setActiveTranslationCode(null);
  }

  async function handleSelectTranslation(lang: TranslationLanguage) {
    if (translateInFlightRef.current) return;
    setTranslateError('');

    if (lang.code === outputLanguage) {
      setActiveTranslationCode(null);
      return;
    }

    if (lang.code === activeTranslationCode) {
      return;
    }

    if (!consentAccepted) {
      setTranslateError('Please accept the consent notice before translating.');
      return;
    }

    const cached = translationCache[lang.code];
    if (cached && cached.baseRevision === briefRevision) {
      await ensureLanguageFontLoaded(cached.googleFontQuery, cached.fontFamily);
      setActiveTranslationCode(lang.code);
      return;
    }

    translateInFlightRef.current = true;
    setIsTranslating(true);

    try {
      const fontPromise = ensureLanguageFontLoaded(lang.googleFontQuery, lang.fontFamily);
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCode: lang.code,
          targetName: lang.name,
          consent: true,
          labels: displayLabels,
          brief: displayBrief,
          points: displayPoints,
          checklist: displayChecklist,
          questions: displayQuestions,
          ...(displayDeadlineReply.trim() ? { deadlineReplyText: displayDeadlineReply } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (Partial<TranslateBriefResponse> & { error?: string })
        | null;

      if (payload?.rateLimit) {
        setRateLimit(payload.rateLimit);
      }

      if (
        !response.ok ||
        !payload?.labels ||
        !payload?.brief ||
        !payload?.points ||
        !payload?.checklist ||
        !payload?.questions
      ) {
        setTranslateError(
          payload?.error ||
            'Could not translate this brief right now. Your current brief has been kept — please try again.'
        );
        return;
      }

      await fontPromise;

      const nextDeadlineReply =
        payload.deadlineReplyText !== undefined
          ? payload.deadlineReplyText
          : deadlineDate
          ? buildDeadlineReplyFromTemplate(
              deadlineDate,
              payload.labels.deadlineReplyTemplate,
              lang.code
            )
          : '';

      const nextEntry: CachedTranslation = {
        code: lang.code,
        name: lang.name,
        dir: lang.dir,
        fontFamily: lang.fontFamily,
        googleFontQuery: lang.googleFontQuery,
        labels: payload.labels,
        brief: payload.brief,
        points: payload.points,
        checklist: payload.checklist,
        questions: payload.questions,
        deadlineReplyText: nextDeadlineReply,
        baseRevision: briefRevision,
      };

      setTranslationCache((prev) => ({
        ...prev,
        [lang.code]: nextEntry,
      }));
      setActiveTranslationCode(lang.code);
    } catch {
      setTranslateError(
        'Network error while translating your brief. Your current brief has been kept — please try again.'
      );
    } finally {
      translateInFlightRef.current = false;
      setIsTranslating(false);
    }
  }

  function handleDeadlineDateChange(isoDate: string) {
    setDeadlineDate(isoDate);
    setDeadlineReplyEdited(false);
    if (!isoDate) {
      setOriginalDeadlineReply('');
      if (activeTranslation) {
        patchActiveTranslation((entry) => ({ ...entry, deadlineReplyText: '' }));
      }
      return;
    }
    const origText = buildDeadlineReply(isoDate, outputLanguage);
    setOriginalDeadlineReply(origText);
    if (activeTranslation) {
      const translatedText = buildDeadlineReplyFromTemplate(
        isoDate,
        activeTranslation.labels.deadlineReplyTemplate,
        activeTranslation.code
      );
      patchActiveTranslation((entry) => ({ ...entry, deadlineReplyText: translatedText }));
    }
  }

  function handleDeadlineReplyTextChange(text: string) {
    setDeadlineReplyEdited(true);
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({ ...entry, deadlineReplyText: text }));
    } else {
      setOriginalDeadlineReply(text);
    }
  }

  function handleBriefChange(field: keyof BriefSummaryFields, value: string) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        brief: { ...entry.brief, [field]: value },
      }));
      return;
    }
    setBrief((prev) => ({ ...prev, [field]: value }));
    setBriefRevision((rev) => rev + 1);
  }

  function handlePointUpdate(id: string, patch: Partial<BriefPoint>) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => {
        const nextPoints = entry.points.map((pt) => {
          if (pt.id !== id) return pt;
          const updated = { ...pt, ...patch };
          if (patch.status === 'Missing') {
            updated.quote = '';
          }
          return updated;
        });
        const mapped = syncChecklistFromPoints(nextPoints, entry.checklist);
        const nextChecklist =
          patch.label !== undefined
            ? mapped.map((item) =>
                item.pointId === id ? { ...item, text: patch.label! } : item
              )
            : mapped;
        return { ...entry, points: nextPoints, checklist: nextChecklist };
      });
      return;
    }
    const nextPoints = points.map((pt) => {
      if (pt.id !== id) return pt;
      const updated = { ...pt, ...patch };
      if (patch.status === 'Missing') {
        updated.quote = '';
      }
      return updated;
    });
    setPoints(nextPoints);
    setChecklist((prevChk) => {
      const mapped = syncChecklistFromPoints(nextPoints, prevChk);
      if (patch.label !== undefined) {
        return mapped.map((item) =>
          item.pointId === id ? { ...item, text: patch.label! } : item
        );
      }
      return mapped;
    });
    setBriefRevision((rev) => rev + 1);
  }

  function handlePointAdd(category: PointCategory) {
    const newId = crypto.randomUUID();
    const newPoint: BriefPoint = {
      id: newId,
      category,
      label: originalStrings.defaults.newItemLabel,
      status: 'Unclear',
      quote: '',
      meaning: displayLabels.toBeConfirmed,
    };
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        points: [...entry.points, newPoint],
      }));
      return;
    }
    setPoints((prev) => [...prev, newPoint]);
    setBriefRevision((rev) => rev + 1);
  }

  function handlePointRemove(id: string) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        points: entry.points.filter((pt) => pt.id !== id),
        checklist: entry.checklist.filter((item) => item.pointId !== id),
      }));
      return;
    }
    setPoints((prev) => prev.filter((pt) => pt.id !== id));
    setChecklist((prevChk) => prevChk.filter((item) => item.pointId !== id));
    setBriefRevision((rev) => rev + 1);
  }

  function handleChecklistToggle(id: string) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        checklist: entry.checklist.map((item) =>
          item.id === id ? { ...item, done: !item.done } : item
        ),
      }));
      return;
    }
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
    setBriefRevision((rev) => rev + 1);
  }

  function handleChecklistTextChange(id: string, text: string) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        checklist: entry.checklist.map((item) =>
          item.id === id ? { ...item, text } : item
        ),
      }));
      return;
    }
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item))
    );
    setBriefRevision((rev) => rev + 1);
  }

  function handleQuestionUpdate(id: string, patch: Partial<ClientQuestion>) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        questions: entry.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      }));
      return;
    }
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
    setBriefRevision((rev) => rev + 1);
  }

  function handleQuestionAdd() {
    const newQ: ClientQuestion = {
      id: crypto.randomUUID(),
      priority: 'Medium',
      question: originalStrings.defaults.newQuestionText,
      relatedTo: originalStrings.defaults.newQuestionTopic,
    };
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        questions: [...entry.questions, newQ],
      }));
      return;
    }
    setQuestions((prev) => [...prev, newQ]);
    setBriefRevision((rev) => rev + 1);
  }

  function handleQuestionRemove(id: string) {
    if (activeTranslation) {
      patchActiveTranslation((entry) => ({
        ...entry,
        questions: entry.questions.filter((q) => q.id !== id),
      }));
      return;
    }
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setBriefRevision((rev) => rev + 1);
  }

  async function handleDownloadPdf() {
    if (!hasResult || pdfInFlightRef.current) return;
    pdfInFlightRef.current = true;
    setIsExportingPdf(true);
    setPdfError('');
    try {
      await exportBriefPdf({
        brief: displayBrief,
        originalRequest: analyzedText,
        detectedLanguage,
        outputLanguage,
        labels: displayLabels,
        dir: textDir,
        fontFamily: contentFontFamily,
        fontQuery: contentFontQuery,
        dateLocaleTag: displayDateLocaleTag,
        points: displayPoints,
        checklist: displayChecklist,
        questions: displayQuestions,
      });
    } catch {
      setPdfError('Could not create the PDF file. Please try again.');
    } finally {
      pdfInFlightRef.current = false;
      setIsExportingPdf(false);
    }
  }

  const enteredWorkspace = Boolean(user || isGuest);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-paper text-navy">
        <main className="mx-auto flex min-h-screen max-w-[1360px] items-center justify-center px-4">
          <p className="text-base text-slate-ink">Loading...</p>
        </main>
      </div>
    );
  }

  if (!enteredWorkspace) {
    return (
      <div id="top" className="min-h-screen bg-paper text-navy">
        <AuthGate
          onSignInGoogle={() => void handleSignInGoogle()}
          onContinueGuest={() => {
            setAuthError('');
            setIsGuest(true);
          }}
          authBusy={authBusy}
          authError={authError}
        />
      </div>
    );
  }

  return (
    <div id="top" className="min-h-screen bg-paper text-navy flex flex-col">
      <div className="print:hidden flex flex-col min-h-screen">
        <TopBar
          user={user}
          isGuest={isGuest}
          onSignOut={() => void handleSignOut()}
          onSignInGoogle={() => void handleSignInGoogle()}
          authBusy={authBusy}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {/* Editorial page header */}
          <div className="border-b border-rule pb-5">
            <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl [text-wrap:balance]">
              Project brief workspace
            </h1>
          </div>

          {/* Required Consent Gate */}
          <div className="mt-6">
            <ConsentBanner
              accepted={consentAccepted}
              onToggle={(checked) => {
                setConsentAccepted(checked);
                if (!checked) setAnalysisError('');
              }}
            />
          </div>

          {/* Workspace grid: Desktop left/right, Mobile stacked */}
          <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* LEFT COLUMN: Input or Original Request */}
            <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-24">
              {hasResult && !showInputInResults ? (
                <section className="border border-navy bg-surface">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4 sm:px-6">
                    <h2 className="text-xl font-semibold text-navy">
                      {displayLabels.headings.originalRequest}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowInputInResults(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 border border-navy bg-surface px-3.5 py-1.5 text-sm font-medium text-navy hover:bg-surface-muted whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Edit &amp; re-analyse</span>
                    </button>
                  </div>

                  <div className="p-5 sm:p-6">
                    <p
                      dir="auto"
                      style={{ fontFamily: '"Public Sans", "Noto Sans Devanagari", system-ui, sans-serif' }}
                      className="whitespace-pre-wrap break-words text-base leading-relaxed text-navy"
                    >
                      {renderHighlightedText(analyzedText, activeQuote)}
                    </p>

                    {activeQuote ? (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-sm">
                        <span className="text-teal font-medium">
                          Quote highlighted
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveQuote('')}
                          className="font-medium text-navy underline underline-offset-4 hover:text-teal"
                        >
                          Clear highlight
                        </button>
                      </div>
                    ) : null}

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                      <span className="text-sm text-slate-ink tabular-nums">
                        {analyzedText.length.toLocaleString()} characters
                      </span>
                      <button
                        type="button"
                        onClick={openDeadlineReply}
                        className="inline-flex min-h-[42px] items-center gap-2 border border-navy bg-surface px-4 py-2 text-sm font-medium text-navy hover:bg-surface-muted whitespace-nowrap shrink-0"
                      >
                        <Calendar className="h-4 w-4" aria-hidden="true" />
                        <span>Can&apos;t meet this date</span>
                      </button>
                    </div>

                    {rateLimit ? (
                      <p className="mt-3 text-sm text-slate-ink tabular-nums">
                        {rateLimit.remaining} of {rateLimit.limit} AI calls left this hour.
                      </p>
                    ) : null}
                  </div>
                </section>
              ) : (
                <>
                  {hasResult ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowInputInResults(false)}
                        className="text-sm font-medium text-navy underline underline-offset-4 hover:text-teal"
                      >
                        Back to original request view
                      </button>
                    </div>
                  ) : null}
                  <RequestInputPanel
                    consentAccepted={consentAccepted}
                    text={draftText}
                    onTextChange={setDraftText}
                    language={language}
                    onLanguageChange={setLanguage}
                    onAnalyze={() => void handleAnalyze()}
                    onClear={handleClearAll}
                    onOpenDeadlineReply={openDeadlineReply}
                    isAnalyzing={isAnalyzing}
                    analysisError={analysisError}
                    rateLimit={rateLimit}
                    onRateLimitUpdate={setRateLimit}
                  />
                </>
              )}

              {showDeadlinePanel ? (
                <div ref={deadlineRef}>
                  <DeadlineReplyPanel
                    selectedDate={deadlineDate}
                    onSelectedDateChange={handleDeadlineDateChange}
                    replyText={displayDeadlineReply}
                    onReplyTextChange={handleDeadlineReplyTextChange}
                    dir={textDir}
                    fontFamily={contentFontFamily}
                    onClose={() => setShowDeadlinePanel(false)}
                  />
                </div>
              ) : null}
            </div>

            {/* RIGHT COLUMN: Review & Editable Brief */}
            <div className="lg:col-span-7">
              <BriefOutputPanel
                isAnalyzing={isAnalyzing}
                hasResult={hasResult}
                detectedLanguage={detectedLanguage}
                outputLanguage={outputLanguage}
                displayLabels={displayLabels}
                textDir={textDir}
                contentFontFamily={contentFontFamily}
                originalLanguageCode={outputLanguage}
                activeTranslationCode={activeTranslationCode}
                activeTranslationName={activeTranslation?.name || null}
                isTranslating={isTranslating}
                translateError={translateError}
                onSelectTranslation={(lang) => void handleSelectTranslation(lang)}
                onShowOriginal={handleShowOriginal}
                warnings={warnings}
                brief={displayBrief}
                onBriefChange={handleBriefChange}
                points={displayPoints}
                onPointUpdate={handlePointUpdate}
                onPointAdd={handlePointAdd}
                onPointRemove={handlePointRemove}
                checklist={displayChecklist}
                onChecklistToggle={handleChecklistToggle}
                onChecklistTextChange={handleChecklistTextChange}
                questions={displayQuestions}
                onQuestionUpdate={handleQuestionUpdate}
                onQuestionAdd={handleQuestionAdd}
                onQuestionRemove={handleQuestionRemove}
                activeQuote={activeQuote}
                onSelectQuote={(q) => {
                  setShowInputInResults(false);
                  setActiveQuote((prev) => (prev === q ? '' : q));
                }}
                onOpenDeadlineReply={openDeadlineReply}
                onDownloadPdf={() => void handleDownloadPdf()}
                isExportingPdf={isExportingPdf}
                pdfError={pdfError}
              />
            </div>
          </div>
        </main>

        <footer className="mt-16 border-t border-rule bg-surface">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-4 py-5 text-sm text-slate-ink sm:px-6 lg:px-8">
            <span>BriefReady</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
