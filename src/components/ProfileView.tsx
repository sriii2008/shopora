import { useRef, useState, type FormEvent } from 'react';
import { apiUrl } from '../lib/api-url';
import {
  EmailAuthProvider,
  linkWithPhoneNumber,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
  verifyBeforeUpdateEmail,
  type ConfirmationResult,
  type RecaptchaVerifier,
  type User
} from 'firebase/auth';
import {
  Check,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Monitor,
  Moon,
  Package,
  Phone,
  Plus,
  Sun,
  Trash2
} from 'lucide-react';
import {
  deleteServerAddress,
  saveServerAddress,
  updateProfile
} from '../lib/api';
import {
  createPhoneRecaptcha,
  friendlyFirebaseError,
  getCachedAuth,
  makeGoogleProvider
} from '../lib/firebase';
import {
  formatInrFromPaise,
  isGmailAddressClient,
  type CatalogProduct,
  type DeliveryAddressInput,
  type SavedDeliveryAddress,
  type ThemePreference,
  type UserProfileRecord
} from '../types';

interface ProfileViewProps {
  firebaseUser: User | null;
  profile: UserProfileRecord | null;
  theme: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  savedAddresses: SavedDeliveryAddress[];
  wishlist: string[];
  productsById: Map<string, CatalogProduct>;
  onGoToLogin: (reason?: string) => void;
  onGoToOrders: () => void;
  onOpenProduct: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
  onProfileUpdated: (profile: UserProfileRecord) => void;
  onAddressesUpdated: (addresses: SavedDeliveryAddress[]) => void;
  onUserReloaded: () => Promise<void>;
}

const EMPTY_ADDR: DeliveryAddressInput = {
  recipientName: '',
  houseFlat: '',
  street: '',
  locality: '',
  city: '',
  state: '',
  pinCode: '',
  isDefault: false
};

