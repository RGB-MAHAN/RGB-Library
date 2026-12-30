import type { LanguageCode, Person, TranscriptSegment } from '../../domain/model/index.ts';
import { formatClock } from '../i18n/translations.ts';

interface SpeakerWaveProps {
  segments: TranscriptSegment[];
  peopleById: Record<string, Person>;
  totalDurationSec: number;
  lang: LanguageCode;
  activeSpeakerId: string | null;
  onSelectSpeaker: (speakerId: string | null) => void;
  allLabel: string;
  compact?: boolean;
  currentTimeSec?: number;
  onSeekSec?: (sec: number) => void;
  showLegend?: boolean;
}

/**
 * Visual signature of RGB Library: «موج گوینده‌ها» (Speaker Wave).
 * Timeline ALWAYS runs left-to-right even inside RTL Persian views.
 * Supports optional live playhead and click-to-seek when paired with AudioEngine.
 */
export function SpeakerWave({
  segments,
  peopleById,
  totalDurationSec,
  lang,
  activeSpeakerId,
  onSelectSpeaker,
  allLabel,
  compact = false,
  currentTimeSec,
  onSeekSec,
  showLegend = true,
}: SpeakerWaveProps) {
  const safeTotal = Math.max(
    1,
    totalDurationSec || segments.reduce((max, s) => Math.max(max, s.endSec), 1),
  );

  const progressPct =
    typeof currentTimeSec === 'number'
      ? Math.max(0, Math.min(100, (currentTimeSec / safeTotal) * 100))
      : null;

  const uniqueSpeakers = Array.from(new Set(segments.map((s) => s.speakerId)))
    .map((id) => peopleById[id])
    .filter((p): p is Person => Boolean(p));

  const barHeights = [26, 48, 72, 42, 86, 62, 38, 78, 52, 92, 44, 68, 34, 74, 58, 40];

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeekSec) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onSeekSec(Math.round(ratio * safeTotal));
  };

  return (
    <div className="space-y-3">
      {/* Always LTR timeline per RGB Library specification */}
      <div
        dir="ltr"
        onClick={onSeekSec ? handleContainerClick : undefined}
        className={`relative flex w-full items-center gap-[3px] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 ${
          compact ? 'h-16' : 'h-24'
        } ${onSeekSec ? 'cursor-pointer' : ''}`}
        role="group"
        aria-label="Speaker wave timeline"
      >
        {/* Subtle played wash */}
        {progressPct !== null && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--rgb-b)]/12 transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
            aria-hidden="true"
          />
        )}

        {segments.map((seg, segIdx) => {
          const speaker = peopleById[seg.speakerId];
          const color = speaker?.accentColor ?? '#2EE59D';
          const ratio = Math.max(0.08, (seg.endSec - seg.startSec) / safeTotal);
          const barCount = Math.max(4, Math.round(ratio * (compact ? 26 : 38)));
          const isMuted = activeSpeakerId !== null && activeSpeakerId !== seg.speakerId;

          return (
            <button
              key={seg.id}
              type="button"
              onClick={(ev) => {
                if (onSeekSec) {
                  ev.stopPropagation();
                  onSeekSec(seg.startSec);
                } else {
                  onSelectSpeaker(activeSpeakerId === seg.speakerId ? null : seg.speakerId);
                }
              }}
              title={
                speaker
                  ? `${speaker.name[lang]} · ${formatClock(seg.startSec, lang)}–${formatClock(seg.endSec, lang)}`
                  : ''
              }
              className="group relative z-10 flex h-full items-center gap-[2px] rounded-md px-0.5 transition-opacity focus-visible:outline-offset-0"
              style={{
                flexGrow: seg.endSec - seg.startSec,
                flexBasis: 0,
                opacity: isMuted ? 0.25 : 1,
              }}
            >
              {Array.from({ length: barCount }, (_, bIdx) => {
                const h = barHeights[(segIdx * 5 + bIdx) % barHeights.length];
                return (
                  <span
                    key={bIdx}
                    className="flex-1 rounded-full transition-transform duration-150 group-hover:scale-y-110"
                    style={{
                      height: `${Math.max(18, Math.min(92, h))}%`,
                      backgroundColor: color,
                      minWidth: '2px',
                    }}
                  />
                );
              })}
            </button>
          );
        })}

        {/* Active Playhead */}
        {progressPct !== null && (
          <div
            className="pointer-events-none absolute inset-y-1 z-20 w-[2px] rounded-full bg-[var(--text)] shadow-sm"
            style={{ left: `${progressPct}%` }}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Time bounds: always LTR */}
      <div
        dir="ltr"
        className="flex items-center justify-between font-mono text-xs text-[var(--text-muted)] tabular-nums"
      >
        <span>{formatClock(currentTimeSec ?? 0, lang)}</span>
        <span>{formatClock(Math.round(safeTotal / 2), lang)}</span>
        <span>{formatClock(safeTotal, lang)}</span>
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSpeaker(null)}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeSpeakerId === null
                ? 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {allLabel}
          </button>
          {uniqueSpeakers.map((sp) => {
            const active = activeSpeakerId === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => onSelectSpeaker(active ? null : sp.id)}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[var(--text)] bg-[var(--surface-elevated)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: sp.accentColor }}
                  aria-hidden="true"
                />
                <span>{sp.name[lang]}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
