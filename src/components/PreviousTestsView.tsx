import { useMemo, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  FolderOpen,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { SavedDriveFile } from '../types';
import {
  DRIVE_FOLDER_NAME,
  filterSavedTests,
  formatFileSize,
} from '../utils/testHelpers';
import { ConfirmModal } from './ConfirmModal';

interface PreviousTestsViewProps {
  driveConnected: boolean;
  needsReconnect: boolean;
  connecting: boolean;
  files: SavedDriveFile[];
  loading: boolean;
  error: string | null;
  onConnectDrive: () => void;
  onRefresh: () => void;
  onDownload: (file: SavedDriveFile) => Promise<void>;
  onDelete: (file: SavedDriveFile) => Promise<void>;
}

export function PreviousTestsView({
  driveConnected,
  needsReconnect,
  connecting,
  files,
  loading,
  error,
  onConnectDrive,
  onRefresh,
  onDownload,
  onDelete,
}: PreviousTestsViewProps) {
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

  if (!driveConnected || needsReconnect) {
    return (
      <div className="animate-glass-rise mx-auto w-full max-w-4xl">
        <section className="water-glass rounded-2xl p-8 sm:p-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/5 border border-slate-900/[0.08] text-sky-700">
            <Cloud className="h-6 w-6" aria-hidden="true" />
          </span>

          <h2 className="mt-5 font-display text-xl font-semibold text-slate-900">
            {needsReconnect ? 'Reconnect Google Drive' : 'Connect Google Drive to view previous tests'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {needsReconnect
              ? 'Your Google Drive session expired. Sign in with Google again to browse, download, or delete saved tests.'
              : `Every exported PDF, Word, and Excel paper is automatically archived inside your private `}
            {!needsReconnect ? (
              <span className="font-mono text-xs text-slate-800">{DRIVE_FOLDER_NAME}</span>
            ) : null}
            {!needsReconnect ? ' folder once connected.' : ''}
          </p>

          {error ? (
            <div className="mx-auto mt-4 max-w-md rounded-xl border border-amber-300/90 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900">
              {error}
            </div>
          ) : null}

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={onConnectDrive}
              disabled={connecting}
              className="gsi-material-button"
            >
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{connecting ? 'Connecting Google Drive…' : 'Connect Google Drive'}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <>
      <div className="animate-glass-rise mx-auto w-full max-w-4xl">
        <section className="water-glass rounded-2xl p-6 sm:p-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/[0.07] pb-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Previous Tests
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Google Drive / <span className="font-mono">{DRIVE_FOLDER_NAME}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="font-mono tabular-nums">{files.length} file(s)</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="water-btn-ghost inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="mt-5 grid gap-3 sm:grid-cols-12">
            <div className="water-pill sm:col-span-6 flex items-center gap-2.5 rounded-lg px-3.5 py-2">
              <Search className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <label htmlFor="prev-tests-search" className="sr-only">
                Search previous tests
              </label>
              <input
                id="prev-tests-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by class, subject, or school…"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="prev-filter-class" className="sr-only">
                Filter by class
              </label>
              <select
                id="prev-filter-class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="water-pill w-full rounded-lg px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none"
              >
                <option value="all">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="prev-filter-subject" className="sr-only">
                Filter by subject
              </label>
              <select
                id="prev-filter-subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="water-pill w-full rounded-lg px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none"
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

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          ) : null}

          {/* Files List */}
          <div className="mt-5">
            {loading && files.length === 0 ? (
              <div className="space-y-3 py-2">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-16 rounded-xl bg-slate-900/[0.04] animate-pulse"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-900/[0.1] py-14 text-center">
                <FolderOpen className="h-7 w-7 text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  {files.length === 0 ? 'No previous tests saved yet' : 'No matching tests'}
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  {files.length === 0
                    ? 'Generate and export an exam paper to automatically archive it in Google Drive.'
                    : 'Try clearing the search query or filters.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-900/[0.06]">
                {filtered.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {file.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                        <span>{file.meta.className}</span>
                        <span aria-hidden="true">·</span>
                        <span>{file.meta.subjectName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono uppercase">{file.meta.extension}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatFileSize(file.size)}
                        </span>
                        {file.meta.dateStr || file.createdTime ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {file.meta.dateStr ||
                                (file.createdTime ? file.createdTime.slice(0, 10) : '')}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDownload(file)}
                        disabled={downloadingId === file.id}
                        className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-sky-800 cursor-pointer"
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
                          className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700"
                          aria-label={`Open ${file.name} in Google Drive`}
                          title="Open in Drive"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setPendingDelete(file)}
                        className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 cursor-pointer"
                        aria-label={`Delete ${file.name}`}
                        title="Delete from Drive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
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
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
