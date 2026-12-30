import type {
  PointCategory,
  PointStatus,
  QuestionPriority,
  SupportedLanguage,
} from '../types';

export type OutputLocale = 'en' | 'hi' | 'mr';

export interface OutputStrings {
  locale: OutputLocale;
  dateLocaleTag: string;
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
  pdf: {
    pageOf: (page: number, total: number) => string;
  };
  progress: {
    doneOf: (done: number, total: number) => string;
  };
  defaults: {
    newItemLabel: string;
    newQuestionText: string;
    newQuestionTopic: string;
  };
  deadlineReply: (formattedDate: string) => string;
}

const LOCALE_STRINGS: Record<OutputLocale, OutputStrings> = {
  en: {
    locale: 'en',
    dateLocaleTag: 'en-GB',
    toBeConfirmed: 'To be confirmed',
    none: 'None',
    noConfirmedItems: 'No confirmed points yet.',
    noOpenQuestions: 'No open questions.',
    quoteNoneVerified: 'No exact matching quote found in the reviewed text.',
    status: {
      Confirmed: 'Confirmed',
      Unclear: 'Unclear',
      Missing: 'Missing',
    },
    priority: {
      High: 'High',
      Medium: 'Medium',
      Low: 'Low',
    },
    priorityLabel: {
      High: 'High priority',
      Medium: 'Medium priority',
      Low: 'Low priority',
    },
    category: {
      deliverables: 'Deliverables',
      features: 'Features',
      constraints: 'Constraints',
      dates: 'Dates',
      responsibilities: 'Responsibilities',
    },
    headings: {
      briefSummary: 'Brief Summary',
      editableBrief: 'Editable brief',
      originalRequest: 'Original Request',
      extractedBreakdown: 'Extracted breakdown',
      checklistConfirmed: 'Checklist (Confirmed points only)',
      deliverablesChecklist: 'Deliverables Checklist',
      clientQuestions: 'Client questions',
    },
    fields: {
      projectTitle: 'Project title',
      summary: 'Summary',
      deliverables: 'Deliverables',
      features: 'Features',
      constraints: 'Constraints',
      targetDate: 'Target date',
      responsibilities: 'Responsibilities',
      nextStep: 'Next step',
      originalQuote: 'Original quote',
      meaning: 'Plain-English meaning',
      language: 'Language',
      date: 'Date',
      quotePrefix: 'Quote',
      meaningPrefix: 'Meaning',
      projectBriefTitle: 'PROJECT BRIEF',
    },
    copySections: {
      extractedPoints: 'EXTRACTED POINTS',
      checklist: 'CHECKLIST (CONFIRMED POINTS ONLY)',
      clientQuestions: 'CLIENT QUESTIONS',
    },
    pdf: {
      pageOf: (page, total) => `Page ${page} of ${total}`,
    },
    progress: {
      doneOf: (done, total) => `${done} of ${total} done`,
    },
    defaults: {
      newItemLabel: 'New item',
      newQuestionText: 'Could you clarify this requirement?',
      newQuestionTopic: 'Scope',
    },
    deadlineReply: (formattedDate) =>
      `Thank you for your request. We can't complete it by the date you asked for, but we can deliver by ${formattedDate}. Would that work for you?`,
  },
  hi: {
    locale: 'hi',
    dateLocaleTag: 'hi-IN',
    toBeConfirmed: 'पुष्टि बाकी',
    none: 'कोई नहीं',
    noConfirmedItems: 'अभी कोई पुष्ट बिंदु नहीं है।',
    noOpenQuestions: 'कोई खुला प्रश्न नहीं है।',
    quoteNoneVerified: 'समीक्षित पाठ में कोई सटीक उद्धरण नहीं मिला।',
    status: {
      Confirmed: 'पुष्ट',
      Unclear: 'अस्पष्ट',
      Missing: 'अनुपस्थित',
    },
    priority: {
      High: 'उच्च',
      Medium: 'मध्यम',
      Low: 'कम',
    },
    priorityLabel: {
      High: 'उच्च प्राथमिकता',
      Medium: 'मध्यम प्राथमिकता',
      Low: 'कम प्राथमिकता',
    },
    category: {
      deliverables: 'डिलीवरेबल्स',
      features: 'फीचर्स',
      constraints: 'सीमाएँ',
      dates: 'तारीखें',
      responsibilities: 'जिम्मेदारियाँ',
    },
    headings: {
      briefSummary: 'परियोजना विवरण सारांश',
      editableBrief: 'संपादन योग्य संक्षिप्त विवरण',
      originalRequest: 'मूल अनुरोध',
      extractedBreakdown: 'निकाला गया विवरण',
      checklistConfirmed: 'चेकलिस्ट (केवल पुष्ट बिंदु)',
      deliverablesChecklist: 'डिलीवरेबल्स चेकलिस्ट',
      clientQuestions: 'क्लाइंट से प्रश्न',
    },
    fields: {
      projectTitle: 'परियोजना शीर्षक',
      summary: 'सारांश',
      deliverables: 'डिलीवरेबल्स',
      features: 'फीचर्स',
      constraints: 'सीमाएँ',
      targetDate: 'लक्ष्य तिथि',
      responsibilities: 'जिम्मेदारियाँ',
      nextStep: 'अगला कदम',
      originalQuote: 'मूल उद्धरण',
      meaning: 'सरल अर्थ',
      language: 'भाषा',
      date: 'तिथि',
      quotePrefix: 'उद्धरण',
      meaningPrefix: 'अर्थ',
      projectBriefTitle: 'परियोजना विवरण',
    },
    copySections: {
      extractedPoints: 'निकाले गए बिंदु',
      checklist: 'चेकलिस्ट (केवल पुष्ट बिंदु)',
      clientQuestions: 'क्लाइंट से प्रश्न',
    },
    pdf: {
      pageOf: (page, total) => `पृष्ठ ${page} / ${total}`,
    },
    progress: {
      doneOf: (done, total) => `${done} / ${total} पूर्ण`,
    },
    defaults: {
      newItemLabel: 'नया बिंदु',
      newQuestionText: 'क्या आप इस आवश्यकता को स्पष्ट कर सकते हैं?',
      newQuestionTopic: 'कार्यक्षेत्र',
    },
    deadlineReply: (formattedDate) =>
      `आपके अनुरोध के लिए धन्यवाद। हम इसे आपकी बताई गई तारीख तक पूरा नहीं कर सकते, लेकिन हम ${formattedDate} तक डिलीवरी कर सकते हैं। क्या यह आपके लिए ठीक रहेगा?`,
  },
  mr: {
    locale: 'mr',
    dateLocaleTag: 'mr-IN',
    toBeConfirmed: 'निश्चित करायचे आहे',
    none: 'काही नाही',
    noConfirmedItems: 'अजून कोणतेही निश्चित मुद्दे नाहीत.',
    noOpenQuestions: 'सध्या कोणतेही प्रश्न नाहीत.',
    quoteNoneVerified: 'तपासलेल्या मजकुरात अचूक उतारा आढळला नाही.',
    status: {
      Confirmed: 'निश्चित',
      Unclear: 'अस्पष्ट',
      Missing: 'उपलब्ध नाही',
    },
    priority: {
      High: 'उच्च',
      Medium: 'मध्यम',
      Low: 'कमी',
    },
    priorityLabel: {
      High: 'उच्च प्राधान्य',
      Medium: 'मध्यम प्राधान्य',
      Low: 'कमी प्राधान्य',
    },
    category: {
      deliverables: 'द्यायचे काम',
      features: 'वैशिष्ट्ये',
      constraints: 'मर्यादा',
      dates: 'तारखा',
      responsibilities: 'जबाबदाऱ्या',
    },
    headings: {
      briefSummary: 'प्रकल्प मसुदा सारांश',
      editableBrief: 'संपादित करण्यायोग्य मसुदा',
      originalRequest: 'मूळ विनंती',
      extractedBreakdown: 'तपशीलवार विभागणी',
      checklistConfirmed: 'चेकलिस्ट (फक्त निश्चित मुद्दे)',
      deliverablesChecklist: 'द्यायच्या कामांची चेकलिस्ट',
      clientQuestions: 'ग्राहकासाठी प्रश्न',
    },
    fields: {
      projectTitle: 'प्रकल्पाचे शीर्षक',
      summary: 'सारांश',
      deliverables: 'द्यायचे काम',
      features: 'वैशिष्ट्ये',
      constraints: 'मर्यादा',
      targetDate: 'अपेक्षित तारीख',
      responsibilities: 'जबाबदाऱ्या',
      nextStep: 'पुढील पाऊल',
      originalQuote: 'मूळ उतारा',
      meaning: 'सोपा अर्थ',
      language: 'भाषा',
      date: 'तारीख',
      quotePrefix: 'उतारा',
      meaningPrefix: 'अर्थ',
      projectBriefTitle: 'प्रकल्प मसुदा',
    },
    copySections: {
      extractedPoints: 'तपशीलवार मुद्दे',
      checklist: 'चेकलिस्ट (फक्त निश्चित मुद्दे)',
      clientQuestions: 'ग्राहकासाठी प्रश्न',
    },
    pdf: {
      pageOf: (page, total) => `पान ${page} / ${total}`,
    },
    progress: {
      doneOf: (done, total) => `${done} / ${total} पूर्ण`,
    },
    defaults: {
      newItemLabel: 'नवीन मुद्दा',
      newQuestionText: 'कृपया ही गरज स्पष्ट सांगू शकाल का?',
      newQuestionTopic: 'कामाची व्याप्ती',
    },
    deadlineReply: (formattedDate) =>
      `तुमच्या विनंतीबद्दल धन्यवाद. आपण सांगितलेल्या तारखेपर्यंत हे काम पूर्ण करणे शक्य नाही, पण आम्ही ते ${formattedDate} पर्यंत देऊ शकतो. हे तुम्हाला चालेल का?`,
  },
};

