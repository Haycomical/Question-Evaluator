/**
 * PDF Evaluation Report Generator
 * Uses jsPDF to produce a professional multi-page evaluation document.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface QuestionEvalData {
  questionNumber: number;
  totalQuestions: number;
  questionText: string;
  staffAnswer: string;
  studentExtractedText: string | null;
  studentFileName: string;
  studentFileData: string | null; // base64 data-URL (image only)
  isImage: boolean;
  // Scores
  cosineSimilarity: number;   // 0–1
  keywordCoverage: number;    // 0–1
  bigramOverlap: number;      // 0–1
  lengthAdequacy: number;     // 0–1
  overall: number;            // 0–1
  marks: number;              // 0–10
  grade: string;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
}

export interface EvaluationReportData {
  roomTitle: string;
  roomKey: string;
  staffName: string;
  studentName: string;
  questions: QuestionEvalData[];
}

// ─── Colour Palette ──────────────────────────────────────────────────────────────

type RGB = [number, number, number];

const C = {
  darkBg:     [15, 23, 42]    as RGB,  // slate-950
  headBg:     [30, 41, 59]    as RGB,  // slate-800
  sectionBg:  [51, 65, 85]    as RGB,  // slate-700
  lightBg:    [241, 245, 249] as RGB,  // slate-100
  midBg:      [226, 232, 240] as RGB,  // slate-200
  white:      [255, 255, 255] as RGB,
  accent:     [99, 102, 241]  as RGB,  // indigo-500
  green:      [22, 163, 74]   as RGB,  // green-600
  lime:       [132, 204, 22]  as RGB,  // lime-500
  yellow:     [202, 138, 4]   as RGB,  // yellow-600
  orange:     [234, 88, 12]   as RGB,  // orange-600
  red:        [220, 38, 38]   as RGB,  // red-600
  text:       [15, 23, 42]    as RGB,  // slate-950
  muted:      [100, 116, 139] as RGB,  // slate-500
};

function markColor(marks: number): RGB {
  if (marks >= 8) return C.green;
  if (marks >= 6) return C.lime;
  if (marks >= 4) return C.yellow;
  if (marks >= 2) return C.orange;
  return C.red;
}

function pctColor(pct: number): RGB {
  if (pct >= 0.7) return C.green;
  if (pct >= 0.5) return C.lime;
  if (pct >= 0.3) return C.yellow;
  return C.red;
}

// ─── Image helpers ──────────────────────────────────────────────────────────────

async function getImageDimensions(
  src: string
): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function dataUrlFormat(dataUrl: string): string {
  const m = dataUrl.match(/^data:image\/(\w+);base64,/);
  return m ? m[1].toUpperCase().replace('JPG', 'JPEG') : 'JPEG';
}

// ─── Layout helpers ─────────────────────────────────────────────────────────────

const PAGE_W = 210;
const PAGE_H = 297;
const ML = 15;           // margin left
const MR = 15;           // margin right
const CONTENT_W = PAGE_W - ML - MR;

class PDFDoc {
  doc: jsPDF;
  y: number;

  constructor() {
    this.doc = new jsPDF('p', 'mm', 'a4');
    this.y = ML;
  }

  newPage() {
    this.doc.addPage();
    this.y = ML;
  }

  checkBreak(need: number) {
    if (this.y + need > PAGE_H - ML) this.newPage();
  }

  // Filled rectangle
  rect(x: number, y: number, w: number, h: number, fill: RGB) {
    this.doc.setFillColor(...fill);
    this.doc.rect(x, y, w, h, 'F');
  }

  // Stroked rectangle
  rectS(x: number, y: number, w: number, h: number, stroke: RGB) {
    this.doc.setDrawColor(...stroke);
    this.doc.rect(x, y, w, h, 'S');
  }

  // Horizontal rule
  hr(y: number, color: RGB = C.midBg) {
    this.doc.setDrawColor(...color);
    this.doc.line(ML, y, PAGE_W - MR, y);
  }

  txt(
    text: string,
    x: number,
    y: number,
    opts?: {
      size?: number;
      color?: RGB;
      align?: 'left' | 'center' | 'right';
      bold?: boolean;
    }
  ) {
    this.doc.setFontSize(opts?.size ?? 10);
    this.doc.setTextColor(...(opts?.color ?? C.text));
    this.doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    this.doc.text(text, x, y, { align: opts?.align ?? 'left' } as Parameters<typeof this.doc.text>[3]);
  }

  wrap(text: string, maxW: number, size = 10): string[] {
    this.doc.setFontSize(size);
    return this.doc.splitTextToSize(text, maxW);
  }

  /**
   * Render wrapped text block; returns how much Y was consumed.
   */
  textBlock(
    text: string,
    x: number,
    startY: number,
    maxW: number,
    opts?: { size?: number; color?: RGB; lineH?: number }
  ): number {
    const size = opts?.size ?? 10;
    const lineH = opts?.lineH ?? (size * 0.45);
    const lines = this.wrap(text || '—', maxW, size);
    lines.forEach((line, i) => {
      this.txt(line, x, startY + i * lineH, { size, color: opts?.color });
    });
    return lines.length * lineH;
  }

  /** Section header bar */
  sectionHeader(label: string, y: number, bg: RGB = C.headBg) {
    this.rect(ML, y, CONTENT_W, 7, bg);
    this.txt(label, ML + 3, y + 5, { size: 9, color: C.white, bold: true });
  }

  /** Small metric pill */
  pill(label: string, value: string, x: number, y: number, color: RGB) {
    const pillW = 38;
    this.rect(x, y, pillW, 9, color);
    this.doc.setFillColor(255, 255, 255, 0.15);
    const caption = `${label}: ${value}`;
    this.txt(caption, x + pillW / 2, y + 6, { size: 8, color: C.white, align: 'center', bold: true });
  }

  /** Progress bar (horizontal) */
  progressBar(x: number, y: number, w: number, h: number, pct: number, color: RGB) {
    this.rect(x, y, w, h, C.midBg);
    if (pct > 0) this.rect(x, y, w * pct, h, color);
  }
}

