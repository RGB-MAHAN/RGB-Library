import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import type { CoverPaletteKey, LanguageCode, ThemeMode, User } from '../../domain/model/index.ts';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './firebaseClient.ts';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 240;
export const DAILY_GOAL_MIN = 5;
export const DAILY_GOAL_MAX = 480;
export const MAX_FAVORITE_GENRES = 8;
export const ALLOWED_PALETTES: CoverPaletteKey[] = [
  'indigo_amber',
  'midnight_teal',
  'cedar_gold',
  'plum_coral',
  'slate_jade',
  'cobalt_sand',
  'espresso_ochre',
  'forest_pearl',
];

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  role: 'reader';
  photoUrl?: string;
  avatarPalette: CoverPaletteKey;
  bio?: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres: string[];
  authProviders: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type AuthFlowResult =
  | {
      status: 'signed_in';
      firebaseUser: FirebaseUser;
      profile: UserProfileRecord;
      passwordLinkWarning?: string;
    }
  | {
      status: 'needs_profile';
      firebaseUser: FirebaseUser;
      prefill: {
        email: string;
        displayName: string;
        photoUrl: string;
        suggestedUsername: string;
      };
    };

export interface UsernameCheckResult {
  valid: boolean;
  normalized: string;
  available: boolean;
  reason?: 'too_short' | 'too_long' | 'invalid_chars' | 'taken';
}

export interface ProfileRegistrationInput {
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio?: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres?: string[];
}

export class AuthValidationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'AuthValidationError';
  }
}

export function normalizeUsernameInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

export function suggestUsernameFromEmailOrName(email: string, displayName: string): string {
  const fromEmail = email.split('@')[0] ?? '';
  let candidate = normalizeUsernameInput(fromEmail || displayName);
  if (candidate.length < 3) {
    candidate = `rgb_${candidate || 'reader'}`;
  }
  if (!USERNAME_REGEX.test(candidate)) {
    candidate = 'rgb_reader';
  }
  return candidate;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    digit: boolean;
    symbol: boolean;
  };
} {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  let passed = 0;
  if (checks.length) passed += 1;
  if (checks.upper && checks.lower) passed += 1;
  if (checks.digit) passed += 1;
  if (checks.symbol || password.length >= 12) passed += 1;
  return {
    score: Math.min(4, passed) as 0 | 1 | 2 | 3 | 4,
    checks,
  };
}

export function mapAuthErrorToMessage(error: unknown, lang: LanguageCode): string {
  const rawCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');

  if (lang === 'fa') {
    switch (rawCode) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'ایمیل یا رمز عبور اشتباه است. اگر هنوز ثبت نام نکرده‌اید، از پایین صفحه ثبت نام کنید.';
      case 'auth/invalid-email':
        return 'فرمت ایمیل معتبر نیست.';
      case 'auth/email-already-in-use':
        return 'این ایمیل قبلاً ثبت نام شده است. وارد شوید یا از «فراموشی رمز» استفاده کنید.';
      case 'auth/weak-password':
        return 'رمز عبور ضعیف است. دست‌کم ۶ کاراکتر (ترجیحاً ۸+ با حروف و عدد) وارد کنید.';
      case 'auth/too-many-requests':
        return 'تعداد تلاش‌ها زیاد بوده است. لطفاً چند دقیقه صبر کرده و دوباره امتحان کنید.';
      case 'auth/popup-closed-by-user':
        return 'پنجره ورود گوگل بسته شد.';
      case 'auth/popup-blocked':
        return 'مرورگر پنجره بازشو (Popup) را مسدود کرد. اجازه باز شدن Popup را فعال کنید.';
      case 'auth/network-request-failed':
        return 'ارتباط با سرور برقرار نشد. اینترنت خود را بررسی کنید.';
      case 'auth/operation-not-allowed':
        return 'روش ورود با ایمیل/رمز عبور هنوز در کنسول Firebase فعال نشده است (Authentication > Sign-in method > Email/Password).';
      case 'auth/requires-recent-login':
        return 'برای ثبت رمز جدید، لطفاً یک‌بار خارج شده و دوباره با گوگل وارد شوید.';
      case 'auth/provider-already-linked':
        return 'رمز عبور قبلاً به این حساب گوگل متصل شده است.';
      case 'auth/account-exists-with-different-credential':
        return 'این ایمیل با روش ورود دیگری ثبت شده است. لطفاً با همان روش وارد شوید.';
      case 'username_taken':
        return 'این نام کاربری قبلاً انتخاب شده است. نام دیگری امتحان کنید.';
      case 'invalid_username':
        return 'نام کاربری باید بین ۳ تا ۲۴ کاراکتر انگلیسی کوچک، عدد یا خط زیر (_) باشد.';
      case 'invalid_name':
        return 'نام نمایشی باید بین ۲ تا ۶۰ کاراکتر باشد.';
      default:
        if (msg.includes('USERNAME_TAKEN')) return 'این نام کاربری قبلاً انتخاب شده است.';
        if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
          return 'دسترسی ذخیره اطلاعات رد شد. لطفاً مجدداً وارد شوید یا تنظیمات حساب را بررسی کنید.';
        }
        return 'خطایی در احراز هویت رخ داد. لطفاً دوباره تلاش کنید.';
    }
  }

  switch (rawCode) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. If you are new, sign up below.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Sign in or reset your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and retry.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method > Email/Password).';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign in with Google again to link a password.';
    case 'auth/account-exists-with-different-credential':
      return 'This email is already linked to another sign-in method.';
    case 'username_taken':
      return 'That username is already taken. Try another one.';
    case 'invalid_username':
      return 'Username must be 3–24 lowercase letters, digits, or underscores.';
    case 'invalid_name':
      return 'Display name must be between 2 and 60 characters.';
    default:
      if (msg.includes('USERNAME_TAKEN')) return 'That username is already taken.';
      return 'Authentication error occurred. Please try again.';
  }
}

