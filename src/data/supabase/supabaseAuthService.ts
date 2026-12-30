import type { AuthChangeEvent, Session, User as SupabaseUser } from '@supabase/supabase-js';
import type { CoverPaletteKey, LanguageCode, ThemeMode, User } from '../../domain/model/index.ts';
import { supabase } from './supabaseClient.ts';

// Synchronized verbatim with public.profiles CHECK constraints in Supabase PostgreSQL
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
  id: string;
  email: string;
  display_name: string;
  username: string;
  role: 'reader' | 'curator' | 'admin';
  photo_url: string;
  avatar_palette: CoverPaletteKey;
  bio: string;
  preferred_language: LanguageCode;
  daily_goal_minutes: number;
  favorite_genres: string[];
  streak_days: number;
  minutes_listened_total: number;
  books_finished_count: number;
  account_status: 'active' | 'suspended';
  created_at?: string;
  updated_at?: string;
}

export type AuthFlowResult =
  | {
      status: 'signed_in';
      authUser: SupabaseUser;
      profile: UserProfileRecord;
      passwordLinkWarning?: string;
    }
  | {
      status: 'needs_profile';
      authUser: SupabaseUser;
      prefill: {
        email: string;
        displayName: string;
        photoUrl: string;
        suggestedUsername: string;
      };
    }
  | {
      status: 'needs_email_confirmation';
      email: string;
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

export function safeHttpsPhoto(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('https://') && trimmed.length <= 500) {
    return trimmed;
  }
  return '';
}

export function getAuthUserProviders(authUser: SupabaseUser | null): string[] {
  if (!authUser) return [];
  const list = new Set<string>();
  const appProviders = authUser.app_metadata?.providers;
  if (Array.isArray(appProviders)) {
    for (const p of appProviders) {
      if (typeof p === 'string' && p.trim()) list.add(p.trim());
    }
  }
  if (typeof authUser.app_metadata?.provider === 'string' && authUser.app_metadata.provider) {
    list.add(authUser.app_metadata.provider);
  }
  if (Array.isArray(authUser.identities)) {
    for (const id of authUser.identities) {
      if (id.provider) list.add(id.provider);
    }
  }
  return Array.from(list);
}

export function isAuthUserEmailVerified(authUser: SupabaseUser | null): boolean {
  if (!authUser) return false;
  return Boolean(authUser.email_confirmed_at || authUser.confirmed_at);
}

export function extractAuthUserDisplayName(authUser: SupabaseUser): string {
  const meta = authUser.user_metadata ?? {};
  const candidates = [meta.full_name, meta.name, meta.display_name];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) return c.trim().slice(0, DISPLAY_NAME_MAX);
  }
  return '';
}

