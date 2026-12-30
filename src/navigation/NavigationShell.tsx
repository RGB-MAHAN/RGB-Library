import { BookOpen, Compass, Headphones, Home, Moon, Sun, User } from 'lucide-react';
import type { LanguageCode, ThemeMode } from '../domain/model/index.ts';
import { STRINGS } from '../core/i18n/translations.ts';
import { AmbientBackdrop } from '../core/design/AmbientBackdrop.tsx';

export type AppRoute = 'home' | 'discover' | 'podcasts' | 'library' | 'profile';

interface NavigationShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  lang: LanguageCode;
  resolvedTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  themeMode: ThemeMode;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  topBanner?: React.ReactNode;
  headerAccountSlot?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ key: AppRoute; Icon: typeof Home }> = [
  { key: 'home', Icon: Home },
  { key: 'discover', Icon: Compass },
  { key: 'podcasts', Icon: Headphones },
  { key: 'library', Icon: BookOpen },
  { key: 'profile', Icon: User },
];

export function NavigationShell({
  route,
  onNavigate,
  lang,
  resolvedTheme,
  onToggleTheme,
  onToggleLanguage,
  isPlaying = false,
  hasMiniPlayer = false,
  topBanner,
  headerAccountSlot,
  children,
}: NavigationShellProps) {
  const t = STRINGS[lang];

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <AmbientBackdrop isPlaying={isPlaying} />

      {/* Desktop / Tablet Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md pt-safe">
        <div className="h-[2px] w-full rgb-hairline" aria-hidden="true" />
        <div className="mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-editorial text-lg font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </button>

          <nav
            className="hidden md:flex items-center gap-6"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map(({ key }) => {
              const active = route === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onNavigate(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {t.nav[key]}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[14px] h-[2px] rounded-full rgb-hairline"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex h-10 min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--rgb-b)] whitespace-nowrap shrink-0"
              aria-label={t.profile.languageLabel}
            >
              {lang === 'fa' ? 'EN' : 'فا'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text)] transition-colors hover:border-[var(--rgb-g)] shrink-0"
              aria-label={t.profile.themeLabel}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            {headerAccountSlot}
          </div>
        </div>
        {topBanner}
      </header>

      {/* Main Content Container */}
      <main
        className={`relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8 ${
          hasMiniPlayer ? 'pb-40 md:pb-28' : 'pb-24 md:pb-12'
        }`}
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map(({ key, Icon }) => {
            const active = route === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate(key)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--accent-amber-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[68px]">{t.nav[key]}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
