import { Pause, Play, X } from 'lucide-react';
import type { AudioSeries, Episode, LanguageCode } from '../domain/model/index.ts';
import { formatClock, STRINGS } from '../core/i18n/translations.ts';
import { ProceduralCover } from '../core/design/ProceduralCover.tsx';

interface MiniPlayerProps {
  episode: Episode;
  series: AudioSeries;
  isPlaying: boolean;
  currentTimeSec: number;
  lang: LanguageCode;
  onTogglePlay: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export function MiniPlayer({
  episode,
  series,
  isPlaying,
  currentTimeSec,
  lang,
  onTogglePlay,
  onExpand,
  onClose,
}: MiniPlayerProps) {
  const t = STRINGS[lang];
  const pct = Math.max(0, Math.min(100, (currentTimeSec / Math.max(1, episode.durationSec)) * 100));

  return (
    <div
      className="fixed bottom-[64px] inset-x-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-lg shadow-2xl md:bottom-0"
      role="region"
      aria-label={t.player.miniExpand}
    >
      {/* Always LTR progress rail */}
      <div dir="ltr" className="h-[2.5px] w-full bg-[var(--border)]">
        <div
          className="h-full rgb-hairline transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mx-auto flex h-[62px] max-w-7xl items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onExpand}
          className="flex min-w-0 flex-1 items-center gap-3 text-start"
          aria-label={t.player.miniExpand}
        >
          <div className="w-10 shrink-0">
            <ProceduralCover
              title={series.title[lang]}
              motif={series.coverMotif}
              palette={series.coverPalette}
              size="sm"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {isPlaying && (
                <span className="inline-flex h-3 items-end gap-[2px] shrink-0" aria-hidden="true">
                  <span className="eq-bar h-3 w-[2px] rounded-full bg-[var(--rgb-r)]" />
                  <span className="eq-bar h-3 w-[2px] rounded-full bg-[var(--rgb-g)]" style={{ animationDelay: '180ms' }} />
                  <span className="eq-bar h-3 w-[2px] rounded-full bg-[var(--rgb-b)]" style={{ animationDelay: '360ms' }} />
                </span>
              )}
              <span className="truncate text-sm font-semibold text-[var(--text)]">
                {episode.title[lang]}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="truncate">{series.title[lang]}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono tabular-nums shrink-0">
                {formatClock(currentTimeSec, lang)}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-amber)] text-[var(--accent-amber-ink)] transition-transform active:scale-95"
            aria-label={isPlaying ? t.player.pause : t.player.play}
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            aria-label={t.player.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
