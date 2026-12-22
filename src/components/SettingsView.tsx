import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';

interface SettingsViewProps {
  user: User | null;
  hasDriveToken: boolean;
  driveConnected: boolean;
  connectingDrive: boolean;
  onConnectDrive: () => void;
  onOpenAuth: () => void;
  onUpdatePassword: (newPassword: string) => Promise<void>;
}

export function SettingsView({
  user,
  hasDriveToken,
  driveConnected,
  connectingDrive,
  onConnectDrive,
  onOpenAuth,
  onUpdatePassword,
}: SettingsViewProps) {
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      await onUpdatePassword(newPassword);
      setNewPassword('');
      setSuccess('Your password has been updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-glass-rise mx-auto w-full max-w-3xl space-y-5">
      {/* Account & Drive Connection */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="border-b border-slate-900/[0.07] pb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Settings
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Manage your account security and Google Drive connection.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/5 border border-slate-900/[0.08] text-slate-700 shrink-0">
              <UserIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user ? user.displayName || user.email || 'Signed-in Account' : 'Guest Mode'}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                {user
                  ? `${user.email || ''} · ${hasDriveToken && driveConnected ? 'Google Drive connected' : 'Drive not connected'}`
                  : 'Sign in with Email or Google to sync your account and Drive.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="water-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                <span>Login / Sign up</span>
              </button>
            ) : !hasDriveToken || !driveConnected ? (
              <button
                type="button"
                onClick={onConnectDrive}
                disabled={connectingDrive}
                className="water-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{connectingDrive ? 'Connecting…' : 'Connect Google Drive'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Drive Connected</span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Password Update Section (asks only for New Password) */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-slate-900">
            Change Password
          </h3>
        </div>
        {user ? (
          <p className="mt-1 text-xs text-slate-600">
            Enter a new password for your account (at least 6 characters).
          </p>
        ) : null}

        {user ? (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="mt-4 max-w-md space-y-3" noValidate>
            <div>
              <label htmlFor="settings-new-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                New Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="settings-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={saving}
                  placeholder="Enter new password"
                  className="water-pill w-full rounded-lg py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-800"
              >
                {error}
              </div>
            ) : null}

            {success ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-900"
              >
                {success}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={saving || newPassword.length === 0}
              className="water-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer disabled:opacity-55"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{saving ? 'Updating…' : 'Update Password'}</span>
            </button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Sign in with Email or Google to set or change your account password.
          </p>
        )}
      </section>

      {/* AI Configuration Security Notice (no raw API key inputs) */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900/5 border border-slate-900/[0.08] text-slate-700">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              AI Provider Configuration
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              AI syllabus analysis, test generation, and AI editing run securely through the app&apos;s server-side Gemini connection configured in the host environment&apos;s <strong className="font-semibold text-slate-800">Settings &gt; Secrets</strong> panel. Personal API keys for third-party providers (Gemini, OpenAI, Claude, Grok, or custom URLs) are intentionally not entered or synced inside the app so secret credentials are never exposed in client browsers or database records.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
