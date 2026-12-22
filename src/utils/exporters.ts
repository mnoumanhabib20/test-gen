import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import * as XLSX from 'xlsx';
import type { ExportFormat, GeneratedTestPaper, TestQuestion } from '../types';
import { calculateTotalMarks, isRtlLanguage } from './testHelpers';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function splitSections(questions: TestQuestion[]) {
  return {
    mcqs: questions.filter((q) => q.type === 'mcq'),
    shorts: questions.filter((q) => q.type === 'short'),
    longs: questions.filter((q) => q.type === 'long'),
  };
}

/**
 * Renders an RTL Urdu exam paper to crisp high-DPI canvas pages so Urdu ligatures
 * and Nastaliq/Naskh glyphs appear accurately inside the exported PDF.
 */
async function exportUrduPdfViaCanvas(paper: GeneratedTestPaper): Promise<Blob> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const pageWidthPx = 1240; // ~150dpi A4 width
  const pageHeightPx = 1754; // ~150dpi A4 height
  const marginX = 76;
  const maxContentW = pageWidthPx - marginX * 2;
  const fontStack = '"Noto Naskh Arabic", "Plus Jakarta Sans", Tahoma, sans-serif';

  const pages: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidthPx;
    canvas.height = pageHeightPx;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    pages.push(canvas);
    return ctx;
  };

  let ctx = createPage();
  let y = 78;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeightPx - 80) {
      ctx = createPage();
      y = 78;
    }
  };

  const wrapRtlText = (text: string, font: string, lineHeight: number, color = '#0f172a', rightOffset = 0) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.direction = 'rtl';

    const usableWidth = maxContentW - rightOffset;
    const paragraphs = text.split('\n');
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width > usableWidth && line) {
          ensureSpace(lineHeight);
          ctx.fillText(line, pageWidthPx - marginX - rightOffset, y);
          y += lineHeight;
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) {
        ensureSpace(lineHeight);
        ctx.fillText(line, pageWidthPx - marginX - rightOffset, y);
        y += lineHeight;
      }
    }
  };

  const totalMarks = calculateTotalMarks(paper.questions);
  const { mcqs, shorts, longs } = splitSections(paper.questions);

  // Header — Clean Institute Name + Key Meta only
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 36px ${fontStack}`;
  ctx.fillText(paper.schoolName, pageWidthPx / 2, y);
  y += 42;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(pageWidthPx - marginX, y);
  ctx.stroke();
  y += 36;

  ctx.textAlign = 'right';
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillStyle = '#1e293b';
  const metaLine = `جماعت: ${paper.className}   |   مضمون: ${paper.subjectName}   |   تاریخ: ${paper.examDate}   |   وقت: ${paper.timeAllowed}   |   کل نمبر: ${totalMarks}`;
  ctx.fillText(metaLine, pageWidthPx - marginX, y);
  y += 28;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(pageWidthPx - marginX, y);
  ctx.stroke();
  y += 42;

  let qIndex = 1;
  const drawSection = (heading: string, items: TestQuestion[]) => {
    if (items.length === 0) return;
    ensureSpace(64);
    wrapRtlText(heading, `700 25px ${fontStack}`, 40, '#0369a1');
    y += 6;
    for (const item of items) {
      ensureSpace(90);
      wrapRtlText(
        `${qIndex}. ${item.question}  (${item.marks} نمبر)`,
        `600 21px ${fontStack}`,
        36,
        '#0f172a'
      );
      if (item.visualHint) {
        const boxH = item.worksheetKind === 'count_draw' || item.worksheetKind === 'color_circle' ? 120 : 68;
        ensureSpace(boxH + 20);
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(marginX, y + 6, maxContentW, boxH);
        ctx.restore();
        ctx.textAlign = 'center';
        ctx.font = `400 18px ${fontStack}`;
        ctx.fillStyle = '#475569';
        ctx.fillText(item.visualHint, pageWidthPx / 2, y + 40);
        ctx.textAlign = 'right';
        y += boxH + 20;
      }
      if (item.type === 'mcq' && item.options) {
        item.options.forEach((opt, idx) => {
          wrapRtlText(`${OPTION_LETTERS[idx] || idx + 1}) ${opt}`, `400 19px ${fontStack}`, 30, '#334155', 28);
        });
      }
      y += 14;
      qIndex++;
    }
    y += 12;
  };

  drawSection('حصہ اول: کثیر الانتخابی سوالات (MCQs)', mcqs);
  drawSection('حصہ دوم: مختصر سوالات', shorts);
  drawSection('حصہ سوم: تفصیلی سوالات', longs);

  if (paper.includeAnswerKey) {
    ctx = createPage();
    y = 78;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0369a1';
    ctx.font = `700 30px ${fontStack}`;
    ctx.fillText('جوابات کی کنجی (Answer Key)', pageWidthPx / 2, y);
    y += 50;
    ctx.textAlign = 'right';
    paper.questions.forEach((item, idx) => {
      ensureSpace(70);
      wrapRtlText(
        `سوال ${idx + 1} (${item.marks} نمبر): ${item.answer || '—'}`,
        `400 20px ${fontStack}`,
        34,
        '#1e293b'
      );
      y += 8;
    });
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();
  pages.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pdfW, pdfH);
  });

  return doc.output('blob');
}

export async function exportToPdf(paper: GeneratedTestPaper): Promise<Blob> {
  if (isRtlLanguage(paper.language)) {
    return exportUrduPdfViaCanvas(paper);
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 46;
  const contentW = pageW - margin * 2;
  const totalMarks = calculateTotalMarks(paper.questions);
  const { mcqs, shorts, longs } = splitSections(paper.questions);

  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 52) {
      doc.addPage();
      y = 54;
    }
  };

  // Exam Paper Header — Clean Institute Name + Balanced 5-field Meta Grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(paper.schoolName, pageW / 2, y, { align: 'center' });
  y += 18;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(30, 41, 59);
  doc.text(`Class: ${paper.className}`, margin, y);
  doc.text(`Subject: ${paper.subjectName}`, pageW / 2, y, { align: 'center' });
  doc.text(`Date: ${paper.examDate}`, pageW - margin, y, { align: 'right' });
  y += 17;

  doc.text(`Time: ${paper.timeAllowed}`, margin, y);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Marks: ${totalMarks}`, pageW - margin, y, { align: 'right' });
  y += 14;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.2);
  doc.line(margin, y, pageW - margin, y);
  y += 24;

  let qNum = 1;
  const renderSection = (title: string, items: TestQuestion[], lineSpacingForBlank = 0) => {
    if (items.length === 0) return;
    ensureSpace(40);
    const sectionMarks = calculateTotalMarks(items);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(3, 105, 161);
    doc.text(title, margin, y);
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`(${sectionMarks} Marks)`, pageW - margin, y, { align: 'right' });
    y += 18;

    for (const item of items) {
      const qLines = doc.splitTextToSize(`${qNum}. ${item.question}`, contentW - 56);
      const needed = qLines.length * 14 + (item.options ? 36 : 16) + lineSpacingForBlank;
      ensureSpace(needed);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(qLines, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`[${item.marks}]`, pageW - margin, y, { align: 'right' });
      y += qLines.length * 14 + 4;

      if (item.visualHint) {
        const boxH =
          item.worksheetKind === 'count_draw' || item.worksheetKind === 'color_circle'
            ? 70
            : 38;
        ensureSpace(boxH + 14);
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.75);
        doc.setLineDashPattern([3, 3], 0);
        doc.rect(margin + 14, y, contentW - 14, boxH);
        doc.setLineDashPattern([], 0);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        const hintLines = doc.splitTextToSize(item.visualHint, contentW - 36);
        doc.text(hintLines, margin + 14 + (contentW - 14) / 2, y + 18, { align: 'center' });
        y += boxH + 10;
      }

      if (item.type === 'mcq' && item.options && item.options.length > 0) {
        const colW = (contentW - 24) / 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.8);
        doc.setTextColor(30, 41, 59);
        for (let i = 0; i < item.options.length; i += 2) {
          const leftOpt = `${OPTION_LETTERS[i]}) ${item.options[i]}`;
          const rightOpt = item.options[i + 1]
            ? `${OPTION_LETTERS[i + 1]}) ${item.options[i + 1]}`
            : '';
          const leftLines = doc.splitTextToSize(leftOpt, colW);
          const rightLines = rightOpt ? doc.splitTextToSize(rightOpt, colW) : [];
          const rowLines = Math.max(leftLines.length, rightLines.length);
          ensureSpace(rowLines * 13 + 4);
          doc.text(leftLines, margin + 16, y);
          if (rightLines.length > 0) {
            doc.text(rightLines, margin + 16 + colW + 12, y);
          }
          y += rowLines * 13 + 3;
        }
        y += 8;
      } else if (lineSpacingForBlank > 0) {
        const lineCount = item.type === 'long' ? 4 : 2;
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.5);
        for (let l = 0; l < lineCount; l++) {
          y += 16;
          doc.line(margin + 14, y, pageW - margin, y);
        }
        y += 12;
      } else {
        y += 10;
      }

      qNum++;
    }
    y += 12;
  };

  renderSection('Section A — Multiple Choice Questions', mcqs);
  renderSection('Section B — Short Answer Questions', shorts, 34);
  renderSection('Section C — Long Answer Questions', longs, 66);

  if (paper.includeAnswerKey) {
    doc.addPage();
    y = 54;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(3, 105, 161);
    doc.text(`Answer Key — ${paper.subjectName} (${paper.className})`, margin, y);
    y += 10;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageW - margin, y);
    y += 22;

    paper.questions.forEach((item, idx) => {
      const text = `Q${idx + 1} [${item.type.toUpperCase()} · ${item.marks} marks · ${item.topic}]: ${item.answer || '—'}`;
      const lines = doc.splitTextToSize(text, contentW);
      ensureSpace(lines.length * 13 + 10);
      doc.setFont('helvetica', idx % 2 === 0 ? 'normal' : 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(30, 41, 59);
      doc.text(lines, margin, y);
      y += lines.length * 13 + 8;
    });
  }

  return doc.output('blob');
}

