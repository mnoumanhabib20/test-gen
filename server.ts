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

type ServerProviderId = 'gemini' | 'openai' | 'anthropic' | 'grok' | 'custom';

const ALL_PROVIDER_IDS: ServerProviderId[] = ['gemini', 'openai', 'anthropic', 'grok', 'custom'];
const PROVIDER_ID_SET = new Set<ServerProviderId>(ALL_PROVIDER_IDS);

function getProviderModel(id: ServerProviderId): string {
  switch (id) {
    case 'gemini':
      return MODEL_NAME;
    case 'openai':
      return process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
    case 'anthropic':
      return process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-sonnet-latest';
    case 'grok':
      return process.env.XAI_MODEL?.trim() || 'grok-2-latest';
    case 'custom':
      return process.env.CUSTOM_AI_MODEL?.trim() || 'gpt-4o-mini';
  }
}

function getProviderEnvVar(id: ServerProviderId): string {
  switch (id) {
    case 'gemini':
      return 'GEMINI_API_KEY';
    case 'openai':
      return 'OPENAI_API_KEY';
    case 'anthropic':
      return 'ANTHROPIC_API_KEY';
    case 'grok':
      return 'XAI_API_KEY';
    case 'custom':
      return 'CUSTOM_AI_API_KEY';
  }
}

function isValidCustomBaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isProviderConfigured(id: ServerProviderId): boolean {
  switch (id) {
    case 'gemini':
      return Boolean(process.env.GEMINI_API_KEY?.trim());
    case 'openai':
      return Boolean(process.env.OPENAI_API_KEY?.trim());
    case 'anthropic':
      return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
    case 'grok':
      return Boolean(process.env.XAI_API_KEY?.trim());
    case 'custom': {
      const url = process.env.CUSTOM_AI_BASE_URL?.trim() || '';
      const key = process.env.CUSTOM_AI_API_KEY?.trim() || '';
      return Boolean(url && key && isValidCustomBaseUrl(url));
    }
  }
}

function normalizeServerProviderOrder(rawOrder: unknown): ServerProviderId[] {
  const ordered: ServerProviderId[] = [];
  if (Array.isArray(rawOrder)) {
    for (const item of rawOrder) {
      const id = String(item) as ServerProviderId;
      if (PROVIDER_ID_SET.has(id) && !ordered.includes(id)) {
        ordered.push(id);
      }
    }
  }
  for (const id of ALL_PROVIDER_IDS) {
    if (!ordered.includes(id)) {
      ordered.push(id);
    }
  }
  return ordered;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

function mapAiError(error: unknown): { status: number; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('401') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'AI provider access was denied. Please check your API key in Settings > Secrets (or Vercel Environment Variables).',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'AI rate limit or credit quota reached across configured providers. Please wait or add a fallback key in Settings > Secrets.',
    };
  }
  if (lower.includes('no ai providers are configured') || lower.includes('gemini_api_key is not configured')) {
    return {
      status: 503,
      message:
        'No AI provider key is configured on the server. Add GEMINI_API_KEY (or OpenAI/Anthropic/Grok/Custom) in Settings > Secrets or Vercel Environment Variables.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'The configured AI model was not found by the provider.',
    };
  }
  return {
    status: 500,
    message: rawMessage.slice(0, 260) || 'Unexpected error communicating with the AI provider.',
  };
}

