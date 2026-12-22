import { Cloud, CloudOff, FolderOpen, Layers, LogOut, Settings } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppStep } from '../types';

interface TopBarProps {
  step: AppStep;
  user: User | null;
  hasDriveToken: boolean;
  driveConnected: boolean;
  driveNeedsReconnect: boolean;
  savedCount: number | null;
  onOpenSavedTests: () => void;
  onOpenSettings: () => void;
  onReconnectDrive: () => void;
  onSignOut: () => void;
}

const STEP_LABELS: Record<AppStep, string> = {
  analyze: 'Material Analysis',
  configure: 'Test Setup',
  preview: 'Exam Paper',
  history: 'Previous Tests',
  settings: 'Settings',
};

export function TopBar({
  step,
  user,
  hasDriveToken,
  driveConnected,
  driveNeedsReconnect,
  savedCount,
  onOpenSavedTests,
  onOpenSettings,
  onReconnectDrive,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b px-4 sm:px-6 water-glass-bar">
      {/* Left: Mobile brand + desktop breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white"
            aria-hidden="true"
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-sm font-semibold text-slate-900 whitespace-nowrap">
            Clarity Test
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
        </div>

        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 text-xs sm:text-[13px] min-w-0">
          <span className="hidden lg:inline text-slate-500 whitespace-nowrap">
            Workspace
          </span>
          <span className="hidden lg:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="truncate font-semibold text-slate-900">
            {STEP_LABELS[step]}
          </span>
        </nav>
      </div>

      {/* Right: Crisp Action Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {!user || !hasDriveToken ? (
          <button
            type="button"
            onClick={onReconnectDrive}
            className="water-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Connect Google Drive"
          >
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Connect Drive</span>
            <span className="sm:hidden">Drive</span>
          </button>
        ) : driveNeedsReconnect ? (
          <button
            type="button"
            onClick={onReconnectDrive}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 sm:px-3 text-xs font-semibold text-amber-900 whitespace-nowrap shrink-0 cursor-pointer hover:bg-amber-100"
            aria-label="Reconnect Google Drive"
          >
            <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reconnect</span>
          </button>
        ) : (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
            aria-live="polite"
          >
            <Cloud
              className={`h-3.5 w-3.5 ${driveConnected ? 'text-emerald-600' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span>{driveConnected ? 'Drive Connected' : 'Syncing Drive'}</span>
          </span>
        )}

        <button
          type="button"
          onClick={onOpenSavedTests}
          className={`water-orb lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer shrink-0 ${
            step === 'history' ? 'text-sky-700 ring-1 ring-sky-500/40' : 'text-slate-700'
          }`}
          aria-label="Previous Tests"
          title={typeof savedCount === 'number' ? `Previous Tests (${savedCount})` : 'Previous Tests'}
        >
          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`water-orb lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer shrink-0 ${
            step === 'settings' ? 'text-sky-700 ring-1 ring-sky-500/40' : 'text-slate-700'
          }`}
          aria-label="Settings"
          title="Settings"
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="water-orb lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 cursor-pointer shrink-0"
          aria-label={user ? 'Sign out' : 'Back to sign-in screen'}
          title={user ? 'Sign out' : 'Back to sign-in'}
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
