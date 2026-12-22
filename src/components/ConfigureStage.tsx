import { ArrowLeft, Check, Loader2, Sparkles } from 'lucide-react';
import type {
  AnalysisResult,
  DifficultyLevel,
  ExportFormat,
  GenerationStage,
  QuestionLength,
  TestConfig,
  TestLanguage,
} from '../types';
import {
  CLASS_LEVEL_GROUPS,
  calculateConfiguredTotalMarks,
  getClassProfile,
  isRtlLanguage,
  suggestTimeAllowed,
  validateTestConfig,
} from '../utils/testHelpers';

interface ConfigureStageProps {
  config: TestConfig;
  analysis: AnalysisResult | null;
  stage: GenerationStage;
  isBusy: boolean;
  onChange: (next: TestConfig) => void;
  onBack: () => void;
  onGenerate: () => void;
  onNotifyError: (message: string) => void;
}

const ALL_CLASS_OPTIONS = CLASS_LEVEL_GROUPS.flatMap((g) => g.options);

const LANGUAGES: TestLanguage[] = ['English', 'Urdu', 'Bilingual / Roman Urdu'];
const DIFFICULTIES: DifficultyLevel[] = ['Easy', 'Medium', 'Hard', 'Mixed'];
const FORMATS: Array<{ value: ExportFormat; label: string }> = [
  { value: 'pdf', label: 'PDF (.pdf)' },
  { value: 'docx', label: 'Word (.docx)' },
  { value: 'xlsx', label: 'Excel (.xlsx)' },
];

const LENGTH_OPTIONS: Array<{ value: QuestionLength; label: string }> = [
  { value: 'Short', label: 'Short (1 line)' },
  { value: 'Medium', label: 'Medium (1–2 lines)' },
  { value: 'Detailed', label: 'Detailed' },
];

const PROGRESS_STEPS: Array<{ key: GenerationStage; label: string }> = [
  { key: 'analyzing', label: 'Analyzing syllabus' },
  { key: 'generating', label: 'Generating questions' },
  { key: 'formatting', label: 'Formatting paper' },
  { key: 'uploading', label: 'Ready to export & save' },
];

