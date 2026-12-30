import {
  CATEGORY_ORDER,
  type BriefPoint,
  type BriefSummaryFields,
  type ChecklistItem,
  type ClientQuestion,
  type OutputLocale,
  type TranslatedLabels,
} from '../types';
import { getOutputStrings, toTranslatedLabels } from './outputLocale';

export function getTodayLocalIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isPastIsoDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  return isoDate < getTodayLocalIso();
}

export function formatReadableDateWithTag(isoDate: string, localeTag: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleDateString(localeTag, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}

export function formatReadableDate(isoDate: string, locale: OutputLocale = 'en'): string {
  const strings = getOutputStrings(locale);
  return formatReadableDateWithTag(isoDate, strings.dateLocaleTag);
}

export function buildDeadlineReply(isoDate: string, locale: OutputLocale = 'en'): string {
  const formatted = formatReadableDate(isoDate, locale);
  if (!formatted) return '';
  return getOutputStrings(locale).deadlineReply(formatted);
}

export function buildDeadlineReplyFromTemplate(
  isoDate: string,
  template: string,
  localeTag: string
): string {
  const formatted = formatReadableDateWithTag(isoDate, localeTag);
  if (!formatted) return '';
  return template.includes('{{DATE}}')
    ? template.replace('{{DATE}}', formatted)
    : `${template} ${formatted}`;
}

export function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatBriefForCopy(
  brief: BriefSummaryFields,
  points: BriefPoint[],
  checklist: ChecklistItem[],
  locale: OutputLocale = 'en',
  labelsOverride?: TranslatedLabels
): string {
  const t = labelsOverride || toTranslatedLabels(getOutputStrings(locale));
  const fallback = t.toBeConfirmed;
  const lines: string[] = [];
  lines.push(`${t.fields.projectBriefTitle}: ${brief.projectTitle.trim() || fallback}`);
  lines.push('');
  lines.push(`${t.fields.summary}: ${brief.summary.trim() || fallback}`);
  lines.push(`${t.fields.deliverables}: ${brief.deliverables.trim() || fallback}`);
  lines.push(`${t.fields.features}: ${brief.features.trim() || fallback}`);
  lines.push(`${t.fields.constraints}: ${brief.constraints.trim() || fallback}`);
  lines.push(`${t.fields.targetDate}: ${brief.targetDate.trim() || fallback}`);
  lines.push(`${t.fields.responsibilities}: ${brief.responsibilities.trim() || fallback}`);
  lines.push(`${t.fields.nextStep}: ${brief.nextStep.trim() || fallback}`);

  lines.push('');
  lines.push(t.copySections.extractedPoints);
  for (const cat of CATEGORY_ORDER) {
    const items = points.filter((p) => p.category === cat);
    if (items.length === 0) continue;
    lines.push('');
    lines.push(`${t.category[cat]}:`);
    for (const item of items) {
      lines.push(`- [${t.status[item.status]}] ${item.label}`);
      if (item.status !== 'Missing' && item.quote.trim()) {
        lines.push(`  ${t.fields.quotePrefix}: "${item.quote.trim()}"`);
      }
      if (item.meaning.trim()) {
        lines.push(`  ${t.fields.meaningPrefix}: ${item.meaning.trim()}`);
      }
    }
  }

  lines.push('');
  lines.push(t.copySections.checklist);
  if (checklist.length === 0) {
    lines.push(`- ${t.noConfirmedItems}`);
  } else {
    for (const item of checklist) {
      lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
    }
  }

  return lines.join('\n');
}

export function formatQuestionsForCopy(
  questions: ClientQuestion[],
  locale: OutputLocale = 'en',
  labelsOverride?: TranslatedLabels
): string {
  const t = labelsOverride || toTranslatedLabels(getOutputStrings(locale));
  const lines: string[] = [];
  lines.push(t.copySections.clientQuestions);
  lines.push('');
  if (questions.length === 0) {
    lines.push(t.noOpenQuestions);
    return lines.join('\n');
  }

  const order = { High: 0, Medium: 1, Low: 2 } as const;
  const sorted = [...questions].sort((a, b) => order[a.priority] - order[b.priority]);

  sorted.forEach((q, idx) => {
    const area = q.relatedTo.trim() ? ` (${q.relatedTo.trim()})` : '';
    lines.push(`${idx + 1}. [${t.priority[q.priority]}] ${q.question.trim()}${area}`);
  });

  return lines.join('\n');
}

export function formatCombinedForCopy(
  brief: BriefSummaryFields,
  points: BriefPoint[],
  checklist: ChecklistItem[],
  questions: ClientQuestion[],
  locale: OutputLocale = 'en',
  labelsOverride?: TranslatedLabels
): string {
  return [
    formatBriefForCopy(brief, points, checklist, locale, labelsOverride),
    '',
    '---',
    '',
    formatQuestionsForCopy(questions, locale, labelsOverride),
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
