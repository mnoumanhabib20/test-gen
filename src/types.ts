export type AppStep = 'dashboard' | 'analyze' | 'configure' | 'preview' | 'history' | 'settings';

export type QuestionType = 'mcq' | 'short' | 'long';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard' | 'Mixed';

export type ExportFormat = 'pdf' | 'docx' | 'xlsx';

export type TestLanguage = 'English' | 'Urdu' | 'Bilingual / Roman Urdu';

export type QuestionLength = 'Short' | 'Medium' | 'Detailed';

export interface UploadedSourceFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'text';
  dataBase64: string;
  textContent?: string;
  previewUrl?: string;
}

export interface AnalysisResult {
  detectedSubject: string;
  detectedClass: string;
  chaptersOrTopics: string[];
  summary: string;
  languageGuess: TestLanguage;
  confidenceNotes: string;
  pageRange?: string;
  rawTextExcerpt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: string;
  files?: Array<{ name: string; kind: 'image' | 'pdf' | 'text'; size: number; previewUrl?: string }>;
  analysis?: AnalysisResult;
  isError?: boolean;
}

export interface TestConfig {
  schoolName: string;
  subjectName: string;
  className: string;
  language: TestLanguage;
  mcqCount: number;
  mcqMarks: number;
  mcqLength: QuestionLength;
  shortCount: number;
  shortMarks: number;
  shortLength: QuestionLength;
  longCount: number;
  longMarks: number;
  longLength: QuestionLength;
  difficulty: DifficultyLevel;
  exportFormat: ExportFormat;
  includeAnswerKey: boolean;
  timeAllowed: string;
  examDate: string;
  customInstructions: string;
}

export type WorksheetKind =
  | 'standard'
  | 'trace'
  | 'fill_blank'
  | 'match'
  | 'count_draw'
  | 'color_circle';

export interface TestQuestion {
  id: string;
  type: QuestionType;
  question: string;
  options?: string[];
  marks: number;
  answer: string;
  topic: string;
  worksheetKind?: WorksheetKind;
  visualHint?: string;
}

export interface GeneratedTestPaper {
  schoolName: string;
  subjectName: string;
  className: string;
  language: TestLanguage;
  difficulty: DifficultyLevel;
  examDate: string;
  timeAllowed: string;
  includeAnswerKey: boolean;
  questions: TestQuestion[];
  questionLengths?: {
    mcq: QuestionLength;
    short: QuestionLength;
    long: QuestionLength;
  };
}

export interface SavedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  meta: {
    className: string;
    subjectName: string;
    schoolName: string;
    dateStr: string;
    extension: string;
  };
}

export type GenerationStage =
  | 'idle'
  | 'analyzing'
  | 'generating'
  | 'formatting'
  | 'uploading'
  | 'done';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'info' | 'error';
  message: string;
  linkUrl?: string;
  linkLabel?: string;
}

export type AiProviderId = 'gemini' | 'openai' | 'anthropic' | 'grok' | 'custom';

export interface AiProviderStatus {
  id: AiProviderId;
  configured: boolean;
  envVar: string;
  model: string;
}

export interface AiProviderTestResult {
  id: AiProviderId;
  ok: boolean;
  latencyMs: number;
  message: string;
}