export function ConfigureStage({
  config,
  analysis,
  stage,
  isBusy,
  onChange,
  onBack,
  onGenerate,
  onNotifyError,
}: ConfigureStageProps) {
  const rtl = isRtlLanguage(config.language);
  const classProfile = getClassProfile(config.className);
  const hasCustomClass =
    Boolean(config.className.trim()) && !ALL_CLASS_OPTIONS.includes(config.className.trim());
  const estimatedMarks = calculateConfiguredTotalMarks(config);
  const suggestedTime = suggestTimeAllowed({
    mcqCount: Math.max(0, Number(config.mcqCount) || 0),
    shortCount: Math.max(0, Number(config.shortCount) || 0),
    longCount: Math.max(0, Number(config.longCount) || 0),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateTestConfig(config);
    if (error) {
      onNotifyError(error);
      return;
    }
    onGenerate();
  };

  const activeStageIndex = PROGRESS_STEPS.findIndex((s) => s.key === stage);

  return (
    <div className="animate-glass-rise mx-auto w-full max-w-4xl">
      <form
        onSubmit={handleSubmit}
        className="water-glass rounded-2xl p-6 sm:p-8"
        dir={rtl ? 'rtl' : 'ltr'}
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/[0.07] pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              disabled={isBusy}
              className="water-orb inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-800 cursor-pointer shrink-0"
              aria-label="Back to syllabus chat"
              title="Back to chat"
            >
              <ArrowLeft className={`h-4 w-4 ${rtl ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                {rtl ? 'ٹیسٹ کی ترتیب' : 'Test Configuration'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {analysis
                  ? `${analysis.chaptersOrTopics.length} topics carried over from your syllabus analysis`
                  : 'Configure your exam structure, language, and export format'}
              </p>
            </div>
          </div>

          <div className="text-right font-mono text-xs text-slate-700 tabular-nums">
            <span className="font-semibold text-slate-900">{estimatedMarks} Marks</span>
            <span className="mx-2 text-slate-400">·</span>
            <span>{config.timeAllowed || suggestedTime}</span>
          </div>
        </div>

        {/* Multi-column Form */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {/* School / Academy */}
          <div className="lg:col-span-2">
            <label
              htmlFor="cfg-school"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              School / Academy Name
            </label>
            <input
              id="cfg-school"
              type="text"
              required
              value={config.schoolName}
              onChange={(e) => onChange({ ...config, schoolName: e.target.value })}
              placeholder="e.g. Beaconhouse School System"
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Class / Level (Nursery to BS) */}
          <div>
            <label
              htmlFor="cfg-class"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Class / Level (Nursery to BS)
            </label>
            <select
              id="cfg-class"
              required
              value={config.className}
              onChange={(e) => {
                const nextClass = e.target.value;
                const nextProfile = getClassProfile(nextClass);
                onChange({
                  ...config,
                  className: nextClass,
                  difficulty: nextProfile.defaultDifficulty,
                });
              }}
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
            >
              {hasCustomClass ? (
                <option value={config.className}>{config.className}</option>
              ) : null}
              {CLASS_LEVEL_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Live Grade Calibration Callout */}
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-2.5 text-xs text-slate-700">
            <div className="min-w-0">
              <span className="font-semibold text-sky-900">{classProfile.label}:</span>{' '}
              <span>{classProfile.guidance}</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-sky-800 whitespace-nowrap">
              {config.className || 'Class 9'}
            </span>
          </div>

          {/* Subject Name */}
          <div>
            <label
              htmlFor="cfg-subject"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Subject Name
            </label>
            <input
              id="cfg-subject"
              type="text"
              required
              value={config.subjectName}
              onChange={(e) => onChange({ ...config, subjectName: e.target.value })}
              placeholder="e.g. Physics"
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Language */}
          <div>
            <label
              htmlFor="cfg-language"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Language
            </label>
            <select
              id="cfg-language"
              value={config.language}
              onChange={(e) =>
                onChange({ ...config, language: e.target.value as TestLanguage })
              }
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {/* Difficulty */}
          <div>
            <label
              htmlFor="cfg-difficulty"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Difficulty Level
            </label>
            <select
              id="cfg-difficulty"
              value={config.difficulty}
              onChange={(e) =>
                onChange({ ...config, difficulty: e.target.value as DifficultyLevel })
              }
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
            >
              {DIFFICULTIES.map((diff) => (
                <option key={diff} value={diff}>
                  {diff}
                </option>
              ))}
            </select>
          </div>

          {/* Export Format */}
          <div>
            <label
              htmlFor="cfg-format"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Default Export Format
            </label>
            <select
              id="cfg-format"
              value={config.exportFormat}
              onChange={(e) =>
                onChange({ ...config, exportFormat: e.target.value as ExportFormat })
              }
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
            >
              {FORMATS.map((fmt) => (
                <option key={fmt.value} value={fmt.value}>
                  {fmt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Exam Date */}
          <div>
            <label
              htmlFor="cfg-date"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Exam Date
            </label>
            <input
              id="cfg-date"
              type="date"
              value={config.examDate}
              onChange={(e) => onChange({ ...config, examDate: e.target.value })}
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none"
            />
          </div>

          {/* Time Allowed */}
          <div>
            <label
              htmlFor="cfg-time"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Time Allowed
            </label>
            <input
              id="cfg-time"
              type="text"
              value={config.timeAllowed}
              onChange={(e) => onChange({ ...config, timeAllowed: e.target.value })}
              placeholder={suggestedTime}
              className="water-pill w-full rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Question Counts, Marks per Question & Statement Length */}
        <div className="mt-6 border-t border-slate-900/[0.07] pt-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Questions, Marks & Statement Length
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Choose how many questions, marks per question, and how concise each question statement should be.
          </p>

          <div className="mt-4 space-y-3">
            {/* MCQs Row */}
            <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-3">
                <span className="text-xs font-semibold text-slate-800 sm:pb-2.5 sm:block">
                  MCQs
                </span>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-mcqs" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Count
                </label>
                <input
                  id="cfg-mcqs"
                  type="number"
                  min={0}
                  max={40}
                  value={config.mcqCount}
                  onChange={(e) =>
                    onChange({ ...config, mcqCount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-mcq-marks" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Marks each
                </label>
                <input
                  id="cfg-mcq-marks"
                  type="number"
                  min={1}
                  max={20}
                  value={config.mcqMarks}
                  onChange={(e) =>
                    onChange({ ...config, mcqMarks: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-mcq-length" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Statement length
                </label>
                <select
                  id="cfg-mcq-length"
                  value={config.mcqLength}
                  onChange={(e) =>
                    onChange({ ...config, mcqLength: e.target.value as QuestionLength })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none"
                >
                  {LENGTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Short Questions Row */}
            <div className="grid gap-3 sm:grid-cols-12 sm:items-end border-t border-slate-900/[0.05] pt-3">
              <div className="sm:col-span-3">
                <span className="text-xs font-semibold text-slate-800 sm:pb-2.5 sm:block">
                  Short Questions
                </span>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-short" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Count
                </label>
                <input
                  id="cfg-short"
                  type="number"
                  min={0}
                  max={25}
                  value={config.shortCount}
                  onChange={(e) =>
                    onChange({ ...config, shortCount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-short-marks" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Marks each
                </label>
                <input
                  id="cfg-short-marks"
                  type="number"
                  min={1}
                  max={30}
                  value={config.shortMarks}
                  onChange={(e) =>
                    onChange({ ...config, shortMarks: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-short-length" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Statement length
                </label>
                <select
                  id="cfg-short-length"
                  value={config.shortLength}
                  onChange={(e) =>
                    onChange({ ...config, shortLength: e.target.value as QuestionLength })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none"
                >
                  {LENGTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Long Questions Row */}
            <div className="grid gap-3 sm:grid-cols-12 sm:items-end border-t border-slate-900/[0.05] pt-3">
              <div className="sm:col-span-3">
                <span className="text-xs font-semibold text-slate-800 sm:pb-2.5 sm:block">
                  Long Questions
                </span>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-long" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Count
                </label>
                <input
                  id="cfg-long"
                  type="number"
                  min={0}
                  max={12}
                  value={config.longCount}
                  onChange={(e) =>
                    onChange({ ...config, longCount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-long-marks" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Marks each
                </label>
                <input
                  id="cfg-long-marks"
                  type="number"
                  min={1}
                  max={50}
                  value={config.longMarks}
                  onChange={(e) =>
                    onChange({ ...config, longMarks: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cfg-long-length" className="mb-1 block text-[11px] font-medium text-slate-600">
                  Statement length
                </label>
                <select
                  id="cfg-long-length"
                  value={config.longLength}
                  onChange={(e) =>
                    onChange({ ...config, longLength: e.target.value as QuestionLength })
                  }
                  className="water-pill w-full rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none"
                >
                  {LENGTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Custom Instructions */}
        <div className="mt-5">
          <label
            htmlFor="cfg-instructions"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Additional Focus Notes (optional)
          </label>
          <textarea
            id="cfg-instructions"
            rows={2}
            value={config.customInstructions}
            onChange={(e) =>
              onChange({ ...config, customInstructions: e.target.value })
            }
            placeholder="e.g. Include at least 2 numerical problems and conceptual MCQs."
            className="water-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none resize-none"
          />
        </div>

        {/* Answer Key Toggle */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-900/[0.07] pt-5">
          <label className="inline-flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={config.includeAnswerKey}
              onChange={(e) =>
                onChange({ ...config, includeAnswerKey: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-500"
            />
            <span className="text-sm font-medium text-slate-800">
              Include Answer Key on a separate page / sheet
            </span>
          </label>

          {rtl ? (
            <span className="text-xs font-medium text-sky-800">
              Right-to-left (RTL) Urdu layout enabled
            </span>
          ) : null}
        </div>

        {/* Live Progress Indicator while Generating */}
        {isBusy && stage !== 'idle' ? (
          <div className="mt-6 border-t border-slate-900/[0.07] pt-5" aria-live="polite">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PROGRESS_STEPS.map((step, idx) => {
                const completed = idx < activeStageIndex;
                const active = idx === activeStageIndex;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-2 text-xs font-medium ${
                      completed
                        ? 'text-emerald-800'
                        : active
                          ? 'text-sky-800'
                          : 'text-slate-500'
                    }`}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full border border-current shrink-0">
                      {completed ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : active ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <span className="text-[10px] font-mono">{idx + 1}</span>
                      )}
                    </span>
                    <span className="truncate">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Actions Row */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            disabled={isBusy}
            className="water-btn-ghost inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <ArrowLeft className={`h-4 w-4 ${rtl ? 'rotate-180' : ''}`} aria-hidden="true" />
            <span>Back to Chat</span>
          </button>

          <button
            type="submit"
            disabled={isBusy}
            className="water-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-xs font-semibold cursor-pointer"
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isBusy ? 'Generating Test…' : 'Generate Test'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
