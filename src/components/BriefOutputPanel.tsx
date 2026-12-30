import { useState } from 'react';
import { Calendar, Check, Copy, Download, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORY_ORDER,
  type BriefPoint,
  type BriefSummaryFields,
  type ChecklistItem,
  type ClientQuestion,
  type OutputLocale,
  type PointCategory,
  type PointStatus,
  type QuestionPriority,
  type TranslatedLabels,
} from '../types';
import {
  copyTextToClipboard,
  formatBriefForCopy,
  formatCombinedForCopy,
  formatQuestionsForCopy,
} from '../utils/briefFormatters';
import { getOutputStrings } from '../utils/outputLocale';
import type { TranslationLanguage } from '../utils/translationLanguages';
import { TranslateBriefBar } from './TranslateBriefBar';

interface BriefOutputPanelProps {
  isAnalyzing: boolean;
  hasResult: boolean;
  detectedLanguage: string;
  outputLanguage: OutputLocale;
  displayLabels: TranslatedLabels;
  textDir: 'ltr' | 'rtl';
  contentFontFamily: string;
  originalLanguageCode: string;
  activeTranslationCode: string | null;
  activeTranslationName: string | null;
  isTranslating: boolean;
  translateError: string;
  onSelectTranslation: (language: TranslationLanguage) => void;
  onShowOriginal: () => void;
  warnings: string[];
  brief: BriefSummaryFields;
  onBriefChange: (field: keyof BriefSummaryFields, value: string) => void;
  points: BriefPoint[];
  onPointUpdate: (id: string, patch: Partial<BriefPoint>) => void;
  onPointAdd: (category: PointCategory) => void;
  onPointRemove: (id: string) => void;
  checklist: ChecklistItem[];
  onChecklistToggle: (id: string) => void;
  onChecklistTextChange: (id: string, text: string) => void;
  questions: ClientQuestion[];
  onQuestionUpdate: (id: string, patch: Partial<ClientQuestion>) => void;
  onQuestionAdd: () => void;
  onQuestionRemove: (id: string) => void;
  activeQuote: string;
  onSelectQuote: (quote: string) => void;
  onOpenDeadlineReply: () => void;
  onDownloadPdf: () => void;
  isExportingPdf: boolean;
  pdfError: string;
}

const STATUS_STYLES: Record<PointStatus, string> = {
  Confirmed: 'border-teal bg-teal-tint text-teal',
  Unclear: 'border-unclear-rule bg-unclear-tint text-unclear-ink',
  Missing: 'border-missing-rule bg-missing-tint text-missing-ink',
};

const PRIORITY_STYLES: Record<QuestionPriority, string> = {
  High: 'border-missing-rule bg-missing-tint text-missing-ink',
  Medium: 'border-unclear-rule bg-unclear-tint text-unclear-ink',
  Low: 'border-rule bg-surface-muted text-slate-ink',
};

type StatusFilter = 'All' | PointStatus;

