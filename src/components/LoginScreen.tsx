import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Search,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { adminFetchItems, loginStudent } from '../lib/api';
import { isAdminShortcutId, isValidStudentId, normalizeStudentId } from '../lib/utils';
import type { AdminItem } from '../types';
import { Wordmark } from './Wordmark';

interface LoginScreenProps {
  initialAdminMode?: boolean;
  sharedItemId?: string | null;
  isOnline: boolean;
  onStudentLogin: (studentId: string) => void;
  onAdminLogin: (adminKey: string, items: AdminItem[]) => void;
}

export function LoginScreen({
  initialAdminMode = false,
  sharedItemId,
  isOnline,
  onStudentLogin,
  onAdminLogin,
}: LoginScreenProps) {
  const [step, setStep] = useState<'student' | 'admin'>(initialAdminMode ? 'admin' : 'student');
  const [btId, setBtId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAdminMode) {
      setStep('admin');
      setError(null);
    }
  }, [initialAdminMode]);

  const handleStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = normalizeStudentId(btId);
    if (!normalized) {
      setError('Enter your BT ID to continue.');
      return;
    }

    const adminShortcut = isAdminShortcutId(normalized);
    if (!adminShortcut && !isValidStudentId(normalized)) {
      setError('Enter a valid BT ID (e.g., 24BT0076, 25BT104, or 26BT0219).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginStudent(normalized);
      if (!res.ok) {
        setError(res.error || 'Could not sign in. Please try again.');
        return;
      }
      if (res.isAdmin) {
        setStep('admin');
        setPassword('');
        setError(null);
        return;
      }
      onStudentLogin(normalized);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminShortcut = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginStudent('ADMIN');
      if (!res.ok) {
        setError(res.error || 'Could not open admin sign-in.');
        return;
      }
      setStep('admin');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError('Enter the admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminFetchItems(password);
      if (!res.ok) {
        setError(res.error || 'Wrong password.');
        return;
      }
      onAdminLogin(password, res.items || []);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToStudent = () => {
    setStep('student');
    setPassword('');
    setError(null);
    if (window.location.hash === '#admin' || window.location.hash.startsWith('#admin/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:grid lg:grid-cols-12">
      {/* Left / Top Brand Panel */}
      <div className="bg-steel text-white px-6 pt-10 pb-12 sm:px-10 lg:col-span-5 xl:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-14 xl:p-16 rounded-b-[32px] lg:rounded-b-none lg:rounded-r-[36px] shadow-(--shadow-header)">
        <div>
          <Wordmark tone="light" size="lg" />
        </div>

        <div className="mt-8 lg:mt-0 max-w-lg">
          <h1 className="text-[1.75rem] sm:text-[2.25rem] xl:text-[2.65rem] font-bold leading-[1.15] tracking-[-0.02em] text-balance">
            Reuniting campus belongings, fast.
          </h1>
          <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed text-white/85">
            Report lost or found items, spot likely matches automatically, and connect directly with
            fellow students across campus.
          </p>

          <div className="hidden lg:grid grid-cols-2 gap-4 mt-10 pt-8 border-t border-white/15">
            <div>
              <div className="h-10 w-10 rounded-xl bg-white/12 flex items-center justify-center mb-3">
                <Search className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold">Smart match scoring</p>
              <p className="text-xs text-white/75 mt-1 leading-relaxed">
                Pairs opposite reports sharing the same category, location, and title words.
              </p>
            </div>
            <div>
              <div className="h-10 w-10 rounded-xl bg-white/12 flex items-center justify-center mb-3">
                <ShieldCheck className="h-5 w-5 text-[#FFC2B4]" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold">Campus-only privacy</p>
              <p className="text-xs text-white/75 mt-1 leading-relaxed">
                Student IDs are never shown publicly on the student feed.
              </p>
            </div>
          </div>
        </div>

        <p className="hidden lg:block text-xs text-white/65">
          Campus Lost &amp; Found · Protected with 4-digit return PINs
        </p>
      </div>

      {/* Right / Auth Form Area */}
      <main className="flex-1 flex flex-col justify-center px-4 py-8 sm:px-8 lg:col-span-7 xl:col-span-6 lg:p-14">
        <div className="w-full max-w-md mx-auto">
          {!isOnline && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2.5 rounded-2xl bg-coral-soft text-coral-ink px-4 py-3 text-sm font-medium"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>You are offline. Reconnect to sign in.</span>
            </div>
          )}

          {sharedItemId && step === 'student' && (
            <div className="mb-4 rounded-2xl bg-steel-soft text-steel-ink px-4 py-3 text-sm">
              Sign in with your BT ID to view the shared item.
            </div>
          )}

          <div className="bg-surface rounded-[24px] p-6 sm:p-8 shadow-(--shadow-card)">
            {step === 'student' ? (
              <>
                <h2 className="text-xl sm:text-2xl font-bold text-ink">Student sign in</h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Enter your BT ID to browse reports and post updates. No campus code is needed to
                  browse.
                </p>

                <form onSubmit={handleStudentSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="bt-id-input"
                      className="block text-sm font-medium text-ink mb-1.5"
                    >
                      BT ID
                    </label>
                    <input
                      id="bt-id-input"
                      type="text"
                      value={btId}
                      onChange={(e) => {
                        setBtId(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="e.g. 24BT0076"
                      autoComplete="username"
                      autoCapitalize="characters"
                      spellCheck={false}
                      disabled={submitting}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'login-error' : 'bt-id-hint'}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-canvas border border-slate-200 text-ink text-base font-medium placeholder:text-ink-muted focus:border-steel focus:bg-white transition-colors"
                    />
                    <p id="bt-id-hint" className="mt-1.5 text-xs text-ink-muted">
                      Accepts 24BT, 25BT, or 26BT followed by 3–4 digits. Spaces and case are ignored.
                    </p>
                  </div>

                  {error && (
                    <p
                      id="login-error"
                      role="alert"
                      className="rounded-xl bg-danger-soft text-danger px-3.5 py-2.5 text-sm font-medium"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !isOnline}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      'Checking...'
                    ) : (
                      <>
                        Continue
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center">
                  <button
                    type="button"
                    disabled={submitting || !isOnline}
                    onClick={handleAdminShortcut}
                    className="min-h-[44px] px-3 text-sm font-medium text-steel hover:text-steel-dark hover:underline underline-offset-4 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Signing in as admin?
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleBackToStudent}
                  disabled={submitting}
                  className="min-h-[44px] -ml-2 px-2 mb-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to student sign in
                </button>

                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-steel-soft text-steel flex items-center justify-center shrink-0">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-ink">Admin access</h2>
                    <p className="text-xs text-ink-muted">
                      Password is kept in memory only for this session.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="admin-password-input"
                      className="block text-sm font-medium text-ink mb-1.5"
                    >
                      Admin password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-password-input"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Enter admin password"
                        autoComplete="current-password"
                        autoFocus
                        disabled={submitting}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'admin-login-error' : undefined}
                        className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-canvas border border-slate-200 text-ink text-base placeholder:text-ink-muted focus:border-steel focus:bg-white transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      id="admin-login-error"
                      role="alert"
                      className="rounded-xl bg-danger-soft text-danger px-3.5 py-2.5 text-sm font-medium"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !isOnline}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? 'Verifying...' : 'Open Admin Panel'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
