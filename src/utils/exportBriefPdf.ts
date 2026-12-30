import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import {
  type BriefPoint,
  type BriefSummaryFields,
  type ChecklistItem,
  type ClientQuestion,
  type OutputLocale,
  type TranslatedLabels,
} from '../types';
import { formatReadableDateWithTag, getTodayLocalIso } from './briefFormatters';
import { getOutputStrings, toTranslatedLabels } from './outputLocale';
import { paginateBlocks, type PaginatableBlock } from './pdfPagination';
import { ensureLanguageFontLoaded } from './translationLanguages';

export interface ExportBriefPdfInput {
  brief: BriefSummaryFields;
  originalRequest: string;
  detectedLanguage: string;
  outputLanguage: OutputLocale;
  labels?: TranslatedLabels;
  dir?: 'ltr' | 'rtl';
  fontFamily?: string;
  fontQuery?: string;
  dateLocaleTag?: string;
  points: BriefPoint[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
}

const PDF_FILENAME = 'BriefReady-Brief.pdf';
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_X_MM = 16;
const MARGIN_TOP_MM = 16;
const MARGIN_BOTTOM_MM = 18;
const CONTENT_WIDTH_MM = A4_WIDTH_MM - MARGIN_X_MM * 2; // 178mm
const CONTENT_HEIGHT_MM = A4_HEIGHT_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM; // 263mm
const CONTAINER_WIDTH_PX = 712; // ~4px per mm for crisp layout sizing
const DEFAULT_FONT_STACK = '"Public Sans", "Noto Sans Devanagari", system-ui, sans-serif';

function buildFontStack(targetFontFamily?: string): string {
  const parts: string[] = [];
  if (targetFontFamily) {
    for (const token of targetFontFamily.split(',')) {
      const cleaned = token.trim();
      if (cleaned && !parts.includes(cleaned)) {
        parts.push(cleaned);
      }
    }
  }
  for (const fallback of ['"Noto Sans Devanagari"', '"Public Sans"', 'system-ui', 'sans-serif']) {
    if (!parts.includes(fallback)) {
      parts.push(fallback);
    }
  }
  return parts.join(', ');
}

interface StyledBlock {
  el: HTMLElement;
  marginBottomMm: number;
  keepWithNext?: boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  styles: Partial<CSSStyleDeclaration>,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, styles);
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function buildSectionHeading(
  title: string,
  fontStack: string,
  dir: 'ltr' | 'rtl'
): StyledBlock {
  const heading = el(
    'h2',
    {
      margin: '0',
      padding: '10px 0 5px 0',
      borderBottom: '1.5px solid #000000',
      fontFamily: fontStack,
      fontSize: '14px',
      fontWeight: '700',
      lineHeight: '1.35',
      color: '#000000',
      backgroundColor: '#ffffff',
      direction: dir,
      textAlign: dir === 'rtl' ? 'right' : 'left',
    },
    title
  );
  heading.dir = dir;
  return { el: heading, marginBottomMm: 3, keepWithNext: true };
}

function buildBlocks(
  input: ExportBriefPdfInput,
  t: TranslatedLabels,
  fontStack: string,
  dir: 'ltr' | 'rtl',
  dateLocaleTag: string
): StyledBlock[] {
  const {
    brief,
    originalRequest,
    detectedLanguage,
    points,
    checklist,
    questions,
  } = input;
  const fallback = t.toBeConfirmed;
  const align = dir === 'rtl' ? 'right' : 'left';
  const blocks: StyledBlock[] = [];
  const printedDate = formatReadableDateWithTag(getTodayLocalIso(), dateLocaleTag);

  // 1. Document header
  const header = el('div', {
    paddingBottom: '14px',
    borderBottom: '2px solid #000000',
    fontFamily: fontStack,
    color: '#000000',
    backgroundColor: '#ffffff',
    direction: dir,
    textAlign: align,
  });
  header.dir = dir;
  header.appendChild(
    el(
      'div',
      {
        fontSize: '11px',
        fontWeight: '600',
        letterSpacing: '0.02em',
        color: '#000000',
      },
      'BriefReady'
    )
  );
  header.appendChild(
    el(
      'h1',
      {
        margin: '6px 0 0 0',
        fontSize: '24px',
        fontWeight: '700',
        lineHeight: '1.3',
        color: '#000000',
        overflowWrap: 'anywhere',
      },
      brief.projectTitle.trim() || fallback
    )
  );
  header.appendChild(
    el(
      'div',
      {
        marginTop: '8px',
        fontSize: '12px',
        lineHeight: '1.45',
        color: '#000000',
      },
      `${t.fields.date}: ${printedDate}   |   ${t.fields.language}: ${detectedLanguage || fallback}`
    )
  );
  blocks.push({ el: header, marginBottomMm: 6 });

  // 2. Brief Summary
  blocks.push(buildSectionHeading(t.headings.briefSummary, fontStack, dir));
  const summaryRows: Array<{ label: string; value: string }> = [
    { label: t.fields.summary, value: brief.summary.trim() || fallback },
    { label: t.fields.deliverables, value: brief.deliverables.trim() || fallback },
    { label: t.fields.features, value: brief.features.trim() || fallback },
    { label: t.fields.constraints, value: brief.constraints.trim() || fallback },
    { label: t.fields.targetDate, value: brief.targetDate.trim() || fallback },
    { label: t.fields.responsibilities, value: brief.responsibilities.trim() || fallback },
    { label: t.fields.nextStep, value: brief.nextStep.trim() || fallback },
  ];
  for (const row of summaryRows) {
    const rowEl = el('div', {
      padding: '6px 0 8px 0',
      borderBottom: '1px solid #bdbdbd',
      fontFamily: fontStack,
      color: '#000000',
      backgroundColor: '#ffffff',
      direction: dir,
      textAlign: align,
    });
    rowEl.dir = dir;
    rowEl.appendChild(
      el(
        'div',
        {
          fontSize: '11px',
          fontWeight: '700',
          lineHeight: '1.35',
          color: '#000000',
        },
        row.label
      )
    );
    rowEl.appendChild(
      el(
        'div',
        {
          marginTop: '2px',
          fontSize: '13px',
          lineHeight: '1.55',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          color: '#000000',
        },
        row.value
      )
    );
    blocks.push({ el: rowEl, marginBottomMm: 1 });
  }

  // 3. Original Request (always verbatim, dir=auto so source script aligns naturally!)
  blocks.push(buildSectionHeading(t.headings.originalRequest, fontStack, dir));
  const requestBox = el(
    'div',
    {
      padding: '10px 12px',
      border: '1px solid #000000',
      fontFamily: fontStack,
      fontSize: '13px',
      lineHeight: '1.6',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
      color: '#000000',
      backgroundColor: '#ffffff',
      unicodeBidi: 'plaintext',
      textAlign: 'start',
    },
    originalRequest.trim() || fallback
  );
  requestBox.dir = 'auto';
  blocks.push({ el: requestBox, marginBottomMm: 5 });

  // 4. Confirmed / Unclear / Missing points (internal status keys stay English; display translated)
  const sections: Array<{
    statusKey: 'Confirmed' | 'Unclear' | 'Missing';
    items: BriefPoint[];
    showQuote: boolean;
  }> = [
    {
      statusKey: 'Confirmed',
      items: points.filter((p) => p.status === 'Confirmed'),
      showQuote: true,
    },
    {
      statusKey: 'Unclear',
      items: points.filter((p) => p.status === 'Unclear'),
      showQuote: true,
    },
    {
      statusKey: 'Missing',
      items: points.filter((p) => p.status === 'Missing'),
      showQuote: false,
    },
  ];

  for (const section of sections) {
    blocks.push(
      buildSectionHeading(`${t.status[section.statusKey]} (${section.items.length})`, fontStack, dir)
    );
    if (section.items.length === 0) {
      const emptyEl = el(
        'div',
        {
          padding: '4px 0 8px 0',
          fontFamily: fontStack,
          fontSize: '13px',
          color: '#000000',
          direction: dir,
          textAlign: align,
        },
        t.none
      );
      emptyEl.dir = dir;
      blocks.push({ el: emptyEl, marginBottomMm: 3 });
      continue;
    }

    for (const pt of section.items) {
      const card = el('div', {
        padding: '10px 12px',
        border: '1px solid #000000',
        fontFamily: fontStack,
        color: '#000000',
        backgroundColor: '#ffffff',
        direction: dir,
        textAlign: align,
      });
      card.dir = dir;

      const titleLine = el('div', {
        fontSize: '13px',
        lineHeight: '1.45',
        overflowWrap: 'anywhere',
        color: '#000000',
      });
      titleLine.appendChild(el('span', { fontWeight: '700' }, pt.label));
      titleLine.appendChild(
        el('span', { fontWeight: '400' }, `  (${t.category[pt.category]})`)
      );
      card.appendChild(titleLine);

      if (section.showQuote) {
        const quoteLine = el('div', {
          marginTop: '6px',
          paddingTop: '6px',
          borderTop: '1px solid #bdbdbd',
          fontSize: '12.5px',
          lineHeight: '1.55',
          overflowWrap: 'anywhere',
          color: '#000000',
        });
        quoteLine.appendChild(el('span', { fontWeight: '600' }, `${t.fields.quotePrefix}: `));
        if (pt.quote.trim()) {
          const quoteSpan = el(
            'span',
            { unicodeBidi: 'isolate' },
            `"${pt.quote.trim()}"`
          );
          quoteSpan.dir = 'auto';
          quoteLine.appendChild(quoteSpan);
        } else {
          quoteLine.appendChild(el('span', {}, t.quoteNoneVerified));
        }
        card.appendChild(quoteLine);
      }

      if (pt.meaning.trim()) {
        card.appendChild(
          el(
            'div',
            {
              marginTop: '4px',
              fontSize: '12.5px',
              lineHeight: '1.55',
              overflowWrap: 'anywhere',
              color: '#000000',
            },
            section.showQuote ? `${t.fields.meaningPrefix}: ${pt.meaning.trim()}` : pt.meaning.trim()
          )
        );
      }

      blocks.push({ el: card, marginBottomMm: 2.5 });
    }
  }

  // 5. Deliverables Checklist (Confirmed points only)
  blocks.push(
    buildSectionHeading(`${t.headings.deliverablesChecklist} (${checklist.length})`, fontStack, dir)
  );
  if (checklist.length === 0) {
    const emptyEl = el(
      'div',
      {
        padding: '4px 0 8px 0',
        fontFamily: fontStack,
        fontSize: '13px',
        color: '#000000',
        direction: dir,
        textAlign: align,
      },
      t.noConfirmedItems
    );
    emptyEl.dir = dir;
    blocks.push({ el: emptyEl, marginBottomMm: 3 });
  } else {
    for (const item of checklist) {
      const row = el(
        'div',
        {
          padding: '5px 0 6px 0',
          borderBottom: '1px solid #bdbdbd',
          fontFamily: fontStack,
          fontSize: '13px',
          lineHeight: '1.5',
          overflowWrap: 'anywhere',
          color: '#000000',
          direction: dir,
          textAlign: align,
        },
        `${item.done ? '[x] ' : '[ ] '}${item.text}`
      );
      row.dir = dir;
      blocks.push({ el: row, marginBottomMm: 1 });
    }
  }

  // 6. Client Questions
  const priorityRank = { High: 0, Medium: 1, Low: 2 } as const;
  const sortedQuestions = [...questions].sort(
    (a, b) => priorityRank[a.priority] - priorityRank[b.priority]
  );

  blocks.push(
    buildSectionHeading(`${t.headings.clientQuestions} (${sortedQuestions.length})`, fontStack, dir)
  );
  if (sortedQuestions.length === 0) {
    const emptyEl = el(
      'div',
      {
        padding: '4px 0 8px 0',
        fontFamily: fontStack,
        fontSize: '13px',
        color: '#000000',
        direction: dir,
        textAlign: align,
      },
      t.noOpenQuestions
    );
    emptyEl.dir = dir;
    blocks.push({ el: emptyEl, marginBottomMm: 2 });
  } else {
    sortedQuestions.forEach((q, idx) => {
      const qEl = el('div', {
        padding: '6px 0 8px 0',
        borderBottom: '1px solid #bdbdbd',
        fontFamily: fontStack,
        color: '#000000',
        backgroundColor: '#ffffff',
        direction: dir,
        textAlign: align,
      });
      qEl.dir = dir;
      const meta = `Q${idx + 1}  |  ${t.priorityLabel[q.priority]}${
        q.relatedTo.trim() ? `  |  ${q.relatedTo.trim()}` : ''
      }`;
      qEl.appendChild(
        el(
          'div',
          {
            fontSize: '11.5px',
            fontWeight: '700',
            lineHeight: '1.4',
            color: '#000000',
          },
          meta
        )
      );
      qEl.appendChild(
        el(
          'div',
          {
            marginTop: '3px',
            fontSize: '13px',
            lineHeight: '1.55',
            overflowWrap: 'anywhere',
            color: '#000000',
          },
          q.question.trim()
        )
      );
      blocks.push({ el: qEl, marginBottomMm: 1 });
    });
  }

  return blocks;
}

async function waitForPdfFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 16px "Public Sans"'),
      document.fonts.load('700 16px "Public Sans"'),
      document.fonts.load('400 16px "Noto Sans Devanagari"'),
      document.fonts.load('700 16px "Noto Sans Devanagari"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Proceed with whatever fonts are already available.
  }
}