function mapOpenAiCompatibleMessages(params: {
  systemInstruction: string;
  promptText: string;
  files: IncomingFilePayload[];
}) {
  const userContent: Array<Record<string, unknown>> = [];
  let hasSkippedPdf = false;

  for (const file of params.files.slice(0, MAX_UPLOAD_FILES)) {
    const safeName = String(file.name || 'attachment').slice(0, 120);
    const kind = String(file.kind || '');
    const mime = String(file.mimeType || '').toLowerCase();

    if (kind === 'text' && typeof file.textContent === 'string' && file.textContent.trim()) {
      userContent.push({
        type: 'text',
        text: `--- Document: ${safeName} ---\n${file.textContent.slice(0, 40000)}\n--- End Document ---`,
      });
      continue;
    }

    const base64 = typeof file.dataBase64 === 'string' ? file.dataBase64.trim() : '';
    if (!base64 || base64.length > MAX_BASE64_LENGTH) continue;

    if (kind === 'image' || ALLOWED_IMAGE_MIMES.has(mime)) {
      const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime || 'image/png';
      userContent.push({
        type: 'image_url',
        image_url: {
          url: `data:${ALLOWED_IMAGE_MIMES.has(normalizedMime) ? normalizedMime : 'image/png'};base64,${base64}`,
        },
      });
    } else if (kind === 'pdf' || mime === 'application/pdf') {
      hasSkippedPdf = true;
    }
  }

  const finalPrompt = hasSkippedPdf
    ? `${params.promptText}\n\nNote: A PDF file was attached; respond accurately using the provided context or configure GEMINI_API_KEY / ANTHROPIC_API_KEY for direct PDF parsing.`
    : params.promptText;

  userContent.push({
    type: 'text',
    text: `${finalPrompt}\n\nIMPORTANT: Return ONLY valid JSON (no markdown fences, no commentary).`,
  });

  return [
    { role: 'system', content: `${params.systemInstruction} Output ONLY valid JSON.` },
    { role: 'user', content: userContent },
  ];
}

async function callOpenAiCompatible(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  promptText: string;
  files: IncomingFilePayload[];
  jsonMode?: boolean;
}): Promise<string> {
  const endpoint = `${params.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const payload: Record<string, unknown> = {
    model: params.model,
    messages: mapOpenAiCompatibleMessages(params),
    temperature: 0.3,
  };
  if (params.jsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}: ${errText.slice(0, 160)}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error('Provider returned an empty response.');
  return stripJsonCodeFences(text);
}

async function callAnthropic(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  promptText: string;
  files: IncomingFilePayload[];
}): Promise<string> {
  const content: Array<Record<string, unknown>> = [];
  for (const file of params.files.slice(0, MAX_UPLOAD_FILES)) {
    const safeName = String(file.name || 'attachment').slice(0, 120);
    const kind = String(file.kind || '');
    const mime = String(file.mimeType || '').toLowerCase();

    if (kind === 'text' && typeof file.textContent === 'string' && file.textContent.trim()) {
      content.push({
        type: 'text',
        text: `--- Document: ${safeName} ---\n${file.textContent.slice(0, 40000)}\n--- End Document ---`,
      });
      continue;
    }

    const base64 = typeof file.dataBase64 === 'string' ? file.dataBase64.trim() : '';
    if (!base64 || base64.length > MAX_BASE64_LENGTH) continue;

    if (kind === 'pdf' || mime === 'application/pdf') {
      content.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: base64 },
      });
    } else if (kind === 'image' || ALLOWED_IMAGE_MIMES.has(mime)) {
      const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime || 'image/png';
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: ALLOWED_IMAGE_MIMES.has(normalizedMime) ? normalizedMime : 'image/png',
          data: base64,
        },
      });
    }
  }

  content.push({
    type: 'text',
    text: `${params.promptText}\n\nIMPORTANT: Return ONLY valid JSON (no markdown fences, no commentary).`,
  });

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': params.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: 4096,
      system: `${params.systemInstruction} Output ONLY valid JSON.`,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}: ${errText.slice(0, 160)}`);
  }

  const json = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = (json.content || [])
    .filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('\n')
    .trim();

  if (!text) throw new Error('Anthropic returned an empty response.');
  return stripJsonCodeFences(text);
}

