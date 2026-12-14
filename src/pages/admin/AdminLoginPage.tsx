import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate, useSearchParams} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import {usePageMeta} from '../../hooks/usePageMeta';
import {BrandLogo} from '../../components/BrandLogo';
import {isSupabaseConfigured, supabase} from '../../lib/supabase';
import {
  sendAdminPasswordReset,
  signInSupabaseAdmin,
  signOutUser,
  updateAccountPassword,
  verifyCurrentSupabaseAdmin,
} from '../../services/authService';

type AdminAuthMode = 'login' | 'forgot' | 'reset';

export const AdminLoginPage: React.FC = () => {
  const {pathname, hash} = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const routeMode: AdminAuthMode =
    pathname === '/admin/forgot-password'
      ? 'forgot'
      : pathname === '/admin/reset-password'
      ? 'reset'
      : 'login';

  usePageMeta(
    routeMode === 'forgot'
      ? 'Admin Password Recovery | VILVAH BRIDAL JEWELLERY | SALEM'
      : routeMode === 'reset'
      ? 'Set New Admin Password | VILVAH BRIDAL JEWELLERY | SALEM'
      : 'Admin Login | VILVAH BRIDAL JEWELLERY | SALEM',
    'Protected administrative console sign-in and password recovery for VILVAH BRIDAL JEWELLERY | SALEM.'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [checkingSession, setCheckingSession] = useState(routeMode === 'login');
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setInfoMessage(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [routeMode]);

  // Existing session redirect check (strictly on /admin login route)
  useEffect(() => {
    if (routeMode !== 'login') {
      setCheckingSession(false);
      return;
    }
    let mounted = true;
    setCheckingSession(true);

    if (isSupabaseConfigured) {
      verifyCurrentSupabaseAdmin()
        .then((isAdmin) => {
          if (mounted && isAdmin) {
            navigate('/admin/dashboard', {replace: true});
            return;
          }
          if (mounted) setCheckingSession(false);
        })
        .catch(() => {
          if (mounted) setCheckingSession(false);
        });
      return () => {
        mounted = false;
      };
    }

    fetch('/api/admin/session', {cache: 'no-store'})
      .then((res) => res.json())
      .then((data: {authenticated?: boolean}) => {
        if (mounted && data?.authenticated) {
          navigate('/admin/dashboard', {replace: true});
          return;
        }
        if (mounted) setCheckingSession(false);
      })
      .catch(() => {
        if (mounted) setCheckingSession(false);
      });

    return () => {
      mounted = false;
    };
  }, [navigate, routeMode]);

  // Recovery link verification & error inspection on /admin/reset-password
  useEffect(() => {
    if (routeMode !== 'reset' || !isSupabaseConfigured || !supabase) return;
    const client = supabase;

    let active = true;
    const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
    const linkErrDesc =
      searchParams.get('error_description') ??
      hashParams.get('error_description');
    const linkErrCode =
      searchParams.get('error_code') ??
      searchParams.get('error') ??
      hashParams.get('error');

    if (linkErrDesc || linkErrCode) {
      setRecoveryReady(false);
      setError(
        linkErrDesc
          ? `Recovery link expired or invalid (${linkErrDesc}). Please request a new recovery email.`
          : 'This password recovery link has expired or is invalid. Please request a new recovery link.'
      );
      return;
    }

    const checkSession = async () => {
      const {data} = await client.auth.getSession();
      if (!active) return;
      if (data.session?.user) {
        setRecoveryReady(true);
        setError(null);
      } else {
        // Give Supabase Auth listener a brief moment to exchange URL recovery tokens
        window.setTimeout(async () => {
          if (!active) return;
          const retry = await client.auth.getSession();
          if (!active) return;
          if (retry.data.session?.user) {
            setRecoveryReady(true);
            setError(null);
          } else {
            setRecoveryReady(false);
          }
        }, 500);
      }
    };

    void checkSession();

    const {data: sub} = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session?.user)) {
        setRecoveryReady(true);
        setError(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [routeMode, hash, searchParams]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSupabaseConfigured && !email.trim()) {
      setError('Please enter your administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your admin password.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (isSupabaseConfigured) {
        await signInSupabaseAdmin({email, password});
        setPassword('');
        navigate('/admin/dashboard', {replace: true});
        return;
      }

      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password}),
      });
      const rawText = await res.text();
      let data: {
        ok?: boolean;
        authenticated?: boolean;
        error?: string;
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        setError(
          `Authentication API returned an unexpected response (HTTP ${res.status}). Ensure /api serverless functions are deployed.`
        );
        return;
      }
      if (!res.ok || !data.authenticated) {
        setError(data.error ?? 'Incorrect admin password. Please try again.');
        return;
      }
      setPassword('');
      navigate('/admin/dashboard', {replace: true});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach authentication server. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured) {
      setError('Supabase authentication is not configured.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendAdminPasswordReset(email.trim());
    } catch {
      // Do not reveal account existence or trigger enumeration leaks on unknown email
    } finally {
      setSubmitting(false);
    }
    setInfoMessage(
      'If an administrator account is registered with that email address, a password recovery link has been sent. Please check your inbox and spam folder.'
    );
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!recoveryReady) {
      setError(
        'No active password recovery session found. Please open the link from your recovery email or request a new link.'
      );
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError(
        'New password must contain at least one letter and one number.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError('New Password and Confirm New Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updateAccountPassword(password);
      await signOutUser().catch(() => undefined);
      setPassword('');
      setConfirmPassword('');
      setRecoveryReady(false);
      setInfoMessage(
        'Password updated successfully. You can now sign in with your new administrator password.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Recovery token expired or invalid. Please request a new reset link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-shell min-h-screen bg-[#022C22] text-[#FAF8F2] flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#C6A15B] hover:text-[#FFFFFF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to VILVAH Storefront
        </Link>
      </div>

      <main className="max-w-md w-full mx-auto my-auto py-8 animate-admin-in">
        <div className="bg-[#FFFFFF] text-[#25251F] rounded-2xl border border-[#C6A15B]/60 shadow-2xl overflow-hidden">
          <div className="bg-[#064E3B] px-8 py-7 border-b border-[#C6A15B]/40 text-center space-y-2.5">
            <BrandLogo size="lg" className="mx-auto shadow-sm" />
            <div>
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A15B] font-semibold">
                VILVAH BRIDAL JEWELLERY · SALEM
              </p>
              <h1 className="text-2xl font-semibold text-[#FFFFFF] mt-1 tracking-tight">
                {routeMode === 'forgot'
                  ? 'Admin Password Recovery'
                  : routeMode === 'reset'
                  ? 'Set New Admin Password'
                  : 'Enterprise Admin Portal'}
              </h1>
            </div>
            <p className="text-xs text-[#FAF8F2]/80 max-w-xs mx-auto leading-relaxed">
              {routeMode === 'forgot'
                ? 'Enter your registered administrator email to receive a secure password reset link.'
                : routeMode === 'reset'
                ? 'Create a strong new password for your VILVAH administrator account.'
                : 'Sign in to manage jewellery products, orders, sales analytics, and showroom reports.'}
            </p>
          </div>

          {routeMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="p-8 space-y-5 bg-[#FAF8F2]">
              {isSupabaseConfigured && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-email-input"
                    className="text-xs font-medium text-[#25251F] flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#064E3B]" />
                    Administrator Email
                  </label>
                  <input
                    id="admin-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={checkingSession || submitting}
                    placeholder="admin@vilvahjewellery.com"
                    required
                    className="w-full h-11 px-3.5 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-sm text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:outline-none transition-colors"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password-input"
                  className="text-xs font-medium text-[#25251F] flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#064E3B]" />
                  Administrator Password
                </label>

                <div className="relative">
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={checkingSession || submitting}
                    autoFocus={!isSupabaseConfigured}
                    placeholder="Enter admin password"
                    className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-sm text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[#064E3B] hover:text-[#022C22]"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show</span>
                      </>
                    )}
                  </button>
                </div>

                {isSupabaseConfigured && (
                  <div className="flex justify-end pt-1">
                    <Link
                      to="/admin/forgot-password"
                      className="text-xs font-medium text-[#064E3B] hover:text-[#022C22] underline underline-offset-4"
                    >
                      Forgot Password?
                    </Link>
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={checkingSession || submitting}
                className="w-full h-11 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase transition-colors disabled:opacity-60 shadow-sm"
              >
                {checkingSession
                  ? 'Verifying Session...'
                  : submitting
                  ? 'Authenticating...'
                  : 'Sign In to VILVAH Admin'}
              </button>

              <div className="pt-2 border-t border-[#E6E1D6] flex items-center gap-2 text-[11px] text-[#77766F]">
                <ShieldCheck className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <span>
                  {isSupabaseConfigured
                    ? 'Role-verified via Supabase Auth + Row Level Security (is_admin).'
                    : 'Server-verified HttpOnly session with rate-limited authentication.'}
                </span>
              </div>
            </form>
          )}

          {routeMode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="p-8 space-y-5 bg-[#FAF8F2]">
              {infoMessage && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#064E3B]/35 text-xs font-medium text-[#064E3B] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-recovery-email"
                  className="text-xs font-medium text-[#25251F] flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#064E3B]" />
                  Registered Administrator Email
                </label>
                <input
                  id="admin-recovery-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  placeholder="admin@vilvahjewellery.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-sm text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase transition-colors disabled:opacity-60 shadow-sm"
              >
                {submitting ? 'Sending Recovery Link...' : 'Send Password Recovery Email'}
              </button>

              <div className="pt-2 border-t border-[#E6E1D6] flex items-center justify-between text-xs">
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 font-medium text-[#064E3B] hover:text-[#022C22]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Admin Sign In
                </Link>
              </div>
            </form>
          )}

          {routeMode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="p-8 space-y-5 bg-[#FAF8F2]">
              {infoMessage && (
                <div className="space-y-4">
                  <div
                    role="status"
                    className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#064E3B]/35 text-xs font-medium text-[#064E3B] flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMessage}</span>
                  </div>
                  <Link
                    to="/admin"
                    className="w-full h-11 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase inline-flex items-center justify-center transition-colors"
                  >
                    Proceed to Admin Login
                  </Link>
                </div>
              )}

              {!infoMessage && (
                <>
                  {error && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {!recoveryReady && !error && (
                    <div className="p-3 rounded-lg bg-[#F1EDE3] border border-[#C6A15B]/50 text-xs text-[#25251F] flex items-start gap-2">
                      <KeyRound className="w-4 h-4 text-[#064E3B] shrink-0 mt-0.5" />
                      <span>
                        Open the password recovery link sent to your email to verify this reset session, or request a fresh link below.
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-reset-new-password"
                      className="text-xs font-medium text-[#25251F] flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#064E3B]" />
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-reset-new-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={submitting || !recoveryReady}
                        placeholder="Minimum 8 characters with letters & numbers"
                        className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-sm text-[#25251F] focus:border-[#064E3B] focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs text-[#064E3B]"
                      >
                        {showPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{showPassword ? 'Hide' : 'Show'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-reset-confirm-password"
                      className="text-xs font-medium text-[#25251F] flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#064E3B]" />
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-reset-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={submitting || !recoveryReady}
                        placeholder="Confirm new password"
                        className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-sm text-[#25251F] focus:border-[#064E3B] focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs text-[#064E3B]"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{showConfirmPassword ? 'Hide' : 'Show'}</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !recoveryReady}
                    className="w-full h-11 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase transition-colors disabled:opacity-55"
                  >
                    {submitting ? 'Updating Password...' : 'Save New Password'}
                  </button>

                  <div className="pt-2 border-t border-[#E6E1D6] flex items-center justify-between text-xs">
                    <Link
                      to="/admin/forgot-password"
                      className="font-medium text-[#064E3B] hover:text-[#022C22] underline underline-offset-4"
                    >
                      Request New Link
                    </Link>
                    <Link
                      to="/admin"
                      className="font-medium text-[#77766F] hover:text-[#25251F]"
                    >
                      Back to Login
                    </Link>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </main>

      <p className="text-center text-[11px] text-[#FAF8F2]/55">
        VILVAH BRIDAL JEWELLERY · Salem, Tamil Nadu
      </p>
    </div>
  );
};
