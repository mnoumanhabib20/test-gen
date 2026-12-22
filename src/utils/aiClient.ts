import type {
  AnalysisResult,
  GeneratedTestPaper,
  TestConfig,
  TestQuestion,
  UploadedSourceFile,
} from '../types';
import { parseAnalysisJson, parseGeneratedTestJson } from './testHelpers';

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
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      files: serializeFiles(params.files),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { rawText: string };
  return parseAnalysisJson(data.rawText);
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
