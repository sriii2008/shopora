import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  linkWithPhoneNumber,
  linkWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
  type RecaptchaVerifier,
  type User
} from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import {
  createPhoneRecaptcha,
  friendlyFirebaseError,
  getCachedAuth,
  initFirebaseAuth,
  makeGoogleProvider
} from '../lib/firebase';
import { isGmailAddressClient } from '../types';

type LoginTab = 'gmail' | 'phone';
type GmailMode = 'signin' | 'signup' | 'forgot';

interface LoginViewProps {
  firebaseUser: User | null;
  authConfigured: boolean;
  reasonMessage?: string;
  onSuccess: () => void;
  onUserUpdated: () => Promise<void>;
}

export function LoginView({
  firebaseUser,
  authConfigured,
  reasonMessage,
  onSuccess,
  onUserUpdated
}: LoginViewProps) {
  const [tab, setTab] = useState<LoginTab>('gmail');
  const [gmailMode, setGmailMode] = useState<GmailMode>('signin');

  // Empty initial fields — never prefill credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+91');
  const [otpCode, setOtpCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [isEmbedded, setIsEmbedded] = useState(false);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    try {
      setIsEmbedded(window.self !== window.top);
    } catch {
      setIsEmbedded(true);
    }
  }, []);

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const id = window.setInterval(() => {
      setEmailCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [emailCooldown]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const id = window.setInterval(() => {
      setOtpCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpCooldown]);

  useEffect(() => {
    if (firebaseUser) {
      const hasGmail = isGmailAddressClient(firebaseUser.email || '');
      const needsVerify = Boolean(firebaseUser.email && !firebaseUser.emailVerified);
      setNeedsEmailVerification(needsVerify);
      if (hasGmail && firebaseUser.emailVerified && !firebaseUser.phoneNumber) {
        setTab('phone');
      }
    } else {
      setNeedsEmailVerification(false);
    }
  }, [firebaseUser]);

  async function handleGoogleAuth() {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const auth = getCachedAuth() || (await initFirebaseAuth());
      if (!auth) {
        throw new Error('Firebase Authentication is not configured for this workspace.');
      }

      const provider = makeGoogleProvider();
      const result = auth.currentUser
        ? await linkWithPopup(auth.currentUser, provider)
        : await signInWithPopup(auth, provider);

      const signedEmail = result.user.email || '';
      if (!isGmailAddressClient(signedEmail)) {
        await auth.signOut();
        setError('Use a personal @gmail.com Google account for SHOPORA.');
        return;
      }
      await onUserUpdated();
      if (result.user.phoneNumber) {
        onSuccess();
      } else {
        setInfo('Google account verified. Add a +91 mobile number if you are ready for checkout.');
        setTab('phone');
      }
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleGmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');

    const normalized = email.trim().toLowerCase();
    if (!isGmailAddressClient(normalized)) {
      setError('Enter a valid @gmail.com address.');
      return;
    }

    setLoading(true);
    try {
      const auth = getCachedAuth() || (await initFirebaseAuth());
      if (!auth) {
        throw new Error('Firebase Authentication is not configured for this workspace.');
      }

      if (gmailMode === 'forgot') {
        await sendPasswordResetEmail(auth, normalized);
        setInfo(`Password reset link sent to ${normalized}. Check your Gmail inbox.`);
        setGmailMode('signin');
        return;
      }

      if (password.length < 6) {
        setError('Enter a password of at least 6 characters.');
        return;
      }

      if (gmailMode === 'signup') {
        if (auth.currentUser && !auth.currentUser.email) {
          const cred = EmailAuthProvider.credential(normalized, password);
          const linked = await linkWithCredential(auth.currentUser, cred);
          await sendEmailVerification(linked.user);
          setNeedsEmailVerification(true);
          setEmailCooldown(60);
          setInfo(`Verification email sent to ${normalized}. Open the link, then refresh status.`);
          await onUserUpdated();
          return;
        }

        const created = await createUserWithEmailAndPassword(auth, normalized, password);
        await sendEmailVerification(created.user);
        setNeedsEmailVerification(true);
        setEmailCooldown(60);
        setInfo(`Verification email sent to ${normalized}. Open the link in Gmail, then tap Refresh.`);
        await onUserUpdated();
        return;
      }

      // Sign in
      const signed = await signInWithEmailAndPassword(auth, normalized, password);
      await signed.user.reload();
      await onUserUpdated();
      if (!signed.user.emailVerified) {
        setNeedsEmailVerification(true);
        setInfo('Verify your Gmail address before continuing to checkout.');
      } else {
        onSuccess();
      }
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleResendEmailVerification() {
    if (emailCooldown > 0) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const auth = getCachedAuth();
      if (!auth?.currentUser) return;
      await sendEmailVerification(auth.currentUser);
      setEmailCooldown(60);
      setInfo(`Verification email resent to ${auth.currentUser.email}.`);
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleRefreshEmailStatus() {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const auth = getCachedAuth();
      if (!auth?.currentUser) return;
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      await onUserUpdated();
      if (auth.currentUser.emailVerified) {
        setNeedsEmailVerification(false);
        setInfo('Gmail verified.');
        onSuccess();
      } else {
        setError('Gmail is not marked verified yet. Open the verification email link first.');
      }
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  function formatIndianPhoneInput(raw: string): string {
    const cleaned = raw.replace(/[^\d+]/g, '');
    if (!cleaned) return '+91';
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('91') && cleaned.length > 10) return `+${cleaned}`;
    return `+91${cleaned}`;
  }

  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    if (otpCooldown > 0) return;
    setError('');
    setInfo('');

    const formatted = formatIndianPhoneInput(phoneNumber);
    if (!/^\+[1-9][0-9]{9,14}$/.test(formatted)) {
      setError('Enter a valid mobile number with country code (default +91 followed by 10 digits).');
      return;
    }

    setLoading(true);
    try {
      const auth = getCachedAuth() || (await initFirebaseAuth());
      if (!auth || !recaptchaContainerRef.current) {
        throw new Error('Firebase Phone Auth is not ready.');
      }

      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
      }
      recaptchaRef.current = createPhoneRecaptcha(auth, recaptchaContainerRef.current);

      const confirmation = auth.currentUser
        ? await linkWithPhoneNumber(auth.currentUser, formatted, recaptchaRef.current)
        : await signInWithPhoneNumber(auth, formatted, recaptchaRef.current);

      setOtpConfirmation(confirmation);
      setOtpCooldown(60);
      setInfo(`6-digit OTP sent to ${formatted}.`);
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    if (!otpConfirmation) return;
    setError('');
    setInfo('');

    const code = otpCode.trim();
    if (!/^[0-9]{6}$/.test(code)) {
      setError('Enter the 6-digit SMS code.');
      return;
    }

    setLoading(true);
    try {
      const cred = await otpConfirmation.confirm(code);
      await cred.user.getIdToken(true);
      await onUserUpdated();
      setOtpConfirmation(null);
      setOtpCode('');

      if (cred.user.email && isGmailAddressClient(cred.user.email) && cred.user.emailVerified) {
        onSuccess();
      } else {
        setInfo('Mobile number verified. Now link or sign in with your @gmail.com address on this account.');
        setTab('gmail');
      }
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  const currentHasVerifiedGmail = Boolean(
    firebaseUser?.email && isGmailAddressClient(firebaseUser.email) && firebaseUser.emailVerified
  );
  const currentHasPhone = Boolean(firebaseUser?.phoneNumber);

  return (
    <div className="max-w-md mx-auto py-4 space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-[#191124] dark:text-[#F5EFFB]">
          {firebaseUser ? 'Complete account verification' : 'Sign in to SHOPORA'}
        </h1>
        <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
          {reasonMessage ||
            'Your shopping bag and wishlist stay saved across sign-in. Verified Gmail and mobile OTP are required before placing an order.'}
        </p>
      </div>

      {!authConfigured && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Firebase Authentication public keys were not detected. Check `firebase-applet-config.json` or `.env`.
          </span>
        </div>
      )}

      {/* Status summary if partially signed in */}
      {firebaseUser && (
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">Verified @gmail.com</span>
            {currentHasVerifiedGmail ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {firebaseUser.email}
              </span>
            ) : (
              <span className="font-semibold text-amber-700 dark:text-amber-300">Required</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">Verified mobile OTP</span>
            {currentHasPhone ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {firebaseUser.phoneNumber}
              </span>
            ) : (
              <span className="font-semibold text-amber-700 dark:text-amber-300">Required</span>
            )}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-4">
        {/* Google Auth Button */}
        {!currentHasVerifiedGmail && (
          <>
            <button
              type="button"
              disabled={loading || !authConfigured}
              onClick={handleGoogleAuth}
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-[#FAF8FC] hover:bg-[#F2ECF9] dark:bg-[#261D36] dark:hover:bg-[#312545] text-[#191124] dark:text-[#F5EFFB] font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {firebaseUser ? 'Link Google (@gmail.com)' : 'Continue with Google'}
              </span>
            </button>

            <div className="flex items-center gap-3 text-xs text-[#7B6D8D] dark:text-[#8E7FA3]">
              <div className="h-px flex-1 bg-[#EAE3F3] dark:bg-[#2F2442]" />
              <span>or</span>
              <div className="h-px flex-1 bg-[#EAE3F3] dark:bg-[#2F2442]" />
            </div>
          </>
        )}

        {/* Method Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442]">
          <button
            type="button"
            onClick={() => {
              setTab('gmail');
              setError('');
            }}
            className={`min-h-[42px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'gmail'
                ? 'bg-[#FFFFFF] dark:bg-[#261D36] text-[#6B3FA0] dark:text-[#F5EFFB] shadow-xs'
                : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Gmail & Password</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('phone');
              setError('');
            }}
            className={`min-h-[42px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'phone'
                ? 'bg-[#FFFFFF] dark:bg-[#261D36] text-[#6B3FA0] dark:text-[#F5EFFB] shadow-xs'
                : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Mobile OTP (+91)</span>
          </button>
        </div>

        {/* Pending Email Verification Box */}
        {needsEmailVerification && firebaseUser?.email && (
          <div className="rounded-xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-[#F2ECF9] dark:bg-[#261D36] p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[#191124] dark:text-[#F5EFFB]">
              <ShieldCheck className="w-4 h-4 text-[#6B3FA0] dark:text-[#A77BE8] shrink-0 mt-0.5" />
              <p>
                Verify <span className="font-semibold">{firebaseUser.email}</span> using the link sent to your inbox, then refresh your status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleRefreshEmailStatus}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh status</span>
              </button>
              <button
                type="button"
                disabled={loading || emailCooldown > 0}
                onClick={handleResendEmailVerification}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#D8CEE8] dark:border-[#4D3D68] bg-white dark:bg-[#1C1428] text-xs font-medium text-[#191124] dark:text-[#F5EFFB] disabled:opacity-50 cursor-pointer"
              >
                {emailCooldown > 0 ? `Resend in ${emailCooldown}s` : 'Resend link'}
              </button>
            </div>
          </div>
        )}

        {tab === 'gmail' ? (
          <form onSubmit={handleGmailSubmit} className="space-y-3.5">
            <div className="flex gap-3 text-xs font-medium border-b border-[#EAE3F3] dark:border-[#2F2442] pb-2">
              <button
                type="button"
                onClick={() => {
                  setGmailMode('signin');
                  setError('');
                }}
                className={`cursor-pointer ${
                  gmailMode === 'signin'
                    ? 'text-[#6B3FA0] dark:text-[#A77BE8] font-semibold'
                    : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setGmailMode('signup');
                  setError('');
                }}
                className={`cursor-pointer ${
                  gmailMode === 'signup'
                    ? 'text-[#6B3FA0] dark:text-[#A77BE8] font-semibold'
                    : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => {
                  setGmailMode('forgot');
                  setError('');
                }}
                className={`ml-auto cursor-pointer ${
                  gmailMode === 'forgot'
                    ? 'text-[#6B3FA0] dark:text-[#A77BE8] font-semibold'
                    : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
                }`}
              >
                Forgot password?
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                Gmail address
              </span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                required
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
              />
            </label>

            {gmailMode !== 'forgot' && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                  Password
                </span>
                <input
                  type="password"
                  autoComplete={gmailMode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  minLength={6}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={loading || !authConfigured}
              className="w-full min-h-[48px] rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : gmailMode === 'signup'
                  ? 'Create account & send link'
                  : gmailMode === 'forgot'
                    ? 'Send password reset email'
                    : 'Sign in with Gmail'}
            </button>
          </form>
        ) : (
          <div className="space-y-3.5">
            {!otpConfirmation ? (
              <form onSubmit={handleSendOtp} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                    Indian mobile number (+91)
                  </span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+919876543210"
                    required
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB] tabular-nums"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading || !authConfigured || otpCooldown > 0}
                  className="w-full min-h-[48px] rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Sending OTP...'
                    : otpCooldown > 0
                      ? `Send OTP in ${otpCooldown}s`
                      : firebaseUser
                        ? 'Send SMS OTP to link mobile'
                        : 'Send SMS OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                    Enter 6-digit SMS code
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    required
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm tracking-[0.25em] font-mono text-[#191124] dark:text-[#F5EFFB]"
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Verify OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpConfirmation(null);
                      setOtpCode('');
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA] cursor-pointer"
                  >
                    Edit number
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <div ref={recaptchaContainerRef} />

        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            {info}
          </div>
        )}
      </div>

      {isEmbedded && (
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#1C1428] p-4 flex items-center justify-between gap-3 text-xs">
          <span className="text-[#5D4F6E] dark:text-[#B6A8CA]">
            Embedded preview can block Google popups or SMS reCAPTCHA.
          </span>
          <a
            href={window.location.href}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 min-h-[38px] px-3 rounded-xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-white dark:bg-[#261D36] font-semibold text-[#6B3FA0] dark:text-[#A77BE8] inline-flex items-center gap-1.5"
          >
            <span>Open storefront in new tab</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