function renderFooterDataUrl(
  brandText: string,
  pageText: string,
  fontStack: string,
  dir: 'ltr' | 'rtl'
): string {
  const scale = 2;
  const widthPx = CONTAINER_WIDTH_PX;
  const heightPx = 30;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx * scale;
  canvas.height = heightPx * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  ctx.strokeStyle = '#bdbdbd';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(widthPx, 4);
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = `400 11px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.direction = dir;
  if (dir === 'rtl') {
    ctx.textAlign = 'left';
    ctx.fillText(pageText, 0, 19);
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.fillText(brandText, widthPx, 19);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(brandText, 0, 19);
    ctx.textAlign = 'right';
    ctx.fillText(pageText, widthPx, 19);
  }

  return canvas.toDataURL('image/png');
}

function findSafeHorizontalBreak(
  ctx: CanvasRenderingContext2D,
  width: number,
  targetY: number,
  minY: number
): number {
  const searchTop = Math.max(minY, targetY - 60);
  const bandHeight = Math.max(1, targetY - searchTop);
  const imageData = ctx.getImageData(0, searchTop, width, bandHeight).data;

  for (let row = bandHeight - 1; row >= 0; row -= 1) {
    let isBlank = true;
    const rowOffset = row * width * 4;
    for (let col = 0; col < width; col += 1) {
      const idx = rowOffset + col * 4;
      if (imageData[idx] < 245 || imageData[idx + 1] < 245 || imageData[idx + 2] < 245) {
        isBlank = false;
        break;
      }
    }
    if (isBlank) {
      return searchTop + row;
    }
  }
  return targetY;
}

async function renderCanvasToPdfPages(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  isFirstPage: boolean
): Promise<void> {
  const maxSliceHeightPx = Math.floor((CONTENT_HEIGHT_MM / CONTENT_WIDTH_MM) * canvas.width);

  if (canvas.height <= maxSliceHeightPx) {
    if (!isFirstPage) pdf.addPage();
    const drawHeightMm = (canvas.height / canvas.width) * CONTENT_WIDTH_MM;
    pdf.addImage(
      canvas.toDataURL('image/png'),
      'PNG',
      MARGIN_X_MM,
      MARGIN_TOP_MM,
      CONTENT_WIDTH_MM,
      drawHeightMm,
      undefined,
      'FAST'
    );
    return;
  }

  const ctx = canvas.getContext('2d');
  let offsetY = 0;
  let pageAdded = false;

  while (offsetY < canvas.height) {
    if (!isFirstPage || pageAdded) {
      pdf.addPage();
    }
    pageAdded = true;

    let endY = Math.min(canvas.height, offsetY + maxSliceHeightPx);
    if (endY < canvas.height && ctx) {
      endY = findSafeHorizontalBreak(ctx, canvas.width, endY, offsetY + 80);
    }

    const sliceHeightPx = Math.max(1, endY - offsetY);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeightPx;
    const sliceCtx = sliceCanvas.getContext('2d');
    if (sliceCtx) {
      sliceCtx.fillStyle = '#ffffff';
      sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      sliceCtx.drawImage(
        canvas,
        0,
        offsetY,
        canvas.width,
        sliceHeightPx,
        0,
        0,
        canvas.width,
        sliceHeightPx
      );
    }

    const drawHeightMm = (sliceHeightPx / canvas.width) * CONTENT_WIDTH_MM;
    pdf.addImage(
      sliceCanvas.toDataURL('image/png'),
      'PNG',
      MARGIN_X_MM,
      MARGIN_TOP_MM,
      CONTENT_WIDTH_MM,
      drawHeightMm,
      undefined,
      'FAST'
    );

    offsetY = endY;
  }
}

export async function exportBriefPdf(input: ExportBriefPdfInput): Promise<void> {
  const outputStrings = getOutputStrings(input.outputLanguage);
  const t = input.labels || toTranslatedLabels(outputStrings);
  const dir: 'ltr' | 'rtl' = input.dir || 'ltr';
  const fontStack = buildFontStack(input.fontFamily || DEFAULT_FONT_STACK);
  const dateLocaleTag = input.dateLocaleTag || outputStrings.dateLocaleTag;

  await ensureLanguageFontLoaded(input.fontQuery, input.fontFamily);
  await waitForPdfFonts();

  const pxPerMm = CONTAINER_WIDTH_PX / CONTENT_WIDTH_MM;
  const host = el('div', {
    position: 'fixed',
    left: '0',
    top: '0',
    width: '0px',
    height: '0px',
    overflow: 'hidden',
    pointerEvents: 'none',
    margin: '0',
    padding: '0',
  });

  const measureRoot = el('div', {
    width: `${CONTAINER_WIDTH_PX}px`,
    padding: '0',
    margin: '0',
    backgroundColor: '#ffffff',
    color: '#000000',
    fontFamily: fontStack,
    direction: dir,
    boxSizing: 'border-box',
  });
  measureRoot.dir = dir;

  host.appendChild(measureRoot);
  document.body.appendChild(host);

  try {
    const blocks = buildBlocks(input, t, fontStack, dir, dateLocaleTag);
    const measurements: PaginatableBlock[] = [];

    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      b.el.style.marginBottom = `${b.marginBottomMm}mm`;
      measureRoot.appendChild(b.el);
    }

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    for (let i = 0; i < blocks.length; i += 1) {
      const rect = blocks[i].el.getBoundingClientRect();
      measurements.push({
        index: i,
        heightMm: rect.height / pxPerMm,
        marginBottomMm: blocks[i].marginBottomMm,
        keepWithNext: blocks[i].keepWithNext,
      });
    }

    const pageGroups = paginateBlocks(measurements, CONTENT_HEIGHT_MM);

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let pageIdx = 0; pageIdx < pageGroups.length; pageIdx += 1) {
      const group = pageGroups[pageIdx];
      measureRoot.replaceChildren();

      const pageNode = el('div', {
        width: `${CONTAINER_WIDTH_PX}px`,
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: fontStack,
        direction: dir,
        boxSizing: 'border-box',
        padding: '0',
        margin: '0',
      });
      pageNode.dir = dir;

      for (let k = 0; k < group.length; k += 1) {
        const block = blocks[group[k]];
        block.el.style.marginBottom = k === group.length - 1 ? '0' : `${block.marginBottomMm}mm`;
        pageNode.appendChild(block.el);
      }

      measureRoot.appendChild(pageNode);

      const canvas = await html2canvas(pageNode, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: CONTAINER_WIDTH_PX,
      });

      await renderCanvasToPdfPages(pdf, canvas, pageIdx === 0);
    }

    // Draw crisp script-capable footer on every page via canvas.
    const totalPages = pdf.getNumberOfPages();
    const footerHeightMm = 7.5;
    for (let p = 1; p <= totalPages; p += 1) {
      pdf.setPage(p);
      const pageLabelText = `${t.pageLabel} ${p} / ${totalPages}`;
      const footerUrl = renderFooterDataUrl('BriefReady-Brief', pageLabelText, fontStack, dir);
      if (footerUrl) {
        pdf.addImage(
          footerUrl,
          'PNG',
          MARGIN_X_MM,
          A4_HEIGHT_MM - 13,
          CONTENT_WIDTH_MM,
          footerHeightMm,
          undefined,
          'FAST'
        );
      }
    }

    pdf.save(PDF_FILENAME);
  } finally {
    host.remove();
  }
}
