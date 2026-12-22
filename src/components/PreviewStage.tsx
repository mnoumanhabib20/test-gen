import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Download,
  Loader2,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
  GeneratedTestPaper,
  QuestionType,
  TestQuestion,
} from '../types';
import {
  buildStructuredFilename,
  calculateTotalMarks,
  isRtlLanguage,
} from '../utils/testHelpers';

interface PreviewStageProps {
  paper: GeneratedTestPaper;
  exportFormat: ExportFormat;
  isExporting: boolean;
  isAiEditing: boolean;
  lastAiSummary: string | null;
  canUndoAiEdit: boolean;
  regeneratingId: string | null;
  lastSavedLink: { name: string; webViewLink?: string } | null;
  onChangeFormat: (fmt: ExportFormat) => void;
  onUpdatePaper: (updated: GeneratedTestPaper) => void;
  onRegenerateQuestion: (q: TestQuestion) => void;
  onEditWithAi: (instruction: string) => Promise<void>;
  onUndoAiEdit: () => void;
  onExportAndSave: () => void;
  onBackToSetup: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function PreviewStage({
  paper,
  exportFormat,
  isExporting,
  isAiEditing,
  lastAiSummary,
  canUndoAiEdit,
  regeneratingId,
  lastSavedLink,
  onChangeFormat,
  onUpdatePaper,
  onRegenerateQuestion,
  onEditWithAi,
  onUndoAiEdit,
  onExportAndSave,
  onBackToSetup,
}: PreviewStageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const rtl = isRtlLanguage(paper.language);
  const totalMarks = calculateTotalMarks(paper.questions);

  const handleSubmitAiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = aiPrompt.trim();
    if (!cleaned || isAiEditing) return;
    await onEditWithAi(cleaned);
    setAiPrompt('');
  };

  const filenamePreview = buildStructuredFilename({
    className: paper.className,
    subjectName: paper.subjectName,
    schoolName: paper.schoolName,
    dateStr: paper.examDate,
    format: exportFormat,
  });

  const mcqs = paper.questions.filter((q) => q.type === 'mcq');
  const shorts = paper.questions.filter((q) => q.type === 'short');
  const longs = paper.questions.filter((q) => q.type === 'long');

  const updateQuestion = (id: string, patch: Partial<TestQuestion>) => {
    onUpdatePaper({
      ...paper,
      questions: paper.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    });
  };

  const removeQuestion = (id: string) => {
    onUpdatePaper({
      ...paper,
      questions: paper.questions.filter((q) => q.id !== id),
    });
    if (editingId === id) setEditingId(null);
  };

  const addBlankQuestion = (type: QuestionType) => {
    const newId = `${type}-${Date.now()}`;
    const newQ: TestQuestion = {
      id: newId,
      type,
      question:
        type === 'mcq'
          ? 'New multiple choice question…'
          : type === 'short'
            ? 'New short answer question…'
            : 'New long answer question…',
      options:
        type === 'mcq' ? ['Option A', 'Option B', 'Option C', 'Option D'] : undefined,
      marks: type === 'mcq' ? 1 : type === 'short' ? 3 : 8,
      answer: '',
      topic: paper.subjectName,
    };
    onUpdatePaper({
      ...paper,
      questions: [...paper.questions, newQ],
    });
    setEditingId(newId);
  };

  let runningIndex = 0;

