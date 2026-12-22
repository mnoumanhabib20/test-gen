import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';
const MAX_UPLOAD_FILES = 6;
const MAX_BASE64_LENGTH = 18 * 1024 * 1024; // ~13.5 MB binary

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI analysis and question generation.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access was denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'AI rate limit or quota reached. Please wait a moment and try again, or check your billing tier in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: `The requested AI model (${MODEL_NAME}) was not found.`,
    };
  }
  if (lower.includes('gemini_api_key is not configured')) {
    return {
      status: 503,
      message: rawMessage,
    };
  }
  return {
    status: 500,
    message: rawMessage || 'Unexpected error communicating with Gemini AI.',
  };
}

interface IncomingFilePayload {
  name?: string;
  mimeType?: string;
  kind?: string;
  dataBase64?: string;
  textContent?: string;
}

function buildMultimodalBlocks(files: IncomingFilePayload[]): Array<Record<string, string>> {
  const blocks: Array<Record<string, string>> = [];

  for (const file of files.slice(0, MAX_UPLOAD_FILES)) {
    const safeName = String(file.name || 'attachment').slice(0, 120);
    const kind = String(file.kind || '');
    const mime = String(file.mimeType || '').toLowerCase();

    if (kind === 'text' && typeof file.textContent === 'string' && file.textContent.trim()) {
      const clipped = file.textContent.slice(0, 40000);
      blocks.push({
        type: 'text',
        text: `--- Document: ${safeName} ---\n${clipped}\n--- End Document ---`,
      });
      continue;
    }

    const base64 = typeof file.dataBase64 === 'string' ? file.dataBase64.trim() : '';
    if (!base64 || base64.length > MAX_BASE64_LENGTH) {
      continue;
    }

    if (kind === 'pdf' || mime === 'application/pdf') {
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: base64,
      });
    } else if (kind === 'image' || ALLOWED_IMAGE_MIMES.has(mime)) {
      const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime || 'image/png';
      blocks.push({
        type: 'image',
        mime_type: ALLOWED_IMAGE_MIMES.has(normalizedMime) ? normalizedMime : 'image/png',
        data: base64,
      });
    }
  }

  return blocks;
}

function getGradeCalibrationPrompt(rawClassName: string): {
  isEarlyChildhood: boolean;
  directive: string;
} {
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
      isEarlyChildhood: true,
      directive: [
        `GRADE CALIBRATION (${rawClassName} — PRE-SCHOOL / AGES 3–6):`,
        '- Make this an ultra-simple, playful, kid-friendly activity/worksheet exam — NEVER write dense academic questions or difficult vocabulary.',
        '- If the uploaded book pages show figures, pictures, objects, dotted letters/numbers, shapes, animals, fruits, or fill-in/tracing boxes, build worksheet tasks directly inspired by those figures.',
        '- Use age-appropriate activity styles such as: trace the letter/number ("A  . . .  A  . . ."), fill in the missing letter/number ("1, __, 3, __, 5" or "C __ T"), count and write in the box, match Column A with Column B, circle the correct word/shape, or draw and color inside the box.',
        '- Do NOT include Unicode emojis in text (PDF fonts cannot render emojis). Instead, describe any picture/figure clearly in "visualHint" (e.g., "Draw 3 simple apples here to count", "Dotted letter B tracing box", "Draw a big circle and a small circle to color") and set "worksheetKind" to one of: "trace", "fill_blank", "match", "count_draw", "color_circle".',
        '- Keep every prompt extremely short (4–12 words), warm, and easy for a young child to follow.',
      ].join('\n'),
    };
  }

  if (/\b(class|grade)?\s*(1|2)\b/.test(c) && !/\b(10|11|12)\b/.test(c)) {
    return {
      isEarlyChildhood: true,
      directive: [
        `GRADE CALIBRATION (${rawClassName} — EASIEST EARLY-PRIMARY LEVEL, AGES 6–8):`,
        '- Make this the EASIEST, gentlest school paper appropriate for very young readers.',
        '- Use very simple everyday words, short 1-line prompts, and 1–3 word answers.',
        '- If the uploaded pages contain figures, counting exercises, fill-in-the-blanks, or matching tables, mirror those playful visual/fill-in formats using "worksheetKind" and clean emoji-free "visualHint" text.',
        '- Avoid complex grammar, tricky distractors, or multi-step reasoning.',
      ].join('\n'),
    };
  }

  if (/\b(class|grade)?\s*(3|4|5)\b/.test(c)) {
    return {
      isEarlyChildhood: false,
      directive: `GRADE CALIBRATION (${rawClassName} — PRIMARY SCHOOL): Use clear, friendly, straightforward language focusing on foundational recall, simple definitions, and basic examples.`,
    };
  }

  if (/\b(class|grade)?\s*(6|7|8)\b/.test(c)) {
    return {
      isEarlyChildhood: false,
      directive: `GRADE CALIBRATION (${rawClassName} — MIDDLE SCHOOL): Balance direct recall with conceptual understanding, clear explanations, and moderate age-appropriate reasoning.`,
    };
  }

  if (/\b(class|grade)?\s*(9|10)\b/.test(c) || c.includes('matric') || c.includes('o-level')) {
    return {
      isEarlyChildhood: false,
      directive: `GRADE CALIBRATION (${rawClassName} — MATRIC / BOARD LEVEL): Set formal board-standard questions with accurate terminology, conceptual MCQs, structured definitions, derivations/numericals, and well-scoped long questions.`,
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
      isEarlyChildhood: false,
      directive: `GRADE CALIBRATION (${rawClassName} — INTERMEDIATE / COLLEGE): Require strong analytical thinking, multi-step problem solving, proofs, and formal academic phrasing.`,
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
      isEarlyChildhood: false,
      directive: `GRADE CALIBRATION (${rawClassName} — UNIVERSITY / BS LEVEL): Set rigorous undergraduate-level questions demanding technical precision, applied problem solving, code/derivations/proofs where relevant, and critical evaluation.`,
    };
  }

  return {
    isEarlyChildhood: false,
    directive: `GRADE CALIBRATION (${rawClassName}): Match vocabulary, conceptual depth, and difficulty directly to this class level.`,
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '30mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, model: MODEL_NAME });
});