export function extractAuthUserPhotoUrl(authUser: SupabaseUser): string {
  const meta = authUser.user_metadata ?? {};
  const raw = typeof meta.avatar_url === 'string' ? meta.avatar_url : typeof meta.picture === 'string' ? meta.picture : '';
  return safeHttpsPhoto(raw);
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
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();

  if (lang === 'fa') {
    if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
      return 'ایمیل یا رمز عبور اشتباه است. اگر هنوز ثبت نام نکرده‌اید، از پایین صفحه ثبت نام کنید.';
    }
    if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
      return 'ابتدا ایمیل خود را از طریق لینکی که ارسال شده تأیید کنید.';
    }
    if (
      code === 'user_already_exists' ||
      code === 'email_exists' ||
      msg.includes('already registered') ||
      msg.includes('already exists')
    ) {
      return 'این ایمیل قبلاً ثبت نام شده است. وارد شوید یا از «فراموشی رمز» استفاده کنید.';
    }
    if (code === 'weak_password' || msg.includes('password should be at least')) {
      return 'رمز عبور ضعیف است. دست‌کم ۶ کاراکتر (ترجیحاً ۸+ با حروف و عدد) وارد کنید.';
    }
    if (code === 'username_taken' || msg.includes('profiles_username_key') || msg.includes('duplicate key')) {
      return 'این نام کاربری قبلاً انتخاب شده است. نام دیگری امتحان کنید.';
    }
    if (code === 'invalid_username') {
      return 'نام کاربری باید بین ۳ تا ۲۴ کاراکتر انگلیسی کوچک، عدد یا خط زیر (_) باشد.';
    }
    if (code === 'invalid_name') {
      return 'نام نمایشی باید بین ۲ تا ۶۰ کاراکتر باشد.';
    }
    if (code === 'invalid_email' || msg.includes('invalid email')) {
      return 'فرمت ایمیل معتبر نیست.';
    }
    if (code === 'over_request_rate_limit' || msg.includes('rate limit') || msg.includes('too many requests')) {
      return 'تعداد درخواست‌ها زیاد بوده است. لطفاً چند دقیقه صبر کنید.';
    }
    if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
      return 'این روش ورود هنوز در داشبورد Supabase (Authentication → Providers) فعال نشده است.';
    }
    if (msg.includes('failed to fetch') || msg.includes('network')) {
      return 'ارتباط با Supabase برقرار نشد. اینترنت خود را بررسی کنید.';
    }
    return error instanceof Error && error.message
      ? `خطا در ارتباط با Supabase: ${error.message}`
      : 'خطایی در احراز هویت رخ داد. لطفاً دوباره تلاش کنید.';
  }

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Incorrect email or password. If you are new, sign up below.';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Please confirm your email address via the link sent to your inbox.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'This email is already registered. Sign in or reset your password.';
  }
  if (code === 'username_taken' || msg.includes('profiles_username_key')) {
    return 'That username is already taken. Please pick another.';
  }
  if (code === 'invalid_username') {
    return 'Username must be 3–24 lowercase letters, digits, or underscores.';
  }
  if (code === 'invalid_name') {
    return 'Display name must be between 2 and 60 characters.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'This sign-in provider is not yet enabled in Supabase Dashboard (Authentication → Providers).';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error while reaching Supabase. Please check your connection.';
  }
  return error instanceof Error && error.message
    ? error.message
    : 'Authentication error occurred. Please try again.';
}

export function profileToDomainUser(profile: UserProfileRecord, fallbackBase: User): User {
  const isoNow = new Date().toISOString();
  return {
    ...fallbackBase,
    id: profile.id,
    displayName: {
      fa: profile.display_name,
      en: profile.display_name,
    },
    email: profile.email,
    role: profile.role === 'admin' ? 'admin_demo' : profile.role === 'curator' ? 'curator' : 'reader',
    preferredLanguage: profile.preferred_language,
    avatarPalette: profile.avatar_palette,
    streakDays: profile.streak_days ?? fallbackBase.streakDays,
    dailyGoalMinutes: profile.daily_goal_minutes,
    minutesListenedTotal: profile.minutes_listened_total ?? fallbackBase.minutesListenedTotal,
    booksFinishedCount: profile.books_finished_count ?? fallbackBase.booksFinishedCount,
    accountStatus: profile.account_status ?? 'active',
    updatedAt: profile.updated_at ?? isoNow,
    syncStatus: 'synced',
  };
}

function sanitizeProfileFields(input: ProfileRegistrationInput) {
  const displayName = input.displayName.trim();
  if (displayName.length < DISPLAY_NAME_MIN || displayName.length > DISPLAY_NAME_MAX) {
    throw new AuthValidationError('invalid_name', 'Display name must be 2–60 characters');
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

export function subscribeToAuthState(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  const { data } = supabase.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}

export async function getInitialSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function fetchUserProfile(userId: string): Promise<UserProfileRecord | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as UserProfileRecord | null) ?? null;
}

