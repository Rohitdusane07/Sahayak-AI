import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, ArrowRight, Sparkles, AlertCircle, CheckCircle2, Loader2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import LazyRobot3D from '@/components/LazyRobot3D';
import AmbientBackground from '@/components/AmbientBackground';
import ThemeToggle from '@/components/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'bg-night-700' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-400' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#00E5FF]' };
  return { score: 4, label: 'Strong', color: 'bg-ok' };
}

export default function AuthPage({ initialMode = 'login' }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('SaaS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/app';

  // Sync mode when switching between /login and /register routes
  useEffect(() => {
    setMode(initialMode);
    setError('');
    setInfo('');
  }, [initialMode]);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const emailTrim = email.trim();
    if (mode !== 'reset' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) return setError('Full name must be at least 2 characters.');
      if (companyName.trim().length < 2) return setError('Company/Startup name is required.');
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return setError('Password must be at least 8 characters and include a letter and a number.');
      }
      if (password !== confirmPassword) {
        return setError('Passwords do not match.');
      }
      if (!acceptTerms) {
        return setError('Please accept the Terms and Conditions to create your account.');
      }
    }

    if (mode === 'reset') {
      if (!resetToken.trim()) return setError('Please paste the reset token.');
      if (password.length < 6) return setError('New password must be at least 6 characters.');
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(emailTrim, password, rememberMe);
        navigate(redirectTo, { replace: true });
      } else if (mode === 'register') {
        await register({ name: name.trim(), email: emailTrim, password, companyName: companyName.trim(), industry });
        navigate('/app', { replace: true });
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string; debugResetToken?: string }>('/auth/forgot-password', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ email: emailTrim }),
        });
        if (res.debugResetToken) {
          setResetToken(res.debugResetToken);
          setMode('reset');
          setInfo('Reset token generated for development — enter your new password below.');
        } else {
          setInfo(res.message);
        }
      } else {
        const res = await apiRequest<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ token: resetToken.trim(), newPassword: password }),
        });
        setPassword('');
        setMode('login');
        setInfo(res.message);
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setBusy(true);
    try {
      await login('admin@sahayak.ai', 'Sahayak@123', true);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Demo login failed. Make sure the backend server is running.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackground intensity="hero" />
      <div className="fixed right-5 top-5 z-20">
        <ThemeToggle />
      </div>

      <div className="grid w-full max-w-5xl items-center gap-12 lg:grid-cols-2">
        <div className="hidden lg:block">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded border border-night-700 bg-night-900">
              <Bot className="h-5 w-5 text-[#00E5FF]" />
            </div>
            <span className="font-mono text-sm font-semibold tracking-[0.16em]">SAHAYAK AI</span>
          </Link>
          <h1 className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight">
            RAG-first AI support for <span className="rgb-stroke-text">growing startups</span>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
            Every workspace is strictly isolated in MongoDB. Manage your documents, leads, conversations, and tickets with real-time updates.
          </p>
          <div className="mt-4 max-w-sm">
            <LazyRobot3D state={busy ? 'thinking' : error ? 'error' : 'idle'} height={320} scale={0.9} interactive />
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="glass-card flowing-border p-8"
        >
          <div className="mb-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00E5FF]">
              {mode === 'login' ? 'AUTHENTICATION' : mode === 'register' ? 'NEW STARTUP WORKSPACE' : 'PASSWORD RECOVERY'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
              {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : mode === 'forgot' ? 'Forgot Password' : 'Reset Password'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {mode === 'login'
                ? 'Access your Sahayak AI dashboard'
                : mode === 'register'
                  ? 'Register your startup and launch your AI assistant'
                  : mode === 'forgot'
                    ? 'Enter your email to generate a secure reset token'
                    : 'Enter your reset token and choose a new password'}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex items-start gap-2 rounded border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
          {info && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex items-start gap-2 rounded border border-ok/35 bg-ok/10 p-3 text-xs text-ok"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="break-all">{info}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Full Name *</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="input-dark mt-1"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Company / Startup *</span>
                    <input
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Labs"
                      className="input-dark mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Industry</span>
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="SaaS"
                      className="input-dark mt-1"
                    />
                  </label>
                </div>
              </>
            )}

            {mode === 'reset' && (
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Reset Token *</span>
                <input
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="input-dark mt-1 font-mono text-xs"
                />
              </label>
            )}

            {mode !== 'reset' && (
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Email Address *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="input-dark mt-1"
                />
              </label>
            )}

            {mode !== 'forgot' && (
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {mode === 'reset' ? 'New Password *' : 'Password *'}
                </span>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Min 8 chars, letter + number' : '••••••••'}
                    className="input-dark pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted transition-colors hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'register' && password && (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className={`h-1 flex-1 rounded-sm transition-colors ${
                            strength.score >= lvl ? strength.color : 'bg-night-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-ink-muted">Strength: {strength.label}</p>
                  </div>
                )}
              </label>
            )}

            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Confirm Password *</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-dark mt-1"
                  />
                </label>

                <label className="flex items-start gap-2.5 text-xs text-ink-muted">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 accent-[#00E5FF]"
                  />
                  <span>I accept the Terms and Conditions and acknowledge isolated startup workspace privacy.</span>
                </label>
              </>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-ink-muted">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-[#00E5FF]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                  className="text-accent-cyan hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button disabled={busy} type="submit" className="btn-primary w-full !py-3 font-mono text-xs uppercase tracking-[0.12em]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'register' ? <ShieldCheck className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : mode === 'forgot' ? 'Send Reset Token' : 'Reset Password'}
            </button>
          </form>

          {mode === 'login' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDemoLogin}
              className="btn-secondary mt-3 w-full !py-2.5 font-mono text-xs uppercase tracking-[0.1em]"
            >
              <Sparkles className="h-4 w-4 text-[#00E5FF]" /> Demo Admin Sign In
            </button>
          )}

          <div className="mt-6 border-t border-night-700 pt-5 text-center text-xs text-ink-muted">
            {mode === 'login' ? (
              <span>
                Don&apos;t have an account?{' '}
                <Link to="/register" className="font-semibold text-accent-cyan hover:underline">
                  Create Account
                </Link>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-accent-cyan hover:underline">
                  Sign In
                </Link>
              </span>
            )}
          </div>
          <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-wider text-ink-muted/70">
            <Link to="/" className="hover:text-ink">← Back to home</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
