import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  type Auth,
  type ConfirmationResult,
  type User
} from 'firebase/auth';
import { apiUrl } from './api-url';

export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  storageBucket?: string;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let initPromise: Promise<Auth | null> | null = null;

export async function initFirebaseAuth(): Promise<Auth | null> {
  if (cachedAuth) return cachedAuth;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch(apiUrl('/api/firebase-public-config'));
      if (!res.ok) return null;
      const json = await res.json();
      if (!json?.configured || !json?.config?.apiKey) return null;
      const cfg = json.config as FirebasePublicConfig;
      cachedApp = getApps().length ? getApp() : initializeApp(cfg);
      cachedAuth = getAuth(cachedApp);
      return cachedAuth;
    } catch {
      return null;
    }
  })();

  return initPromise;
}

export function getCachedAuth(): Auth | null {
  return cachedAuth;
}

export async function getFreshIdToken(user?: User | null): Promise<string | null> {
  const target = user || cachedAuth?.currentUser;
  if (!target) return null;
  return target.getIdToken();
}

export function makeGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function createPhoneRecaptcha(
  auth: Auth,
  containerOrId: string | HTMLElement
): RecaptchaVerifier {
  return new RecaptchaVerifier(auth, containerOrId, {
    size: 'invisible'
  });
}

export type { ConfirmationResult, User };

export function friendlyFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err || 'Authentication error');

  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect Gmail or password. Check your details or reset your password.';
    case 'auth/user-not-found':
      return 'No SHOPORA account exists for this Gmail address yet.';
    case 'auth/email-already-in-use':
      return 'An account with this Gmail address already exists. Sign in or continue with Google.';
    case 'auth/account-exists-with-different-credential':
      return 'This Gmail is already linked to another sign-in method. Sign in with that method first, then link from Profile.';
    case 'auth/credential-already-in-use':
      return 'This phone number or Google account is already attached to another user profile.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser or embedded preview blocked the sign-in popup. Use "Open storefront in new tab" below.';
    case 'auth/unauthorized-domain':
      return 'This preview domain is not authorized in Firebase Authentication yet. Open Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Enable Google, Email/Password, and Phone providers inside Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/invalid-verification-code':
      return 'The 6-digit SMS code did not match. Double-check and try again.';
    case 'auth/code-expired':
      return 'That SMS verification code expired. Request a new code to continue.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Wait a minute before trying again.';
    case 'auth/requires-recent-login':
      return 'For security, re-authenticate your account before updating your Gmail, phone, or password.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    default:
      return message;
  }
}
