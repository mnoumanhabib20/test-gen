import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FolderOpen,
  RefreshCw,
  Search,
  Trash2,
  X,
  CloudOff,
} from 'lucide-react';
import type { SavedDriveFile } from '../types';
import {
  DRIVE_FOLDER_NAME,
  filterSavedTests,
  formatFileSize,
} from '../utils/testHelpers';
import { ConfirmModal } from './ConfirmModal';

interface SavedTestsDrawerProps {
  open: boolean;
  files: SavedDriveFile[];
  loading: boolean;
  error: string | null;
  needsReconnect: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onReconnect: () => void;
  onDownload: (file: SavedDriveFile) => Promise<void>;
  onDelete: (file: SavedDriveFile) => Promise<void>;
}

export function SavedTestsDrawer({
  open,
  files,
  loading,
  error,
  needsReconnect,
  onClose,
  onRefresh,
  onReconnect,
  onDownload,
  onDelete,
}: SavedTestsDrawerProps) {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedDriveFile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => {
      if (f.meta.className) set.add(f.meta.className);
    });
    return Array.from(set).sort();
  }, [files]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => {
      if (f.meta.subjectName) set.add(f.meta.subjectName);
    });
    return Array.from(set).sort();
  }, [files]);

  const filtered = useMemo(
    () => filterSavedTests(files, { query, classFilter, subjectFilter }),
    [files, query, classFilter, subjectFilter]
  );

  if (!open) return null;

  const handleDownload = async (file: SavedDriveFile) => {
    setDownloadingId(file.id);
    try {
      await onDownload(file);
    } finally {
      setDownloadingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDelete(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className="no-print fixed inset-0 z-40 flex justify-end bg-slate-900/15 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label="Saved Tests in Google Drive"
      >
        <div
          className="fixed inset-0"
          onClick={onClose}
          aria-hidden="true"
        />

        <aside className="water-glass relative z-10 flex h-full w-full max-w-lg flex-col rounded-l-[32px] p-5 sm:p-6">
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-4 border-b border-white/70 pb-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                My Saved Tests
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 truncate">
                Google Drive / <span className="font-mono">{DRIVE_FOLDER_NAME}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="water-orb inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-700 cursor-pointer"
                aria-label="Refresh saved tests"
                title="Refresh"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="water-orb inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-700 cursor-pointer"
                aria-label="Close saved tests drawer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="mt-4 space-y-3">
            <div className="water-pill flex items-center gap-2.5 rounded-full px-4 py-2.5">
              <Search className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <label htmlFor="saved-tests-search" className="sr-only">
                Search saved tests
              </label>
              <input
                id="saved-tests-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by class, subject, or school…"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="filter-class" className="sr-only">
                  Filter by class
                </label>
                <select
                  id="filter-class"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="water-pill w-full rounded-full px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none"
                >
                  <option value="all">All Classes</option>
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-subject" className="sr-only">
                  Filter by subject
                </label>
                <select
                  id="filter-subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="water-pill w-full rounded-full px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none"
                >
                  <option value="all">All Subjects</option>
                  {subjectOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Reconnect Banner */}
          {needsReconnect ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/75 px-4 py-3 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Drive session expired. Reconnect to view or save files.</span>
              </div>
              <button
                type="button"
                onClick={onReconnect}
                className="rounded-full bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white shrink-0 cursor-pointer"
              >
                Reconnect
              </button>
            </div>
          ) : null}

          {error && !needsReconnect ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          ) : null}

          {/* Files List */}
          <div className="mt-4 flex-1 overflow-y-auto pr-1">
            {loading && files.length === 0 ? (
              <div className="space-y-3 py-4">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-2xl bg-white/35 animate-pulse border border-white/60"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <span className="water-orb flex h-12 w-12 items-center justify-center rounded-full text-slate-600">
                  <FolderOpen className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-semibold text-slate-800">
                  {files.length === 0 ? 'No saved tests yet' : 'No matching tests'}
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-600">
                  {files.length === 0
                    ? 'Generate an exam paper and export it to automatically save it in your Google Drive folder.'
                    : 'Try clearing the search query or switching class and subject filters.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/70">
                {filtered.map((file) => (
                  <li key={file.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {file.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <span>{file.meta.className}</span>
                          <span aria-hidden="true">·</span>
                          <span>{file.meta.subjectName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="uppercase font-mono">{file.meta.extension}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                        {file.meta.dateStr || file.createdTime ? (
                          <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                            {file.meta.dateStr ||
                              (file.createdTime ? file.createdTime.slice(0, 10) : '')}
                            {file.meta.schoolName ? ` · ${file.meta.schoolName}` : ''}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          disabled={downloadingId === file.id}
                          className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-full text-sky-800 cursor-pointer"
                          aria-label={`Download ${file.name}`}
                          title="Download"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {file.webViewLink ? (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
                            aria-label={`Open ${file.name} in Google Drive`}
                            title="Open in Drive"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setPendingDelete(file)}
                          className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-full text-rose-700 cursor-pointer"
                          aria-label={`Delete ${file.name}`}
                          title="Delete from Drive"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete test from Google Drive?"
        description={
          pendingDelete
            ? `This will permanently delete "${pendingDelete.name}" from your AI_Test_Generator_Tests folder in Google Drive. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete file"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