export async function checkUsernameAvailability(
  rawUsername: string,
  currentUsername?: string,
): Promise<UsernameCheckResult> {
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
  if (currentUsername && currentUsername.toLowerCase() === trimmed) {
    return { valid: true, normalized: trimmed, available: true };
  }

  // Calls SECURITY DEFINER RPC in Supabase (returns only boolean; never leaks email/uid)
  const { data, error } = await supabase.rpc('is_username_available', { candidate: trimmed });
  if (error) throw error;
  const isAvailable = Boolean(data);
  return {
    valid: true,
    normalized: trimmed,
    available: isAvailable,
    reason: isAvailable ? undefined : 'taken',
  };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthFlowResult> {
  const cleanedEmail = email.trim();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanedEmail,
    password,
  });
  if (error) throw error;
  const authUser = data.user;
  const profile = await fetchUserProfile(authUser.id);
  if (profile) {
    return { status: 'signed_in', authUser, profile };
  }
  return {
    status: 'needs_profile',
    authUser,
    prefill: {
      email: authUser.email ?? cleanedEmail,
      displayName: extractAuthUserDisplayName(authUser),
      photoUrl: extractAuthUserPhotoUrl(authUser),
      suggestedUsername: suggestUsernameFromEmailOrName(
        authUser.email ?? cleanedEmail,
        extractAuthUserDisplayName(authUser),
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
}): Promise<AuthFlowResult> {
  const cleanedEmail = input.email.trim();
  if (!EMAIL_REGEX.test(cleanedEmail)) {
    throw new AuthValidationError('invalid_email', 'Invalid email address');
  }
  const clean = sanitizeProfileFields(input);

  // Real uniqueness check BEFORE creating auth account (supported for anon via RPC)
  const availability = await checkUsernameAvailability(clean.username);
  if (!availability.available) {
    throw new AuthValidationError('username_taken', 'Username already taken');
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanedEmail,
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/`,
      data: {
        display_name: clean.displayName,
        username: clean.username,
        avatar_palette: clean.avatarPalette,
        bio: clean.bio,
        preferred_language: clean.preferredLanguage,
        daily_goal_minutes: clean.dailyGoalMinutes,
      },
    },
  });
  if (error) throw error;

  if (!data.session || !data.user) {
    return { status: 'needs_email_confirmation', email: cleanedEmail };
  }

  const profile = await createProfileRow(data.user, clean, input.preferences);
  return { status: 'signed_in', authUser: data.user, profile };
}

export function isEmbeddedInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function extractAndClearOAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const search = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hash = new URLSearchParams(hashRaw);
    const errDesc =
      search.get('error_description') ||
      hash.get('error_description') ||
      search.get('error') ||
      hash.get('error');
    if (errDesc) {
      window.history.replaceState({}, document.title, window.location.pathname);
      return errDesc;
    }
  } catch {
    // Ignore malformed URL
  }
  return null;
}

export async function signInWithGoogleOAuth(): Promise<{
  oauthUrl?: string;
  requiresNewTab: boolean;
}> {
  const inIframe = isEmbeddedInIframe();
  const redirectTarget = `${window.location.origin}/`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectTarget,
      skipBrowserRedirect: inIframe,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw error;
  if (inIframe && data?.url && data.url.startsWith('https://')) {
    return { oauthUrl: data.url, requiresNewTab: true };
  }
  return { requiresNewTab: false };
}

async function createProfileRow(
  authUser: SupabaseUser,
  clean: ReturnType<typeof sanitizeProfileFields>,
  preferences?: { theme: ThemeMode; reducedMotion: boolean; fontScale: number },
): Promise<UserProfileRecord> {
  const photoUrl = extractAuthUserPhotoUrl(authUser);
  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: authUser.id,
      email: authUser.email ?? '',
      display_name: clean.displayName,
      username: clean.username,
      photo_url: photoUrl,
      avatar_palette: clean.avatarPalette,
      bio: clean.bio,
      preferred_language: clean.preferredLanguage,
      daily_goal_minutes: clean.dailyGoalMinutes,
      favorite_genres: clean.favoriteGenres,
    })
    .select('*')
    .single();
  if (error) {
    if (error.message?.toLowerCase().includes('profiles_username_key')) {
      throw new AuthValidationError('username_taken', 'Username already taken');
    }
    throw error;
  }

  if (preferences) {
    await supabase.from('user_preferences').upsert({
      user_id: authUser.id,
      language: clean.preferredLanguage,
      theme: preferences.theme,
      reduced_motion: preferences.reducedMotion,
      font_scale: Math.max(1, Math.min(1.6, preferences.fontScale)),
    });
  }

  return data as UserProfileRecord;
}

export async function completeGoogleProfile(input: {
  authUser: SupabaseUser;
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
  const availability = await checkUsernameAvailability(clean.username);
  if (!availability.available) {
    throw new AuthValidationError('username_taken', 'Username already taken');
  }

  let passwordLinkWarning: string | undefined;
  if (input.password.trim().length > 0) {
    const { error: pwErr } = await supabase.auth.updateUser({
      password: input.password,
      data: {
        display_name: clean.displayName,
        username: clean.username,
      },
    });
    if (pwErr) {
      const m = pwErr.message.toLowerCase();
      if (m.includes('different from the old')) {
        // Already set
      } else if (m.includes('disabled') || m.includes('not allowed')) {
        passwordLinkWarning =
          input.lang === 'fa'
            ? 'حساب با گوگل ثبت شد؛ اما چون گزینه Email/Password هنوز در داشبورد Supabase فعال نشده، رمز عبور ذخیره نشد.'
            : 'Registered with Google, but Email/Password is not enabled in Supabase Dashboard yet, so no password was attached.';
      } else {
        throw pwErr;
      }
    }
  } else {
    await supabase.auth.updateUser({
      data: {
        display_name: clean.displayName,
        username: clean.username,
      },
    });
  }

  const profile = await createProfileRow(input.authUser, clean, input.preferences);
  return { profile, passwordLinkWarning };
}

export async function updateExistingProfile(input: {
  authUser: SupabaseUser;
  currentUsername: string;
  displayName: string;
  username: string;
  avatarPalette: CoverPaletteKey;
  bio: string;
  preferredLanguage: LanguageCode;
  dailyGoalMinutes: number;
  favoriteGenres?: string[];
}): Promise<UserProfileRecord> {
  const clean = sanitizeProfileFields(input);
  if (clean.username !== input.currentUsername.toLowerCase()) {
    const avail = await checkUsernameAvailability(clean.username, input.currentUsername);
    if (!avail.available) {
      throw new AuthValidationError('username_taken', 'Username already taken');
    }
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      display_name: clean.displayName,
      username: clean.username,
      avatar_palette: clean.avatarPalette,
      bio: clean.bio,
      preferred_language: clean.preferredLanguage,
      daily_goal_minutes: clean.dailyGoalMinutes,
      favorite_genres: clean.favoriteGenres,
    })
    .eq('id', input.authUser.id)
    .select('*')
    .single();
  if (error) throw error;

  void supabase.auth.updateUser({ data: { display_name: clean.displayName } }).catch(() => {});
  return data as UserProfileRecord;
}

export async function syncUserPreferencesToCloud(
  userId: string,
  prefs: { language: LanguageCode; theme: ThemeMode; reducedMotion: boolean; fontScale: number },
): Promise<void> {
  await supabase.from('user_preferences').upsert({
    user_id: userId,
    language: prefs.language,
    theme: prefs.theme,
    reduced_motion: prefs.reducedMotion,
    font_scale: Math.max(1, Math.min(1.6, prefs.fontScale)),
  });
}

export async function sendPasswordReset(email: string): Promise<void> {
  const cleaned = email.trim();
  if (!EMAIL_REGEX.test(cleaned)) {
    throw new AuthValidationError('invalid_email', 'Invalid email address');
  }
  const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
    redirectTo: `${window.location.origin}/`,
  });
  if (error) throw error;
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/` },
  });
  if (error) throw error;
}

export async function signOutSupabase(): Promise<void> {
  await supabase.auth.signOut();
}
