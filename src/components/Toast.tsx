import { CheckCircle2, AlertCircle, Info, ExternalLink, X } from 'lucide-react';
import type { ToastNotice } from '../types';

interface ToastProps {
  toast: ToastNotice | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? AlertCircle
        : Info;

  const iconColor =
    toast.tone === 'success'
      ? 'text-emerald-700'
      : toast.tone === 'error'
        ? 'text-rose-700'
        : 'text-sky-700';

  return (
    <div
      className="no-print fixed bottom-5 left-1/2 z-50 w-[min(92vw,540px)] -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <div className="water-glass flex items-center gap-3 rounded-full px-4 py-3 text-sm text-slate-900">
        <Icon className={`h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
        <p className="min-w-0 flex-1 text-xs sm:text-sm font-medium leading-snug">
          {toast.message}
        </p>
        {toast.linkUrl ? (
          <a
            href={toast.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-white/50 whitespace-nowrap shrink-0"
          >
            <span>{toast.linkLabel || 'Open'}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-700 shrink-0 cursor-pointer"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