// ─── Summary Page ───────────────────────────────────────────────────────────────

function buildSummaryPage(p: PDFDoc, data: EvaluationReportData) {
  const totalMarks = data.questions.reduce((s, q) => s + q.marks, 0);
  const maxMarks = data.questions.length * 10;
  const pct = maxMarks === 0 ? 0 : totalMarks / maxMarks;
  const overallGrade = (() => {
    const m = totalMarks / Math.max(data.questions.length, 1);
    if (m >= 9) return 'A+';
    if (m >= 8) return 'A';
    if (m >= 7) return 'B+';
    if (m >= 6) return 'B';
    if (m >= 5) return 'C+';
    if (m >= 4) return 'C';
    if (m >= 3) return 'D';
    if (m >= 1) return 'E';
    return 'F';
  })();

  // ── Big header ──
  p.rect(0, 0, PAGE_W, 55, C.darkBg);
  p.txt('EVALUATION REPORT', PAGE_W / 2, 18, { size: 22, color: C.white, bold: true, align: 'center' });
  p.txt(data.roomTitle, PAGE_W / 2, 30, { size: 12, color: [167, 179, 198], align: 'center' });
  p.txt(`Room Key: ${data.roomKey}`, PAGE_W / 2, 39, { size: 9, color: [148, 163, 184], align: 'center' });
  p.txt(`Generated: ${new Date().toLocaleString()}`, PAGE_W / 2, 47, { size: 8, color: [100, 116, 139], align: 'center' });

  // ── Info cards ──
  p.y = 63;
  const cardW = (CONTENT_W - 4) / 2;

  // Student card
  p.rect(ML, p.y, cardW, 22, C.lightBg);
  p.rectS(ML, p.y, cardW, 22, C.midBg);
  p.txt('STUDENT', ML + 4, p.y + 7, { size: 7, color: C.muted, bold: true });
  p.txt(data.studentName, ML + 4, p.y + 14, { size: 11, color: C.text, bold: true });

  // Instructor card
  const cx = ML + cardW + 4;
  p.rect(cx, p.y, cardW, 22, C.lightBg);
  p.rectS(cx, p.y, cardW, 22, C.midBg);
  p.txt('INSTRUCTOR', cx + 4, p.y + 7, { size: 7, color: C.muted, bold: true });
  p.txt(data.staffName, cx + 4, p.y + 14, { size: 11, color: C.text, bold: true });

  p.y += 28;

  // ── Score summary box ──
  const boxH = 40;
  p.rect(ML, p.y, CONTENT_W, boxH, C.headBg);
  p.txt('OVERALL SCORE', PAGE_W / 2, p.y + 8, { size: 10, color: [148, 163, 184], bold: true, align: 'center' });
  p.txt(
    `${totalMarks.toFixed(1)} / ${maxMarks}`,
    PAGE_W / 2,
    p.y + 22,
    { size: 24, color: C.white, bold: true, align: 'center' }
  );
  p.txt(`(${Math.round(pct * 100)}%)  Grade: ${overallGrade}`, PAGE_W / 2, p.y + 33, {
    size: 11,
    color: markColor(totalMarks / Math.max(data.questions.length, 1)),
    bold: true,
    align: 'center',
  });

  p.y += boxH + 8;

  // ── Per-question table ──
  p.sectionHeader('QUESTION-BY-QUESTION BREAKDOWN', p.y);
  p.y += 9;

  const tableBody = data.questions.map((q) => [
    `Q${q.questionNumber}`,
    q.questionText.slice(0, 60) + (q.questionText.length > 60 ? '…' : ''),
    `${Math.round(q.overall * 100)}%`,
    `${q.marks.toFixed(1)}/10`,
    q.grade,
  ]);

  autoTable(p.doc, {
    startY: p.y,
    head: [['#', 'Question', 'Similarity', 'Marks', 'Grade']],
    body: tableBody,
    theme: 'striped',
    headStyles: { fillColor: C.sectionBg, textColor: C.white, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: C.text },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 95 },
      2: { cellWidth: 25 },
      3: { cellWidth: 25 },
      4: { cellWidth: 20 },
    },
    margin: { left: ML, right: MR },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 3) {
        const qIdx = hookData.row.index;
        const marks = data.questions[qIdx]?.marks ?? 0;
        const col = markColor(marks);
        hookData.cell.styles.textColor = col;
        hookData.cell.styles.fontStyle = 'bold';
      }
    },
  });
}

