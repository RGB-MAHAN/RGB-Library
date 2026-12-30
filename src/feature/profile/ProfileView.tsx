import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  LogIn,
  LogOut,
  MailWarning,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AppPreferences,
  CoverMotif,
  CoverPaletteKey,
  LanguageCode,
  ThemeMode,
  User,
} from '../../domain/model/index.ts';
import {
  ALLOWED_PALETTES,
  BIO_MAX,
  DISPLAY_NAME_MAX,
  getAuthUserProviders,
  isAuthUserEmailVerified,
  mapAuthErrorToMessage,
  resendVerificationEmail,
  updateExistingProfile,
  type UserProfileRecord,
} from '../../data/supabase/supabaseAuthService.ts';
import { localizeNumber, STRINGS } from '../../core/i18n/translations.ts';
import {
  AvatarMonogram,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../core/design/DesignPrimitives.tsx';
import { COVER_PALETTES, ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface ProfileViewProps {
  user: User;
  authUser: SupabaseUser | null;
  profileRecord: UserProfileRecord | null;
  prefs: AppPreferences;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onResetAll: () => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onSignOut: () => void;
  onProfileUpdated: (next: UserProfileRecord) => void;
  lang: LanguageCode;
}

const SPECIMEN_COVERS: Array<{ motif: CoverMotif; palette: CoverPaletteKey; fa: string; en: string }> = [
  { motif: 'waves', palette: 'indigo_amber', fa: 'موج', en: 'Waves' },
  { motif: 'astrolabe', palette: 'cobalt_sand', fa: 'اسطرلاب', en: 'Astrolabe' },
  { motif: 'arches', palette: 'forest_pearl', fa: 'رواق', en: 'Arches' },
  { motif: 'folios', palette: 'plum_coral', fa: 'دفتر', en: 'Folios' },
];

export function ProfileView({
  user,
  authUser,
  profileRecord,
  prefs,
  onUpdatePrefs,
  onResetAll,
  onOpenAuth,
  onSignOut,
  onProfileUpdated,
  lang,
}: ProfileViewProps) {
  const t = STRINGS[lang];
  const isFa = lang === 'fa';
  const [statePreview, setStatePreview] = useState<'loading' | 'empty' | 'error'>('loading');
  const [resetMessage, setResetMessage] = useState(false);

  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(profileRecord?.display_name ?? user.displayName[lang]);
  const [editBio, setEditBio] = useState(profileRecord?.bio ?? '');
  const [editGoal, setEditGoal] = useState(
    profileRecord?.daily_goal_minutes ?? user.dailyGoalMinutes,
  );
  const [editPalette, setEditPalette] = useState<CoverPaletteKey>(
    profileRecord?.avatar_palette ?? user.avatarPalette,
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState(false);

  const isAuthenticated = Boolean(authUser && profileRecord);
  const emailVerified = isAuthUserEmailVerified(authUser);
  const providers = getAuthUserProviders(authUser);

  const handleReset = () => {
    onResetAll();
    setResetMessage(true);
    window.setTimeout(() => setResetMessage(false), 3000);
  };

  const handleResendVerify = async () => {
    if (!authUser?.email) return;
    setSendingVerify(true);
    setVerifyFeedback(null);
    try {
      await resendVerificationEmail(authUser.email);
      setVerifyFeedback(
        isFa ? 'ایمیل تأیید ارسال شد؛ صندوق ورودی و Spam را بررسی کنید.' : 'Verification email sent!',
      );
    } catch (err) {
      setVerifyFeedback(mapAuthErrorToMessage(err, lang));
    } finally {
      setSendingVerify(false);
    }
  };

  const handleOpenEdit = () => {
    setEditName(profileRecord?.display_name ?? user.displayName[lang]);
    setEditBio(profileRecord?.bio ?? '');
    setEditGoal(profileRecord?.daily_goal_minutes ?? user.dailyGoalMinutes);
    setEditPalette(profileRecord?.avatar_palette ?? user.avatarPalette);
    setEditError(null);
    setEditSuccess(false);
    setEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !profileRecord) return;
    setSavingProfile(true);
    setEditError(null);
    try {
      const updated = await updateExistingProfile({
        authUser,
        currentUsername: profileRecord.username,
        displayName: editName,
        username: profileRecord.username,
        avatarPalette: editPalette,
        bio: editBio,
        preferredLanguage: lang,
        dailyGoalMinutes: editGoal,
        favoriteGenres: profileRecord.favorite_genres,
      });
      onProfileUpdated(updated);
      setEditing(false);
      setEditSuccess(true);
      window.setTimeout(() => setEditSuccess(false), 3000);
    } catch (err) {
      setEditError(mapAuthErrorToMessage(err, lang));
    } finally {
      setSavingProfile(false);
    }
  };

  const initials = (profileRecord?.display_name || user.displayName[lang] || 'G').slice(0, 1);

  return (
    <div className="space-y-10 pb-10">
      <header className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/92 p-6 backdrop-blur-md">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {isAuthenticated && profileRecord?.photo_url ? (
              <img
                src={profileRecord.photo_url}
                alt={profileRecord.display_name}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-[var(--border)] object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <AvatarMonogram
                initials={initials}
                palette={profileRecord?.avatar_palette ?? user.avatarPalette}
                size="lg"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-editorial text-2xl font-bold text-[var(--text)]">
                  {profileRecord?.display_name ?? user.displayName[lang]}
                </h1>
                {isAuthenticated && profileRecord?.username && (
                  <span className="font-mono text-xs text-[var(--accent-amber-text)]" dir="ltr">
                    @{profileRecord.username}
                  </span>
                )}
              </div>
              <p className="break-all text-xs text-[var(--text-muted)]">
                {isAuthenticated ? (
                  <>
                    {authUser?.email}
                    {' · '}
                    <span className="inline-flex items-center gap-1">
                      {emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-teal-text)]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {isFa ? 'تأیید شده' : 'Verified'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-coral-text)]">
                          <MailWarning className="h-3.5 w-3.5" />
                          {isFa ? 'نیازمند تأیید ایمیل' : 'Email unverified'}
                        </span>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    {t.profile.guestBadge} ·{' '}
                    <span className="font-mono" dir="ltr">Supabase Ready</span>
                  </>
                )}
              </p>
              {isAuthenticated && profileRecord?.bio && (
                <p className="max-w-xl text-xs leading-relaxed text-[var(--text)]/85">
                  {profileRecord.bio}
                </p>
              )}
              {isAuthenticated && providers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {providers.map((prov) => (
                    <span
                      key={prov}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                    >
                      {prov === 'google'
                        ? 'Google'
                        : prov === 'email'
                          ? isFa
                            ? 'ایمیل / رمز عبور'
                            : 'Email / Password'
                          : prov}
                    </span>
                  ))}
                  <span className="rounded-md border border-[var(--accent-teal)]/30 bg-[var(--accent-teal-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-teal-text)]">
                    Supabase
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--rgb-b)]"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>{isFa ? 'ویرایش پروفایل' : 'Edit profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] px-4 text-xs font-semibold text-[var(--accent-coral-text)] transition-colors hover:brightness-105"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isFa ? 'خروج' : 'Sign out'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-xs font-bold text-[var(--accent-amber-ink)] shadow-lg shadow-[#4DA3FF]/15 transition-all hover:brightness-110"
              >
                <LogIn className="h-4 w-4" />
                <span>{isFa ? 'ورود / ثبت نام با گوگل' : 'Sign in / Sign up'}</span>
              </button>
            )}
          </div>
        </div>

        {isAuthenticated && !emailVerified && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-coral)]/30 bg-[var(--accent-coral-soft)]/60 px-4 py-3 text-xs">
            <span className="text-[var(--text)]">
              {isFa
                ? 'برای امنیت بیشتر حساب، ایمیل خود را از طریق لینکی که ارسال شده تأیید کنید.'
                : 'Please verify your email address for full account protection.'}
            </span>
            <button
              type="button"
              onClick={handleResendVerify}
              disabled={sendingVerify}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--rgb-b)] disabled:opacity-60"
            >
              {sendingVerify && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isFa ? 'ارسال مجدد لینک' : 'Resend email'}</span>
            </button>
          </div>
        )}
        {verifyFeedback && (
          <p className="text-xs text-[var(--accent-teal-text)]">{verifyFeedback}</p>
        )}
        {editSuccess && (
          <p className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-teal-text)]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{isFa ? 'پروفایل با موفقیت در Supabase ذخیره شد.' : 'Profile saved to Supabase.'}</span>
          </p>
        )}

        {editing && isAuthenticated && (
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--text)]">
                {isFa ? 'ویرایش اطلاعات پروفایل' : 'Edit Profile'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {editError && (
              <p className="text-xs text-[var(--accent-coral-text)]">{editError}</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="edit-profile-name" className="block text-xs text-[var(--text-muted)]">
                  {isFa ? 'نام نمایشی' : 'Display name'}
                </label>
                <input
                  id="edit-profile-name"
                  type="text"
                  maxLength={DISPLAY_NAME_MAX}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-profile-goal" className="block text-xs text-[var(--text-muted)]">
                  {isFa ? 'هدف مطالعه روزانه (دقیقه)' : 'Daily goal (minutes)'}
                </label>
                <input
                  id="edit-profile-goal"
                  type="number"
                  min={5}
                  max={480}
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-profile-bio" className="block text-xs text-[var(--text-muted)]">
                {isFa ? 'بیوگرافی کوتاه' : 'Short bio'}
              </label>
              <textarea
                id="edit-profile-bio"
                rows={2}
                maxLength={BIO_MAX}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {ALLOWED_PALETTES.map((key) => {
                  const spec = COVER_PALETTES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEditPalette(key)}
                      className={`h-6 w-6 rounded-full border-2 ${
                        editPalette === key ? 'scale-110 border-white' : 'border-transparent opacity-75'
                      }`}
                      style={{ background: `linear-gradient(135deg, ${spec.from}, ${spec.accent})` }}
                      aria-label={key}
                    />
                  );
                })}
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 text-xs font-bold text-[var(--accent-teal-ink)] disabled:opacity-60"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{isFa ? 'ذخیره تغییرات' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-6 border-t border-[var(--border)] pt-4 text-sm tabular-nums">
          <div>
            <div className="font-bold text-[var(--text)]">
              {localizeNumber(profileRecord?.streak_days ?? user.streakDays, lang)}
            </div>
            <div className="text-xs text-[var(--text-muted)]">{t.profile.streak}</div>
          </div>
          <div>
            <div className="font-bold text-[var(--text)]">
              {localizeNumber(profileRecord?.daily_goal_minutes ?? user.dailyGoalMinutes, lang)}{' '}
              {t.profile.minutes}
            </div>
            <div className="text-xs text-[var(--text-muted)]">{t.profile.goal}</div>
          </div>
          <div>
            <div className="font-bold text-[var(--text)]">
              {localizeNumber(profileRecord?.books_finished_count ?? user.booksFinishedCount, lang)}
            </div>
            <div className="text-xs text-[var(--text-muted)]">{t.profile.finished}</div>
          </div>
        </div>
      </header>

      {/* Appearance & Language */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <h2 className="font-editorial text-lg font-bold text-[var(--text)]">
            {t.profile.appearanceTitle}
          </h2>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t.profile.themeLabel}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { code: 'dark' as ThemeMode, label: t.profile.themeDark, Icon: Moon },
                { code: 'light' as ThemeMode, label: t.profile.themeLight, Icon: Sun },
                { code: 'system' as ThemeMode, label: t.profile.themeSystem, Icon: Monitor },
              ]).map(({ code, label, Icon }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: code })}
                  className={`inline-flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                    prefs.theme === code
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-full truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t.profile.languageLabel}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ language: 'fa' })}
                className={`min-h-[46px] rounded-xl border px-4 text-sm font-medium transition-colors ${
                  prefs.language === 'fa'
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {t.profile.langFa}
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ language: 'en' })}
                className={`min-h-[46px] rounded-xl border px-4 text-sm font-medium transition-colors ${
                  prefs.language === 'en'
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {t.profile.langEn}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <h2 className="font-editorial text-lg font-bold text-[var(--text)]">
            {t.profile.a11yTitle}
          </h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="font-scale-range" className="font-medium text-[var(--text-muted)]">
                {t.profile.fontScaleLabel}
              </label>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {localizeNumber(Math.round(prefs.fontScale * 100), lang)}%
              </span>
            </div>
            <input
              id="font-scale-range"
              type="range"
              min={1}
              max={1.6}
              step={0.1}
              value={prefs.fontScale}
              onChange={(e) => onUpdatePrefs({ fontScale: Number(e.target.value) })}
              className="w-full accent-[#4DA3FF]"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 border-t border-[var(--border)] pt-4 text-sm">
            <span>{t.profile.reducedMotionLabel}</span>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => onUpdatePrefs({ reducedMotion: e.target.checked })}
              className="h-5 w-5 accent-[#4DA3FF]"
            />
          </label>

          <div className="space-y-2 border-t border-[var(--border)] pt-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t.profile.stateLabTitle}
            </div>
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-4 text-sm">
              <span>{t.profile.offlineToggle}</span>
              <input
                type="checkbox"
                checked={prefs.simulatedOffline}
                onChange={(e) => onUpdatePrefs({ simulatedOffline: e.target.checked })}
                className="h-5 w-5 accent-[#4DA3FF]"
              />
            </label>
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-4 text-sm">
              <span>{t.profile.errorToggle}</span>
              <input
                type="checkbox"
                checked={prefs.simulatedError}
                onChange={(e) => onUpdatePrefs({ simulatedError: e.target.checked })}
                className="h-5 w-5 accent-[#FF5C77]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-coral)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.profile.resetPrefs}</span>
            </button>
            {resetMessage && (
              <span className="text-xs text-[var(--accent-teal-text)]">{t.profile.resetDone}</span>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
        <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
          {t.profile.designSystemTitle}
        </h2>

        <div className="space-y-3">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {t.profile.paletteLabel}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: 'Obsidian', hex: '#0A0B12', fg: '#F2F4F8' },
              { name: 'Surface', hex: '#121420', fg: '#F2F4F8' },
              { name: 'Studio Light', hex: '#F6F7FA', fg: '#121521' },
              { name: 'R · Crimson', hex: '#FF5C77', fg: '#1E050A' },
              { name: 'G · Mint', hex: '#2EE59D', fg: '#051A10' },
              { name: 'B · Azure', hex: '#4DA3FF', fg: '#061121' },
            ].map((sw) => (
              <div
                key={sw.name}
                className="flex h-20 flex-col justify-between rounded-xl border border-[var(--border)] p-3"
                style={{ backgroundColor: sw.hex, color: sw.fg }}
              >
                <span className="text-xs font-semibold">{sw.name}</span>
                <span className="font-mono text-[11px] opacity-90" dir="ltr">
                  {sw.hex}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {t.profile.coversLabel}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {SPECIMEN_COVERS.map((c) => (
              <ProceduralCover
                key={c.motif}
                title={lang === 'fa' ? c.fa : c.en}
                motif={c.motif}
                palette={c.palette}
                size="md"
              />
            ))}
          </div>
        </div>

        <div className="space-y-4 border-t border-[var(--border)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t.profile.statesPreviewLabel}
            </div>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
              {([
                { key: 'loading', label: t.profile.loadingDemo },
                { key: 'empty', label: t.profile.emptyDemo },
                { key: 'error', label: t.profile.errorDemo },
              ] as const).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatePreview(tab.key)}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                    statePreview === tab.key
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {statePreview === 'loading' && <LoadingState lang={lang} />}
          {statePreview === 'empty' && (
            <EmptyState title={t.discover.emptyTitle} description={t.discover.emptyDesc} />
          )}
          {statePreview === 'error' && (
            <ErrorState
              title={t.states.errorTitle}
              description={t.states.errorDesc}
              retryLabel={t.profile.retry}
              onRetry={() => setStatePreview('loading')}
            />
          )}
        </div>
      </section>
    </div>
  );
}
