import type {
  AiProviderId,
  AiProviderStatus,
  AiProviderTestResult,
  AnalysisResult,
  GeneratedTestPaper,
  TestConfig,
  TestQuestion,
  UploadedSourceFile,
} from '../types';
import { loadProviderOrder } from './aiProviders';
import {
  extractRequestedPageRange,
  parseAnalysisJson,
  parseGeneratedTestJson,
} from './testHelpers';

export async function fetchProviderStatus(): Promise<AiProviderStatus[]> {
  const res = await fetch('/api/providers/status');
  if (!res.ok) {
    throw new Error('Could not check AI provider status.');
  }
  const data = (await res.json()) as { providers: AiProviderStatus[] };
  return Array.isArray(data.providers) ? data.providers : [];
}

export async function testServerProvider(
  providerId?: AiProviderId
): Promise<AiProviderTestResult[]> {
  const res = await fetch('/api/providers/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(providerId ? { providerId } : {}),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }
  const data = (await res.json()) as { results: AiProviderTestResult[] };
  return Array.isArray(data.results) ? data.results : [];
}

function serializeFiles(files: UploadedSourceFile[]) {
  return files.map((file) => ({
    name: file.name,
    mimeType: file.mimeType,
    kind: file.kind,
    dataBase64: file.kind === 'text' ? undefined : file.dataBase64,
    textContent: file.kind === 'text' ? file.textContent : undefined,
  }));
}

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignore JSON parse failure on error body
  }
  if (res.status === 429) {
    return 'Rate limit reached. Please wait a moment and try again.';
  }
  return `Request failed (${res.status}). Please try again.`;
}

export async function analyzeStudyMaterial(params: {
  files: UploadedSourceFile[];
  prompt: string;
}): Promise<AnalysisResult> {
  const pageRange = extractRequestedPageRange(params.prompt);
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      pageRange: pageRange || undefined,
      files: serializeFiles(params.files),
      providerOrder: loadProviderOrder(),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { rawText: string };
  const parsed = parseAnalysisJson(data.rawText);
  return pageRange ? { ...parsed, pageRange } : parsed;
}

export async function generateExamPaper(params: {
  config: TestConfig;
  analysis: AnalysisResult;
  files: UploadedSourceFile[];
}): Promise<GeneratedTestPaper> {
  const res = await fetch('/api/generate-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config: params.config,
      analysis: params.analysis,
      files: serializeFiles(params.files),
      providerOrder: loadProviderOrder(),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { rawText: string };
  return parseGeneratedTestJson(data.rawText, params.config);
}

export async function regenerateSingleQuestion(params: {
  paper: GeneratedTestPaper;
  target: TestQuestion;
}): Promise<Partial<TestQuestion>> {
  const existingQuestions = params.paper.questions
    .filter((q) => q.id !== params.target.id)
    .map((q) => q.question);

  const res = await fetch('/api/regenerate-question', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: params.target.type,
      subjectName: params.paper.subjectName,
      className: params.paper.className,
      language: params.paper.language,
      difficulty: params.paper.difficulty,
      statementLength: params.paper.questionLengths?.[params.target.type] || 'Short',
      marks: params.target.marks,
      topic: params.target.topic,
      currentQuestion: params.target.question,
      existingQuestions,
      providerOrder: loadProviderOrder(),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { question: Record<string, unknown> };
  const q = data.question || {};
  const options =
    params.target.type === 'mcq' && Array.isArray(q.options)
      ? q.options.map((opt) => String(opt).trim()).filter(Boolean).slice(0, 4)
      : params.target.options;

  return {
    question: String(q.question || params.target.question).trim(),
    options,
    marks: Math.max(1, Number(q.marks) || params.target.marks),
    answer: String(q.answer || params.target.answer).trim(),
    topic: String(q.topic || params.target.topic).trim(),
    worksheetKind:
      typeof q.worksheetKind === 'string' && q.worksheetKind !== 'standard'
        ? (q.worksheetKind as TestQuestion['worksheetKind'])
        : undefined,
    visualHint:
      typeof q.visualHint === 'string' && q.visualHint.trim()
        ? q.visualHint.trim()
        : undefined,
  };
}

const VALID_WORKSHEET_KINDS = new Set([
  'trace',
  'fill_blank',
  'match',
  'count_draw',
  'color_circle',
]);

export async function editExamPaperWithAi(params: {
  paper: GeneratedTestPaper;
  instruction: string;
}): Promise<{ paper: GeneratedTestPaper; changeSummary: string }> {
  const res = await fetch('/api/edit-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paper: params.paper,
      instruction: params.instruction,
      providerOrder: loadProviderOrder(),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { rawText: string };
  const parsed = JSON.parse(data.rawText) as {
    changeSummary?: string;
    questions?: Array<Record<string, unknown>>;
  };
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('The AI edit did not return any questions. Please try a clearer instruction.');
  }

  const updatedQuestions: TestQuestion[] = rawQuestions
    .map((q, idx) => {
      const rawType = String(q.type || 'short').toLowerCase();
      const type: TestQuestion['type'] =
        rawType === 'mcq' || rawType === 'short' || rawType === 'long'
          ? rawType
          : 'short';
      const options =
        type === 'mcq' && Array.isArray(q.options)
          ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
          : undefined;
      const rawKind = String(q.worksheetKind || 'standard').toLowerCase();
      const worksheetKind = VALID_WORKSHEET_KINDS.has(rawKind)
        ? (rawKind as TestQuestion['worksheetKind'])
        : undefined;
      const visualHint = String(q.visualHint || '').trim() || undefined;

      return {
        id: String(q.id || `${type}-${idx + 1}`),
        type,
        question: String(q.question || '').trim(),
        options:
          options && options.length >= 2
            ? options
            : type === 'mcq'
              ? ['Option A', 'Option B', 'Option C', 'Option D']
              : undefined,
        marks: Math.max(1, Number(q.marks) || (type === 'mcq' ? 1 : type === 'short' ? 3 : 8)),
        answer: String(q.answer || '').trim(),
        topic: String(q.topic || params.paper.subjectName).trim(),
        worksheetKind,
        visualHint,
      };
    })
    .filter((q) => q.question.length > 0);

  if (updatedQuestions.length === 0) {
    throw new Error('The AI edit did not produce valid questions. Please retry.');
  }

  return {
    paper: {
      ...params.paper,
      questions: updatedQuestions,
    },
    changeSummary:
      String(parsed.changeSummary || '').trim() ||
      'Updated the exam paper based on your instructions.',
  };
}
