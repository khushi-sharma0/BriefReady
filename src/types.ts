export type PointStatus = 'Confirmed' | 'Unclear' | 'Missing';

export type PointCategory =
  | 'deliverables'
  | 'features'
  | 'constraints'
  | 'dates'
  | 'responsibilities';

export type QuestionPriority = 'High' | 'Medium' | 'Low';

export type SupportedLanguage = 'auto' | 'en' | 'hi' | 'mr' | 'hinglish';
export type OutputLocale = 'en' | 'hi' | 'mr';

export interface BriefPoint {
  id: string;
  category: PointCategory;
  label: string;
  status: PointStatus;
  quote: string;
  meaning: string;
  quoteRemoved?: boolean;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  relatedTo: string;
}

export interface BriefSummaryFields {
  projectTitle: string;
  summary: string;
  deliverables: string;
  features: string;
  constraints: string;
  targetDate: string;
  responsibilities: string;
  nextStep: string;
}

export interface ChecklistItem {
  id: string;
  pointId: string;
  text: string;
  done: boolean;
}

export interface BriefAnalysisResponse {
  detectedLanguage: string;
  outputLanguage: OutputLocale;
  brief: BriefSummaryFields;
  points: BriefPoint[];
  questions: ClientQuestion[];
  warnings: string[];
  rateLimit: {
    limit: number;
    remaining: number;
    resetAt: string;
  };
}

export interface TranslatedLabels {
  toBeConfirmed: string;
  none: string;
  noConfirmedItems: string;
  noOpenQuestions: string;
  quoteNoneVerified: string;
  status: Record<PointStatus, string>;
  priority: Record<QuestionPriority, string>;
  priorityLabel: Record<QuestionPriority, string>;
  category: Record<PointCategory, string>;
  headings: {
    briefSummary: string;
    editableBrief: string;
    originalRequest: string;
    extractedBreakdown: string;
    checklistConfirmed: string;
    deliverablesChecklist: string;
    clientQuestions: string;
  };
  fields: {
    projectTitle: string;
    summary: string;
    deliverables: string;
    features: string;
    constraints: string;
    targetDate: string;
    responsibilities: string;
    nextStep: string;
    originalQuote: string;
    meaning: string;
    language: string;
    date: string;
    quotePrefix: string;
    meaningPrefix: string;
    projectBriefTitle: string;
  };
  copySections: {
    extractedPoints: string;
    checklist: string;
    clientQuestions: string;
  };
  pageLabel: string; // e.g. "Page" / "पृष्ठ" / "पान" / "صفحہ"
  doneLabel: string; // e.g. "done" / "पूर्ण"
  deadlineReplyTemplate: string; // must contain "{{DATE}}"
}

export interface TranslateBriefResponse {
  targetCode: string;
  targetName: string;
  labels: TranslatedLabels;
  brief: BriefSummaryFields;
  points: BriefPoint[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  deadlineReplyText?: string;
  rateLimit: {
    limit: number;
    remaining: number;
    resetAt: string;
  };
}

export interface TranscribeResponse {
  transcript: string;
  detectedLanguage: string;
  warnings: string[];
  rateLimit: {
    limit: number;
    remaining: number;
    resetAt: string;
  };
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetAt: string;
}

export const CATEGORY_ORDER: PointCategory[] = [
  'deliverables',
  'features',
  'constraints',
  'dates',
  'responsibilities',
];

export const CATEGORY_LABELS: Record<PointCategory, string> = {
  deliverables: 'Deliverables',
  features: 'Features',
  constraints: 'Constraints',
  dates: 'Dates',
  responsibilities: 'Responsibilities',
};

export const EXAMPLE_REQUEST =
  'Need a modern website for my bakery ASAP. Keep it simple, customers should be able to order.';

export const CONSENT_TEXT =
  'Inputs are processed by Google and may be reviewed. Do not enter private information.';

export const MAX_TEXT_LENGTH = 2000;
export const MAX_AUDIO_SECONDS = 60;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