export function profileToDomainUser(
  profile: UserProfileRecord,
  fallbackBase: User,
): User {
  const isoNow = new Date().toISOString();
  return {
    ...fallbackBase,
    id: profile.uid,
    displayName: {
      fa: profile.displayName,
      en: profile.displayName,
    },
    email: profile.email,
    role: 'reader',
    preferredLanguage: profile.preferredLanguage,
    avatarPalette: profile.avatarPalette,
    dailyGoalMinutes: profile.dailyGoalMinutes,
    accountStatus: 'active',
    updatedAt: isoNow,
    syncStatus: 'synced',
  };
}

function sanitizeProfileFields(input: ProfileRegistrationInput): {
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres: string[];
} {
  const displayName = input.displayName.trim();
  if (displayName.length < DISPLAY_NAME_MIN || displayName.length > DISPLAY_NAME_MAX) {
    throw new AuthValidationError('invalid_name', 'Display name out of range');
  }
  const username = input.username.trim().toLowerCase().replace(/^@+/, '');
  if (!USERNAME_REGEX.test(username)) {
    throw new AuthValidationError('invalid_username', 'Invalid username format');
  }
  const avatarPalette = ALLOWED_PALETTES.includes(input.avatarPalette)
    ? input.avatarPalette
    : 'cobalt_sand';
  const bio = (input.bio ?? '').trim().slice(0, BIO_MAX);
  const preferredLanguage: LanguageCode = input.preferredLanguage === 'en' ? 'en' : 'fa';
  const dailyGoalMinutes = Math.max(
    DAILY_GOAL_MIN,
    Math.min(DAILY_GOAL_MAX, Math.round(Number(input.dailyGoalMinutes) || 20)),
  );
  const favoriteGenres = (input.favoriteGenres ?? [])
    .map((g) => g.trim().slice(0, 40))
    .filter((g) => g.length > 0)
    .slice(0, MAX_FAVORITE_GENRES);

  return {
    displayName,
    username,
    avatarPalette,
    bio,
    preferredLanguage,
    dailyGoalMinutes,
    favoriteGenres,
  };
}

function safeHttpsPhoto(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('https://') && trimmed.length <= 500) {
    return trimmed;
  }
  return '';
}

function extractProviders(fbUser: FirebaseUser, extraProvider?: string): string[] {
  const set = new Set<string>();
  for (const p of fbUser.providerData ?? []) {
    if (p.providerId) set.add(p.providerId.slice(0, 40));
  }
  if (extraProvider) set.add(extraProvider.slice(0, 40));
  if (set.size === 0) set.add('password');
  return Array.from(set).slice(0, 4);
}