async function runStructuredAiWithFallback(params: {
  providerOrder?: unknown;
  systemInstruction: string;
  promptText: string;
  files?: IncomingFilePayload[];
  geminiSchema: Record<string, unknown>;
  thinkingLevel: 'low' | 'medium';
}): Promise<{ rawText: string; providerUsed: ServerProviderId }> {
  const ordered = normalizeServerProviderOrder(params.providerOrder);
  const candidates = ordered.filter((id) => isProviderConfigured(id));
  if (candidates.length === 0) {
    throw new Error('No AI providers are configured on the server.');
  }

  const files = params.files || [];
  let lastError: unknown = null;

  for (const providerId of candidates) {
    try {
      let rawText = '';
      if (providerId === 'gemini') {
        const ai = getGeminiClient();
        const contentBlocks = buildMultimodalBlocks(files);
        contentBlocks.push({ type: 'text', text: params.promptText });
        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          input: contentBlocks as never,
          system_instruction: params.systemInstruction,
          generation_config: { thinking_level: params.thinkingLevel },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.geminiSchema as never,
          },
          store: false,
        });
        rawText = interaction.output_text?.trim() || '';
      } else if (providerId === 'openai') {
        rawText = await callOpenAiCompatible({
          baseUrl: 'https://api.openai.com/v1',
          apiKey: process.env.OPENAI_API_KEY!.trim(),
          model: getProviderModel('openai'),
          systemInstruction: params.systemInstruction,
          promptText: params.promptText,
          files,
          jsonMode: true,
        });
      } else if (providerId === 'grok') {
        rawText = await callOpenAiCompatible({
          baseUrl: 'https://api.x.ai/v1',
          apiKey: process.env.XAI_API_KEY!.trim(),
          model: getProviderModel('grok'),
          systemInstruction: params.systemInstruction,
          promptText: params.promptText,
          files,
          jsonMode: true,
        });
      } else if (providerId === 'custom') {
        rawText = await callOpenAiCompatible({
          baseUrl: process.env.CUSTOM_AI_BASE_URL!.trim(),
          apiKey: process.env.CUSTOM_AI_API_KEY!.trim(),
          model: getProviderModel('custom'),
          systemInstruction: params.systemInstruction,
          promptText: params.promptText,
          files,
          jsonMode: false,
        });
      } else if (providerId === 'anthropic') {
        rawText = await callAnthropic({
          apiKey: process.env.ANTHROPIC_API_KEY!.trim(),
          model: getProviderModel('anthropic'),
          systemInstruction: params.systemInstruction,
          promptText: params.promptText,
          files,
        });
      }

      if (!rawText) {
        throw new Error(`${providerId} returned an empty response.`);
      }
      return { rawText: stripJsonCodeFences(rawText), providerUsed: providerId };
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message.slice(0, 120) : 'unknown error';
      console.warn(`[ai-fallback] provider=${providerId} failed: ${errMsg}`);
    }
  }

  throw lastError || new Error('All configured AI providers failed.');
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

// Read-only provider status (booleans only — never exposes secret values or URLs)
app.get('/api/providers/status', (_req: Request, res: Response) => {
  res.json({
    providers: ALL_PROVIDER_IDS.map((id) => ({
      id,
      configured: isProviderConfigured(id),
      envVar: getProviderEnvVar(id),
      model: getProviderModel(id),
    })),
  });
});