export function resolveOutputLocale(
  detectedLanguage: string,
  selectedLanguage: SupportedLanguage = 'auto',
  sourceText = ''
): OutputLocale {
  const norm = (detectedLanguage || '').toLowerCase();

  // Hinglish (Hindi words written in Latin letters mixed with English) always outputs English.
  if (norm.includes('hinglish')) return 'en';
  if (norm.includes('marathi') || norm.includes('मराठी')) return 'mr';
  if (norm.includes('hindi') || norm.includes('हिन्दी') || norm.includes('हिंदी')) return 'hi';
  if (norm.includes('english')) return 'en';

  // If the text is purely Latin letters (no Devanagari), default to English.
  const hasDevanagari = /[\u0900-\u097F]/.test(sourceText);
  if (!hasDevanagari && sourceText.trim().length > 0) {
    return 'en';
  }

  if (selectedLanguage === 'mr') return 'mr';
  if (selectedLanguage === 'hi') return 'hi';
  return 'en';
}

export function getOutputStrings(locale: OutputLocale): OutputStrings {
  return LOCALE_STRINGS[locale] || LOCALE_STRINGS.en;
}

export function toTranslatedLabels(strings: OutputStrings): import('../types').TranslatedLabels {
  const pageLabel = strings.locale === 'mr' ? 'पान' : strings.locale === 'hi' ? 'पृष्ठ' : 'Page';
  const doneLabel = strings.locale === 'en' ? 'done' : 'पूर्ण';
  return {
    toBeConfirmed: strings.toBeConfirmed,
    none: strings.none,
    noConfirmedItems: strings.noConfirmedItems,
    noOpenQuestions: strings.noOpenQuestions,
    quoteNoneVerified: strings.quoteNoneVerified,
    status: { ...strings.status },
    priority: { ...strings.priority },
    priorityLabel: { ...strings.priorityLabel },
    category: { ...strings.category },
    headings: { ...strings.headings },
    fields: { ...strings.fields },
    copySections: { ...strings.copySections },
    pageLabel,
    doneLabel,
    deadlineReplyTemplate: strings.deadlineReply('{{DATE}}'),
  };
}

