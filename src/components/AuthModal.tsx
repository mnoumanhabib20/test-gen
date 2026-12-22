import { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  isGoogleLoading: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailSignup: (params: { name?: string; email: string; password: string }) => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
  externalError?: string | null;
}

export function AuthModal({
  open,
  initialMode = 'login',
  isGoogleLoading,
  onClose,
  onGoogleSignIn,
  onEmailLogin,
  onEmailSignup,
  onForgotPassword,
  externalError,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setInfo(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const busy = submitting || resetting || isGoogleLoading;
  const activeError = error || externalError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onEmailLogin(trimmedEmail, password);
      } else {
        await onEmailSignup({
          name: name.trim() || undefined,
          email: trimmedEmail,
          password,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    setInfo(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your email address above first so we can send a reset link.');
      return;
    }
    setResetting(true);
    try {
      await onForgotPassword(trimmedEmail);
      setInfo(`Password reset link sent to ${trimmedEmail}. Check your inbox or spam folder.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="animate-glass-rise relative w-full max-w-[440px] rounded-2xl overflow-hidden bg-white/92 backdrop-blur-2xl border border-white ring-1 ring-slate-900/[0.08] shadow-[0_32px_72px_-16px_rgba(15,23,42,0.28)]">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="water-orb absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-50"
          aria-label="Close login dialog"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="p-6 sm:p-8">
          {/* Brand Lockup */}
          <div className="flex items-start gap-3 pr-10">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm"
              aria-hidden="true"
            >
              <Layers className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-semibold leading-tight text-slate-900"
              >
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="mt-0.5 text-xs leading-snug text-slate-500">
                {mode === 'login'
                  ? 'Sign in to Clarity Test Assessment Workspace'
                  : 'Start generating print-ready exams in minutes'}
              </p>
            </div>
          </div>

          {/* Segmented Tab Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-900/[0.08] bg-slate-900/[0.04] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              disabled={busy}
              onClick={() => {
                setMode('login');
                setError(null);
                setInfo(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/[0.06]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              disabled={busy}
              onClick={() => {
                setMode('signup');
                setError(null);
                setInfo(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/[0.06]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3.5" noValidate>
            {mode === 'signup' ? (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Full Name <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <div className="relative">
                  <UserIcon
                    className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={busy}
                    placeholder="e.g. Ayesha Khan"
                    className="water-pill w-full rounded-lg py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  placeholder="you@school.edu"
                  className="water-pill w-full rounded-lg py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => void handleReset()}
                    disabled={busy}
                    className="text-[11.5px] font-medium text-sky-700 hover:text-sky-900 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {resetting ? 'Sending…' : 'Forgot password?'}
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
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

            {mode === 'signup' ? (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={busy}
                    placeholder="Re-enter your password"
                    className="water-pill w-full rounded-lg py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            {activeError ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs leading-relaxed text-rose-800"
              >
                {activeError}
              </div>
            ) : null}

            {info ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs leading-relaxed text-emerald-900"
              >
                {info}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="water-btn-primary mt-1 inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {mode === 'login'
                  ? submitting
                    ? 'Signing in…'
                    : 'Sign In with Email'
                  : submitting
                    ? 'Creating account…'
                    : 'Create Account'}
              </span>
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-900/[0.08]" aria-hidden="true" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              or
            </span>
            <span className="h-px flex-1 bg-slate-900/[0.08]" aria-hidden="true" />
          </div>

          {/* Continue with Google (also links Drive folder) */}
          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            disabled={busy}
            className="gsi-material-button w-full"
          >
            {isGoogleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-600" aria-hidden="true" />
            ) : (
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
            )}
            <span>{isGoogleLoading ? 'Connecting Google Drive…' : 'Continue with Google'}</span>
          </button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Google sign-in also connects your Drive tests folder</span>
          </p>
        </div>
      </div>
    </div>
  );
}