export function ProfileView({
  firebaseUser,
  profile,
  theme,
  onChangeTheme,
  savedAddresses,
  wishlist,
  productsById,
  onGoToLogin,
  onGoToOrders,
  onOpenProduct,
  onToggleWishlist,
  onProfileUpdated,
  onAddressesUpdated,
  onUserReloaded
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState('');

  // Gmail & Password management
  const [showGmailForm, setShowGmailForm] = useState(false);
  const [nextGmail, setNextGmail] = useState('');
  const [currentPasswordForReauth, setCurrentPasswordForReauth] = useState('');
  const [gmailStatus, setGmailStatus] = useState('');
  const [gmailError, setGmailError] = useState('');

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Phone OTP update
  const [showPhoneForm, setShowPhoneForm] = useState(false);
  const [nextPhone, setNextPhone] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpConfirm, setOtpConfirm] = useState<ConfirmationResult | null>(null);
  const [phoneStatus, setPhoneStatus] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const recaptchaDivRef = useRef<HTMLDivElement | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  // Address editor
  const [editingAddress, setEditingAddress] = useState<DeliveryAddressInput | null>(null);
  const [addrError, setAddrError] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password')
  );
  const hasGoogleProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'google.com')
  );

  async function reauthenticateActiveUser(passwordInput?: string) {
    if (!firebaseUser) return;
    if (hasPasswordProvider && firebaseUser.email && passwordInput) {
      const cred = EmailAuthProvider.credential(firebaseUser.email, passwordInput);
      await reauthenticateWithCredential(firebaseUser, cred);
      return;
    }
    if (hasGoogleProvider) {
      await reauthenticateWithPopup(firebaseUser, makeGoogleProvider());
      return;
    }
    throw new Error('Sign in with your current password or Google account to confirm this change.');
  }

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingName(true);
    setNameFeedback('');
    try {
      const res = await updateProfile({ displayName: displayName.trim() });
      onProfileUpdated(res.profile);
      setNameFeedback('Saved.');
      setTimeout(() => setNameFeedback(''), 2000);
    } finally {
      setSavingName(false);
    }
  }

  async function handleVerifyNewGmail(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setGmailError('');
    setGmailStatus('');
    const normalized = nextGmail.trim().toLowerCase();
    if (!isGmailAddressClient(normalized)) {
      setGmailError('Replacement email must end with @gmail.com.');
      return;
    }
    try {
      await reauthenticateActiveUser(currentPasswordForReauth);
      await verifyBeforeUpdateEmail(firebaseUser, normalized);
      setGmailStatus(
        `Verification link sent to ${normalized}. Your account email stays ${firebaseUser.email} until that link is confirmed.`
      );
      setNextGmail('');
      setCurrentPasswordForReauth('');
    } catch (err) {
      setGmailError(friendlyFirebaseError(err));
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setPasswordError('');
    setPasswordStatus('');
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    try {
      await reauthenticateActiveUser(currentPassword);
      await updatePassword(firebaseUser, newPassword);
      setPasswordStatus('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
    } catch (err) {
      setPasswordError(friendlyFirebaseError(err));
    }
  }

  async function handleSendPasswordReset() {
    const auth = getCachedAuth();
    if (!auth || !firebaseUser?.email) return;
    setPasswordError('');
    setPasswordStatus('');
    try {
      await sendPasswordResetEmail(auth, firebaseUser.email);
      setPasswordStatus(`Password reset email sent to ${firebaseUser.email}.`);
    } catch (err) {
      setPasswordError(friendlyFirebaseError(err));
    }
  }

  async function handleSendPhoneOtp(e: FormEvent) {
    e.preventDefault();
    setPhoneError('');
    setPhoneStatus('');
    const auth = getCachedAuth();
    if (!auth || !firebaseUser || !recaptchaDivRef.current) return;

    const cleaned = nextPhone.replace(/[^\d+]/g, '');
    const formatted = cleaned.startsWith('+') ? cleaned : `+91${cleaned}`;
    if (!/^\+[1-9][0-9]{9,14}$/.test(formatted)) {
      setPhoneError('Enter a valid +91 mobile number.');
      return;
    }

    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
      }
      recaptchaRef.current = createPhoneRecaptcha(auth, recaptchaDivRef.current);
      const confirmation = await linkWithPhoneNumber(
        firebaseUser,
        formatted,
        recaptchaRef.current
      );
      setOtpConfirm(confirmation);
      setPhoneStatus(`SMS OTP sent to ${formatted}.`);
    } catch (err) {
      setPhoneError(friendlyFirebaseError(err));
    }
  }

  async function handleConfirmPhoneOtp(e: FormEvent) {
    e.preventDefault();
    if (!otpConfirm) return;
    setPhoneError('');
    try {
      await otpConfirm.confirm(otpCode.trim());
      await onUserReloaded();
      setOtpConfirm(null);
      setOtpCode('');
      setShowPhoneForm(false);
      setPhoneStatus('Mobile number verified.');
    } catch (err) {
      setPhoneError(friendlyFirebaseError(err));
    }
  }

  async function handleSaveAddress(e: FormEvent) {
    e.preventDefault();
    if (!editingAddress) return;
    setAddrError('');
    setSavingAddr(true);
    try {
      const res = await saveServerAddress(editingAddress);
      onAddressesUpdated(res.addresses);
      setEditingAddress(null);
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSavingAddr(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    const res = await deleteServerAddress(id);
    onAddressesUpdated(res.addresses);
  }

  async function handleSignOut() {
    const auth = getCachedAuth();
    if (auth) {
      await signOut(auth);
    }
  }

  const wishlistProducts = wishlist
    .map((id) => productsById.get(id))
    .filter((p): p is CatalogProduct => Boolean(p));

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#191124] dark:text-[#F5EFFB]">
          Profile
        </h1>
        {firebaseUser && (
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[42px] px-4 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] text-xs font-semibold text-[#5D4F6E] dark:text-[#B6A8CA] hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        )}
      </div>

      {/* Theme Selector (Available even before sign-in) */}
      <section className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { key: 'light', label: 'Light', icon: Sun },
              { key: 'dark', label: 'Dark', icon: Moon },
              { key: 'system', label: 'System', icon: Monitor }
            ] as const
          ).map(({ key, label, icon: Icon }) => {
            const active = theme === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeTheme(key)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F2ECF9] dark:bg-[#2E2144] border-[#6B3FA0] dark:border-[#A77BE8] text-[#4C2978] dark:text-[#F5EFFB]'
                    : 'bg-[#FAF8FC] dark:bg-[#150F20] border-[#EAE3F3] dark:border-[#2F2442] text-[#5D4F6E] dark:text-[#B6A8CA]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {!firebaseUser ? (
        <section className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB]">
            Sign in to sync your account
          </h2>
          <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
            Save delivery addresses, keep your wishlist across devices, and track simulated order receipts.
          </p>
          <button
            type="button"
            onClick={() => onGoToLogin('Sign in to manage your SHOPORA profile and saved addresses.')}
            className="min-h-[46px] px-5 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold cursor-pointer"
          >
            Sign in
          </button>
        </section>
      ) : (
        <>
          {/* Account Details & Security */}
          <section className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-5">
            <form onSubmit={handleSaveName} className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                  Display name
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="SHOPORA Shopper"
                    maxLength={48}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="min-h-[44px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                  >
                    {nameFeedback ? <Check className="w-4 h-4" /> : 'Save'}
                  </button>
                </div>
              </label>
            </form>

            {/* Gmail Row */}
            <div className="pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA] inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    Gmail address
                  </span>
                  <p className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
                    {firebaseUser.email || 'Not linked'}{' '}
                    {firebaseUser.email && (
                      <span
                        className={`text-xs font-medium ml-1.5 ${
                          firebaseUser.emailVerified
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        ({firebaseUser.emailVerified ? 'Verified' : 'Unverified'})
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGmailForm((s) => !s)}
                  className="min-h-[38px] px-3 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-semibold text-[#6B3FA0] dark:text-[#A77BE8] cursor-pointer"
                >
                  {firebaseUser.email ? 'Update Gmail' : 'Link Gmail'}
                </button>
              </div>

              {showGmailForm && (
                <form
                  onSubmit={handleVerifyNewGmail}
                  className="p-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] space-y-2.5"
                >
                  <input
                    type="email"
                    required
                    value={nextGmail}
                    onChange={(e) => setNextGmail(e.target.value)}
                    placeholder="new.address@gmail.com"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                  />
                  {hasPasswordProvider && (
                    <input
                      type="password"
                      value={currentPasswordForReauth}
                      onChange={(e) => setCurrentPasswordForReauth(e.target.value)}
                      placeholder="Current password (re-authentication)"
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  )}
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                  >
                    Verify & update Gmail
                  </button>
                  {gmailError && <p className="text-xs text-red-600 dark:text-red-400">{gmailError}</p>}
                  {gmailStatus && <p className="text-xs text-emerald-700 dark:text-emerald-400">{gmailStatus}</p>}
                </form>
              )}
            </div>

            {/* Password Management */}
            <div className="pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                    Password
                  </span>
                  <p className="text-sm font-medium text-[#191124] dark:text-[#F5EFFB]">
                    {hasPasswordProvider ? 'Configured on this account' : 'Managed via Google'}
                  </p>
                </div>
                {hasPasswordProvider && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPasswordForm((s) => !s)}
                      className="min-h-[38px] px-3 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-semibold text-[#6B3FA0] dark:text-[#A77BE8] cursor-pointer"
                    >
                      Change password
                    </button>
                    <button
                      type="button"
                      onClick={handleSendPasswordReset}
                      className="min-h-[38px] px-3 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA] cursor-pointer"
                    >
                      Reset email
                    </button>
                  </div>
                )}
              </div>

              {showPasswordForm && (
                <form
                  onSubmit={handleChangePassword}
                  className="p-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] space-y-2.5"
                >
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                  >
                    Update password
                  </button>
                </form>
              )}
              {passwordError && <p className="text-xs text-red-600 dark:text-red-400">{passwordError}</p>}
              {passwordStatus && <p className="text-xs text-emerald-700 dark:text-emerald-400">{passwordStatus}</p>}
            </div>

            {/* Mobile OTP Row */}
            <div className="pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA] inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    OTP-verified mobile
                  </span>
                  <p className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB] tabular-nums">
                    {firebaseUser.phoneNumber || 'Not verified yet'}
                  </p>
                </div>
                {!firebaseUser.phoneNumber && (
                  <button
                    type="button"
                    onClick={() => setShowPhoneForm((s) => !s)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-semibold text-[#6B3FA0] dark:text-[#A77BE8] cursor-pointer"
                  >
                    Verify mobile (+91)
                  </button>
                )}
              </div>

              {showPhoneForm && (
                <div className="p-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] space-y-2.5">
                  {!otpConfirm ? (
                    <form onSubmit={handleSendPhoneOtp} className="flex gap-2">
                      <input
                        type="tel"
                        required
                        value={nextPhone}
                        onChange={(e) => setNextPhone(e.target.value)}
                        placeholder="+919876543210"
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm tabular-nums"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                      >
                        Send OTP
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleConfirmPhoneOtp} className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit OTP"
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm font-mono"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                    </form>
                  )}
                  {phoneError && <p className="text-xs text-red-600 dark:text-red-400">{phoneError}</p>}
                  {phoneStatus && <p className="text-xs text-emerald-700 dark:text-emerald-400">{phoneStatus}</p>}
                </div>
              )}
              <div ref={recaptchaDivRef} />
            </div>

            <div className="pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442]">
              <button
                type="button"
                onClick={onGoToOrders}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F2ECF9] hover:bg-[#E5DAF3] dark:bg-[#2A1F3E] dark:hover:bg-[#372952] text-[#4C2978] dark:text-[#F5EFFB] text-sm font-semibold inline-flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  <span>View order receipts</span>
                </span>
                <span className="text-xs">Open My Orders →</span>
              </button>
            </div>
          </section>

          {/* Saved Delivery Addresses */}
          <section className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB] inline-flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#6B3FA0] dark:text-[#A77BE8]" />
                <span>Saved addresses</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAddrError('');
                  setEditingAddress({ ...EMPTY_ADDR, isDefault: savedAddresses.length === 0 });
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#F2ECF9] dark:bg-[#2A1F3E] text-[#4C2978] dark:text-[#F5EFFB] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add address</span>
              </button>
            </div>

            {editingAddress && (
              <form
                onSubmit={handleSaveAddress}
                className="p-4 rounded-2xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={editingAddress.recipientName}
                    onChange={(e) =>
                      setEditingAddress({ ...editingAddress, recipientName: e.target.value })
                    }
                    placeholder="Recipient name"
                    className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={editingAddress.houseFlat}
                    onChange={(e) =>
                      setEditingAddress({ ...editingAddress, houseFlat: e.target.value })
                    }
                    placeholder="House / flat"
                    className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={editingAddress.street}
                    onChange={(e) =>
                      setEditingAddress({ ...editingAddress, street: e.target.value })
                    }
                    placeholder="Street / road"
                    className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={editingAddress.locality}
                    onChange={(e) =>
                      setEditingAddress({ ...editingAddress, locality: e.target.value })
                    }
                    placeholder="Locality"
                    className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={editingAddress.city}
                    onChange={(e) =>
                      setEditingAddress({ ...editingAddress, city: e.target.value })
                    }
                    placeholder="City"
                    className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={editingAddress.state}
                      onChange={(e) =>
                        setEditingAddress({ ...editingAddress, state: e.target.value })
                      }
                      placeholder="State"
                      className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={editingAddress.pinCode}
                      onChange={(e) =>
                        setEditingAddress({
                          ...editingAddress,
                          pinCode: e.target.value.replace(/\D/g, '')
                        })
                      }
                      placeholder="PIN (6 digits)"
                      className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm tabular-nums"
                    />
                  </div>
                </div>
                {addrError && <p className="text-xs text-red-600 dark:text-red-400">{addrError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingAddr}
                    className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                  >
                    {savingAddr ? 'Saving...' : 'Save address'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingAddress(null)}
                    className="min-h-[42px] px-4 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {savedAddresses.length === 0 ? (
              <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
                No saved addresses yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20] p-3.5 flex items-start justify-between gap-2"
                  >
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold text-sm text-[#191124] dark:text-[#F5EFFB]">
                        {addr.recipientName}
                      </p>
                      <p className="text-[#5D4F6E] dark:text-[#B6A8CA]">
                        {addr.houseFlat}, {addr.street}, {addr.locality}
                      </p>
                      <p className="text-[#5D4F6E] dark:text-[#B6A8CA]">
                        {addr.city}, {addr.state} — {addr.pinCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D4F6E] hover:text-red-600 dark:text-[#B6A8CA] dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Wishlist Grid (Works for both guests and signed-in users) */}
      <section className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB] inline-flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#6B3FA0] dark:text-[#A77BE8]" />
            <span>Saved wishlist ({wishlistProducts.length})</span>
          </h2>
        </div>

        {wishlistProducts.length === 0 ? (
          <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
            Tap the heart icon on any product to save it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {wishlistProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20]"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(product.id)}
                  className="w-16 h-16 rounded-lg bg-white dark:bg-[#221931] border border-[#EAE3F3] dark:border-[#2F2442] p-1 shrink-0 cursor-pointer"
                >
                  <img
                    src={apiUrl(product.cachedImagePath)}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    className="text-left text-sm font-semibold text-[#191124] dark:text-[#F5EFFB] line-clamp-1 hover:text-[#6B3FA0] dark:hover:text-[#A77BE8] cursor-pointer"
                  >
                    {product.name}
                  </button>
                  <p className="text-xs font-bold tabular-nums text-[#5D4F6E] dark:text-[#B6A8CA] mt-0.5">
                    {formatInrFromPaise(product.pricePaise)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={`Remove ${product.name} from wishlist`}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#6B3FA0] dark:text-[#A77BE8] cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-current" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
