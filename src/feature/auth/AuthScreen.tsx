import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppPreferences,
  CoverPaletteKey,
  LanguageCode,
  ThemeMode,
} from '../../domain/model/index.ts';
import {
  ALLOWED_PALETTES,
  BIO_MAX,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  EMAIL_REGEX,
  USERNAME_REGEX,
  checkUsernameAvailability,
  completeGoogleProfile,
  evaluatePasswordStrength,
  mapAuthErrorToMessage,
  normalizeUsernameInput,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogleOAuth,
  signOutSupabase,
  signUpWithEmail,
  type UserProfileRecord,
} from '../../data/supabase/supabaseAuthService.ts';
import { AmbientBackdrop } from '../../core/design/AmbientBackdrop.tsx';
import { COVER_PALETTES } from '../../core/design/ProceduralCover.tsx';
import { localizeNumber } from '../../core/i18n/translations.ts';

export type AuthScreenMode = 'login' | 'signup' | 'complete_google' | 'forgot';

export interface PendingGoogleProfile {
  authUser: SupabaseUser;
  email: string;
  displayName: string;
  photoUrl: string;
  suggestedUsername: string;
}

interface AuthScreenProps {
  lang: LanguageCode;
  resolvedTheme: 'dark' | 'light';
  prefs: AppPreferences;
  initialMode?: AuthScreenMode;
  pendingProfile?: PendingGoogleProfile | null;
  initialError?: string | null;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onAuthSuccess: (result: {
    authUser: SupabaseUser;
    profile: UserProfileRecord;
    passwordLinkWarning?: string;
    isNewSignup: boolean;
  }) => void;
  onContinueAsGuest?: () => void;
}

const GOAL_OPTIONS = [10, 20, 30, 45];

function GoogleLogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function PrismBrandMark() {
  return (
    <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-lg">
      <div
        className="absolute inset-0 opacity-25"
        style={{
          background:
            'conic-gradient(from 210deg, #FF5C77, #2EE59D, #4DA3FF, #FF5C77)',
        }}
        aria-hidden="true"
      />
      <svg viewBox="0 0 28 28" className="relative h-7 w-7" fill="none" aria-hidden="true">
        <path
          d="M14 3.5L24.5 22H3.5L14 3.5Z"
          stroke="url(#rgbPrismGrad)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 18.5C11.4 15.2 16.6 15.2 18.5 18.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="rgbPrismGrad" x1="3" y1="22" x2="25" y2="5" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF5C77" />
            <stop offset="0.5" stopColor="#2EE59D" />
            <stop offset="1" stopColor="#4DA3FF" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function PasswordStrengthMeter({
  password,
  lang,
}: {
  password: string;
  lang: LanguageCode;
}) {
  const { score, checks } = useMemo(() => evaluatePasswordStrength(password), [password]);
  if (!password) return null;

  const isFa = lang === 'fa';
  const labels = isFa
    ? ['خیلی ضعیف', 'ضعیف', 'متوسط', 'خوب', 'عالی']
    : ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['#FF5C77', '#FF5C77', '#F2A93B', '#4DA3FF', '#2EE59D'];

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-muted)]">
          {isFa ? 'قدرت رمز عبور' : 'Password strength'}
        </span>
        <span className="font-semibold" style={{ color: colors[score] }}>
          {labels[score]}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className="h-1.5 rounded-full transition-colors duration-200"
            style={{
              backgroundColor: score >= step ? colors[score] : 'var(--border)',
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
        <span className={checks.length ? 'text-[var(--accent-teal-text)]' : ''}>
          {checks.length ? '✓' : '•'} {isFa ? '۸+ کاراکتر' : '8+ chars'}
        </span>
        <span className={checks.upper && checks.lower ? 'text-[var(--accent-teal-text)]' : ''}>
          {checks.upper && checks.lower ? '✓' : '•'} {isFa ? 'حروف بزرگ و کوچک' : 'Aa'}
        </span>
        <span className={checks.digit ? 'text-[var(--accent-teal-text)]' : ''}>
          {checks.digit ? '✓' : '•'} {isFa ? 'عدد' : '0-9'}
        </span>
        <span className={checks.symbol ? 'text-[var(--accent-teal-text)]' : ''}>
          {checks.symbol ? '✓' : '•'} {isFa ? 'نماد' : '!@#'}
        </span>
      </div>
    </div>
  );
}

export function AuthScreen({
  lang,
  resolvedTheme,
  prefs,
  initialMode = 'login',
  pendingProfile = null,
  initialError = null,
  onToggleLanguage,
  onToggleTheme,
  onAuthSuccess,
  onContinueAsGuest,
}: AuthScreenProps) {
  const isFa = lang === 'fa';
  const BackIcon = isFa ? ArrowRight : ArrowLeft;

  const [mode, setMode] = useState<AuthScreenMode>(
    pendingProfile ? 'complete_google' : initialMode,
  );
  const [activePendingGoogle, setActivePendingGoogle] = useState<PendingGoogleProfile | null>(
    pendingProfile,
  );

  // Shared form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPalette, setAvatarPalette] = useState<CoverPaletteKey>('cobalt_sand');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(20);

  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [googleExternalUrl, setGoogleExternalUrl] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  // Real live username uniqueness check via Supabase RPC is_username_available
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [usernameHint, setUsernameHint] = useState<string>('');
  const checkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingProfile) {
      setActivePendingGoogle(pendingProfile);
      setEmail(pendingProfile.email);
      setDisplayName(pendingProfile.displayName || '');
      setUsername(pendingProfile.suggestedUsername || '');
      setMode('complete_google');
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [pendingProfile]);

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (mode !== 'signup' && mode !== 'complete_google') return;
    if (!username.trim()) {
      setUsernameStatus('idle');
      setUsernameHint('');
      return;
    }

    const normalized = username.trim().toLowerCase().replace(/^@+/, '');
    if (normalized.length < 3) {
      setUsernameStatus('invalid');
      setUsernameHint(isFa ? 'دست‌کم ۳ کاراکتر انگلیسی کوچک' : 'At least 3 lowercase characters');
      return;
    }
    if (!USERNAME_REGEX.test(normalized)) {
      setUsernameStatus('invalid');
      setUsernameHint(
        isFa ? 'فقط حروف انگلیسی کوچک، عدد و خط زیر (_)' : 'Only a–z, 0–9, and underscore (_)',
      );
      return;
    }

    setUsernameStatus('checking');
    setUsernameHint(isFa ? 'در حال بررسی آزاد بودن...' : 'Checking availability...');
    if (checkTimerRef.current) window.clearTimeout(checkTimerRef.current);

    checkTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(normalized);
        if (res.available) {
          setUsernameStatus('available');
          setUsernameHint(isFa ? `@${res.normalized} آزاد است!` : `@${res.normalized} is available!`);
        } else {
          setUsernameStatus('taken');
          setUsernameHint(
            isFa
              ? 'این نام کاربری قبلاً انتخاب شده است.'
              : 'This username is already taken.',
          );
        }
      } catch {
        setUsernameStatus('idle');
        setUsernameHint('');
      }
    }, 380);

    return () => {
      if (checkTimerRef.current) window.clearTimeout(checkTimerRef.current);
    };
  }, [username, mode, isFa]);

  const usernameSuggestions = useMemo(() => {
    const base = normalizeUsernameInput(
      username || activePendingGoogle?.suggestedUsername || displayName || 'rgb_reader',
    ).slice(0, 18);
    const root = base.length >= 3 ? base : 'rgb_reader';
    return [`${root}_rgb`, `${root}_lib`, `${root}_99`];
  }, [username, activePendingGoogle, displayName]);

  const handleCapsLock = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const switchMode = (next: AuthScreenMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setResetSent(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next === 'login') {
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleExternalUrl(null);
    setIsGoogleLoading(true);
    try {
      const res = await signInWithGoogleOAuth();
      if (res.requiresNewTab && res.oauthUrl) {
        setGoogleExternalUrl(res.oauthUrl);
        setIsGoogleLoading(false);
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorToMessage(err, lang));
      setIsGoogleLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg(isFa ? 'لطفاً یک جیمیل یا ایمیل معتبر وارد کنید.' : 'Please enter a valid email.');
      return;
    }
    if (!password) {
      setErrorMsg(isFa ? 'لطفاً رمز عبور خود را وارد کنید.' : 'Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signInWithEmail(email, password);
      if (result.status === 'signed_in') {
        onAuthSuccess({
          authUser: result.authUser,
          profile: result.profile,
          isNewSignup: false,
        });
      } else if (result.status === 'needs_profile') {
        setActivePendingGoogle({
          authUser: result.authUser,
          email: result.prefill.email,
          displayName: result.prefill.displayName,
          photoUrl: result.prefill.photoUrl,
          suggestedUsername: result.prefill.suggestedUsername,
        });
        setDisplayName(result.prefill.displayName || '');
        setUsername(result.prefill.suggestedUsername || '');
        setMode('complete_google');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorToMessage(err, lang));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedName = displayName.trim();
    const cleanedUser = username.trim().toLowerCase().replace(/^@+/, '');

    if (trimmedName.length < DISPLAY_NAME_MIN || trimmedName.length > DISPLAY_NAME_MAX) {
      setErrorMsg(
        isFa ? 'نام و نام خانوادگی باید بین ۲ تا ۶۰ کاراکتر باشد.' : 'Name must be 2–60 characters.',
      );
      return;
    }
    if (!USERNAME_REGEX.test(cleanedUser)) {
      setErrorMsg(
        isFa
          ? 'نام کاربری باید ۳ تا ۲۴ کاراکتر انگلیسی کوچک، عدد یا خط زیر (_) باشد.'
          : 'Username must be 3–24 lowercase letters, digits, or underscores.',
      );
      return;
    }
    if (usernameStatus === 'taken') {
      setErrorMsg(
        isFa ? 'این نام کاربری قبلاً انتخاب شده است.' : 'That username is already taken.',
      );
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg(isFa ? 'لطفاً یک جیمیل/ایمیل معتبر وارد کنید.' : 'Please enter a valid email.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg(
        isFa ? 'رمز عبور باید دست‌کم ۶ کاراکتر باشد.' : 'Password must be at least 6 characters.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(isFa ? 'رمز عبور و تکرار آن یکسان نیستند.' : 'Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signUpWithEmail({
        email,
        password,
        displayName: trimmedName,
        username: cleanedUser,
        avatarPalette,
        bio,
        preferredLanguage: lang,
        dailyGoalMinutes,
        preferences: {
          theme: prefs.theme as ThemeMode,
          reducedMotion: prefs.reducedMotion,
          fontScale: prefs.fontScale,
        },
      });
      if (result.status === 'signed_in') {
        onAuthSuccess({
          authUser: result.authUser,
          profile: result.profile,
          isNewSignup: true,
        });
      } else if (result.status === 'needs_email_confirmation') {
        setInfoMsg(
          isFa
            ? `حساب شما ساخته شد! لینک تأیید به ایمیل ${result.email} ارسال شده است. پس از کلیک روی لینک تأیید، وارد حساب شوید.`
            : `Account created! Please check ${result.email} and click the confirmation link, then sign in.`,
        );
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorToMessage(err, lang));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePendingGoogle) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedName = displayName.trim();
    const cleanedUser = username.trim().toLowerCase().replace(/^@+/, '');

    if (trimmedName.length < DISPLAY_NAME_MIN || trimmedName.length > DISPLAY_NAME_MAX) {
      setErrorMsg(
        isFa ? 'نام و نام خانوادگی باید بین ۲ تا ۶۰ کاراکتر باشد.' : 'Name must be 2–60 characters.',
      );
      return;
    }
    if (!USERNAME_REGEX.test(cleanedUser)) {
      setErrorMsg(
        isFa
          ? 'نام کاربری باید ۳ تا ۲۴ کاراکتر انگلیسی کوچک، عدد یا خط زیر (_) باشد.'
          : 'Username must be 3–24 lowercase letters, digits, or underscores.',
      );
      return;
    }
    if (usernameStatus === 'taken') {
      setErrorMsg(
        isFa
          ? 'این نام کاربری قبلاً انتخاب شده است. یکی از پیشنهادها را بزنید.'
          : 'That username is taken. Please pick another.',
      );
      return;
    }
    if (password.length < 6) {
      setErrorMsg(
        isFa
          ? 'لطفاً یک رمز عبور (حداقل ۶ کاراکتر) برای حساب خود تعیین کنید.'
          : 'Please set a password of at least 6 characters.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(isFa ? 'رمز عبور و تکرار آن یکسان نیستند.' : 'Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { profile, passwordLinkWarning } = await completeGoogleProfile({
        authUser: activePendingGoogle.authUser,
        password,
        displayName: trimmedName,
        username: cleanedUser,
        avatarPalette,
        bio,
        preferredLanguage: lang,
        dailyGoalMinutes,
        preferences: {
          theme: prefs.theme as ThemeMode,
          reducedMotion: prefs.reducedMotion,
          fontScale: prefs.fontScale,
        },
        lang,
      });
      onAuthSuccess({
        authUser: activePendingGoogle.authUser,
        profile,
        passwordLinkWarning,
        isNewSignup: true,
      });
    } catch (err) {
      setErrorMsg(mapAuthErrorToMessage(err, lang));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg(isFa ? 'لطفاً ایمیل ثبت‌شده خود را صحیح وارد کنید.' : 'Enter a valid email.');
      return;
    }
    setIsSubmitting(true);
    try {
      await sendPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setErrorMsg(mapAuthErrorToMessage(err, lang));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelPendingGoogle = async () => {
    try {
      await signOutSupabase();
    } catch {
      // Ignore
    }
    setActivePendingGoogle(null);
    switchMode('login');
  };

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const paletteSpec = COVER_PALETTES[avatarPalette];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[var(--bg)] px-4 py-6 sm:py-10 text-[var(--text)]">
      <AmbientBackdrop isPlaying={false} />

      {/* Top utility bar in normal flow so it never overlaps tall forms on mobile */}
      <div className="relative z-10 mb-4 flex w-full max-w-[460px] items-center justify-between pt-safe">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-3 py-1.5 text-xs font-semibold text-[var(--text)] backdrop-blur-md">
          <span className="h-2 w-2 rounded-full rgb-hairline" aria-hidden="true" />
          <span>RGB Library</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex h-10 min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 px-3 text-xs font-semibold backdrop-blur-md transition-colors hover:border-[var(--rgb-b)]"
          >
            {isFa ? 'EN' : 'فا'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md transition-colors hover:border-[var(--rgb-g)]"
            aria-label={isFa ? 'تغییر تم' : 'Toggle theme'}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Main Glass Card */}
      <div className="relative z-10 w-full max-w-[460px] animate-sheet-in overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)]/88 shadow-2xl backdrop-blur-2xl">
        <div className="h-[3px] w-full rgb-hairline" aria-hidden="true" />

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center space-y-3 text-center">
            <PrismBrandMark />
            <div className="space-y-1">
              <h1 className="font-editorial text-2xl font-bold tracking-tight text-[var(--text)]">
                {mode === 'login' && (isFa ? 'ورود به RGB Library' : 'Sign in to RGB Library')}
                {mode === 'signup' && (isFa ? 'ساخت حساب جدید' : 'Create your account')}
                {mode === 'complete_google' && (isFa ? 'تکمیل ثبت نام' : 'Finish registration')}
                {mode === 'forgot' && (isFa ? 'بازیابی رمز عبور' : 'Reset password')}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {mode === 'login' &&
                  (isFa
                    ? 'اگر قبلاً ثبت نام کرده‌اید با جیمیل و رمز وارد شوید یا مستقیم با گوگل ادامه دهید.'
                    : 'Sign in with your Gmail and password, or continue instantly with Google.')}
                {mode === 'signup' &&
                  (isFa
                    ? 'یک‌بار ثبت نام کنید تا کتابخانه، نشانک‌ها و تنظیمات شما همیشه همراهتان بماند.'
                    : 'Create an account to keep your library, bookmarks, and settings synced.')}
                {mode === 'complete_google' &&
                  (isFa
                    ? 'حساب گوگل شما تأیید شد! اسم، نام کاربری یکتا و رمز ورود خود را ثبت کنید تا عضویت کامل شود.'
                    : 'Google verified! Pick your name, unique username, and password to complete signup.')}
                {mode === 'forgot' &&
                  (isFa
                    ? 'ایمیل حساب خود را وارد کنید تا لینک تغییر رمز برایتان ارسال شود.'
                    : 'Enter your account email and we will send a password reset link.')}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--accent-coral-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-teal)]/40 bg-[var(--accent-teal-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--accent-teal-text)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          )}
          {googleExternalUrl && (
            <div className="space-y-2.5 rounded-2xl border border-[var(--rgb-b)]/40 bg-[var(--accent-amber-soft)] p-4 text-xs leading-relaxed text-[var(--text)]">
              <p>
                {isFa
                  ? 'گوگل اجازهٔ نمایش صفحهٔ ورود داخل کادر پیش‌نمایش را نمی‌دهد (خطای ۴۰۳). روی دکمهٔ زیر بزن تا در یک تب جدید با گوگل وارد شوی:'
                  : 'Google blocks sign-in inside preview iframes (403). Tap below to open Google Sign-In in a new tab:'}
              </p>
              <a
                href={googleExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-bold text-[var(--accent-amber-ink)] transition-all hover:brightness-110"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>{isFa ? 'باز کردن ورود گوگل در تب جدید' : 'Open Google Sign-In in new tab'}</span>
              </a>
            </div>
          )}

          {/* ==== MODE 1: LOGIN ==== */}
          {mode === 'login' && (
            <div className="space-y-5">
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="auth-login-email" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'جیمیل یا ایمیل' : 'Gmail or email'}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="auth-login-email"
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="min-h-[48px] w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-4 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-login-password" className="text-xs font-medium text-[var(--text-muted)]">
                      {isFa ? 'رمز عبور' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] font-medium text-[var(--accent-amber-text)] hover:underline"
                    >
                      {isFa ? 'رمز را فراموش کرده‌اید؟' : 'Forgot password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="auth-login-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={password}
                      onKeyUp={handleCapsLock}
                      onKeyDown={handleCapsLock}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[48px] w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-11 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute top-1/2 end-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text)]"
                      aria-label={showPassword ? (isFa ? 'مخفی کردن رمز' : 'Hide password') : (isFa ? 'نمایش رمز' : 'Show password')}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <p className="text-[11px] text-[var(--accent-coral-text)]">
                      {isFa ? 'دکمه Caps Lock روشن است.' : 'Caps Lock is on.'}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isGoogleLoading}
                  className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-amber)] px-5 text-sm font-bold text-[var(--accent-amber-ink)] shadow-lg shadow-[#4DA3FF]/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isFa ? 'ورود به حساب' : 'Sign In'}</span>
                </button>
              </form>

              <div className="flex items-center gap-3 text-xs text-[var(--text-subtle)]">
                <div className="h-px flex-1 bg-[var(--border)]" />
                <span>{isFa ? 'یا' : 'or'}</span>
                <div className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || isSubmitting}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-[var(--text)] transition-all hover:border-[var(--rgb-g)] hover:bg-[var(--surface)] active:scale-[0.99] disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--rgb-b)]" />
                ) : (
                  <GoogleLogoMark />
                )}
                <span>{isFa ? 'ورود یا ثبت نام با گوگل' : 'Continue with Google'}</span>
              </button>

              <div className="space-y-3 pt-1 text-center">
                <p className="text-xs text-[var(--text-muted)]">
                  {isFa ? 'قبلاً ثبت نام نکرده‌اید؟ ' : "Don't have an account? "}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-[var(--accent-teal-text)] hover:underline"
                  >
                    {isFa ? 'ثبت نام' : 'Sign up'}
                  </button>
                </p>

                {onContinueAsGuest && (
                  <button
                    type="button"
                    onClick={onContinueAsGuest}
                    className="text-[11px] text-[var(--text-subtle)] transition-colors hover:text-[var(--text)] hover:underline"
                  >
                    {isFa ? 'فعلاً ادامه به‌عنوان مهمان' : 'Browse as guest for now'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ==== MODE 2: EMAIL SIGNUP ==== */}
          {mode === 'signup' && (
            <div className="space-y-4">
              <form onSubmit={handleSignupSubmit} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="auth-signup-name" className="block text-xs font-medium text-[var(--text-muted)]">
                      {isFa ? 'نام و نام خانوادگی' : 'Full name'}
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                      <input
                        id="auth-signup-name"
                        type="text"
                        autoComplete="name"
                        maxLength={DISPLAY_NAME_MAX}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={isFa ? 'مثلاً ماهان' : 'e.g. Mahan'}
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-9 pe-3 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="auth-signup-username" className="block text-xs font-medium text-[var(--text-muted)]">
                      {isFa ? 'نام کاربری یکتا' : 'Unique username'}
                    </label>
                    <div className="relative">
                      <AtSign className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                      <input
                        id="auth-signup-username"
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        maxLength={24}
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, '_'))}
                        placeholder="mahan_rgb"
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-9 pe-9 font-mono text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                      />
                      <div className="pointer-events-none absolute top-1/2 end-3 -translate-y-1/2">
                        {usernameStatus === 'checking' && (
                          <Loader2 className="h-4 w-4 animate-spin text-[var(--rgb-b)]" />
                        )}
                        {usernameStatus === 'available' && (
                          <CheckCircle2 className="h-4 w-4 text-[var(--accent-teal-text)]" />
                        )}
                        {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                          <AlertCircle className="h-4 w-4 text-[var(--accent-coral-text)]" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {(usernameHint || usernameStatus === 'taken') && (
                  <div className="space-y-1.5">
                    <p
                      className={`text-[11px] ${
                        usernameStatus === 'available'
                          ? 'text-[var(--accent-teal-text)]'
                          : usernameStatus === 'taken' || usernameStatus === 'invalid'
                            ? 'text-[var(--accent-coral-text)]'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {usernameHint}
                    </p>
                    {usernameStatus === 'taken' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--rgb-b)]" />
                        {usernameSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setUsername(s)}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text)] hover:border-[var(--rgb-b)]"
                            dir="ltr"
                          >
                            @{s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-signup-email" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'جیمیل یا ایمیل' : 'Gmail or email'}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="auth-signup-email"
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-3 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-signup-password" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'رمز عبور' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="auth-signup-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="new-password"
                      value={password}
                      onKeyUp={handleCapsLock}
                      onKeyDown={handleCapsLock}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-11 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute top-1/2 end-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <PasswordStrengthMeter password={password} lang={lang} />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-signup-confirm" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'تکرار رمز عبور' : 'Confirm password'}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="auth-signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-16 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                    <div className="absolute top-1/2 end-2 flex -translate-y-1/2 items-center gap-1">
                      {passwordsMatch && (
                        <Check className="h-4 w-4 text-[var(--accent-teal-text)]" aria-hidden="true" />
                      )}
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text)]"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                      {isFa ? 'رنگ پروفایل' : 'Avatar color'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLOWED_PALETTES.map((key) => {
                        const spec = COVER_PALETTES[key];
                        const active = avatarPalette === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setAvatarPalette(key)}
                            className={`h-6 w-6 rounded-full border-2 transition-transform ${
                              active ? 'scale-110 border-white shadow-md' : 'border-transparent opacity-75 hover:opacity-100'
                            }`}
                            style={{ background: `linear-gradient(135deg, ${spec.from}, ${spec.accent})` }}
                            aria-label={key}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                      {isFa ? 'هدف مطالعه روزانه (دقیقه)' : 'Daily goal (min)'}
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {GOAL_OPTIONS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDailyGoalMinutes(m)}
                          className={`min-h-[30px] rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                            dailyGoalMinutes === m
                              ? 'border-[var(--rgb-b)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                          }`}
                        >
                          {localizeNumber(m, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {capsLockOn && (
                  <p className="text-[11px] text-[var(--accent-coral-text)]">
                    {isFa ? 'دکمه Caps Lock روشن است.' : 'Caps Lock is on.'}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || isGoogleLoading || usernameStatus === 'taken'}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-teal)] px-5 text-sm font-bold text-[var(--accent-teal-ink)] shadow-lg shadow-[#2EE59D]/15 transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isFa ? 'ثبت نام' : 'Create Account'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || isSubmitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--rgb-g)]"
              >
                {isGoogleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleLogoMark />}
                <span>{isFa ? 'ثبت نام سریع با گوگل' : 'Quick sign up with Google'}</span>
              </button>

              <p className="text-center text-xs text-[var(--text-muted)]">
                {isFa ? 'قبلاً حساب ساخته‌اید؟ ' : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[var(--accent-amber-text)] hover:underline"
                >
                  {isFa ? 'ورود' : 'Sign in'}
                </button>
              </p>
            </div>
          )}

          {/* ==== MODE 3: COMPLETE GOOGLE PROFILE ==== */}
          {mode === 'complete_google' && activePendingGoogle && (
            <form onSubmit={handleCompleteGoogleSubmit} className="space-y-4">
              <div className="flex items-center gap-3 rounded-2xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal-soft)]/70 p-3">
                {activePendingGoogle.photoUrl ? (
                  <img
                    src={activePendingGoogle.photoUrl}
                    alt={activePendingGoogle.displayName || 'Google'}
                    className="h-11 w-11 rounded-full border border-white/20 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold"
                    style={{
                      background: `linear-gradient(135deg, ${paletteSpec.from}, ${paletteSpec.accent})`,
                      color: paletteSpec.ink,
                    }}
                  >
                    {(displayName || activePendingGoogle.email || 'G').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal-text)]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{isFa ? 'حساب گوگل تأیید شد' : 'Google account verified'}</span>
                  </div>
                  <div className="truncate font-mono text-xs text-[var(--text)]" dir="ltr">
                    {activePendingGoogle.email}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="cg-name" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'نام و نام خانوادگی' : 'Full name'}
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="cg-name"
                      type="text"
                      maxLength={DISPLAY_NAME_MAX}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={isFa ? 'نام نمایشی شما' : 'Your display name'}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-9 pe-3 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="cg-username" className="block text-xs font-medium text-[var(--text-muted)]">
                    {isFa ? 'نام کاربری یکتا' : 'Unique username'}
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="cg-username"
                      type="text"
                      dir="ltr"
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, '_'))}
                      placeholder="your_username"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-9 pe-9 font-mono text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                    />
                    <div className="pointer-events-none absolute top-1/2 end-3 -translate-y-1/2">
                      {usernameStatus === 'checking' && (
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--rgb-b)]" />
                      )}
                      {usernameStatus === 'available' && (
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent-teal-text)]" />
                      )}
                      {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                        <AlertCircle className="h-4 w-4 text-[var(--accent-coral-text)]" />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {(usernameHint || usernameStatus === 'taken') && (
                <div className="space-y-1.5">
                  <p
                    className={`text-[11px] ${
                      usernameStatus === 'available'
                        ? 'text-[var(--accent-teal-text)]'
                        : usernameStatus === 'taken' || usernameStatus === 'invalid'
                          ? 'text-[var(--accent-coral-text)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {usernameHint}
                  </p>
                  {usernameStatus === 'taken' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--rgb-b)]" />
                      {usernameSuggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setUsername(s)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text)] hover:border-[var(--rgb-b)]"
                          dir="ltr"
                        >
                          @{s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="cg-password" className="block text-xs font-medium text-[var(--text-muted)]">
                  {isFa ? 'رمز عبور برای ورود بعدی با جیمیل' : 'Set a password for future email login'}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                  <input
                    id="cg-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={password}
                    onKeyUp={handleCapsLock}
                    onKeyDown={handleCapsLock}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-11 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 end-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordStrengthMeter password={password} lang={lang} />
              </div>

              <div className="space-y-1">
                <label htmlFor="cg-confirm" className="block text-xs font-medium text-[var(--text-muted)]">
                  {isFa ? 'تکرار رمز عبور' : 'Confirm password'}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                  <input
                    id="cg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-16 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                  />
                  <div className="absolute top-1/2 end-2 flex -translate-y-1/2 items-center gap-1">
                    {passwordsMatch && (
                      <Check className="h-4 w-4 text-[var(--accent-teal-text)]" aria-hidden="true" />
                    )}
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text)]"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="cg-bio" className="block text-xs font-medium text-[var(--text-muted)]">
                  {isFa ? 'بیوگرافی کوتاه (اختیاری)' : 'Short bio (optional)'}
                </label>
                <textarea
                  id="cg-bio"
                  rows={2}
                  maxLength={BIO_MAX}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={isFa ? 'چه سبک کتاب یا پادکستی دوست دارید؟' : 'What books or podcasts do you enjoy?'}
                  className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                    {isFa ? 'رنگ پروفایل' : 'Avatar color'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLOWED_PALETTES.map((key) => {
                      const spec = COVER_PALETTES[key];
                      const active = avatarPalette === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAvatarPalette(key)}
                          className={`h-6 w-6 rounded-full border-2 transition-transform ${
                            active ? 'scale-110 border-white shadow-md' : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                          style={{ background: `linear-gradient(135deg, ${spec.from}, ${spec.accent})` }}
                          aria-label={key}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                    {isFa ? 'هدف مطالعه روزانه' : 'Daily goal (min)'}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {GOAL_OPTIONS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDailyGoalMinutes(m)}
                        className={`min-h-[30px] rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                          dailyGoalMinutes === m
                            ? 'border-[var(--rgb-b)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                        }`}
                      >
                        {localizeNumber(m, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || usernameStatus === 'checking' || usernameStatus === 'taken'}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-teal)] px-5 text-sm font-bold text-[var(--accent-teal-ink)] shadow-lg shadow-[#2EE59D]/20 transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isFa ? 'ثبت نام و ورود به کتابخانه' : 'Sign Up & Enter'}</span>
              </button>

              <button
                type="button"
                onClick={handleCancelPendingGoogle}
                className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <BackIcon className="h-3.5 w-3.5" />
                <span>{isFa ? 'لغو و انتخاب حساب دیگر' : 'Cancel & use another account'}</span>
              </button>
            </form>
          )}

          {/* ==== MODE 4: FORGOT PASSWORD ==== */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetSent ? (
                <div className="space-y-4 rounded-2xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal-soft)] p-5 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--accent-teal-text)]" />
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-[var(--text)]">
                      {isFa ? 'لینک بازیابی ارسال شد' : 'Reset link sent'}
                    </h2>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                      {isFa
                        ? `اگر حسابی با ایمیل ${email} وجود داشته باشد، لینک تغییر رمز برایتان ارسال شده است. پوشه Spam را هم بررسی کنید.`
                        : `If an account exists for ${email}, a password reset link has been sent. Please check your spam folder too.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--accent-amber)] px-5 text-xs font-bold text-[var(--accent-amber-ink)]"
                  >
                    {isFa ? 'بازگشت به صفحه ورود' : 'Back to Sign In'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="auth-forgot-email" className="block text-xs font-medium text-[var(--text-muted)]">
                      {isFa ? 'ایمیل حساب شما' : 'Account email'}
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                      <input
                        id="auth-forgot-email"
                        type="email"
                        dir="ltr"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="min-h-[48px] w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/90 ps-10 pe-4 text-sm text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-amber)] px-5 text-sm font-bold text-[var(--accent-amber-ink)] disabled:opacity-60"
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isFa ? 'ارسال لینک بازیابی' : 'Send Reset Link'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="inline-flex w-full items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    <BackIcon className="h-3.5 w-3.5" />
                    <span>{isFa ? 'بازگشت به ورود' : 'Back to Sign In'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 mt-5 flex items-center gap-2 text-center text-[11px] text-[var(--text-subtle)]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-teal-text)]" aria-hidden="true" />
        <span>
          {isFa
            ? 'ورود امن RGB Library · رمز عبور شما هرگز در دیتابیس ذخیره نمی‌شود'
            : 'Secure RGB Library sign-in · Passwords are never stored in tables'}
        </span>
      </div>
    </div>
  );
}