// Test already-configured server-side providers (never accepts keys or URLs from clients)
app.post('/api/providers/test', async (req: Request, res: Response) => {
  const requestedId = String(req.body?.providerId || '').trim() as ServerProviderId;
  const targetIds =
    requestedId && PROVIDER_ID_SET.has(requestedId)
      ? [requestedId]
      : ALL_PROVIDER_IDS.filter((id) => isProviderConfigured(id));

  const results: Array<{
    id: ServerProviderId;
    ok: boolean;
    latencyMs: number;
    message: string;
  }> = [];

  for (const id of targetIds) {
    const start = Date.now();
    if (!isProviderConfigured(id)) {
      results.push({
        id,
        ok: false,
        latencyMs: 0,
        message: `${getProviderEnvVar(id)} is not configured on the server.`,
      });
      continue;
    }

    try {
      if (id === 'gemini') {
        const ai = getGeminiClient();
        await ai.interactions.create({
          model: MODEL_NAME,
          input: 'Reply with OK in JSON: {"ok": true}',
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: { ok: { type: 'boolean' } },
              required: ['ok'],
            },
          },
          store: false,
        });
      } else if (id === 'openai') {
        await callOpenAiCompatible({
          baseUrl: 'https://api.openai.com/v1',
          apiKey: process.env.OPENAI_API_KEY!.trim(),
          model: getProviderModel('openai'),
          systemInstruction: 'Respond strictly with JSON.',
          promptText: 'Reply with {"ok": true}',
          files: [],
          jsonMode: true,
        });
      } else if (id === 'grok') {
        await callOpenAiCompatible({
          baseUrl: 'https://api.x.ai/v1',
          apiKey: process.env.XAI_API_KEY!.trim(),
          model: getProviderModel('grok'),
          systemInstruction: 'Respond strictly with JSON.',
          promptText: 'Reply with {"ok": true}',
          files: [],
          jsonMode: true,
        });
      } else if (id === 'custom') {
        await callOpenAiCompatible({
          baseUrl: process.env.CUSTOM_AI_BASE_URL!.trim(),
          apiKey: process.env.CUSTOM_AI_API_KEY!.trim(),
          model: getProviderModel('custom'),
          systemInstruction: 'Respond strictly with JSON.',
          promptText: 'Reply with {"ok": true}',
          files: [],
          jsonMode: false,
        });
      } else if (id === 'anthropic') {
        await callAnthropic({
          apiKey: process.env.ANTHROPIC_API_KEY!.trim(),
          model: getProviderModel('anthropic'),
          systemInstruction: 'Respond strictly with JSON.',
          promptText: 'Reply with {"ok": true}',
          files: [],
        });
      }

      results.push({
        id,
        ok: true,
        latencyMs: Date.now() - start,
        message: 'Connected successfully.',
      });
    } catch (err) {
      const mapped = mapAiError(err);
      results.push({
        id,
        ok: false,
        latencyMs: Date.now() - start,
        message: mapped.message,
      });
    }
  }

  res.json({ results });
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

    const pageRange = typeof body.pageRange === 'string' ? body.pageRange.trim().slice(0, 60) : '';

    const instructionText = [
      'Analyze the provided textbook images, kids workbook pages, PDFs, notes, and teacher instructions.',
      pageRange
        ? `STRICT PAGE RANGE REQUIREMENT: Read and analyze ONLY page(s) ${pageRange} of the uploaded document(s). COMPLETELY IGNORE content, chapters, and topics from all other pages outside page(s) ${pageRange}. Explicitly note "Analyzed strictly page(s) ${pageRange}" inside confidenceNotes.`
        : '',
      'Return strict JSON describing the curriculum content for building an exam or activity worksheet with keys: detectedSubject (string), detectedClass (string), chaptersOrTopics (string array, 4-10 concise items), summary (string), languageGuess ("English" | "Urdu" | "Bilingual / Roman Urdu"), confidenceNotes (string).',
      'If the pages are from a Playgroup, Nursery, Prep/KG, or early-primary picture/activity book containing figures, dotted tracing letters/numbers, shapes, coloring spaces, matching columns, or fill-in boxes, explicitly describe those visual figures and activity types in summary and chaptersOrTopics.',
      'For detectedClass, identify the closest level from Playgroup, Nursery, Prep / KG, Class 1 through Class 12, or BS / Undergraduate.',
      prompt ? `Teacher instructions: ${prompt}` : 'No extra instructions provided.',
    ]
      .filter(Boolean)
      .join('\n');

    const { rawText, providerUsed } = await runStructuredAiWithFallback({
      providerOrder: body.providerOrder,
      systemInstruction:
        'You are an experienced school curriculum analyst helping teachers prepare fair, well-structured exam papers. Always output accurate JSON matching the requested schema.',
      promptText: instructionText,
      files,
      thinkingLevel: 'low',
      geminiSchema: {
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
    });

    res.json({ rawText, providerUsed });
  } catch (error) {
    console.error('[api/analyze]', error instanceof Error ? error.message.slice(0, 140) : 'error');
    const mapped = mapAiError(error);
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

    const pageRange = String(analysis.pageRange || '').trim().slice(0, 60);

    const promptLines = [
      `Create a complete school exam paper or printable activity worksheet with the exact question counts, marks, and statement lengths requested:`,
      pageRange
        ? `- STRICT PAGE RANGE: Source ALL questions, facts, examples, and concepts ONLY from page(s) ${pageRange} of the uploaded document(s). Do NOT pull questions from any other pages.`
        : '',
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

    const { rawText, providerUsed } = await runStructuredAiWithFallback({
      providerOrder: body.providerOrder,
      systemInstruction:
        'You are a senior curriculum designer and exam paper setter experienced from Playgroup/Nursery activity worksheets all the way to BS university exams. Strictly adapt cognitive level, vocabulary, and worksheet activity format to the exact requested class.',
      promptText: promptLines,
      files,
      thinkingLevel: 'medium',
      geminiSchema: {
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
    });

    res.json({ rawText, providerUsed });
  } catch (error) {
    console.error('[api/generate-test]', error instanceof Error ? error.message.slice(0, 140) : 'error');
    const mapped = mapAiError(error);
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
      'Return strict JSON with keys: question, options (4 strings if MCQ), marks (integer), answer, topic, worksheetKind, visualHint.',
    ]
      .filter(Boolean)
      .join('\n');

    const { rawText, providerUsed } = await runStructuredAiWithFallback({
      providerOrder: body.providerOrder,
      systemInstruction:
        'You are an exam paper editor generating one fresh, accurate, strictly grade-appropriate replacement question matching the requested format.',
      promptText: prompt,
      thinkingLevel: 'low',
      geminiSchema: {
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
    });

    res.json({ question: JSON.parse(rawText), providerUsed });
  } catch (error) {
    console.error('[api/regenerate-question]', error instanceof Error ? error.message.slice(0, 140) : 'error');
    const mapped = mapAiError(error);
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

    const prompt = [
      `You are editing an existing exam paper based on the teacher's exact instructions.`,
      `Class: ${className} | Subject: ${subjectName} | Language: ${language}`,
      gradeCalibration.directive,
      `Teacher edit instruction: "${instruction}"`,
      `Rules:`,
      `- Apply ONLY the requested edits while keeping untouched questions intact (same id, text, marks, options, and order unless the user asked to reorder, add, or remove).`,
      `- For MCQs ("type": "mcq"), always keep exactly 4 distinct options and a correct letter-prefixed answer key.`,
      `- Do NOT use Unicode emojis inside question text or visualHint. Use clean emoji-free printable box descriptions for Playgroup/Nursery/early-primary visual/drawing/tracing activities.`,
      `- Return strict JSON with keys: "changeSummary" (1 concise sentence) and "questions" (full updated array).`,
      `- Current paper JSON:\n${JSON.stringify({ questions: compactQuestions })}`,
    ].join('\n');

    const { rawText, providerUsed } = await runStructuredAiWithFallback({
      providerOrder: body.providerOrder,
      systemInstruction:
        'You are a careful exam paper editor applying teacher revisions faithfully while preserving unaffected questions and matching grade-level rigor.',
      promptText: prompt,
      thinkingLevel: 'medium',
      geminiSchema: {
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
    });

    res.json({ rawText, providerUsed });
  } catch (error) {
    console.error('[api/edit-test]', error instanceof Error ? error.message.slice(0, 140) : 'error');
    const mapped = mapAiError(error);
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
