import { useRef, useState, type DragEvent } from 'react';
import {
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Plus,
  Send,
  X,
} from 'lucide-react';
import type { AnalysisResult, ChatMessage, UploadedSourceFile } from '../types';
import {
  MAX_FILES_PER_ANALYSIS,
  formatFileSize,
  validateUploadFile,
} from '../utils/testHelpers';

interface AnalyzeStageProps {
  messages: ChatMessage[];
  files: UploadedSourceFile[];
  analysis: AnalysisResult | null;
  isAnalyzing: boolean;
  onAddFiles: (newFiles: UploadedSourceFile[]) => void;
  onRemoveFile: (fileId: string) => void;
  onSendPrompt: (prompt: string) => void;
  onUpdateAnalysis: (updated: AnalysisResult) => void;
  onProceedToSetup: () => void;
  onNotifyError: (message: string) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read text from "${file.name}".`));
    reader.readAsText(file);
  });
}

export function AnalyzeStage({
  messages,
  files,
  analysis,
  isAnalyzing,
  onAddFiles,
  onRemoveFile,
  onSendPrompt,
  onUpdateAnalysis,
  onProceedToSetup,
  onNotifyError,
}: AnalyzeStageProps) {
  const [prompt, setPrompt] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ingestFileList = async (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    if (files.length >= MAX_FILES_PER_ANALYSIS) {
      onNotifyError(`You can attach up to ${MAX_FILES_PER_ANALYSIS} files per analysis.`);
      return;
    }

    let runningBytes = files.reduce((sum, f) => sum + f.size, 0);
    const prepared: UploadedSourceFile[] = [];

    for (const rawFile of Array.from(incoming)) {
      if (files.length + prepared.length >= MAX_FILES_PER_ANALYSIS) {
        onNotifyError(`Reached the ${MAX_FILES_PER_ANALYSIS}-file limit.`);
        break;
      }

      const check = validateUploadFile(
        { name: rawFile.name, size: rawFile.size, type: rawFile.type },
        runningBytes
      );
      if (!check.ok) {
        onNotifyError(check.error);
        continue;
      }

      try {
        if (check.kind === 'text') {
          const textContent = await fileToText(rawFile);
          prepared.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: rawFile.name,
            mimeType: rawFile.type || 'text/plain',
            size: rawFile.size,
            kind: 'text',
            dataBase64: '',
            textContent,
          });
        } else {
          const dataBase64 = await fileToBase64(rawFile);
          const previewUrl =
            check.kind === 'image' ? URL.createObjectURL(rawFile) : undefined;
          prepared.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: rawFile.name,
            mimeType:
              rawFile.type || (check.kind === 'pdf' ? 'application/pdf' : 'image/png'),
            size: rawFile.size,
            kind: check.kind,
            dataBase64,
            previewUrl,
          });
        }
        runningBytes += rawFile.size;
      } catch (err) {
        onNotifyError(err instanceof Error ? err.message : 'Failed to read file.');
      }
    }

    if (prepared.length > 0) {
      onAddFiles(prepared);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void ingestFileList(e.dataTransfer.files);
  };

  const handleSubmit = () => {
    if (isAnalyzing) return;
    if (files.length === 0 && !prompt.trim()) {
      onNotifyError('Attach a PDF, image, or notes file—or type a chapter/topic prompt first.');
      return;
    }
    onSendPrompt(prompt.trim());
    setPrompt('');
  };

  const handleAddTopic = () => {
    if (!analysis) return;
    const cleaned = newTopic.trim();
    if (!cleaned) return;
    if (!analysis.chaptersOrTopics.includes(cleaned)) {
      onUpdateAnalysis({
        ...analysis,
        chaptersOrTopics: [...analysis.chaptersOrTopics, cleaned],
      });
    }
    setNewTopic('');
  };

  const handleRemoveTopic = (topicToRemove: string) => {
    if (!analysis) return;
    onUpdateAnalysis({
      ...analysis,
      chaptersOrTopics: analysis.chaptersOrTopics.filter((t) => t !== topicToRemove),
    });
  };

  return (
    <div
      className="animate-glass-rise mx-auto flex w-full max-w-4xl flex-col gap-5"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Conversational Chat Workspace Panel */}
      <section
        className={`water-glass relative rounded-2xl p-5 sm:p-6 transition-all ${
          isDragging ? 'ring-2 ring-sky-500/60' : ''
        }`}
      >
        {/* Drag overlay indicator */}
        {isDragging ? (
          <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-sky-500/60 bg-white/80 backdrop-blur-md">
            <Paperclip className="h-7 w-7 text-sky-700" aria-hidden="true" />
            <p className="mt-2 font-display text-base font-semibold text-slate-900">
              Drop PDFs, textbook photos, or notes here
            </p>
          </div>
        ) : null}

        {/* Thread Messages */}
        <div className="space-y-5 max-h-[54vh] min-h-[260px] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[84%] rounded-xl px-4 py-3.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white border border-slate-900 shadow-sm'
                    : msg.isError
                      ? 'bg-rose-50/90 text-rose-900 border border-rose-200'
                      : 'bg-white/70 text-slate-800 border border-slate-900/[0.07]'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>

                {/* Attached file summary in user bubble */}
                {msg.files && msg.files.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {msg.files.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center gap-2 rounded-xl bg-white/18 px-2.5 py-1.5 text-xs"
                      >
                        {f.previewUrl ? (
                          <img
                            src={f.previewUrl}
                            alt={f.name}
                            className="h-7 w-7 rounded object-cover"
                          />
                        ) : (
                          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="max-w-[160px] truncate">{f.name}</span>
                        <span className="opacity-75 font-mono">{formatFileSize(f.size)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Structured AI Analysis Card */}
                {msg.analysis ? (
                  <div className="mt-4 space-y-4 border-t border-slate-200/70 pt-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                      <span>
                        <strong className="font-semibold text-slate-900">Subject:</strong>{' '}
                        {msg.analysis.detectedSubject}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-slate-900">Class:</strong>{' '}
                        {msg.analysis.detectedClass}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-slate-900">Language:</strong>{' '}
                        {msg.analysis.languageGuess}
                      </span>
                      {msg.analysis.pageRange ? (
                        <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-900">
                          Pages {msg.analysis.pageRange}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-700">
                        Extracted Topics (click × to remove or add your own)
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {msg.analysis.chaptersOrTopics.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => handleRemoveTopic(topic)}
                            className="water-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 cursor-pointer"
                            aria-label={`Remove topic ${topic}`}
                          >
                            <span>{topic}</span>
                            <X className="h-3 w-3 text-slate-500" aria-hidden="true" />
                          </button>
                        ))}
                      </div>

                      <div className="mt-3 flex items-center gap-2 max-w-sm">
                        <label htmlFor="add-topic-input" className="sr-only">
                          Add topic
                        </label>
                        <input
                          id="add-topic-input"
                          type="text"
                          value={newTopic}
                          onChange={(e) => setNewTopic(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTopic();
                            }
                          }}
                          placeholder="Add chapter or topic…"
                          className="water-pill flex-1 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddTopic}
                          className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-800 shrink-0 cursor-pointer"
                          aria-label="Add topic"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {msg.analysis.confidenceNotes ? (
                      <p className="text-xs text-slate-600">
                        {msg.analysis.confidenceNotes}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <span className="mt-1 px-2 text-[11px] text-slate-500 font-mono tabular-nums">
                {msg.timestamp}
              </span>
            </div>
          ))}

          {isAnalyzing ? (
            <div className="flex items-start">
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-900/[0.07] bg-white/70 px-4 py-3 text-sm text-slate-700">
                <Loader2 className="h-4 w-4 animate-spin text-sky-700" aria-hidden="true" />
                <span>Reading your material and extracting syllabus topics…</span>
              </div>
            </div>
          ) : null}
        </div>

        {/* Proceed CTA when analysis is ready */}
        {analysis && !isAnalyzing ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.07] pt-4">
            <p className="text-xs text-slate-600">
              Ready with <strong className="font-semibold text-slate-900">{analysis.chaptersOrTopics.length}</strong> topic(s) for{' '}
              <strong className="font-semibold text-slate-900">{analysis.detectedSubject}</strong>
            </p>
            <button
              type="button"
              onClick={onProceedToSetup}
              className="water-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <span>Proceed to Test Setup</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </section>

      {/* Staged Attachment Previews */}
      {files.length > 0 ? (
        <div className="flex flex-wrap gap-2.5">
          {files.map((file) => (
            <div
              key={file.id}
              className="water-glass flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-slate-800"
            >
              {file.previewUrl ? (
                <img
                  src={file.previewUrl}
                  alt={file.name}
                  className="h-8 w-8 rounded-lg object-cover border border-slate-900/[0.08]"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/80 border border-slate-900/[0.06] text-sky-700">
                  {file.kind === 'image' ? (
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              )}
              <div className="min-w-0">
                <p className="max-w-[170px] truncate font-semibold text-slate-900">
                  {file.name}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {file.kind.toUpperCase()} · {formatFileSize(file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveFile(file.id)}
                className="water-orb inline-flex h-6 w-6 items-center justify-center rounded-lg text-slate-700 cursor-pointer shrink-0"
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Sleek Glass Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="water-pill flex items-center gap-2 rounded-xl p-1.5"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown"
          className="sr-only"
          onChange={(e) => void ingestFileList(e.target.files)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isAnalyzing}
          className="water-orb inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-800 shrink-0 cursor-pointer"
          aria-label="Attach PDF, image, or notes file"
          title="Attach files"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>

        <label htmlFor="chat-composer-input" className="sr-only">
          Optional focus prompt for AI syllabus analysis
        </label>
        <input
          id="chat-composer-input"
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={isAnalyzing}
          placeholder='Focus or page range… e.g. "Read pages 5 to 12 only"'
          className="min-w-0 flex-1 bg-transparent px-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
        />

        <button
          type="submit"
          disabled={isAnalyzing}
          className="water-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold shrink-0 cursor-pointer"
          aria-label="Analyze uploaded material"
        >
          {isAnalyzing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Analyze</span>
        </button>
      </form>

      <p className="text-center text-xs text-slate-600">
        Drag and drop PDFs, textbook photos (PNG, JPG, WebP), or notes (TXT, MD) · up to 12 MB per file
      </p>
    </div>
  );
}