export function BriefOutputPanel({
  isAnalyzing,
  hasResult,
  detectedLanguage,
  outputLanguage,
  displayLabels,
  textDir,
  contentFontFamily,
  originalLanguageCode,
  activeTranslationCode,
  activeTranslationName,
  isTranslating,
  translateError,
  onSelectTranslation,
  onShowOriginal,
  warnings,
  brief,
  onBriefChange,
  points,
  onPointUpdate,
  onPointAdd,
  onPointRemove,
  checklist,
  onChecklistToggle,
  onChecklistTextChange,
  questions,
  onQuestionUpdate,
  onQuestionAdd,
  onQuestionRemove,
  activeQuote,
  onSelectQuote,
  onOpenDeadlineReply,
  onDownloadPdf,
  isExportingPdf,
  pdfError,
}: BriefOutputPanelProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [copiedTarget, setCopiedTarget] = useState<'none' | 'brief' | 'questions' | 'both'>('none');

  const baseStrings = getOutputStrings(outputLanguage);
  const t = displayLabels;
  const contentStyle = { fontFamily: contentFontFamily };

  async function handleCopy(target: 'brief' | 'questions' | 'both') {
    const text =
      target === 'brief'
        ? formatBriefForCopy(brief, points, checklist, outputLanguage, t)
        : target === 'questions'
        ? formatQuestionsForCopy(questions, outputLanguage, t)
        : formatCombinedForCopy(brief, points, checklist, questions, outputLanguage, t);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget('none'), 2500);
    }
  }

  if (isAnalyzing) {
    return (
      <section aria-live="polite" className="border border-navy bg-surface p-6 sm:p-8">
        <h2 className="text-xl font-semibold text-navy">
          02. Brief and questions
        </h2>
        <p className="mt-2 text-base text-slate-ink">Analysing...</p>
        <div className="mt-6 space-y-5" aria-hidden="true">
          <div className="h-6 w-2/3 bg-surface-muted" />
          <div className="h-24 w-full border border-rule bg-paper" />
          <div className="h-20 w-full border border-rule bg-paper" />
        </div>
      </section>
    );
  }

  if (!hasResult) {
    return (
      <section className="border border-rule bg-surface p-6 sm:p-8">
        <h2 className="text-xl font-semibold text-navy">
          02. Brief and questions
        </h2>
        <p className="mt-2 text-base text-slate-ink">
          Analyse a request to view the brief.
        </p>
      </section>
    );
  }

  const confirmedCount = points.filter((p) => p.status === 'Confirmed').length;
  const unclearCount = points.filter((p) => p.status === 'Unclear').length;
  const missingCount = points.filter((p) => p.status === 'Missing').length;

  const briefFields: Array<{
    key: keyof BriefSummaryFields;
    label: string;
    multiline: boolean;
  }> = [
    { key: 'projectTitle', label: t.fields.projectTitle, multiline: false },
    { key: 'summary', label: t.fields.summary, multiline: true },
    { key: 'deliverables', label: t.fields.deliverables, multiline: true },
    { key: 'features', label: t.fields.features, multiline: true },
    { key: 'constraints', label: t.fields.constraints, multiline: true },
    { key: 'targetDate', label: t.fields.targetDate, multiline: false },
    { key: 'responsibilities', label: t.fields.responsibilities, multiline: true },
    { key: 'nextStep', label: t.fields.nextStep, multiline: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Copy controls */}
      <section className="border border-navy bg-surface">
        <div
          dir={textDir}
          style={contentStyle}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4 sm:px-6"
        >
          <div>
            <h2 className="text-xl font-semibold text-navy">
              <span dir="ltr">02. </span>
              {t.headings.editableBrief}
            </h2>
            <p className="mt-0.5 text-sm text-slate-ink tabular-nums">
              {t.fields.language}: {detectedLanguage} · {confirmedCount} {t.status.Confirmed} · {unclearCount} {t.status.Unclear} · {missingCount} {t.status.Missing}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-5 py-4 sm:px-6 bg-surface-muted border-b border-rule">
          <button
            type="button"
            onClick={() => void handleCopy('brief')}
            className="inline-flex min-h-[42px] items-center gap-2 border border-navy bg-surface px-4 py-2 text-sm font-medium text-navy transition-colors hover:bg-paper whitespace-nowrap shrink-0"
          >
            {copiedTarget === 'brief' ? (
              <Check className="h-4 w-4 text-teal" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copiedTarget === 'brief' ? 'Brief copied' : 'Copy brief'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy('questions')}
            className="inline-flex min-h-[42px] items-center gap-2 border border-navy bg-surface px-4 py-2 text-sm font-medium text-navy transition-colors hover:bg-paper whitespace-nowrap shrink-0"
          >
            {copiedTarget === 'questions' ? (
              <Check className="h-4 w-4 text-teal" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copiedTarget === 'questions' ? 'Questions copied' : 'Copy questions'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy('both')}
            className="inline-flex min-h-[42px] items-center gap-2 border border-teal bg-teal px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-hover whitespace-nowrap shrink-0"
          >
            {copiedTarget === 'both' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copiedTarget === 'both' ? 'All copied' : 'Copy brief & questions'}</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={isExportingPdf}
            className="inline-flex min-h-[42px] items-center gap-2 border border-navy bg-navy px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-hover disabled:opacity-60 whitespace-nowrap shrink-0 sm:ml-auto"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isExportingPdf ? 'Creating PDF...' : 'Download PDF'}</span>
          </button>
        </div>

        <TranslateBriefBar
          originalLanguageCode={originalLanguageCode}
          activeLanguageCode={activeTranslationCode}
          activeLanguageName={activeTranslationName}
          isTranslating={isTranslating}
          translateError={translateError}
          onSelectLanguage={onSelectTranslation}
          onShowOriginal={onShowOriginal}
        />

        {pdfError ? (
          <div role="alert" className="border-b border-missing-rule bg-missing-tint px-5 py-3 text-sm text-missing-ink sm:px-6">
            {pdfError}
          </div>
        ) : null}

        {warnings.length > 0 ? (
          <div
            role="status"
            dir={textDir}
            style={contentStyle}
            className="border-b border-unclear-rule bg-unclear-tint px-5 py-3 text-sm text-unclear-ink sm:px-6"
          >
            {warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        ) : null}

        {/* Editable Brief Summary */}
        <div dir={textDir} style={contentStyle} className="p-5 sm:p-6">
          <h3 className="text-lg font-semibold text-navy">{t.headings.briefSummary}</h3>

          <div className="mt-5 grid grid-cols-1 gap-4">
            {briefFields.map(({ key, label, multiline }) => (
              <div key={key}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`brief-field-${key}`}
                    className="text-sm font-semibold text-navy"
                  >
                    {label}
                  </label>
                  {key === 'targetDate' ? (
                    <button
                      type="button"
                      onClick={onOpenDeadlineReply}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-teal underline underline-offset-4 hover:text-teal-hover whitespace-nowrap shrink-0"
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Can&apos;t meet this date</span>
                    </button>
                  ) : null}
                </div>
                {multiline ? (
                  <textarea
                    id={`brief-field-${key}`}
                    rows={2}
                    value={brief[key]}
                    onChange={(e) => onBriefChange(key, e.target.value)}
                    className="mt-1.5 w-full border border-rule bg-paper px-3 py-2 text-base leading-relaxed text-navy focus:border-navy focus:bg-surface"
                  />
                ) : (
                  <input
                    id={`brief-field-${key}`}
                    type="text"
                    value={brief[key]}
                    onChange={(e) => onBriefChange(key, e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full border border-rule bg-paper px-3 py-2 text-base text-navy focus:border-navy focus:bg-surface"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Extracted Points */}
      <section className="border border-navy bg-surface">
        <div
          dir={textDir}
          style={contentStyle}
          className="flex flex-col gap-3 border-b border-rule px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <h3 className="text-lg font-semibold text-navy">{t.headings.extractedBreakdown}</h3>
          <div dir="ltr" className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter points by status">
            {(
              [
                { id: 'All', label: 'All', count: points.length },
                { id: 'Confirmed', label: t.status.Confirmed, count: confirmedCount },
                { id: 'Unclear', label: t.status.Unclear, count: unclearCount },
                { id: 'Missing', label: t.status.Missing, count: missingCount },
              ] as const
            ).map(({ id, label, count }) => {
              const active = statusFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`min-h-[38px] border px-3 py-1 text-sm font-medium tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-navy bg-navy text-white'
                      : 'border-rule bg-surface text-navy hover:bg-surface-muted'
                  }`}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-rule">
          {CATEGORY_ORDER.map((category) => {
            const categoryPoints = points.filter(
              (p) => p.category === category && (statusFilter === 'All' || p.status === statusFilter)
            );
            return (
              <div key={category} dir={textDir} style={contentStyle} className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-base font-semibold text-navy">
                    {t.category[category]}
                  </h4>
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => onPointAdd(category)}
                    className="inline-flex min-h-[36px] items-center gap-1 border border-rule bg-surface px-3 py-1 text-sm font-medium text-navy hover:bg-surface-muted whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                {categoryPoints.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-ink">
                    {t.none}
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {categoryPoints.map((point) => {
                      const isSelectedQuote = Boolean(
                        activeQuote && point.quote && activeQuote === point.quote
                      );
                      return (
                        <article
                          key={point.id}
                          className="border border-rule bg-paper p-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <input
                              type="text"
                              value={point.label}
                              aria-label={`${t.category[category]} label`}
                              onChange={(e) => onPointUpdate(point.id, { label: e.target.value })}
                              className="min-h-[40px] flex-1 border border-rule bg-surface px-3 py-1.5 text-base font-semibold text-navy focus:border-navy"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={point.status}
                                aria-label={`Status for ${point.label}`}
                                onChange={(e) =>
                                  onPointUpdate(point.id, { status: e.target.value as PointStatus })
                                }
                                className={`min-h-[40px] border px-3 py-1.5 text-sm font-semibold ${STATUS_STYLES[point.status]}`}
                              >
                                <option value="Confirmed">{t.status.Confirmed}</option>
                                <option value="Unclear">{t.status.Unclear}</option>
                                <option value="Missing">{t.status.Missing}</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => onPointRemove(point.id)}
                                aria-label={`Remove ${point.label}`}
                                className="flex h-10 w-10 items-center justify-center border border-rule bg-surface text-slate-ink hover:border-missing-ink hover:text-missing-ink"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {point.status !== 'Missing' ? (
                            <div className="mt-3">
                              <span className="block text-sm font-medium text-slate-ink">
                                {t.fields.originalQuote}
                              </span>
                              {point.quote.trim() ? (
                                <button
                                  type="button"
                                  dir="auto"
                                  style={{ fontFamily: '"Public Sans", "Noto Sans Devanagari", system-ui, sans-serif' }}
                                  onClick={() => onSelectQuote(point.quote)}
                                  className={`mt-1 block w-full border px-3 py-2 text-start text-base text-navy transition-colors ${
                                    isSelectedQuote
                                      ? 'border-teal bg-teal-tint'
                                      : 'border-rule bg-surface hover:border-navy'
                                  }`}
                                >
                                  &ldquo;{point.quote}&rdquo;
                                </button>
                              ) : (
                                <p className="mt-1 border border-unclear-rule bg-unclear-tint px-3 py-2 text-sm text-unclear-ink">
                                  {t.quoteNoneVerified}
                                </p>
                              )}
                            </div>
                          ) : null}

                          <div className="mt-3">
                            <label
                              htmlFor={`point-meaning-${point.id}`}
                              className="block text-sm font-medium text-slate-ink"
                            >
                              {t.fields.meaning}
                            </label>
                            <textarea
                              id={`point-meaning-${point.id}`}
                              rows={2}
                              value={point.meaning}
                              onChange={(e) => onPointUpdate(point.id, { meaning: e.target.value })}
                              className="mt-1 w-full border border-rule bg-surface px-3 py-2 text-base leading-relaxed text-navy focus:border-navy"
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Confirmed-only Checklist */}
      <section dir={textDir} style={contentStyle} className="border border-navy bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <h3 className="text-lg font-semibold text-navy">
            {t.headings.checklistConfirmed}
          </h3>
          <span className="text-sm text-slate-ink tabular-nums">
            {checklist.filter((c) => c.done).length} / {checklist.length} {t.doneLabel}
          </span>
        </div>

        {checklist.length === 0 ? (
          <p className="mt-4 text-base text-slate-ink">
            {t.noConfirmedItems}
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 border border-rule bg-paper px-3 py-2.5"
              >
                <input
                  type="checkbox"
                  id={`check-${item.id}`}
                  checked={item.done}
                  onChange={() => onChecklistToggle(item.id)}
                  className="mt-2 h-5 w-5 shrink-0 accent-teal"
                />
                <input
                  type="text"
                  value={item.text}
                  aria-label="Edit checklist item"
                  onChange={(e) => onChecklistTextChange(item.id, e.target.value)}
                  className={`min-h-[38px] flex-1 border border-transparent bg-transparent px-1 py-1 text-base focus:border-navy focus:bg-surface ${
                    item.done ? 'line-through text-slate-ink' : 'text-navy'
                  }`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Prioritised Client Questions */}
      <section dir={textDir} style={contentStyle} className="border border-navy bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <h3 className="text-lg font-semibold text-navy">
            {t.headings.clientQuestions}
          </h3>
          <button
            type="button"
            dir="ltr"
            onClick={onQuestionAdd}
            className="inline-flex min-h-[40px] items-center gap-1.5 border border-navy bg-surface px-3.5 py-1.5 text-sm font-medium text-navy hover:bg-surface-muted whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add question</span>
          </button>
        </div>

        {questions.length === 0 ? (
          <p className="mt-4 text-base text-slate-ink">
            {t.noOpenQuestions}
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {questions.map((q, index) => (
              <li key={q.id} className="border border-rule bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-navy tabular-nums">
                      Q{index + 1}
                    </span>
                    <select
                      value={q.priority}
                      aria-label={`Priority for question ${index + 1}`}
                      onChange={(e) =>
                        onQuestionUpdate(q.id, { priority: e.target.value as QuestionPriority })
                      }
                      className={`min-h-[36px] border px-2.5 py-1 text-sm font-semibold ${PRIORITY_STYLES[q.priority]}`}
                    >
                      <option value="High">{t.priorityLabel.High}</option>
                      <option value="Medium">{t.priorityLabel.Medium}</option>
                      <option value="Low">{t.priorityLabel.Low}</option>
                    </select>
                    <input
                      type="text"
                      value={q.relatedTo}
                      aria-label={`Topic for question ${index + 1}`}
                      placeholder={baseStrings.defaults.newQuestionTopic}
                      onChange={(e) => onQuestionUpdate(q.id, { relatedTo: e.target.value })}
                      className="min-h-[36px] w-40 border border-rule bg-surface px-2.5 py-1 text-sm text-slate-ink focus:border-navy focus:text-navy"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuestionRemove(q.id)}
                    aria-label={`Remove question ${index + 1}`}
                    className="flex h-9 w-9 items-center justify-center border border-rule bg-surface text-slate-ink hover:border-missing-ink hover:text-missing-ink"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={q.question}
                  aria-label={`Question ${index + 1} text`}
                  onChange={(e) => onQuestionUpdate(q.id, { question: e.target.value })}
                  className="mt-3 w-full border border-rule bg-surface px-3 py-2 text-base leading-relaxed text-navy focus:border-navy"
                />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
