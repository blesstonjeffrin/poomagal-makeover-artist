import React, {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {usePageMeta} from '../../hooks/usePageMeta';
import {BrandLogo} from '../../components/BrandLogo';

export const AdminLoginPage: React.FC = () => {
  usePageMeta(
    'Admin Login | VILVAH BRIDAL JEWELLERY | SALEM',
    'Protected administrative console sign-in for VILVAH BRIDAL JEWELLERY | SALEM.'
  );

  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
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
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your admin password.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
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
    } catch {
      setError('Unable to reach authentication server. Please try again.');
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
        <div className="bg-[#FFFFFF] text-[#25251F] rounded-2xl border border-[#C6A15B]/50 shadow-[0_24px_60px_-18px_rgba(2,44,34,0.75)] overflow-hidden">
          <div className="bg-[#064E3B] px-8 py-7 border-b border-[#C6A15B]/40 text-center space-y-2.5">
            <BrandLogo size="lg" className="mx-auto shadow-sm" />
            <div>
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A15B] font-semibold">
                VILVAH BRIDAL JEWELLERY · SALEM
              </p>
              <h1 className="text-2xl font-semibold text-[#FFFFFF] mt-1 tracking-tight">
                Enterprise Admin Portal
              </h1>
            </div>
            <p className="text-xs text-[#FAF8F2]/80 max-w-xs mx-auto leading-relaxed">
              Sign in to manage jewellery products, orders, sales analytics, and showroom reports.
            </p>
          </div>

          <div className="p-7 sm:p-8 space-y-5 bg-[#FAF8F2]">
            {checkingSession ? (
              <div className="py-8 text-center text-xs text-[#064E3B] font-medium">
                Verifying secure session...
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="admin-password-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#25251F]"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#064E3B]" />
                    Administrator Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="w-full h-11 pl-4 pr-24 rounded-lg bg-[#FFFFFF] border border-[#C6A15B]/60 text-sm text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-[#064E3B] hover:bg-[#F1EDE3] inline-flex items-center gap-1.5 transition-colors"
                    >
                      {showPassword ? (
                        <>
                          <EyeOff className="w-4 h-4" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-medium text-[#991B1B]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase border border-[#C6A15B]/45 transition-colors disabled:opacity-70 shadow-sm"
                >
                  {submitting ? 'Signing In...' : 'Sign In to VILVAH Admin'}
                </button>
              </form>
            )}

            <div className="pt-3.5 border-t border-[#E6E1D6] flex items-center gap-2 text-[11px] text-[#77766F]">
              <ShieldCheck className="w-4 h-4 text-[#064E3B] shrink-0" />
              <span>
                Server-verified HttpOnly session with rate-limited authentication.
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center text-[11px] text-[#FAF8F2]/65">
        VILVAH BRIDAL JEWELLERY · SALEM · Administrative Console
      </footer>
    </div>
  );
};
