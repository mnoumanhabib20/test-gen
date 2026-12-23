import {
  ArrowRight,
  Cloud,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { AnalysisResult, GeneratedTestPaper, SavedDriveFile } from '../types';
import { computeDashboardMetrics, formatFileSize } from '../utils/testHelpers';

interface DashboardViewProps {
  userName: string;
  driveConnected: boolean;
  connectingDrive: boolean;
  savedFiles: SavedDriveFile[];
  loadingFiles: boolean;
  configuredProviders: number | null;
  totalProviders: number;
  hasActiveAnalysis: boolean;
  analysis: AnalysisResult | null;
  paper: GeneratedTestPaper | null;
  onStartNewTest: () => void;
  onContinueDraft: () => void;
  onConnectDrive: () => void;
  onOpenPreviousTests: () => void;
  onOpenSettings: () => void;
}

export function DashboardView({
  userName,
  driveConnected,
  connectingDrive,
  savedFiles,
  loadingFiles,
  configuredProviders,
  totalProviders,
  hasActiveAnalysis,
  analysis,
  paper,
  onStartNewTest,
  onContinueDraft,
  onConnectDrive,
  onOpenPreviousTests,
  onOpenSettings,
}: DashboardViewProps) {
  const metrics = computeDashboardMetrics(savedFiles);
  const draftLabel = paper
    ? 'Paper Ready'
    : hasActiveAnalysis
      ? 'Analysis Ready'
      : 'None';
  const draftDetail = paper
    ? `${paper.className} · ${paper.questions.length} questions`
    : analysis
      ? `${analysis.detectedClass} · ${analysis.chaptersOrTopics.length} topics`
      : 'Start a new 3-step paper';

  const formatRows = [
    { label: 'PDF Papers', count: metrics.byFormat.pdf, barClass: 'bg-slate-900', icon: FileText },
    { label: 'Word (.docx)', count: metrics.byFormat.docx, barClass: 'bg-sky-600', icon: FileText },
    { label: 'Excel (.xlsx)', count: metrics.byFormat.xlsx, barClass: 'bg-emerald-600', icon: FileSpreadsheet },
  ];

  const maxFormat = Math.max(1, metrics.byFormat.pdf, metrics.byFormat.docx, metrics.byFormat.xlsx);
  const maxClass = Math.max(1, ...metrics.topClasses.map((c) => c.count));

  return (
    <div className="animate-glass-rise mx-auto w-full max-w-5xl space-y-5">
      {/* Executive Welcome Hero Card */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-800">
              Overview Dashboard
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Welcome back, {userName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-xl">
              Generate calibrated exam papers in 3 guided steps — upload &amp; analyze material, configure marks and level, then review or export to Google Drive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {hasActiveAnalysis || paper ? (
              <button
                type="button"
                onClick={onContinueDraft}
                className="water-btn-ghost inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
              >
                <span>Continue Draft</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onStartNewTest}
              className="water-btn-primary inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>Generate New Test</span>
            </button>
          </div>
        </div>
      </section>

      {/* KPI Metrics Grid */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="water-glass rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide">
              Saved Tests
            </span>
            <FolderOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900">
            {driveConnected ? (loadingFiles ? '…' : metrics.totalTests) : '—'}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-500 truncate">
            {driveConnected ? 'In Google Drive folder' : 'Connect Drive to sync'}
          </p>
        </div>

        <div className="water-glass rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide">
              Subjects
            </span>
            <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900">
            {driveConnected ? (loadingFiles ? '…' : metrics.uniqueSubjects) : '—'}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-500 truncate">
            {driveConnected ? 'Unique subjects archived' : 'Tracked from Drive'}
          </p>
        </div>

        <div className="water-glass rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide">
              AI Providers
            </span>
            <ShieldCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900">
            {configuredProviders === null ? '—' : `${configuredProviders}/${totalProviders}`}
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-1 text-[11.5px] font-medium text-sky-800 hover:underline cursor-pointer truncate block"
          >
            Manage fallback order
          </button>
        </div>

        <div className="water-glass rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide">
              Current Draft
            </span>
            <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-lg sm:text-xl font-semibold text-slate-900 truncate">
            {draftLabel}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-500 truncate">
            {draftDetail}
          </p>
        </div>
      </section>

      {/* Analytics Row: Format Breakdown + Top Classes */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="water-glass rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Exports by Format
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live breakdown of files stored in AI_Test_Generator_Tests
          </p>

          {!driveConnected ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center">
              <p className="text-xs text-slate-600">
                Connect Google Drive to view format analytics for your saved tests.
              </p>
              <button
                type="button"
                onClick={onConnectDrive}
                disabled={connectingDrive}
                className="water-btn-primary mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {connectingDrive ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{connectingDrive ? 'Connecting…' : 'Connect Google Drive'}</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {formatRows.map((row) => {
                const Icon = row.icon;
                const widthPct = row.count === 0 ? 0 : Math.max(8, Math.round((row.count / maxFormat) * 100));
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {row.label}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {row.count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.06]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="water-glass rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Tests by Class Level
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Most frequently generated grade levels in your Drive archive
          </p>

          {!driveConnected || metrics.topClasses.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
              <p className="text-xs text-slate-600">
                {driveConnected
                  ? 'No tests saved yet. Click Generate New Test to create your first exam paper.'
                  : 'Grade distribution appears automatically once Drive is connected.'}
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {metrics.topClasses.map((item) => {
                const widthPct = Math.max(10, Math.round((item.count / maxClass) * 100));
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate">{item.label}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.06]">
                      <div
                        className="h-full rounded-full bg-sky-700 transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Saved Tests + Quick Actions */}
      <section className="water-glass rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/[0.07] pb-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Saved Tests
            </h2>
            <p className="text-xs text-slate-500">
              Latest exam papers archived to Google Drive
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPreviousTests}
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:text-sky-950 cursor-pointer"
          >
            <span>Open Previous Tests</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {!driveConnected ? (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-50/80 border border-slate-900/[0.06] px-4 py-4">
            <p className="text-xs text-slate-600">
              Sign in with Google Drive to sync and inspect your recent papers across sessions.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSettings}
                className="water-btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                onClick={onConnectDrive}
                disabled={connectingDrive}
                className="water-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connect Drive</span>
              </button>
            </div>
          </div>
        ) : metrics.recentTests.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No archived papers yet. Export a generated test to see it here.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-900/[0.06]">
            {metrics.recentTests.map((file) => (
              <li
                key={file.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    {file.meta.subjectName} — {file.meta.className}
                  </p>
                  <p className="truncate text-[11.5px] text-slate-500">
                    {file.meta.schoolName} {file.meta.dateStr ? `· ${file.meta.dateStr}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase text-slate-700">
                    {file.meta.extension}
                  </span>
                  {file.size ? (
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      {formatFileSize(Number(file.size))}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
