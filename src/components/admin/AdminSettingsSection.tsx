import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  type AdminAccountDetails,
  changeVerifiedAdminPassword,
  getAdminAccountDetails,
  sendAdminPasswordReset,
  updateAdminAccountEmail,
  updateAdminProfileName,
} from '../../services/authService';

export type AdminSettingsTab = 'profile' | 'security' | 'account';

interface AdminSettingsSectionProps {
  activeTab: AdminSettingsTab;
  onTabChange: (tab: AdminSettingsTab) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onUnauthorized: () => void;
}

function formatISTDate(iso: string | null): string {
  if (!iso) return 'Unavailable';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  activeTab,
  onTabChange,
  onSuccess,
  onError,
  onUnauthorized,
}) => {
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<AdminAccountDetails | null>(null);

  // My Profile state
  const [fullNameInput, setFullNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailInfo, setEmailInfo] = useState<string | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  // Recovery email shortcut inside Security
  const [sendingRecovery, setSendingRecovery] = useState(false);

  const onErrorRef = useRef(onError);
  const onUnauthorizedRef = useRef(onUnauthorized);
  onErrorRef.current = onError;
  onUnauthorizedRef.current = onUnauthorized;

  const detailsRef = useRef<AdminAccountDetails | null>(details);
  detailsRef.current = details;

  const loadAccount = useCallback(async (opts?: {silent?: boolean}) => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    if (!opts?.silent && !detailsRef.current) {
      setLoading(true);
    }
    try {
      const info = await getAdminAccountDetails();
      setDetails(info);
      setFullNameInput(info.fullName);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to load admin account.';
      onErrorRef.current(msg);
      if (
        msg.toLowerCase().includes('unauthorized') ||
        msg.toLowerCase().includes('expired')
      ) {
        onUnauthorizedRef.current();
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullNameInput.trim().length < 2) {
      onError('Full name must be at least 2 characters.');
      return;
    }
    setSavingName(true);
    try {
      await updateAdminProfileName(fullNameInput.trim());
      await loadAccount({silent: true});
      onSuccess('Administrator profile name updated successfully.');
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Unable to update profile name.'
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailInfo(null);
    if (!newEmailInput.trim() || !newEmailInput.includes('@')) {
      onError('Please enter a valid new email address.');
      return;
    }
    setSavingEmail(true);
    try {
      const res = await updateAdminAccountEmail(newEmailInput.trim());
      setNewEmailInput('');
      setEmailInfo(
        `Confirmation links have been sent to verify ${res.confirmationSentTo}. Your sign-in email will update once confirmed.`
      );
      await loadAccount({silent: true});
      onSuccess('Email change verification sent. Please confirm via email.');
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Unable to update email address.'
      );
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changingPassword) return;

    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError(
        'New password must contain at least one letter and one number.'
      );
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(
        'New password must be different from your current password.'
      );
      return;
    }
    if (confirmPassword !== newPassword) {
      setPasswordError('Confirm New Password does not match New Password.');
      return;
    }

    setChangingPassword(true);
    try {
      await changeVerifiedAdminPassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      const okMsg =
        'Administrator password updated successfully. Your active session remains valid; use your new password on future logins.';
      setPasswordSuccess(okMsg);
      onSuccess('Administrator password updated successfully.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to change password.';
      setPasswordError(msg);
      onError(msg);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSendRecoveryFromSettings = async () => {
    if (!details?.email) return;
    setSendingRecovery(true);
    try {
      await sendAdminPasswordReset(details.email);
      onSuccess(
        `A password recovery link has been dispatched to ${details.email}.`
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Unable to send password recovery email.'
      );
    } finally {
      setSendingRecovery(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 space-y-3 text-xs">
        <div className="flex items-center gap-2 text-[#064E3B] font-semibold">
          <ShieldAlert className="w-4 h-4 text-[#C6A15B]" />
          <span>Supabase Authentication Required</span>
        </div>
        <p className="text-[#77766F] leading-relaxed">
          Account Settings, Password Change, and Email Recovery operate through Supabase Auth. Configure{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#FAF8F2]">
            VITE_SUPABASE_URL
          </code>{' '}
          and{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#FAF8F2]">
            VITE_SUPABASE_ANON_KEY
          </code>{' '}
          to manage administrator credentials.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-admin-in text-[#25251F]">
      {/* Header Card & Sub-navigation */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#064E3B] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C6A15B]" />
              Administrator Account &amp; Security
            </p>
            <h2 className="text-xl font-semibold text-[#25251F]">
              VILVAH Admin Account Settings
            </h2>
            <p className="text-xs text-[#77766F]">
              Manage your showroom administrator profile, update your password securely, and review verified account details.
            </p>
          </div>
          {details && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#ECFDF5] border border-[#064E3B]/25 text-xs font-medium text-[#064E3B] self-start">
              <BadgeCheck className="w-4 h-4 text-[#064E3B]" />
              <span>Verified Administrator</span>
            </div>
          )}
        </div>

        {/* Settings Sub-Tabs */}
        <div
          role="tablist"
          aria-label="Admin Settings Sections"
          className="flex flex-wrap gap-2 border-t border-[#F1EDE3] pt-4"
        >
          {(
            [
              {id: 'profile', label: 'My Profile', icon: UserIcon},
              {id: 'security', label: 'Security & Password', icon: KeyRound},
              {id: 'account', label: 'Account Information', icon: Info},
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#064E3B] text-[#FFFFFF] shadow-xs ring-1 ring-[#C6A15B]/60'
                    : 'bg-[#FAF8F2] text-[#25251F] border border-[#E6E1D6] hover:border-[#C6A15B] hover:text-[#064E3B]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    active ? 'text-[#C6A15B]' : 'text-[#064E3B]'
                  }`}
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-10 text-center text-xs text-[#77766F]">
          Loading administrator account details...
        </div>
      ) : !details ? (
        <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-xl p-6 text-xs text-[#991B1B]">
          Unable to verify active administrator profile. Please sign in again.
        </div>
      ) : (
        <>
          {/* 1. MY PROFILE */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveName}
                className="lg:col-span-7 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-5"
              >
                <div className="border-b border-[#F1EDE3] pb-3">
                  <h3 className="text-base font-semibold text-[#25251F]">
                    Administrator Profile Details
                  </h3>
                  <p className="text-xs text-[#77766F] mt-0.5">
                    Update your showroom display name. Role and verification status are controlled server-side.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-full-name"
                      className="font-medium text-[#25251F] block"
                    >
                      Full Name
                    </label>
                    <input
                      id="admin-full-name"
                      type="text"
                      required
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      disabled={savingName}
                      placeholder="Showroom Administrator Name"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm text-[#25251F] focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] space-y-1">
                      <p className="text-[11px] font-medium text-[#77766F]">
                        Current Email Address
                      </p>
                      <p className="font-medium text-[#25251F] break-all">
                        {details.email}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] space-y-1">
                      <p className="text-[11px] font-medium text-[#77766F]">
                        Account Role (Locked)
                      </p>
                      <p className="font-semibold text-[#064E3B] inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B]" />
                        <span>Administrator</span>
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] space-y-1">
                      <p className="text-[11px] font-medium text-[#77766F]">
                        Account Created
                      </p>
                      <p className="font-medium text-[#25251F]">
                        {formatISTDate(details.createdAt)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] space-y-1">
                      <p className="text-[11px] font-medium text-[#77766F]">
                        Account Status
                      </p>
                      <p className="font-semibold text-[#065F46]">
                        {details.statusLabel} ·{' '}
                        {details.emailVerified
                          ? 'Email Verified'
                          : 'Verification Pending'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingName}
                    className="px-5 py-2.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold transition-colors disabled:opacity-60"
                  >
                    {savingName ? 'Saving Profile...' : 'Save Profile Changes'}
                  </button>
                </div>
              </form>

              {/* Email Update Form via Supabase Confirmation */}
              <form
                onSubmit={handleUpdateEmail}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4 text-xs"
              >
                <div className="border-b border-[#F1EDE3] pb-3">
                  <h3 className="text-base font-semibold text-[#25251F] inline-flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#064E3B]" />
                    <span>Update Admin Email</span>
                  </h3>
                  <p className="text-xs text-[#77766F] mt-1 leading-relaxed">
                    Changes use Supabase&apos;s verified email confirmation workflow. Your login email updates only after clicking the confirmation link.
                  </p>
                </div>

                {details.pendingNewEmail && (
                  <div className="p-3 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-[11px] leading-relaxed">
                    Pending email confirmation for{' '}
                    <strong>{details.pendingNewEmail}</strong>. Check your inbox to complete the change.
                  </div>
                )}

                {emailInfo && (
                  <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#064E3B]/30 text-[#064E3B] text-[11px] leading-relaxed">
                    {emailInfo}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-new-email"
                    className="font-medium text-[#25251F] block"
                  >
                    New Email Address
                  </label>
                  <input
                    id="admin-new-email"
                    type="email"
                    required
                    value={newEmailInput}
                    onChange={(e) => setNewEmailInput(e.target.value)}
                    disabled={savingEmail}
                    placeholder="new-admin@vilvahjewellery.com"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm text-[#25251F] focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingEmail}
                  className="w-full h-10 rounded-lg bg-[#022C22] hover:bg-[#064E3B] text-[#FFFFFF] text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {savingEmail
                    ? 'Sending Confirmation...'
                    : 'Send Email Change Confirmation'}
                </button>
              </form>
            </div>
          )}

          {/* 2. SECURITY & PASSWORD */}
          {activeTab === 'security' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleChangePassword}
                className="lg:col-span-7 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-5 text-xs"
              >
                <div className="border-b border-[#F1EDE3] pb-3">
                  <h3 className="text-base font-semibold text-[#25251F] inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#064E3B]" />
                    <span>Change Administrator Password</span>
                  </h3>
                  <p className="text-xs text-[#77766F] mt-1">
                    For security, we verify your current password with Supabase Auth before applying your new password.
                  </p>
                </div>

                {passwordError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-medium flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div
                    role="status"
                    className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#064E3B]/35 text-[#064E3B] font-medium flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div className="space-y-4">
                  {/* Current Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-current-password"
                      className="font-medium text-[#25251F] block"
                    >
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-current-password"
                        type={showCurrent ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        disabled={changingPassword}
                        placeholder="Enter current password"
                        className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm text-[#25251F] focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent((v) => !v)}
                        aria-label={
                          showCurrent
                            ? 'Hide current password'
                            : 'Show current password'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#064E3B]"
                      >
                        {showCurrent ? (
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
                  </div>

                  {/* New Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-new-password"
                      className="font-medium text-[#25251F] block"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-new-password"
                        type={showNew ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={changingPassword}
                        placeholder="Minimum 8 characters with letters & numbers"
                        className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm text-[#25251F] focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((v) => !v)}
                        aria-label={
                          showNew ? 'Hide new password' : 'Show new password'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#064E3B]"
                      >
                        {showNew ? (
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
                    <ul className="text-[11px] text-[#77766F] space-y-0.5 pt-1 pl-1">
                      <li>• At least 8 characters long</li>
                      <li>• Must include at least one letter and one number</li>
                      <li>• Must be different from your current password</li>
                    </ul>
                  </div>

                  {/* Confirm New Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-confirm-password"
                      className="font-medium text-[#25251F] block"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-confirm-password"
                        type={showConfirm ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={changingPassword}
                        placeholder="Re-enter new password"
                        className="w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm text-[#25251F] focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={
                          showConfirm
                            ? 'Hide confirm password'
                            : 'Show confirm password'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#064E3B]"
                      >
                        {showConfirm ? (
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
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="px-6 py-2.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] font-semibold text-xs transition-colors disabled:opacity-60"
                  >
                    {changingPassword
                      ? 'Verifying & Updating Password...'
                      : 'Update Admin Password'}
                  </button>
                </div>
              </form>

              {/* Password Recovery & Best Practices Card */}
              <div className="lg:col-span-5 space-y-4 text-xs">
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 space-y-3 shadow-[0_1px_3px_rgba(2,44,34,0.04)]">
                  <h4 className="text-sm font-semibold text-[#25251F] inline-flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#C6A15B]" />
                    <span>Email Password Recovery</span>
                  </h4>
                  <p className="text-[#77766F] leading-relaxed">
                    You can also trigger a verified password recovery email to{' '}
                    <strong className="text-[#25251F]">{details.email}</strong>{' '}
                    to reset your password via email link.
                  </p>
                  <button
                    type="button"
                    disabled={sendingRecovery}
                    onClick={() => void handleSendRecoveryFromSettings()}
                    className="w-full h-10 rounded-lg border border-[#C6A15B] bg-[#FAF8F2] hover:bg-[#F1EDE3] text-[#064E3B] font-semibold transition-colors disabled:opacity-60"
                  >
                    {sendingRecovery
                      ? 'Sending Recovery Email...'
                      : 'Send Recovery Link to Admin Email'}
                  </button>
                </div>

                <div className="bg-[#022C22] text-[#FAF8F2] border border-[#C6A15B]/50 rounded-xl p-5 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A15B] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Security Notice
                  </p>
                  <p className="text-xs leading-relaxed text-[#FAF8F2]/90">
                    Keep your account password confidential. Never share your administrator credentials with anyone.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 3. ACCOUNT INFORMATION */}
          {activeTab === 'account' && (
            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-6 text-xs">
              <div className="border-b border-[#F1EDE3] pb-3">
                <h3 className="text-base font-semibold text-[#25251F]">
                  Account &amp; Security Overview
                </h3>
                <p className="text-xs text-[#77766F] mt-0.5">
                  Verified account attributes read directly from Supabase Auth and your administrator profile.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1.5">
                  <p className="text-[11px] text-[#77766F] inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#064E3B]" />
                    Registered Email Address
                  </p>
                  <p className="text-sm font-semibold text-[#25251F] break-all">
                    {details.email}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1.5">
                  <p className="text-[11px] text-[#77766F] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#064E3B]" />
                    Current Account Role
                  </p>
                  <p className="text-sm font-semibold text-[#064E3B]">
                    Administrator (Server RLS Enforced)
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1.5">
                  <p className="text-[11px] text-[#77766F] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#064E3B]" />
                    Account Creation Date
                  </p>
                  <p className="text-sm font-semibold text-[#25251F]">
                    {formatISTDate(details.createdAt)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1.5">
                  <p className="text-[11px] text-[#77766F] inline-flex items-center gap-1.5">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#064E3B]" />
                    Email Verification Status
                  </p>
                  <p
                    className={`text-sm font-semibold ${
                      details.emailVerified
                        ? 'text-[#065F46]'
                        : 'text-[#92400E]'
                    }`}
                  >
                    {details.emailVerified
                      ? `Verified (${formatISTDate(details.emailConfirmedAt)})`
                      : 'Pending Email Confirmation'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1.5">
                  <p className="text-[11px] text-[#77766F] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#064E3B]" />
                    Current Account Status
                  </p>
                  <p className="text-sm font-semibold text-[#065F46]">
                    {details.statusLabel}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#022C22] text-[#FAF8F2] border border-[#C6A15B]/50 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#C6A15B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#C6A15B]">
                    Security Reminder
                  </p>
                  <p className="leading-relaxed text-[#FAF8F2]/90">
                    Keep your account password confidential. Never share your administrator credentials with anyone.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
