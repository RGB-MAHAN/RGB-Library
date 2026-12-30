import { Lock, Pause, Play, Plus, X } from 'lucide-react';
import type {
  AudioSeries,
  Entitlement,
  Episode,
  LanguageCode,
  Person,
} from '../../domain/model/index.ts';
import type { AccessPolicy } from '../../domain/policy/AccessPolicy.ts';
import { formatDuration, localizeNumber, STRINGS } from '../../core/i18n/translations.ts';
import { AccessLabel, AvatarMonogram } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface SeriesDetailSheetProps {
  series: AudioSeries;
  episodes: Episode[];
  peopleById: Record<string, Person>;
  entitlement: Entitlement;
  accessPolicy: AccessPolicy;
  activeEpisodeId: string | null;
  isPlaying: boolean;
  queuedIds: string[];
  onPlayEpisode: (ep: Episode) => void;
  onTogglePlay: () => void;
  onAddToQueue: (ep: Episode) => void;
  onSelectPerson: (person: Person) => void;
  onClose: () => void;
  lang: LanguageCode;
}

export function SeriesDetailSheet({
  series,
  episodes,
  peopleById,
  entitlement,
  accessPolicy,
  activeEpisodeId,
  isPlaying,
  queuedIds,
  onPlayEpisode,
  onTogglePlay,
  onAddToQueue,
  onSelectPerson,
  onClose,
  lang,
}: SeriesDetailSheetProps) {
  const t = STRINGS[lang];
  const host = peopleById[series.hostId];
  const narrator = peopleById[series.narratorId];
  const guests = series.guestIds.map((id) => peopleById[id]).filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-detail-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full rgb-hairline" aria-hidden="true" />
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-5 py-3.5 backdrop-blur-md">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {localizeNumber(episodes.length, lang)} {t.podcasts.episodesCount} ·{' '}
            {formatDuration(series.totalDurationSec, lang)}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            aria-label={t.detail.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-[150px_1fr] sm:items-center">
            <ProceduralCover
              title={series.title[lang]}
              author={host?.name[lang]}
              motif={series.coverMotif}
              palette={series.coverPalette}
              size="md"
              className="mx-auto w-36 sm:w-full"
            />
            <div className="space-y-2.5">
              <AccessLabel tier={series.accessTier} lang={lang} />
              <h2
                id="series-detail-title"
                className="font-editorial text-2xl font-bold leading-tight text-[var(--text)]"
              >
                {series.title[lang]}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">{series.description[lang]}</p>
              <div className="text-xs text-[var(--text-muted)] tabular-nums">
                {localizeNumber(series.followerCount, lang)} {t.podcasts.followers}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 border-y border-[var(--border)] py-4">
            {host && (
              <button
                type="button"
                onClick={() => onSelectPerson(host)}
                className="flex items-center gap-2.5 rounded-lg p-1 text-start transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <AvatarMonogram
                  initials={host.initials[lang]}
                  palette={host.avatarPalette}
                  accentColor={host.accentColor}
                  size="sm"
                />
                <div className="text-xs">
                  <div className="text-[var(--text-subtle)]">{t.podcasts.host}</div>
                  <div className="font-medium text-[var(--text)]">{host.name[lang]}</div>
                </div>
              </button>
            )}
            {narrator && narrator.id !== host?.id && (
              <button
                type="button"
                onClick={() => onSelectPerson(narrator)}
                className="flex items-center gap-2.5 rounded-lg p-1 text-start transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <AvatarMonogram
                  initials={narrator.initials[lang]}
                  palette={narrator.avatarPalette}
                  accentColor={narrator.accentColor}
                  size="sm"
                />
                <div className="text-xs">
                  <div className="text-[var(--text-subtle)]">{t.podcasts.narrator}</div>
                  <div className="font-medium text-[var(--text)]">{narrator.name[lang]}</div>
                </div>
              </button>
            )}
            {guests.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectPerson(g)}
                className="flex items-center gap-2.5 rounded-lg p-1 text-start transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <AvatarMonogram
                  initials={g.initials[lang]}
                  palette={g.avatarPalette}
                  accentColor={g.accentColor}
                  size="sm"
                />
                <div className="text-xs">
                  <div className="text-[var(--text-subtle)]">{t.podcasts.guests}</div>
                  <div className="font-medium text-[var(--text)]">{g.name[lang]}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text)]">{t.detail.episodesList}</h3>
            <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {episodes.map((ep) => {
                const decision = accessPolicy.evaluate({ tier: ep.accessTier, entitlement });
                const isCurrent = activeEpisodeId === ep.id;
                const isQueued = queuedIds.includes(ep.id);

                return (
                  <li
                    key={ep.id}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs text-[var(--text-subtle)] tabular-nums">
                          {localizeNumber(String(ep.number).padStart(2, '0'), lang)}
                        </span>
                        <span className={`font-medium ${isCurrent ? 'text-[var(--accent-amber-text)]' : 'text-[var(--text)]'}`}>
                          {ep.title[lang]}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="tabular-nums">{formatDuration(ep.durationSec, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <AccessLabel tier={ep.accessTier} lang={lang} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {decision.allowed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => (isCurrent ? onTogglePlay() : onPlayEpisode(ep))}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent-amber)] px-3 text-xs font-semibold text-[var(--accent-amber-ink)]"
                          >
                            {isCurrent && isPlaying ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current" />
                            )}
                            <span>{isCurrent && isPlaying ? t.podcasts.pauseEpisode : t.podcasts.playEpisode}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddToQueue(ep)}
                            disabled={isQueued}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--text)] disabled:opacity-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isQueued ? t.player.queued : t.player.addToQueue}</span>
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>{t.library.lockedLabel}</span>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
