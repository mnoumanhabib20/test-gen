import { Cloud, CloudOff, Layers, Menu } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppStep } from '../types';

interface TopBarProps {
  step: AppStep;
  user: User | null;
  hasDriveToken: boolean;
  driveConnected: boolean;
  driveNeedsReconnect: boolean;
  onGoHome: () => void;
  onOpenMobileMenu: () => void;
  onReconnectDrive: () => void;
}

const STEP_LABELS: Record<AppStep, string> = {
  dashboard: 'Dashboard',
  analyze: 'Generate New Test',
  configure: 'Generate New Test',
  preview: 'Generate New Test',
  history: 'Previous Tests',
  settings: 'Settings',
};

const SUBSTEP_LABELS: Partial<Record<AppStep, string>> = {
  analyze: 'Step 1: Analyze',
  configure: 'Step 2: Setup',
  preview: 'Step 3: Paper',
};

export function TopBar({
  step,
  user,
  hasDriveToken,
  driveConnected,
  driveNeedsReconnect,
  onGoHome,
  onOpenMobileMenu,
  onReconnectDrive,
}: TopBarProps) {
  const substep = SUBSTEP_LABELS[step];

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b px-3.5 sm:px-6 water-glass-bar">
      {/* Left: Mobile hamburger + clickable brand, Desktop breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="water-orb lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-800 shrink-0 cursor-pointer"
          aria-label="Open navigation menu"
          title="Menu"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="flex lg:hidden items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-900/[0.05] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 cursor-pointer shrink-0"
          aria-label="Go to Dashboard"
          title="Go to Dashboard"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white shrink-0"
            aria-hidden="true"
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-sm font-semibold text-slate-900 whitespace-nowrap">
            Clarity Test
          </span>
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden lg:flex items-center gap-2 text-[13px] min-w-0"
        >
          <button
            type="button"
            onClick={onGoHome}
            className="text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            Workspace
          </button>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="truncate font-semibold text-slate-900">
            {STEP_LABELS[step]}
          </span>
          {substep ? (
            <>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="truncate text-xs font-medium text-slate-600">
                {substep}
              </span>
            </>
          ) : null}
        </nav>
      </div>

      {/* Right: Clean Drive action/status */}
      <div className="flex items-center gap-2 shrink-0">
        {!user || !hasDriveToken ? (
          <button
            type="button"
            onClick={onReconnectDrive}
            className="water-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 whitespace-nowrap shrink-0 cursor-pointer hover:bg-amber-100"
            aria-label="Reconnect Google Drive"
          >
            <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reconnect</span>
          </button>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
            aria-live="polite"
          >
            <Cloud
              className={`h-3.5 w-3.5 ${driveConnected ? 'text-emerald-600' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {driveConnected ? 'Drive Connected' : 'Syncing Drive'}
            </span>
          </span>
        )}
      </div>
    </header>
  );
}
