import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AiProviderId, AiProviderStatus, AiProviderTestResult } from '../types';
import { fetchProviderStatus, testServerProvider } from '../utils/aiClient';
import {
  AI_PROVIDER_META,
  DEFAULT_PROVIDER_ORDER,
  loadProviderOrder,
  saveProviderOrder,
} from '../utils/aiProviders';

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

  // Server-side AI provider status & fallback priority (ordering only — zero API keys in browser)
  const [providerOrder, setProviderOrder] = useState<AiProviderId[]>(() =>
    loadProviderOrder()
  );
  const [statuses, setStatuses] = useState<Record<AiProviderId, AiProviderStatus | undefined>>(
    {} as Record<AiProviderId, AiProviderStatus | undefined>
  );
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [testingId, setTestingId] = useState<AiProviderId | 'all' | null>(null);
  const [testResults, setTestResults] = useState<
    Record<AiProviderId, AiProviderTestResult | undefined>
  >({} as Record<AiProviderId, AiProviderTestResult | undefined>);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const list = await fetchProviderStatus();
      const map = {} as Record<AiProviderId, AiProviderStatus | undefined>;
      for (const item of list) {
        map[item.id] = item;
      }
      setStatuses(map);
    } catch {
      // Keep prior status map gracefully if offline
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleMoveProvider = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= providerOrder.length) return;
    const next = [...providerOrder];
    const temp = next[index];
    next[index] = next[nextIndex];
    next[nextIndex] = temp;
    setProviderOrder(saveProviderOrder(next));
  };

  const handleResetOrder = () => {
    setProviderOrder(saveProviderOrder([...DEFAULT_PROVIDER_ORDER]));
  };

  const handleTestProvider = async (providerId?: AiProviderId) => {
    setTestingId(providerId || 'all');
    try {
      const results = await testServerProvider(providerId);
      setTestResults((prev) => {
        const next = { ...prev };
        for (const r of results) {
          next[r.id] = r;
        }
        return next;
      });
    } catch (err) {
      if (providerId) {
        setTestResults((prev) => ({
          ...prev,
          [providerId]: {
            id: providerId,
            ok: false,
            latencyMs: 0,
            message: err instanceof Error ? err.message : 'Connection test failed.',
          },
        }));
      }
    } finally {
      setTestingId(null);
    }
  };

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

  const configuredCount = providerOrder.filter((id) => statuses[id]?.configured).length;

  return (
    <div className="animate-glass-rise mx-auto w-full max-w-3xl space-y-5">
      {/* Account & Drive Connection */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="border-b border-slate-900/[0.07] pb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Settings
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Manage your account security, Google Drive connection, and AI fallback order.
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

      {/* Server-Side AI Providers & Automatic Fallback Priority */}
      <section className="water-glass rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-900/[0.07] pb-4 sm:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900/5 border border-slate-900/[0.08] text-slate-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                AI Providers &amp; Automatic Fallback
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                If a provider runs out of credits or fails, requests automatically fall back to the next configured provider below.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshStatus()}
              disabled={loadingStatus}
              className="water-btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
              aria-label="Refresh provider status"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTestProvider()}
              disabled={testingId !== null || configuredCount === 0}
              className="water-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {testingId === 'all' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Test Active</span>
            </button>
          </div>
        </div>

        <ul className="mt-4 divide-y divide-slate-900/[0.06]">
          {providerOrder.map((id, idx) => {
            const meta = AI_PROVIDER_META[id];
            const status = statuses[id];
            const configured = Boolean(status?.configured);
            const test = testResults[id];

            return (
              <li key={id} className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900/[0.06] font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {meta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${
                          configured
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {configured ? 'Configured' : 'Not set'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                      Env: <code className="font-mono text-slate-700">{meta.envVar}</code> · {meta.hint}
                    </p>
                    {test ? (
                      <p
                        className={`mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium ${
                          test.ok ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {test.ok ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {test.message}
                          {test.ok && test.latencyMs > 0 ? ` (${test.latencyMs}ms)` : ''}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pl-9 sm:pl-0 shrink-0">
                  {configured ? (
                    <button
                      type="button"
                      onClick={() => void handleTestProvider(id)}
                      disabled={testingId !== null}
                      className="water-btn-ghost inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {testingId === id ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : null}
                      <span>Test</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleMoveProvider(idx, -1)}
                    disabled={idx === 0}
                    className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    aria-label={`Move ${meta.label} higher in fallback order`}
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveProvider(idx, 1)}
                    disabled={idx === providerOrder.length - 1}
                    className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    aria-label={`Move ${meta.label} lower in fallback order`}
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900/[0.07] bg-slate-50/80 px-3.5 py-3 text-[11.5px] leading-relaxed text-slate-600">
          <p className="min-w-0 flex-1">
            Only provider fallback order is saved in your browser. API keys stay strictly server-side in <strong className="font-semibold text-slate-800">Settings &gt; Secrets</strong> (AI Studio) or <strong className="font-semibold text-slate-800">Vercel → Settings → Environment Variables</strong> when self-hosting from GitHub — never inside browser storage or Firebase.
          </p>
          <button
            type="button"
            onClick={handleResetOrder}
            className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline shrink-0 cursor-pointer"
          >
            Reset order
          </button>
        </div>
      </section>
    </div>
  );
}