// 1. Multimodal syllabus upload & analysis
app.post('/api/analyze', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    const files: IncomingFilePayload[] = Array.isArray(body.files) ? body.files : [];

    if (files.length === 0 && !prompt) {
      res.status(400).json({ error: 'Upload at least one file or enter a study topic prompt.' });
      return;
    }

    const ai = getGeminiClient();
    const contentBlocks = buildMultimodalBlocks(files);

    const instructionText = [
      'Analyze the provided textbook images, kids workbook pages, PDFs, notes, and teacher instructions.',
      'Return strict JSON describing the curriculum content for building an exam or activity worksheet.',
      'If the pages are from a Playgroup, Nursery, Prep/KG, or early-primary picture/activity book containing figures, dotted tracing letters/numbers, shapes, coloring spaces, matching columns, or fill-in boxes, explicitly describe those visual figures and activity types in summary and chaptersOrTopics.',
      'For detectedClass, identify the closest level from Playgroup, Nursery, Prep / KG, Class 1 through Class 12, or BS / Undergraduate.',
      'Make chaptersOrTopics concise, specific, and testable (4 to 10 items where possible).',
      'For languageGuess, return one of: "English", "Urdu", or "Bilingual / Roman Urdu".',
      prompt ? `Teacher instructions: ${prompt}` : 'No extra instructions provided.',
    ].join('\n');

    contentBlocks.push({ type: 'text', text: instructionText });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: contentBlocks as never,
      system_instruction:
        'You are an experienced school curriculum analyst helping teachers prepare fair, well-structured exam papers. Always output accurate JSON matching the requested schema.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedSubject: { type: 'string' },
            detectedClass: { type: 'string' },
            chaptersOrTopics: {
              type: 'array',
              items: { type: 'string' },
            },
            summary: { type: 'string' },
            languageGuess: {
              type: 'string',
              enum: ['English', 'Urdu', 'Bilingual / Roman Urdu'],
            },
            confidenceNotes: { type: 'string' },
          },
          required: [
            'detectedSubject',
            'detectedClass',
            'chaptersOrTopics',
            'summary',
            'languageGuess',
            'confidenceNotes',
          ],
        },
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '';
    if (!outputText) {
      res.status(502).json({ error: 'AI returned an empty analysis. Please try again.' });
      return;
    }

    res.json({ rawText: outputText });
  } catch (error) {
    console.error('[api/analyze]', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Structured Exam Paper Generation
app.post('/api/generate-test', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const config = body.config ?? {};
    const analysis = body.analysis ?? {};
    const files: IncomingFilePayload[] = Array.isArray(body.files) ? body.files : [];

    const schoolName = String(config.schoolName || '').trim().slice(0, 120);
    const subjectName = String(config.subjectName || '').trim().slice(0, 100);
    const className = String(config.className || '').trim().slice(0, 60);
    const language = String(config.language || 'English').trim();
    const difficulty = String(config.difficulty || 'Mixed').trim();
    const mcqCount = Math.min(40, Math.max(0, Math.floor(Number(config.mcqCount) || 0)));
    const shortCount = Math.min(25, Math.max(0, Math.floor(Number(config.shortCount) || 0)));
    const longCount = Math.min(12, Math.max(0, Math.floor(Number(config.longCount) || 0)));
    const mcqMarks = Math.min(20, Math.max(1, Math.floor(Number(config.mcqMarks) || 1)));
    const shortMarks = Math.min(30, Math.max(1, Math.floor(Number(config.shortMarks) || 3)));
    const longMarks = Math.min(50, Math.max(1, Math.floor(Number(config.longMarks) || 8)));
    const mcqLength = String(config.mcqLength || 'Short');
    const shortLength = String(config.shortLength || 'Short');
    const longLength = String(config.longLength || 'Medium');
    const customInstructions = String(config.customInstructions || '').trim().slice(0, 2000);

    const describeLength = (kind: string, len: string) => {
      if (len === 'Short') {
        return kind === 'mcq'
          ? 'VERY concise single-line question (max ~14 words), brief crisp options.'
          : kind === 'short'
            ? 'Direct single-line question (max ~15 words), no multi-part sub-prompts.'
            : 'Compact 1–2 line prompt (max ~22 words), direct and focused.';
      }
      if (len === 'Detailed') {
        return kind === 'mcq'
          ? 'Scenario-based or slightly detailed question (2 lines) with clear options.'
          : kind === 'short'
            ? 'Clear 2-line question with brief context.'
            : 'Thorough multi-part prompt with clear scope and code/example requirements if relevant.';
      }
      return kind === 'mcq'
        ? 'Clear 1–2 line question (max ~22 words) with concise options.'
        : kind === 'short'
          ? 'Clear 1–2 line question (max ~24 words).'
          : 'Balanced 2-line prompt (max ~35 words), well-focused without fluff.';
    };

    if (!subjectName || !className || mcqCount + shortCount + longCount <= 0) {
      res.status(400).json({
        error: 'Provide subject, class, and at least one MCQ, Short, or Long question.',
      });
      return;
    }

    const topics = Array.isArray(analysis.chaptersOrTopics)
      ? analysis.chaptersOrTopics.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [];
    const summary = String(analysis.summary || '').trim().slice(0, 3000);

    const languageDirective =
      language === 'Urdu'
        ? 'Write the ENTIRE exam paper (title, instructions, questions, MCQ options, answers, and topics) in clear, natural, grammatically correct Urdu script (Nastaliq-friendly اردو). Keep numeric digits standard.'
        : language === 'Bilingual / Roman Urdu'
          ? 'Write questions clearly in English with concise Roman Urdu helper clarifications in parentheses where helpful.'
          : 'Write the entire exam paper in crisp, formal academic English.';

    const gradeCalibration = getGradeCalibrationPrompt(className);

    const promptLines = [
      `Create a complete school exam paper or printable activity worksheet with the exact question counts, marks, and statement lengths requested:`,
      `- School / Institute: ${schoolName || 'School Assessment'}`,
      `- Class / Grade: ${className}`,
      `- Subject: ${subjectName}`,
      `- Difficulty: ${difficulty}`,
      gradeCalibration.directive,
      `- Exact MCQs ("type": "mcq"): ${mcqCount} (${mcqMarks} mark(s) each). Length rule: ${describeLength('mcq', mcqLength)} ALWAYS provide exactly 4 distinct options in "options", and set "answer" to the correct option text with its letter prefix e.g. "B) ...".`,
      `- Exact Short Questions ("type": "short"): ${shortCount} (${shortMarks} mark(s) each). Length rule: ${describeLength('short', shortLength)} Provide concise accurate answer key.`,
      `- Exact Long Questions ("type": "long"): ${longCount} (${longMarks} mark(s) each). Length rule: ${describeLength('long', longLength)} Provide structured marking points in "answer".`,
      `- Language directive: ${languageDirective}`,
      topics.length > 0 ? `- Selected Topics to cover: ${topics.join(', ')}` : '',
      summary ? `- Syllabus Context Summary: ${summary}` : '',
      customInstructions ? `- Extra Teacher Notes: ${customInstructions}` : '',
      'For "worksheetKind", use "standard" for regular written questions, or one of "trace", "fill_blank", "match", "count_draw", "color_circle" for pre-school / early-primary figure and activity tasks.',
      'For "visualHint", leave empty ("") for standard questions, or provide a short emoji-free printable box label describing the figure/drawing/tracing area (e.g., "Draw 4 balls here to count and color", "Trace:  A  . . .  A  . . .").',
      'Ensure zero duplicate questions and strictly obey both the grade calibration and question statement length rules above.',
      'Return ONLY strict JSON matching the schema.',
    ]
      .filter(Boolean)
      .join('\n');

    const ai = getGeminiClient();
    const contentBlocks = buildMultimodalBlocks(files);
    contentBlocks.push({ type: 'text', text: promptLines });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: contentBlocks as never,
      system_instruction:
        'You are a senior curriculum designer and exam paper setter experienced from Playgroup/Nursery activity worksheets all the way to BS university exams. Strictly adapt cognitive level, vocabulary, and worksheet activity format to the exact requested class.',
      generation_config: {
        thinking_level: 'medium',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  type: { type: 'string', enum: ['mcq', 'short', 'long'] },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  marks: { type: 'integer' },
                  answer: { type: 'string' },
                  topic: { type: 'string' },
                  worksheetKind: {
                    type: 'string',
                    enum: ['standard', 'trace', 'fill_blank', 'match', 'count_draw', 'color_circle'],
                  },
                  visualHint: { type: 'string' },
                },
                required: ['id', 'type', 'question', 'marks', 'answer', 'topic'],
              },
            },
          },
          required: ['questions'],
        },
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '';
    if (!outputText) {
      res.status(502).json({ error: 'AI returned an empty exam response. Please retry.' });
      return;
    }

    res.json({ rawText: outputText });
  } catch (error) {
    console.error('[api/generate-test]', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Regenerate Single Question
app.post('/api/regenerate-question', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const type = String(body.type || 'short');
    const subjectName = String(body.subjectName || 'General').slice(0, 100);
    const className = String(body.className || 'Class 9').slice(0, 60);
    const language = String(body.language || 'English');
    const difficulty = String(body.difficulty || 'Mixed');
    const statementLength = String(body.statementLength || 'Short');
    const marks = Math.max(1, Math.min(50, Math.floor(Number(body.marks) || 1)));
    const topic = String(body.topic || subjectName).slice(0, 120);
    const currentQuestion = String(body.currentQuestion || '').slice(0, 1000);
    const existingQuestions: string[] = Array.isArray(body.existingQuestions)
      ? body.existingQuestions.map((q: unknown) => String(q).slice(0, 200)).slice(0, 40)
      : [];

    const gradeCalibration = getGradeCalibrationPrompt(className);
    const ai = getGeminiClient();
    const prompt = [
      `Write 1 fresh replacement ${type.toUpperCase()} exam question worth exactly ${marks} mark(s).`,
      `Class: ${className}, Subject: ${subjectName}, Topic: ${topic}, Difficulty: ${difficulty}.`,
      gradeCalibration.directive,
      `Statement length preference: ${statementLength} (Short = direct 1-line prompt; Medium = 1–2 concise lines; Detailed = fuller prompt).`,
      language === 'Urdu'
        ? 'Write question, options (if MCQ), answer, and topic in natural Urdu script (اردو).'
        : language === 'Bilingual / Roman Urdu'
          ? 'Write in English with helpful brief Roman Urdu clarification in parentheses.'
          : 'Write in crisp formal academic English.',
      type === 'mcq' ? 'Provide exactly 4 distinct options and a correct answer key.' : '',
      currentQuestion ? `Do NOT repeat this replaced question: "${currentQuestion}"` : '',
      existingQuestions.length > 0
        ? `Avoid duplicating any of these questions:\n- ${existingQuestions.join('\n- ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are an exam paper editor generating one fresh, accurate, strictly grade-appropriate replacement question matching the requested format.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            marks: { type: 'integer' },
            answer: { type: 'string' },
            topic: { type: 'string' },
            worksheetKind: {
              type: 'string',
              enum: ['standard', 'trace', 'fill_blank', 'match', 'count_draw', 'color_circle'],
            },
            visualHint: { type: 'string' },
          },
          required: ['question', 'marks', 'answer', 'topic'],
        },
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '';
    if (!outputText) {
      res.status(502).json({ error: 'Could not regenerate question.' });
      return;
    }

    res.json({ question: JSON.parse(outputText) });
  } catch (error) {
    console.error('[api/regenerate-question]', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Edit Entire Exam Paper with AI prompt
app.post('/api/edit-test', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const instruction = String(body.instruction || '').trim().slice(0, 2000);
    const paper = body.paper ?? {};
    const questions = Array.isArray(paper.questions) ? paper.questions : [];

    if (!instruction) {
      res.status(400).json({ error: 'Enter a suggestion or instruction for how to edit the test.' });
      return;
    }
    if (questions.length === 0) {
      res.status(400).json({ error: 'Generate a test paper before asking AI to edit it.' });
      return;
    }

    const className = String(paper.className || 'Class 9').slice(0, 60);
    const subjectName = String(paper.subjectName || 'General').slice(0, 100);
    const language = String(paper.language || 'English').slice(0, 40);
    const gradeCalibration = getGradeCalibrationPrompt(className);

    const compactQuestions = questions.slice(0, 60).map((q: Record<string, unknown>, idx: number) => ({
      id: String(q.id || `q-${idx + 1}`),
      type: String(q.type || 'short'),
      question: String(q.question || '').slice(0, 1000),
      options: Array.isArray(q.options) ? q.options.map((o) => String(o).slice(0, 240)).slice(0, 4) : undefined,
      marks: Math.max(1, Number(q.marks) || 1),
      answer: String(q.answer || '').slice(0, 600),
      topic: String(q.topic || subjectName).slice(0, 120),
      worksheetKind: q.worksheetKind ? String(q.worksheetKind) : 'standard',
      visualHint: q.visualHint ? String(q.visualHint).slice(0, 240) : '',
    }));

    const ai = getGeminiClient();
    const prompt = [
      `You are editing an existing exam paper based on the teacher's exact instructions.`,
      `Class: ${className} | Subject: ${subjectName} | Language: ${language}`,
      gradeCalibration.directive,
      `Teacher edit instruction: "${instruction}"`,
      `Rules:`,
      `- Apply ONLY the requested edits while keeping untouched questions intact (same id, text, marks, options, and order unless the user asked to reorder, add, or remove).`,
      `- For MCQs ("type": "mcq"), always keep exactly 4 distinct options and a correct letter-prefixed answer key.`,
      `- Do NOT use Unicode emojis inside question text or visualHint. Use clean emoji-free printable box descriptions for Playgroup/Nursery/early-primary visual/drawing/tracing activities.`,
      `- Return a concise 1-sentence "changeSummary" describing what you updated.`,
      `- Current paper JSON:\n${JSON.stringify({ questions: compactQuestions })}`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are a careful exam paper editor applying teacher revisions faithfully while preserving unaffected questions and matching grade-level rigor.',
      generation_config: {
        thinking_level: 'medium',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            changeSummary: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  type: { type: 'string', enum: ['mcq', 'short', 'long'] },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  marks: { type: 'integer' },
                  answer: { type: 'string' },
                  topic: { type: 'string' },
                  worksheetKind: {
                    type: 'string',
                    enum: ['standard', 'trace', 'fill_blank', 'match', 'count_draw', 'color_circle'],
                  },
                  visualHint: { type: 'string' },
                },
                required: ['id', 'type', 'question', 'marks', 'answer', 'topic'],
              },
            },
          },
          required: ['changeSummary', 'questions'],
        },
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '';
    if (!outputText) {
      res.status(502).json({ error: 'AI returned an empty edit response. Please try again.' });
      return;
    }

    res.json({ rawText: outputText });
  } catch (error) {
    console.error('[api/edit-test]', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Mount Vite in dev or static dist in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Clarity Test server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
