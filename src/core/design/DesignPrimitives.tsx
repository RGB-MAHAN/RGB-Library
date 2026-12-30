import { AlertCircle, Headphones, Lock, Unlock, WifiOff } from 'lucide-react';
import type { AccessTier, CoverPaletteKey, LanguageCode } from '../../domain/model/index.ts';
import { STRINGS } from '../i18n/translations.ts';
import { COVER_PALETTES } from './ProceduralCover.tsx';

export function AccessLabel({ tier, lang }: { tier: AccessTier; lang: LanguageCode }) {
  const isFree = tier === 'free_intro' || tier === 'sample' || tier === 'free_chapter';
  const Icon = isFree ? Unlock : Lock;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
        isFree ? 'text-[var(--accent-teal-text)]' : 'text-[var(--accent-amber-text)]'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{STRINGS[lang].tiers[tier]}</span>
    </span>
  );
}

export function AvatarMonogram({
  initials,
  palette,
  accentColor,
  size = 'md',
}: {
  initials: string;
  palette: CoverPaletteKey;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const p = COVER_PALETTES[palette] ?? COVER_PALETTES.indigo_amber;
  const dims =
    size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims}`}
      style={{
        background: `linear-gradient(145deg, ${p.from}, ${p.to})`,
        color: accentColor ?? p.accent,
        border: `1px solid ${accentColor ?? p.accent}55`,
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function OfflineNotice({ lang }: { lang: LanguageCode }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 border-b border-[var(--border)] bg-[var(--accent-amber-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent-amber-text)] sm:px-6"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{STRINGS[lang].states.offlineBanner}</span>
    </div>
  );
}

export function LoadingState({ lang }: { lang: LanguageCode }) {
  return (
    <div className="space-y-4 py-8" aria-busy="true" aria-label={STRINGS[lang].states.loading}>
      <div className="h-6 w-48 rounded-md bg-[var(--surface-elevated)] animate-pulse" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="space-y-2.5">
            <div className="aspect-[3/4] rounded-xl bg-[var(--surface-elevated)] animate-pulse" />
            <div className="h-4 w-3/4 rounded bg-[var(--surface-elevated)] animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[var(--surface-elevated)] animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
      <Headphones className="mb-3 h-7 w-7 text-[var(--text-subtle)]" aria-hidden="true" />
      <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[44px] rounded-lg bg-[var(--accent-amber)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-amber-ink)] transition-transform active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: {
  title: string;
  description: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center"
    >
      <AlertCircle className="mb-3 h-7 w-7 text-[var(--accent-coral-text)]" aria-hidden="true" />
      <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 min-h-[44px] rounded-lg bg-[var(--accent-coral)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-coral-ink)] transition-transform active:scale-[0.98]"
      >
        {retryLabel}
      </button>
    </div>
  );
}