// ─── Question Page ───────────────────────────────────────────────────────────────

async function buildQuestionPage(p: PDFDoc, q: QuestionEvalData, data: EvaluationReportData) {
  p.newPage();

  // ── Question header bar ──
  p.rect(0, 0, PAGE_W, 14, C.headBg);
  p.txt(
    `Q${q.questionNumber} / ${q.totalQuestions}  ·  ${data.roomTitle}  ·  ${data.studentName}`,
    PAGE_W / 2, 9,
    { size: 9, color: [148, 163, 184], align: 'center' }
  );
  // Marks badge (top-right)
  const mc = markColor(q.marks);
  p.rect(PAGE_W - MR - 28, 2, 28, 10, mc);
  p.txt(`${q.marks.toFixed(1)}/10  ${q.grade}`, PAGE_W - MR - 14, 8.5, { size: 9, color: C.white, bold: true, align: 'center' });

  p.y = 20;

  // ── QUESTION ──
  p.sectionHeader('QUESTION', p.y, C.sectionBg);
  p.y += 9;
  const qLines = p.wrap(q.questionText, CONTENT_W - 4, 10);
  qLines.forEach((line) => {
    p.checkBreak(6);
    p.txt(line, ML + 2, p.y, { size: 10, color: C.text });
    p.y += 5.5;
  });
  p.y += 4;

  // ── EXPECTED ANSWER (Staff) ──
  p.checkBreak(12);
  p.sectionHeader('EXPECTED ANSWER  (Staff Reference)', p.y, [51, 65, 85]);
  p.y += 9;
  p.rect(ML, p.y, CONTENT_W, 2, C.lightBg);
  const saLines = p.wrap(q.staffAnswer || '—', CONTENT_W - 6, 9);
  const saH = saLines.length * 4.8 + 6;
  p.rect(ML, p.y, CONTENT_W, saH, C.lightBg);
  saLines.forEach((line, i) => {
    p.txt(line, ML + 3, p.y + 5 + i * 4.8, { size: 9, color: C.text });
  });
  p.y += saH + 5;

  // ── STUDENT RESPONSE ──
  p.checkBreak(12);
  p.sectionHeader('STUDENT RESPONSE', p.y, [30, 64, 175]); // blue-800
  p.y += 9;

  // Extracted text
  p.txt('▸ Recognized Text (OCR):', ML, p.y, { size: 8, color: C.muted, bold: true });
  p.y += 5;
  const stLines = p.wrap(q.studentExtractedText || '[No text could be extracted]', CONTENT_W - 6, 9);
  const stH = stLines.length * 4.8 + 6;
  p.rect(ML, p.y, CONTENT_W, stH, [239, 246, 255]); // blue-50
  p.doc.setDrawColor(147, 197, 253); // blue-300
  p.doc.rect(ML, p.y, CONTENT_W, stH, 'S');
  stLines.forEach((line, i) => {
    p.txt(line, ML + 3, p.y + 5 + i * 4.8, { size: 9, color: C.text });
  });
  p.y += stH + 4;

  // Image (if uploaded file is an image)
  if (q.isImage && q.studentFileData) {
    p.checkBreak(12);
    p.txt('▸ Original Document Image:', ML, p.y, { size: 8, color: C.muted, bold: true });
    p.y += 4;

    try {
      const dims = await getImageDimensions(q.studentFileData);
      if (dims) {
        const maxImgW = CONTENT_W;
        const maxImgH = 70;
        const ratio = dims.w / dims.h;
        let imgW = maxImgW;
        let imgH = imgW / ratio;
        if (imgH > maxImgH) {
          imgH = maxImgH;
          imgW = imgH * ratio;
        }
        p.checkBreak(imgH + 4);
        const fmt = dataUrlFormat(q.studentFileData);
        p.doc.addImage(q.studentFileData, fmt, ML, p.y, imgW, imgH);
        p.y += imgH + 5;
      }
    } catch {
      p.txt('[Image could not be embedded]', ML + 2, p.y, { size: 8, color: C.muted });
      p.y += 6;
    }
  } else {
    p.txt(`▸ File: ${q.studentFileName}`, ML, p.y, { size: 8, color: C.muted });
    p.y += 5;
  }

  // ── EVALUATION ──
  p.checkBreak(60);
  p.sectionHeader('EVALUATION RESULTS', p.y, [22, 101, 52]); // green-800
  p.y += 9;

  // Score pills row
  const pills: Array<[string, string, RGB]> = [
    ['MARKS', `${q.marks.toFixed(1)}/10`, markColor(q.marks)],
    ['GRADE', q.grade, markColor(q.marks)],
    ['SIMILARITY', `${Math.round(q.overall * 100)}%`, pctColor(q.overall)],
  ];
  pills.forEach(([label, val, col], i) => {
    p.pill(label, val, ML + i * 42, p.y, col);
  });
  p.y += 13;

  // Metric breakdown bars
  const metrics: Array<[string, number]> = [
    ['Semantic (TF-IDF Cosine)', q.cosineSimilarity],
    ['Keyword Coverage', q.keywordCoverage],
    ['N-gram Overlap (Bigram)', q.bigramOverlap],
    ['Length Adequacy', q.lengthAdequacy],
  ];
  const barW = CONTENT_W - 50;
  metrics.forEach(([label, val]) => {
    p.checkBreak(8);
    p.txt(label, ML, p.y + 3.5, { size: 8, color: C.muted });
    p.txt(`${Math.round(val * 100)}%`, ML + barW + 54, p.y + 3.5, { size: 8, color: pctColor(val), bold: true });
    p.progressBar(ML + 46, p.y, barW, 5, val, pctColor(val));
    p.y += 7;
  });

  p.y += 2;

  // Feedback box
  p.checkBreak(20);
  p.rect(ML, p.y, CONTENT_W, 5.5, [240, 253, 244]); // green-50 header
  p.doc.setDrawColor(...C.green);
  p.txt('▸ Evaluator Feedback:', ML + 2, p.y + 4, { size: 8, color: C.green, bold: true });
  p.y += 5.5;
  const fbLines = p.wrap(q.feedback, CONTENT_W - 6, 9);
  const fbH = fbLines.length * 4.8 + 6;
  p.rect(ML, p.y, CONTENT_W, fbH, [240, 253, 244]);
  p.doc.setDrawColor(134, 239, 172);
  p.doc.rect(ML, p.y, CONTENT_W, fbH, 'S');
  fbLines.forEach((line, i) => {
    p.txt(line, ML + 3, p.y + 5 + i * 4.8, { size: 9, color: C.text });
  });
  p.y += fbH + 4;

  // Strengths & Weaknesses
  if (q.strengths.length > 0) {
    p.checkBreak(8 + q.strengths.length * 5.5);
    p.txt('✓ Strengths:', ML, p.y, { size: 8, color: C.green, bold: true });
    p.y += 5;
    q.strengths.forEach((s) => {
      p.txt(`• ${s}`, ML + 3, p.y, { size: 8, color: [21, 128, 61] });
      p.y += 5;
    });
  }
  if (q.weaknesses.length > 0) {
    p.checkBreak(8 + q.weaknesses.length * 5.5);
    p.txt('✗ Areas for Improvement:', ML, p.y, { size: 8, color: C.orange, bold: true });
    p.y += 5;
    q.weaknesses.forEach((w) => {
      p.txt(`• ${w}`, ML + 3, p.y, { size: 8, color: C.orange });
      p.y += 5;
    });
  }
}

// ─── Footer on all pages ─────────────────────────────────────────────────────────

function addFooters(p: PDFDoc, data: EvaluationReportData) {
  const totalPages = p.doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    p.doc.setPage(i);
    p.doc.setFontSize(7);
    p.doc.setTextColor(...C.muted);
    p.doc.text(
      `Evaluation Report  ·  ${data.roomTitle}  ·  Student: ${data.studentName}`,
      ML, PAGE_H - 6
    );
    p.doc.text(`Page ${i} of ${totalPages}`, PAGE_W - MR, PAGE_H - 6, { align: 'right' });
    p.hr(PAGE_H - 8, C.midBg);
  }
}

// ─── Entry Point ─────────────────────────────────────────────────────────────────

export async function generateEvaluationPDF(data: EvaluationReportData): Promise<void> {
  const p = new PDFDoc();

  // Page 1 – summary
  buildSummaryPage(p, data);

  // Subsequent pages – one per question
  for (const q of data.questions) {
    await buildQuestionPage(p, q, data);
  }

  addFooters(p, data);

  const safeStudent = data.studentName.replace(/\s+/g, '_');
  p.doc.save(`EvalReport_${safeStudent}_Room${data.roomKey}.pdf`);
}