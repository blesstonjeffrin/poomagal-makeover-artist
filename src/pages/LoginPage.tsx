import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate, useSearchParams} from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {useAuth} from '../hooks/useAuth';
import {usePageMeta} from '../hooks/usePageMeta';
import {BrandLogo} from '../components/BrandLogo';
import {
  sendPasswordReset,
  signInUser,
  signUpCustomer,
  updateAccountPassword,
} from '../services/authService';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export const LoginPage: React.FC = () => {
  const {pathname} = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {user, configured} = useAuth();

  const initialMode: AuthMode =
    pathname === '/register'
      ? 'register'
      : pathname === '/forgot-password'
      ? 'forgot'
      : pathname === '/reset-password'
      ? 'reset'
      : 'login';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  usePageMeta(
    `${
      mode === 'register'
        ? 'Create Account'
        : mode === 'forgot'
        ? 'Forgot Password'
        : mode === 'reset'
        ? 'Reset Password'
        : 'Customer Sign In'
    } | VILVAH BRIDAL JEWELLERY | SALEM`,
    'Sign in or create a customer account at VILVAH BRIDAL JEWELLERY, Salem to manage saved addresses, wishlist, and track your jewellery orders.'
  );

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setInfoMsg(null);
  }, [initialMode]);

  const redirectTo = searchParams.get('redirect') || '/account';

  useEffect(() => {
    if (user && mode !== 'reset') {
      navigate(redirectTo, {replace: true});
    }
  }, [user, mode, navigate, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!configured) {
      setError(
        'Supabase authentication is awaiting project credentials (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInUser({email, password});
        navigate(redirectTo, {replace: true});
      } else if (mode === 'register') {
        if (fullName.trim().length < 2) {
          throw new Error('Please enter your full name.');
        }
        const digits = phone.replace(/\D/g, '');
        if (digits.length < 10) {
          throw new Error('Please enter a valid 10-digit mobile number.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long.');
        }
        const res = await signUpCustomer({fullName, email, phone, password});
        if (res.needsEmailConfirmation) {
          setInfoMsg(
            'Account created! Please check your email inbox and click the verification link to complete sign in.'
          );
        } else {
          navigate(redirectTo, {replace: true});
        }
      } else if (mode === 'forgot') {
        if (!email.trim()) {
          throw new Error('Please enter your registered email address.');
        }
        await sendPasswordReset(email);
        setInfoMsg(
          'Password reset link sent! Please check your email inbox to choose a new password.'
        );
      } else if (mode === 'reset') {
        if (password.length < 6) {
          throw new Error('New password must be at least 6 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await updateAccountPassword(password);
        setInfoMsg('Password updated successfully! You can now access your account.');
        window.setTimeout(() => navigate('/account', {replace: true}), 1200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20 px-4">
      <div className="max-w-md mx-auto space-y-6">
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#D4AF72] hover:text-[#FFFFFF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Continue Shopping Ornaments
        </Link>

        <div className="bg-[#FFFFFF] text-[#242424] border border-[#C6A15B]/60 shadow-2xl overflow-hidden">
          <div className="bg-[#022C22] px-7 py-6 border-b border-[#C6A15B]/45 text-center space-y-2.5">
            <BrandLogo size="md" className="mx-auto" />
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#C6A15B] font-semibold">
                VILVAH BRIDAL JEWELLERY · SALEM
              </p>
              <h1 className="font-serif text-3xl text-[#FFFFFF] mt-1">
                {mode === 'register'
                  ? 'Create Customer Account'
                  : mode === 'forgot'
                  ? 'Reset Your Password'
                  : mode === 'reset'
                  ? 'Set New Password'
                  : 'Customer Sign In'}
              </h1>
            </div>
          </div>

          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 border-b border-[#E6E1D6] bg-[#FAF8F2] text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`py-3.5 transition-colors ${
                  mode === 'login'
                    ? 'bg-[#FFFFFF] text-[#064E3B] border-b-2 border-[#064E3B]'
                    : 'text-[#77766F] hover:text-[#242424]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`py-3.5 transition-colors ${
                  mode === 'register'
                    ? 'bg-[#FFFFFF] text-[#064E3B] border-b-2 border-[#064E3B]'
                    : 'text-[#77766F] hover:text-[#242424]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
            {!configured && (
              <div className="p-3 bg-[#FFFBEB] border border-[#F59E0B]/45 text-[11px] text-[#92400E] leading-relaxed">
                Supabase environment variables are not configured yet. Guest checkout
                remains available until Supabase keys are added.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
              >
                {error}
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium">
                    Full Name *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-11 pl-9 pr-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-phone" className="block text-xs font-medium">
                    Mobile / WhatsApp Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full h-11 pl-9 pr-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 pl-9 pr-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode !== 'forgot' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-pass" className="block text-xs font-medium">
                  {mode === 'reset' ? 'New Password *' : 'Password *'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 pl-9 pr-14 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#064E3B] inline-flex items-center gap-1"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-pass2" className="block text-xs font-medium">
                  Confirm New Password *
                </label>
                <input
                  id="auth-pass2"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full h-11 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase transition-colors disabled:opacity-65"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                ? 'Create Account'
                : mode === 'forgot'
                ? 'Send Reset Link'
                : mode === 'reset'
                ? 'Update Password'
                : 'Sign In'}
            </button>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#77766F]">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-[#064E3B] hover:underline"
                >
                  Forgot password?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-[#064E3B] hover:underline"
                >
                  Back to Sign In
                </button>
              )}

              <Link to="/track-order" className="text-[#064E3B] hover:underline">
                Track Guest Order →
              </Link>
            </div>

            <div className="pt-3 border-t border-[#F1EDE3] flex items-center gap-2 text-[11px] text-[#77766F]">
              <ShieldCheck className="w-4 h-4 text-[#C6A15B] shrink-0" />
              <span>Secured by Supabase Auth &amp; Row Level Security.</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
