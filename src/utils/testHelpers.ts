import type {
  AnalysisResult,
  DifficultyLevel,
  ExportFormat,
  GeneratedTestPaper,
  SavedDriveFile,
  TestConfig,
  TestLanguage,
  TestQuestion,
  WorksheetKind,
} from '../types';

export interface ClassLevelGroup {
  label: string;
  options: string[];
}

export const CLASS_LEVEL_GROUPS: ClassLevelGroup[] = [
  {
    label: 'Pre-School (Activity & Figure Worksheets)',
    options: ['Playgroup', 'Nursery', 'Prep / KG'],
  },
  {
    label: 'Primary School',
    options: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  },
  {
    label: 'Middle & Secondary',
    options: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'],
  },
  {
    label: 'Higher Secondary / College',
    options: ['Class 11 (1st Year)', 'Class 12 (2nd Year)'],
  },
  {
    label: 'University / Undergraduate',
    options: [
      'BS (1st–2nd Semester)',
      'BS (3rd–4th Semester)',
      'BS (5th–8th Semester)',
      'BS / Undergraduate',
    ],
  },
];

export interface ClassProfile {
  tier: 'pre_school' | 'early_primary' | 'primary' | 'middle' | 'secondary' | 'college' | 'university';
  label: string;
  guidance: string;
  defaultDifficulty: DifficultyLevel;
  isEarlyChildhood: boolean;
}

export function getClassProfile(rawClassName: string): ClassProfile {
  const c = (rawClassName || '').trim().toLowerCase();

  if (
    c.includes('playgroup') ||
    c.includes('play group') ||
    c.includes('nursery') ||
    c.includes('prep') ||
    c.includes('kg') ||
    c.includes('kindergarten') ||
    c.includes('pre-school') ||
    c.includes('preschool') ||
    c.includes('montessori')
  ) {
    return {
      tier: 'pre_school',
      label: 'Pre-School Worksheet Mode',
      guidance:
        'Creates very simple, playful tracing, counting, matching, missing-letter, and figure/drawing box activities tailored to your uploaded pages.',
      defaultDifficulty: 'Easy',
      isEarlyChildhood: true,
    };
  }

  if (/\b(class|grade)?\s*(1|2)\b/.test(c) && !/\b(10|11|12)\b/.test(c)) {
    return {
      tier: 'early_primary',
      label: 'Easiest Early-Primary Mode',
      guidance:
        'Uses ultra-simple vocabulary, short direct sentences, easy recall, and picture/fill-in-the-blank style prompts suitable for ages 6–8.',
      defaultDifficulty: 'Easy',
      isEarlyChildhood: true,
    };
  }

  if (/\b(class|grade)?\s*(3|4|5)\b/.test(c)) {
    return {
      tier: 'primary',
      label: 'Primary Foundations Mode',
      guidance:
        'Builds clear, encouraging questions with simple grammar, foundational concepts, and straightforward examples.',
      defaultDifficulty: 'Easy',
      isEarlyChildhood: false,
    };
  }

  if (/\b(class|grade)?\s*(6|7|8)\b/.test(c)) {
    return {
      tier: 'middle',
      label: 'Middle School Mode',
      guidance:
        'Balances factual recall with clear conceptual understanding, short reasoning prompts, and age-appropriate problem solving.',
      defaultDifficulty: 'Medium',
      isEarlyChildhood: false,
    };
  }

  if (/\b(class|grade)?\s*(9|10)\b/.test(c) || c.includes('matric') || c.includes('o-level')) {
    return {
      tier: 'secondary',
      label: 'Matric / Board Exam Mode',
      guidance:
        'Uses board-standard phrasing, conceptual MCQs, structured definitions, derivations, numericals, and analytical long questions.',
      defaultDifficulty: 'Mixed',
      isEarlyChildhood: false,
    };
  }

  if (
    /\b(class|grade)?\s*(11|12)\b/.test(c) ||
    c.includes('1st year') ||
    c.includes('2nd year') ||
    c.includes('inter') ||
    c.includes('fsc') ||
    c.includes('a-level')
  ) {
    return {
      tier: 'college',
      label: 'Intermediate / College Mode',
      guidance:
        'Focuses on deeper analytical reasoning, multi-step numericals, proofs, and formal academic terminology.',
      defaultDifficulty: 'Mixed',
      isEarlyChildhood: false,
    };
  }

  if (
    c.includes('bs') ||
    c.includes('b.s') ||
    c.includes('bsc') ||
    c.includes('bachelor') ||
    c.includes('undergrad') ||
    c.includes('semester') ||
    c.includes('university') ||
    c.includes('ms') ||
    c.includes('m.sc')
  ) {
    return {
      tier: 'university',
      label: 'BS / University Mode',
      guidance:
        'Sets rigorous undergraduate-level questions emphasizing technical accuracy, applied problem solving, code/proofs, and critical analysis.',
      defaultDifficulty: 'Mixed',
      isEarlyChildhood: false,
    };
  }

  return {
    tier: 'secondary',
    label: 'Adaptive Exam Mode',
    guidance:
      'Calibrates vocabulary, rigor, and question structure automatically to the selected class level.',
    defaultDifficulty: 'Mixed',
    isEarlyChildhood: false,
  };
}