export async function exportToDocx(paper: GeneratedTestPaper): Promise<Blob> {
  const rtl = isRtlLanguage(paper.language);
  const totalMarks = calculateTotalMarks(paper.questions);
  const { mcqs, shorts, longs } = splitSections(paper.questions);

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: rtl,
      spacing: { after: 160 },
      children: [new TextRun({ text: paper.schoolName, bold: true, size: 34, color: '0F172A' })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  bidirectional: rtl,
                  spacing: { before: 80, after: 40 },
                  children: [
                    new TextRun({ text: 'Class: ', bold: true, size: 20 }),
                    new TextRun({ text: paper.className, size: 20 }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  bidirectional: rtl,
                  spacing: { before: 80, after: 40 },
                  children: [
                    new TextRun({ text: 'Subject: ', bold: true, size: 20 }),
                    new TextRun({ text: paper.subjectName, size: 20 }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: rtl,
                  spacing: { before: 80, after: 40 },
                  children: [
                    new TextRun({ text: 'Date: ', bold: true, size: 20 }),
                    new TextRun({ text: paper.examDate, size: 20 }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F172A' },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  bidirectional: rtl,
                  spacing: { after: 80 },
                  children: [
                    new TextRun({ text: 'Time: ', bold: true, size: 20 }),
                    new TextRun({ text: paper.timeAllowed, size: 20 }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F172A' },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [new Paragraph({ children: [new TextRun({ text: '' })] })],
            }),
            new TableCell({
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F172A' },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: rtl,
                  spacing: { after: 80 },
                  children: [
                    new TextRun({ text: 'Total Marks: ', bold: true, size: 20 }),
                    new TextRun({ text: String(totalMarks), bold: true, size: 20 }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];

  let qIndex = 1;

  const pushSection = (heading: string, items: TestQuestion[]) => {
    if (items.length === 0) return;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        bidirectional: rtl,
        spacing: { before: 220, after: 120 },
        children: [
          new TextRun({
            text: `${heading} (${calculateTotalMarks(items)} Marks)`,
            bold: true,
            size: 24,
            color: '0369A1',
          }),
        ],
      })
    );

    items.forEach((item) => {
      children.push(
        new Paragraph({
          bidirectional: rtl,
          spacing: { before: 100, after: 60 },
          children: [
            new TextRun({ text: `${qIndex}. ${item.question}  `, bold: true, size: 21 }),
            new TextRun({ text: `[${item.marks} marks]`, color: '64748B', size: 19 }),
          ],
        })
      );

      if (item.visualHint) {
        const padBottom =
          item.worksheetKind === 'count_draw' || item.worksheetKind === 'color_circle'
            ? 640
            : 220;
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    borders: {
                      top: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                      bottom: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                      left: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                      right: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        bidirectional: rtl,
                        spacing: { before: 140, after: padBottom },
                        children: [
                          new TextRun({
                            text: item.visualHint,
                            italics: true,
                            color: '475569',
                            size: 19,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      }

      if (item.type === 'mcq' && item.options && item.options.length > 0) {
        const optRows: TableRow[] = [];
        for (let i = 0; i < item.options.length; i += 2) {
          const left = `${OPTION_LETTERS[i]}) ${item.options[i]}`;
          const right = item.options[i + 1]
            ? `${OPTION_LETTERS[i + 1]}) ${item.options[i + 1]}`
            : '';
          optRows.push(
            new TableRow({
              children: [left, right].map(
                (label) =>
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    },
                    children: [
                      new Paragraph({
                        bidirectional: rtl,
                        spacing: { after: 40 },
                        children: [new TextRun({ text: label, size: 20, color: '334155' })],
                      }),
                    ],
                  })
              ),
            })
          );
        }
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: optRows,
          })
        );
      } else {
        const blanks = item.type === 'long' ? 4 : 2;
        for (let b = 0; b < blanks; b++) {
          children.push(
            new Paragraph({
              spacing: { before: 140, after: 40 },
              border: {
                bottom: { style: BorderStyle.SINGLE, size: 2, color: 'CBD5E1', space: 1 },
              },
              children: [new TextRun({ text: ' ' })],
            })
          );
        }
      }

      qIndex++;
    });
  };

  pushSection('Section A — Multiple Choice Questions', mcqs);
  pushSection('Section B — Short Answer Questions', shorts);
  pushSection('Section C — Long Answer Questions', longs);

  if (paper.includeAnswerKey) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        bidirectional: rtl,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: `Answer Key — ${paper.subjectName} (${paper.className})`,
            bold: true,
            size: 28,
            color: '0369A1',
          }),
        ],
      })
    );

    paper.questions.forEach((item, idx) => {
      children.push(
        new Paragraph({
          bidirectional: rtl,
          spacing: { after: 90 },
          children: [
            new TextRun({
              text: `Q${idx + 1} (${item.type.toUpperCase()} · ${item.marks} marks): `,
              bold: true,
              size: 20,
            }),
            new TextRun({ text: item.answer || '—', size: 20, color: '1E293B' }),
          ],
        })
      );
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function exportToXlsx(paper: GeneratedTestPaper): Promise<Blob> {
  const wb = XLSX.utils.book_new();
  const totalMarks = calculateTotalMarks(paper.questions);
  const { mcqs, shorts, longs } = splitSections(paper.questions);

  const infoSheet = XLSX.utils.json_to_sheet([
    { Field: 'Institute Name', Value: paper.schoolName },
    { Field: 'Class', Value: paper.className },
    { Field: 'Subject', Value: paper.subjectName },
    { Field: 'Date', Value: paper.examDate },
    { Field: 'Time', Value: paper.timeAllowed },
    { Field: 'Total Marks', Value: totalMarks },
    { Field: 'Language', Value: paper.language },
  ]);
  XLSX.utils.book_append_sheet(wb, infoSheet, 'Paper_Info');

  const mcqRows = mcqs.map((q, idx) => ({
    No: idx + 1,
    Question: q.question,
    'Option A': q.options?.[0] ?? '',
    'Option B': q.options?.[1] ?? '',
    'Option C': q.options?.[2] ?? '',
    'Option D': q.options?.[3] ?? '',
    Marks: q.marks,
    Topic: q.topic,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(mcqRows.length ? mcqRows : [{ Note: 'No MCQs in this test' }]),
    'MCQs'
  );

  const shortRows = shorts.map((q, idx) => ({
    No: idx + 1,
    Question: q.question,
    Marks: q.marks,
    Topic: q.topic,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      shortRows.length ? shortRows : [{ Note: 'No Short Questions in this test' }]
    ),
    'Short_Questions'
  );

  const longRows = longs.map((q, idx) => ({
    No: idx + 1,
    Question: q.question,
    Marks: q.marks,
    Topic: q.topic,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      longRows.length ? longRows : [{ Note: 'No Long Questions in this test' }]
    ),
    'Long_Questions'
  );

  if (paper.includeAnswerKey) {
    const answerRows = paper.questions.map((q, idx) => ({
      'Question No': idx + 1,
      Type: q.type.toUpperCase(),
      Marks: q.marks,
      Topic: q.topic,
      'Answer / Rubric': q.answer,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(answerRows), 'Answer_Key');
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function generateExportBlob(
  paper: GeneratedTestPaper,
  format: ExportFormat
): Promise<Blob> {
  switch (format) {
    case 'pdf':
      return exportToPdf(paper);
    case 'docx':
      return exportToDocx(paper);
    case 'xlsx':
      return exportToXlsx(paper);
  }
}