  const renderSection = (title: string, items: TestQuestion[], type: QuestionType) => (
    <section className="mt-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <h3 className="font-display text-base font-semibold text-sky-900">
          {title}{' '}
          <span className="font-mono text-xs font-normal text-slate-600 tabular-nums">
            ({calculateTotalMarks(items)} Marks)
          </span>
        </h3>
        <button
          type="button"
          onClick={() => addBlankQuestion(type)}
          className="no-print inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:underline cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add {type.toUpperCase()}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-xs text-slate-500">No questions in this section.</p>
      ) : (
        <ol className="divide-y divide-slate-200/75">
          {items.map((item) => {
            runningIndex += 1;
            const displayNumber = runningIndex;
            const isEditing = editingId === item.id;
            const isRegen = regeneratingId === item.id;

            return (
              <li key={item.id} className="py-4">
                {isEditing ? (
                  <div className="space-y-3 rounded-2xl bg-slate-50/90 p-4 border border-slate-200">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Question Text
                        </label>
                        <textarea
                          rows={2}
                          value={item.question}
                          onChange={(e) =>
                            updateQuestion(item.id, { question: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Marks
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={item.marks}
                          onChange={(e) =>
                            updateQuestion(item.id, {
                              marks: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {item.type === 'mcq' && item.options ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {item.options.map((opt, oIdx) => (
                          <input
                            key={oIdx}
                            type="text"
                            value={opt}
                            aria-label={`Option ${OPTION_LETTERS[oIdx]}`}
                            onChange={(e) => {
                              const nextOpts = [...(item.options || [])];
                              nextOpts[oIdx] = e.target.value;
                              updateQuestion(item.id, { options: nextOpts });
                            }}
                            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                        ))}
                      </div>
                    ) : null}

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Figure / Activity Box Note (optional, for Nursery–Class 2 worksheets)
                      </label>
                      <input
                        type="text"
                        value={item.visualHint || ''}
                        placeholder="e.g. Draw 3 simple apples here to count and color"
                        onChange={(e) =>
                          updateQuestion(item.id, {
                            visualHint: e.target.value || undefined,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Answer Key / Marking Note
                      </label>
                      <input
                        type="text"
                        value={item.answer}
                        onChange={(e) =>
                          updateQuestion(item.id, { answer: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="water-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Done Editing</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 leading-relaxed">
                        <span className="font-mono font-semibold text-slate-700 mr-1.5">
                          {displayNumber}.
                        </span>
                        {item.question}
                      </p>

                      {item.visualHint ? (
                        <div className="mt-3 ml-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center">
                          <p className="text-xs font-medium text-slate-600">
                            {item.visualHint}
                          </p>
                          {(item.worksheetKind === 'count_draw' ||
                            item.worksheetKind === 'color_circle') ? (
                            <div className="h-14" aria-hidden="true" />
                          ) : item.worksheetKind === 'trace' ? (
                            <div className="mt-3 border-b border-dashed border-slate-400/80 pb-2 text-lg tracking-[0.35em] font-mono text-slate-400">
                              . . . . . . . . .
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {item.type === 'mcq' && item.options ? (
                        <div className="mt-2.5 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 pl-5 text-sm text-slate-700">
                          {item.options.map((opt, idx) => (
                            <div key={idx}>
                              <span className="font-semibold text-slate-900 mr-1">
                                {OPTION_LETTERS[idx]})
                              </span>
                              {opt}
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <p className="no-print mt-2 text-xs text-slate-500">
                        Topic: {item.topic}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        [{item.marks} {item.marks === 1 ? 'mark' : 'marks'}]
                      </span>

                      <div className="no-print flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(item.id)}
                          className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 cursor-pointer"
                          aria-label={`Edit question ${displayNumber}`}
                          title="Edit"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRegenerateQuestion(item)}
                          disabled={isRegen}
                          className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-lg text-sky-800 cursor-pointer"
                          aria-label={`Regenerate question ${displayNumber}`}
                          title="Regenerate with AI"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${isRegen ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeQuestion(item.id)}
                          className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-700 cursor-pointer"
                          aria-label={`Delete question ${displayNumber}`}
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );

  return (
    <div className="animate-glass-rise mx-auto w-full max-w-4xl space-y-5">
      {/* Toolbar */}
      <div className="no-print water-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToSetup}
            className="water-orb inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-800 cursor-pointer shrink-0"
            aria-label="Back to test setup"
            title="Back to setup"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-medium text-slate-700">
              {filenamePreview}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {paper.questions.length} questions · {totalMarks} total marks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="preview-format-select" className="sr-only">
            Export format
          </label>
          <select
            id="preview-format-select"
            value={exportFormat}
            onChange={(e) => onChangeFormat(e.target.value as ExportFormat)}
            className="water-pill rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
          >
            <option value="pdf">PDF (.pdf)</option>
            <option value="docx">Word (.docx)</option>
            <option value="xlsx">Excel (.xlsx)</option>
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="water-btn-ghost inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={onExportAndSave}
            disabled={isExporting || paper.questions.length === 0}
            className="water-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isExporting ? 'Exporting & Saving…' : 'Export & Save to Drive'}
            </span>
          </button>
        </div>
      </div>

      {/* Saved Confirmation Strip */}
      {lastSavedLink ? (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/90 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Downloaded and saved <strong>{lastSavedLink.name}</strong> to Google Drive.
            </span>
          </div>
          {lastSavedLink.webViewLink ? (
            <a
              href={lastSavedLink.webViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-900 underline"
            >
              Open in Drive
            </a>
          ) : null}
        </div>
      ) : null}

      {/* Printable Exam Paper Sheet */}
      <article
        dir={rtl ? 'rtl' : 'ltr'}
        className={`exam-paper-sheet rounded-2xl p-7 sm:p-10 lg:p-12 ${
          rtl ? 'font-urdu' : ''
        }`}
      >
        <header className="border-b-2 border-slate-900 pb-5">
          <h2 className="text-center font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {paper.schoolName}
          </h2>

          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-slate-200 pt-3.5 text-xs sm:grid-cols-3 sm:text-sm text-slate-800">
            <span>
              <strong>{rtl ? 'جماعت:' : 'Class:'}</strong> {paper.className}
            </span>
            <span className="sm:text-center">
              <strong>{rtl ? 'مضمون:' : 'Subject:'}</strong> {paper.subjectName}
            </span>
            <span className="font-mono tabular-nums sm:text-right">
              <strong>{rtl ? 'تاریخ:' : 'Date:'}</strong> {paper.examDate}
            </span>
            <span>
              <strong>{rtl ? 'وقت:' : 'Time:'}</strong> {paper.timeAllowed}
            </span>
            <span className="hidden sm:block" aria-hidden="true" />
            <span className="font-mono tabular-nums sm:text-right">
              <strong>{rtl ? 'کل نمبر:' : 'Total Marks:'}</strong> {totalMarks}
            </span>
          </div>
        </header>

        {renderSection(
          rtl ? 'حصہ اول: کثیر الانتخابی سوالات' : 'Section A — Multiple Choice Questions',
          mcqs,
          'mcq'
        )}
        {renderSection(
          rtl ? 'حصہ دوم: مختصر سوالات' : 'Section B — Short Answer Questions',
          shorts,
          'short'
        )}
        {renderSection(
          rtl ? 'حصہ سوم: تفصیلی سوالات' : 'Section C — Long Answer Questions',
          longs,
          'long'
        )}

        {/* Answer Key Toggle + Section */}
        <div className="mt-10 border-t-2 border-dashed border-slate-300 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-sky-900">
              {rtl ? 'جوابات کی کنجی (Answer Key)' : 'Answer Key'}
            </h3>
            <label className="no-print inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={paper.includeAnswerKey}
                onChange={(e) =>
                  onUpdatePaper({ ...paper, includeAnswerKey: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-700"
              />
              <span>Include in export</span>
            </label>
          </div>

          {paper.includeAnswerKey ? (
            <ol className="mt-4 space-y-2 text-xs sm:text-sm text-slate-700">
              {paper.questions.map((q, idx) => (
                <li key={`ans-${q.id}`} className="leading-relaxed">
                  <strong className="font-mono text-slate-900 mr-1.5">
                    Q{idx + 1}:
                  </strong>
                  {q.answer || '—'}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              Answer key is currently hidden from the exported file.
            </p>
          )}
        </div>
      </article>

      {/* Edit with AI Bottom Bar */}
      <section className="no-print water-glass rounded-2xl p-4 sm:p-5">
        {!aiPanelOpen ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                Want to revise this paper?
              </p>
              <p className="text-xs text-slate-600">
                {lastAiSummary || 'Ask AI to simplify questions, shorten statements, swap topics, or add more prompts.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canUndoAiEdit ? (
                <button
                  type="button"
                  onClick={onUndoAiEdit}
                  disabled={isAiEditing}
                  className="water-btn-ghost inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setAiPanelOpen(true)}
                className="water-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit with AI</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitAiEdit(e)} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Sparkles className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                <span>Edit Test with AI</span>
              </div>
              <div className="flex items-center gap-2">
                {canUndoAiEdit ? (
                  <button
                    type="button"
                    onClick={onUndoAiEdit}
                    disabled={isAiEditing}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Undo last edit</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setAiPanelOpen(false)}
                  disabled={isAiEditing}
                  className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 cursor-pointer"
                  aria-label="Close Edit with AI panel"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {lastAiSummary ? (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs text-emerald-900">
                Last edit: {lastAiSummary}
              </p>
            ) : null}

            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="ai-edit-instruction" className="sr-only">
                Suggestions to edit this test with AI
              </label>
              <input
                id="ai-edit-instruction"
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                disabled={isAiEditing}
                placeholder='e.g. "Make MCQs shorter and easier", "Add 2 more short questions", or "Replace Q3"'
                className="water-pill min-w-0 flex-1 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isAiEditing || !aiPrompt.trim()}
                className="water-btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-lg px-5 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-55"
              >
                {isAiEditing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isAiEditing ? 'Updating…' : 'Apply Edit'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'Make all questions simpler & easier',
                'Shorten question statements to 1 line',
                'Add 2 more MCQs from the same topics',
                'Replace the last long question',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={isAiEditing}
                  onClick={() => setAiPrompt(suggestion)}
                  className="rounded-lg border border-slate-900/[0.08] bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