export function subscribeToAuthState(
  callback: (fbUser: FirebaseUser | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function fetchUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfileRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkUsernameAvailability(rawUsername: string): Promise<UsernameCheckResult> {
  const trimmed = rawUsername.trim().toLowerCase().replace(/^@+/, '');
  if (trimmed.length < 3) {
    return { valid: false, normalized: trimmed, available: false, reason: 'too_short' };
  }
  if (trimmed.length > 24) {
    return { valid: false, normalized: trimmed.slice(0, 24), available: false, reason: 'too_long' };
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return { valid: false, normalized: trimmed, available: false, reason: 'invalid_chars' };
  }
  // Only query Firestore when authenticated (matches hardened security rules)
  if (!auth.currentUser) {
    return { valid: true, normalized: trimmed, available: true };
  }
  const path = `usernames/${trimmed}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', trimmed));
    if (snap.exists()) {
      const ownerUid = (snap.data() as { uid?: string }).uid;
      if (ownerUid === auth.currentUser.uid) {
        return { valid: true, normalized: trimmed, available: true };
      }
      return { valid: true, normalized: trimmed, available: false, reason: 'taken' };
    }
    return { valid: true, normalized: trimmed, available: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function writeProfileAtomically(
  fbUser: FirebaseUser,
  clean: ReturnType<typeof sanitizeProfileFields>,
  providers: string[],
  preferences?: { theme: ThemeMode; reducedMotion: boolean; fontScale: number },
): Promise<UserProfileRecord> {
  const email = fbUser.email ?? '';
  if (!email || !EMAIL_REGEX.test(email)) {
    throw new AuthValidationError('auth/invalid-email', 'Missing authenticated email');
  }
  const photoUrl = safeHttpsPhoto(fbUser.photoURL);
  const uid = fbUser.uid;
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);
  const usernameRef = doc(db, 'usernames', clean.username);
  const prefRef = doc(db, 'userPreferences', uid);

  try {
    await runTransaction(db, async (tx) => {
      const usernameSnap = await tx.get(usernameRef);
      if (usernameSnap.exists() && (usernameSnap.data() as { uid?: string }).uid !== uid) {
        throw new AuthValidationError('username_taken', 'USERNAME_TAKEN');
      }

      const existingUserSnap = await tx.get(userRef);
      const isCreate = !existingUserSnap.exists();

      if (!usernameSnap.exists()) {
        tx.set(usernameRef, {
          uid,
          createdAt: serverTimestamp(),
        });
      }

      if (isCreate) {
        tx.set(userRef, {
          uid,
          email,
          displayName: clean.displayName,
          username: clean.username,
          role: 'reader',
          photoUrl,
          avatarPalette: clean.avatarPalette,
          bio: clean.bio,
          preferredLanguage: clean.preferredLanguage,
          dailyGoalMinutes: clean.dailyGoalMinutes,
          favoriteGenres: clean.favoriteGenres,
          authProviders: providers,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.set(publicRef, {
          uid,
          username: clean.username,
          displayName: clean.displayName,
          photoUrl,
          avatarPalette: clean.avatarPalette,
          bio: clean.bio,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const oldData = existingUserSnap.data() as UserProfileRecord;
        if (oldData.username && oldData.username !== clean.username) {
          tx.delete(doc(db, 'usernames', oldData.username));
        }
        tx.update(userRef, {
          displayName: clean.displayName,
          username: clean.username,
          photoUrl,
          avatarPalette: clean.avatarPalette,
          bio: clean.bio,
          preferredLanguage: clean.preferredLanguage,
          dailyGoalMinutes: clean.dailyGoalMinutes,
          favoriteGenres: clean.favoriteGenres,
          authProviders: providers,
          updatedAt: serverTimestamp(),
        });
        tx.set(publicRef, {
          uid,
          username: clean.username,
          displayName: clean.displayName,
          photoUrl,
          avatarPalette: clean.avatarPalette,
          bio: clean.bio,
          createdAt: oldData.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (preferences) {
        tx.set(prefRef, {
          uid,
          language: clean.preferredLanguage,
          theme: preferences.theme,
          reducedMotion: preferences.reducedMotion,
          fontScale: Math.max(1, Math.min(1.6, preferences.fontScale)),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof AuthValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    uid,
    email,
    displayName: clean.displayName,
    username: clean.username,
    role: 'reader',
    photoUrl,
    avatarPalette: clean.avatarPalette,
    bio: clean.bio,
    preferredLanguage: clean.preferredLanguage,
    dailyGoalMinutes: clean.dailyGoalMinutes,
    favoriteGenres: clean.favoriteGenres,
    authProviders: providers,
  };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthFlowResult> {
  const cleanedEmail = email.trim();
  const cred = await signInWithEmailAndPassword(auth, cleanedEmail, password);
  const profile = await fetchUserProfile(cred.user.uid);
  if (profile) {
    return {
      status: 'signed_in',
      firebaseUser: cred.user,
      profile,
    };
  }
  return {
    status: 'needs_profile',
    firebaseUser: cred.user,
    prefill: {
      email: cred.user.email ?? cleanedEmail,
      displayName: cred.user.displayName ?? '',
      photoUrl: safeHttpsPhoto(cred.user.photoURL),
      suggestedUsername: suggestUsernameFromEmailOrName(
        cred.user.email ?? cleanedEmail,
        cred.user.displayName ?? '',
      ),
    },
  };
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio?: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres?: string[];
  preferences?: { theme: ThemeMode; reducedMotion: boolean; fontScale: number };
}): Promise<UserProfileRecord> {
  const cleanedEmail = input.email.trim();
  if (!EMAIL_REGEX.test(cleanedEmail)) {
    throw new AuthValidationError('auth/invalid-email', 'Invalid email');
  }
  const clean = sanitizeProfileFields(input);

  // Use existing authenticated user if they are finishing profile after earlier email creation
  let fbUser: FirebaseUser;
  if (auth.currentUser && auth.currentUser.email?.toLowerCase() === cleanedEmail.toLowerCase()) {
    fbUser = auth.currentUser;
  } else {
    const cred = await createUserWithEmailAndPassword(auth, cleanedEmail, input.password);
    fbUser = cred.user;
  }

  const profile = await writeProfileAtomically(
    fbUser,
    clean,
    extractProviders(fbUser, 'password'),
    input.preferences,
  );

  try {
    await updateProfile(fbUser, { displayName: clean.displayName });
  } catch {
    // Non-blocking profile displayName sync
  }
  try {
    if (!fbUser.emailVerified) {
      await sendEmailVerification(fbUser);
    }
  } catch {
    // Non-blocking verification email trigger
  }

  return profile;
}

export async function signInWithGoogleSmart(): Promise<AuthFlowResult> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const existingProfile = await fetchUserProfile(cred.user.uid);
  if (existingProfile) {
    return {
      status: 'signed_in',
      firebaseUser: cred.user,
      profile: existingProfile,
    };
  }
  return {
    status: 'needs_profile',
    firebaseUser: cred.user,
    prefill: {
      email: cred.user.email ?? '',
      displayName: cred.user.displayName ?? '',
      photoUrl: safeHttpsPhoto(cred.user.photoURL),
      suggestedUsername: suggestUsernameFromEmailOrName(
        cred.user.email ?? '',
        cred.user.displayName ?? '',
      ),
    },
  };
}

export async function completeGoogleProfile(input: {
  firebaseUser: FirebaseUser;
  password: string;
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio?: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres?: string[];
  preferences?: { theme: ThemeMode; reducedMotion: boolean; fontScale: number };
  lang: LanguageCode;
}): Promise<{ profile: UserProfileRecord; passwordLinkWarning?: string }> {
  const clean = sanitizeProfileFields(input);
  let passwordLinkWarning: string | undefined;
  let linkedPassword = false;

  if (input.password.trim().length > 0) {
    const email = input.firebaseUser.email ?? '';
    if (!email) {
      throw new AuthValidationError('auth/invalid-email', 'Missing Google account email');
    }
    try {
      const emailCred = EmailAuthProvider.credential(email, input.password);
      await linkWithCredential(input.firebaseUser, emailCred);
      linkedPassword = true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/provider-already-linked') {
        linkedPassword = true;
      } else if (code === 'auth/operation-not-allowed') {
        passwordLinkWarning =
          input.lang === 'fa'
            ? 'ثبت نام با گوگل انجام شد، اما چون گزینه Email/Password هنوز در Firebase Console فعال نشده، رمز عبور متصل نشد. پس از فعال‌سازی می‌توانید از بخش پروفایل رمز را اضافه کنید.'
            : 'Registered with Google, but Email/Password sign-in is not enabled in Firebase Console yet, so the password was not linked.';
      } else {
        throw err;
      }
    }
  }

  const profile = await writeProfileAtomically(
    input.firebaseUser,
    clean,
    extractProviders(input.firebaseUser, linkedPassword ? 'password' : undefined),
    input.preferences,
  );

  try {
    await updateProfile(input.firebaseUser, { displayName: clean.displayName });
  } catch {
    // Non-blocking
  }

  return { profile, passwordLinkWarning };
}

export async function updateExistingProfile(input: {
  firebaseUser: FirebaseUser;
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres?: string[];
}): Promise<UserProfileRecord> {
  const clean = sanitizeProfileFields(input);
  const profile = await writeProfileAtomically(
    input.firebaseUser,
    clean,
    extractProviders(input.firebaseUser),
  );
  try {
    await updateProfile(input.firebaseUser, { displayName: clean.displayName });
  } catch {
    // Non-blocking
  }
  return profile;
}

export async function syncUserPreferencesToCloud(
  uid: string,
  prefs: { language: LanguageCode; theme: ThemeMode; reducedMotion: boolean; fontScale: number },
): Promise<void> {
  const path = `userPreferences/${uid}`;
  try {
    await setDoc(doc(db, 'userPreferences', uid), {
      uid,
      language: prefs.language,
      theme: prefs.theme,
      reducedMotion: prefs.reducedMotion,
      fontScale: Math.max(1, Math.min(1.6, prefs.fontScale)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const cleaned = email.trim();
  if (!EMAIL_REGEX.test(cleaned)) {
    throw new AuthValidationError('auth/invalid-email', 'Invalid email');
  }
  await sendPasswordResetEmail(auth, cleaned);
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) return;
  await sendEmailVerification(auth.currentUser);
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}