const VALID_WORKSHEET_KINDS: WorksheetKind[] = [
  'standard',
  'trace',
  'fill_blank',
  'match',
  'count_draw',
  'color_circle',
];

export const DRIVE_FOLDER_NAME = 'AI_Test_Generator_Tests';
export const MAX_SINGLE_FILE_BYTES = 12 * 1024 * 1024; // 12 MB
export const MAX_TOTAL_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_FILES_PER_ANALYSIS = 6;

const ALLOWED_IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];
const ALLOWED_TEXT_EXTS = ['.txt', '.md'];

export function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot).toLowerCase() : '';
}

export function detectFileKind(
  filename: string,
  mimeType: string
): 'image' | 'pdf' | 'text' | null {
  const ext = getFileExtension(filename);
  const mime = (mimeType || '').toLowerCase();

  if (mime === 'application/pdf' || ext === '.pdf') {
    return 'pdf';
  }
  if (mime.startsWith('image/') || ALLOWED_IMAGE_EXTS.includes(ext)) {
    return 'image';
  }
  if (
    mime === 'text/plain' ||
    mime === 'text/markdown' ||
    ALLOWED_TEXT_EXTS.includes(ext)
  ) {
    return 'text';
  }
  return null;
}

export function formatFileSize(bytes: number | string | undefined): string {
  const num = typeof bytes === 'string' ? Number(bytes) : bytes ?? 0;
  if (!Number.isFinite(num) || num <= 0) return '0 KB';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadFile(
  file: { name: string; size: number; type: string },
  existingTotalBytes = 0
): { ok: true; kind: 'image' | 'pdf' | 'text' } | { ok: false; error: string } {
  const kind = detectFileKind(file.name, file.type);
  if (!kind) {
    return {
      ok: false,
      error: `"${file.name}" is not supported. Upload PDF, PNG, JPG, WebP, TXT, or MD files.`,
    };
  }
  if (file.size > MAX_SINGLE_FILE_BYTES) {
    return {
      ok: false,
      error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${formatFileSize(MAX_SINGLE_FILE_BYTES)} per-file limit. Try a smaller or compressed PDF.`,
    };
  }
  if (existingTotalBytes + file.size > MAX_TOTAL_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `Total upload size would exceed ${formatFileSize(MAX_TOTAL_UPLOAD_BYTES)}. Remove a file before adding "${file.name}".`,
    };
  }
  return { ok: true, kind };
}

export function sanitizeFileSegment(input: string, fallback: string): string {
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

export function buildStructuredFilename(params: {
  className: string;
  subjectName: string;
  schoolName: string;
  dateStr?: string;
  format: ExportFormat;
}): string {
  const classSeg = sanitizeFileSegment(params.className, 'General');
  const subjectSeg = sanitizeFileSegment(params.subjectName, 'Test');
  const schoolSeg = sanitizeFileSegment(params.schoolName, 'School');
  const rawDate = (params.dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);

  return `${classSeg}_${subjectSeg}_${schoolSeg}_${safeDate}.${params.format}`;
}

export function parseTestFilenameMeta(filename: string): SavedDriveFile['meta'] {
  const extMatch = filename.match(/\.(pdf|docx|xlsx)$/i);
  const extension = extMatch ? extMatch[1].toLowerCase() : 'file';
  const base = extMatch ? filename.slice(0, -extMatch[0].length) : filename;
  const parts = base.split('_').filter(Boolean);

  if (parts.length >= 4) {
    const maybeDate = parts[parts.length - 1];
    const isDate = /^\d{4}-\d{2}-\d{2}$/.test(maybeDate);
    return {
      className: parts[0],
      subjectName: parts[1],
      schoolName: parts.slice(2, isDate ? -1 : undefined).join(' ') || 'School',
      dateStr: isDate ? maybeDate : '',
      extension,
    };
  }

  return {
    className: parts[0] || 'Unspecified',
    subjectName: parts[1] || 'General',
    schoolName: parts[2] || 'Saved Test',
    dateStr: '',
    extension,
  };
}

export function isRtlLanguage(language: TestLanguage | string): boolean {
  const normalized = (language || '').trim().toLowerCase();
  return normalized === 'urdu' || normalized.startsWith('urdu ');
}

export function normalizeLanguageGuess(raw: string | undefined): TestLanguage {
  const val = (raw || '').toLowerCase();
  if (val.includes('bilingual') || val.includes('roman')) {
    return 'Bilingual / Roman Urdu';
  }
  if (val.includes('urdu')) {
    return 'Urdu';
  }
  return 'English';
}

export function calculateTotalMarks(questions: TestQuestion[]): number {
  return questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
}

export function calculateConfiguredTotalMarks(config: {
  mcqCount: number;
  mcqMarks: number;
  shortCount: number;
  shortMarks: number;
  longCount: number;
  longMarks: number;
}): number {
  return (
    Math.max(0, Number(config.mcqCount) || 0) * Math.max(1, Number(config.mcqMarks) || 1) +
    Math.max(0, Number(config.shortCount) || 0) * Math.max(1, Number(config.shortMarks) || 1) +
    Math.max(0, Number(config.longCount) || 0) * Math.max(1, Number(config.longMarks) || 1)
  );
}

export function suggestTimeAllowed(params: {
  mcqCount: number;
  shortCount: number;
  longCount: number;
}): string {
  const mins = params.mcqCount * 1.5 + params.shortCount * 4 + params.longCount * 12;
  if (mins <= 30) return '30 Minutes';
  if (mins <= 45) return '45 Minutes';
  if (mins <= 60) return '1 Hour';
  if (mins <= 90) return '1 Hour 30 Minutes';
  if (mins <= 120) return '2 Hours';
  if (mins <= 150) return '2 Hours 30 Minutes';
  return '3 Hours';
}

export function validateTestConfig(config: TestConfig): string | null {
  if (!config.schoolName.trim()) {
    return 'Please enter a School or Academy name.';
  }
  if (!config.subjectName.trim()) {
    return 'Please enter a Subject name.';
  }
  if (!config.className.trim()) {
    return 'Please select or enter a Class / Grade.';
  }
  const totalQuestions =
    Math.max(0, Number(config.mcqCount) || 0) +
    Math.max(0, Number(config.shortCount) || 0) +
    Math.max(0, Number(config.longCount) || 0);
  if (totalQuestions <= 0) {
    return 'Add at least 1 MCQ, Short Question, or Long Question to generate a test.';
  }
  if (totalQuestions > 60) {
    return 'Keep total questions at 60 or fewer for a clean printable exam paper.';
  }
  return null;
}

export function extractJsonObjectString(rawText: string): string {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return '{}';

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseAnalysisJson(rawText: string): AnalysisResult {
  try {
    const jsonStr = extractJsonObjectString(rawText);
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    const rawTopics = Array.isArray(parsed.chaptersOrTopics)
      ? parsed.chaptersOrTopics
      : [];
    const topics = rawTopics
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 20);

    return {
      detectedSubject: String(parsed.detectedSubject || '').trim() || 'General Studies',
      detectedClass: String(parsed.detectedClass || '').trim() || 'Class 9',
      chaptersOrTopics: topics.length > 0 ? topics : ['Core Concepts'],
      summary:
        String(parsed.summary || '').trim() ||
        'Analyzed the uploaded study material and extracted testable concepts.',
      languageGuess: normalizeLanguageGuess(String(parsed.languageGuess || 'English')),
      confidenceNotes:
        String(parsed.confidenceNotes || '').trim() ||
        'Review the detected subject, class, and topic list before generating questions.',
    };
  } catch {
    const excerpt = (rawText || '').replace(/\s+/g, ' ').trim().slice(0, 280);
    return {
      detectedSubject: 'General Studies',
      detectedClass: 'Class 9',
      chaptersOrTopics: ['Uploaded Material Overview'],
      summary: excerpt || 'Could not parse structured metadata automatically. Add topics below before continuing.',
      languageGuess: 'English',
      confidenceNotes: 'Structured JSON parsing fell back to plain summary. Please double-check the fields on the next step.',
    };
  }
}

export function parseGeneratedTestJson(
  rawText: string,
  config: TestConfig
): GeneratedTestPaper {
  const jsonStr = extractJsonObjectString(rawText);
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];

  const questions: TestQuestion[] = rawQuestions
    .map((item, idx) => {
      const q = item as Record<string, unknown>;
      const rawType = String(q.type || 'short').toLowerCase();
      const type: TestQuestion['type'] =
        rawType === 'mcq' || rawType === 'short' || rawType === 'long'
          ? rawType
          : 'short';
      const configuredMarks =
        type === 'mcq'
          ? Math.max(1, Number(config.mcqMarks) || 1)
          : type === 'short'
            ? Math.max(1, Number(config.shortMarks) || 3)
            : Math.max(1, Number(config.longMarks) || 8);
      const options =
        type === 'mcq' && Array.isArray(q.options)
          ? q.options.map((opt) => String(opt).trim()).filter(Boolean).slice(0, 4)
          : undefined;

      const rawKind = String(q.worksheetKind || 'standard').toLowerCase() as WorksheetKind;
      const worksheetKind: WorksheetKind = VALID_WORKSHEET_KINDS.includes(rawKind)
        ? rawKind
        : 'standard';
      const visualHint = String(q.visualHint || '').trim();

      return {
        id: String(q.id || `${type}-${idx + 1}`),
        type,
        question: String(q.question || '').trim(),
        options: options && options.length >= 2 ? options : type === 'mcq' ? ['Option A', 'Option B', 'Option C', 'Option D'] : undefined,
        marks: configuredMarks,
        answer: String(q.answer || '').trim(),
        topic: String(q.topic || config.subjectName).trim(),
        worksheetKind: worksheetKind !== 'standard' ? worksheetKind : undefined,
        visualHint: visualHint || undefined,
      };
    })
    .filter((q) => q.question.length > 0);

  if (questions.length === 0) {
    throw new Error('The AI response did not include any usable questions. Please try again.');
  }

  return {
    schoolName: config.schoolName.trim(),
    subjectName: config.subjectName.trim(),
    className: config.className.trim(),
    language: config.language,
    difficulty: config.difficulty,
    examDate: config.examDate || new Date().toISOString().slice(0, 10),
    timeAllowed:
      config.timeAllowed.trim() ||
      suggestTimeAllowed({
        mcqCount: config.mcqCount,
        shortCount: config.shortCount,
        longCount: config.longCount,
      }),
    includeAnswerKey: config.includeAnswerKey,
    questionLengths: {
      mcq: config.mcqLength,
      short: config.shortLength,
      long: config.longLength,
    },
    questions,
  };
}

export function filterSavedTests(
  files: SavedDriveFile[],
  filters: { query: string; classFilter: string; subjectFilter: string }
): SavedDriveFile[] {
  const q = filters.query.trim().toLowerCase();
  const c = filters.classFilter.trim().toLowerCase();
  const s = filters.subjectFilter.trim().toLowerCase();

  return files.filter((file) => {
    const matchesClass =
      !c || c === 'all' || file.meta.className.toLowerCase() === c;
    const matchesSubject =
      !s || s === 'all' || file.meta.subjectName.toLowerCase() === s;
    const matchesQuery =
      !q ||
      file.name.toLowerCase().includes(q) ||
      file.meta.schoolName.toLowerCase().includes(q) ||
      file.meta.subjectName.toLowerCase().includes(q) ||
      file.meta.className.toLowerCase().includes(q);
    return matchesClass && matchesSubject && matchesQuery;
  });
}

export function getExportMimeType(format: ExportFormat): string {
  switch (format) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
}

/**
 * Extracts explicit page numbers or ranges requested in English or Roman Urdu prompts.
 * Examples:
 * - "read pages 5 to 12" -> "5-12"
 * - "page 10 se 15 tak" -> "10-15"
 * - "p. 3-7" -> "3-7"
 * - "pages 2, 4, 6" -> "2, 4, 6"
 * - "only page 8" -> "8"
 */
export function extractRequestedPageRange(prompt: string): string | null {
  const text = (prompt || '').trim();
  if (!text) return null;

  const rangeMatch = text.match(
    /\b(?:pages?|pgs?|pp\.?|p\.?)\s*(\d{1,4})\s*(?:-|–|—|to|se|till|through)\s*(\d{1,4})(?:\s*tak)?\b/i
  );
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (start > 0 && end > 0) {
      const low = Math.min(start, end);
      const high = Math.max(start, end);
      return low === high ? `${low}` : `${low}-${high}`;
    }
  }

  const urduAltMatch = text.match(
    /\b(\d{1,4})\s*(?:-|–|to|se)\s*(\d{1,4})\s*(?:pages?|pgs?|safh[ae]h?)(?:\s*tak)?\b/i
  );
  if (urduAltMatch) {
    const start = Number(urduAltMatch[1]);
    const end = Number(urduAltMatch[2]);
    if (start > 0 && end > 0) {
      const low = Math.min(start, end);
      const high = Math.max(start, end);
      return low === high ? `${low}` : `${low}-${high}`;
    }
  }

  const listMatch = text.match(
    /\b(?:pages?|pgs?|pp\.?)\s*(\d{1,4}(?:\s*,\s*\d{1,4})+(?:\s*(?:and|or|aur)\s*\d{1,4})?)\b/i
  );
  if (listMatch) {
    const nums = listMatch[1].match(/\d{1,4}/g);
    if (nums && nums.length > 0) {
      return Array.from(new Set(nums.map((n) => Number(n)).filter((n) => n > 0)))
        .sort((a, b) => a - b)
        .join(', ');
    }
  }

  const singleMatch = text.match(/\b(?:pages?|pg\.?|p\.?)\s*(?:no\.?|number|#)?\s*(\d{1,4})\b/i);
  if (singleMatch) {
    const n = Number(singleMatch[1]);
    if (n > 0) return `${n}`;
  }

  return null;
}

export interface DashboardMetrics {
  totalTests: number;
  byFormat: { pdf: number; docx: number; xlsx: number };
  uniqueSubjects: number;
  topClasses: Array<{ label: string; count: number }>;
  recentTests: SavedDriveFile[];
}

export function computeDashboardMetrics(files: SavedDriveFile[]): DashboardMetrics {
  const byFormat = { pdf: 0, docx: 0, xlsx: 0 };
  const classCounts = new Map<string, number>();
  const subjects = new Set<string>();

  for (const file of files) {
    const ext = file.meta.extension.toLowerCase();
    if (ext === 'pdf') byFormat.pdf += 1;
    else if (ext === 'docx') byFormat.docx += 1;
    else if (ext === 'xlsx') byFormat.xlsx += 1;

    const cls = file.meta.className?.trim() || 'General';
    classCounts.set(cls, (classCounts.get(cls) || 0) + 1);

    const subj = file.meta.subjectName?.trim();
    if (subj && subj.toLowerCase() !== 'general') {
      subjects.add(subj.toLowerCase());
    }
  }

  const topClasses = Array.from(classCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const recentTests = [...files]
    .sort((a, b) => {
      const ta = Date.parse(a.modifiedTime || a.createdTime || '') || 0;
      const tb = Date.parse(b.modifiedTime || b.createdTime || '') || 0;
      return tb - ta;
    })
    .slice(0, 5);

  return {
    totalTests: files.length,
    byFormat,
    uniqueSubjects: subjects.size,
    topClasses,
    recentTests,
  };
}

