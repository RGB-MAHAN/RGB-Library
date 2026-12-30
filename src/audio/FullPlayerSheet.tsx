import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Car,
  ChevronDown,
  ListMusic,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AudioSeries,
  Episode,
  LanguageCode,
  Person,
  TranscriptSegment,
} from '../domain/model/index.ts';
import { formatClock, localizeNumber, STRINGS } from '../core/i18n/translations.ts';
import { ProceduralCover } from '../core/design/ProceduralCover.tsx';
import { SpeakerWave } from '../core/design/SpeakerWave.tsx';

export type SleepTimerMode = 'off' | 'end_chapter' | number;

interface FullPlayerSheetProps {
  episode: Episode;
  series: AudioSeries;
  segments: TranscriptSegment[];
  peopleById: Record<string, Person>;
  isPlaying: boolean;
  currentTimeSec: number;
  speed: number;
  volume: number;
  sleepTimer: SleepTimerMode;
  sleepRemainingSec: number | null;
  queue: Episode[];
  allSeriesById: Record<string, AudioSeries>;
  smartRewindNotice: boolean;
  lang: LanguageCode;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onSkip: (deltaSec: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeVolume: (vol: number) => void;
  onChangeSleepTimer: (mode: SleepTimerMode) => void;
  onBookmarkNow: () => void;
  onPlayQueueItem: (ep: Episode) => void;
  onMoveQueueItem: (index: number, direction: -1 | 1) => void;
  onRemoveQueueItem: (episodeId: string) => void;
  onClose: () => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export function FullPlayerSheet({
  episode,
  series,
  segments,
  peopleById,
  isPlaying,
  currentTimeSec,
  speed,
  volume,
  sleepTimer,
  sleepRemainingSec,
  queue,
  allSeriesById,
  smartRewindNotice,
  lang,
  onTogglePlay,
  onSeek,
  onSkip,
  onChangeSpeed,
  onChangeVolume,
  onChangeSleepTimer,
  onBookmarkNow,
  onPlayQueueItem,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClose,
}: FullPlayerSheetProps) {
  const t = STRINGS[lang];
  const [drivingMode, setDrivingMode] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [bookmarkSaved, setBookmarkSaved] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);

  const remaining = Math.max(0, episode.durationSec - currentTimeSec);
  const activeSegment = segments.find(
    (s) => currentTimeSec >= s.startSec && currentTimeSec < s.endSec,
  );
  const activeSpeaker = activeSegment ? peopleById[activeSegment.speakerId] : undefined;

  const chapterCount = Math.max(1, episode.chapterCount);
  const chapterLen = Math.ceil(episode.durationSec / chapterCount);
  const chapters = Array.from({ length: chapterCount }, (_, idx) => ({
    index: idx + 1,
    startSec: idx * chapterLen,
    endSec: Math.min(episode.durationSec, (idx + 1) * chapterLen),
  }));

  const handleBookmark = () => {
    onBookmarkNow();
    setBookmarkSaved(true);
    window.setTimeout(() => setBookmarkSaved(false), 2200);
  };

  // Driving Mode: Giant high-contrast controls
  if (drivingMode) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg)] p-6 text-[var(--text)]"
        role="dialog"
        aria-modal="true"
        aria-label={t.player.drivingMode}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[var(--accent-amber-text)]">
            {t.player.drivingMode}
          </span>
          <button
            type="button"
            onClick={() => setDrivingMode(false)}
            className="min-h-[48px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold"
          >
            {t.player.exitDriving}
          </button>
        </div>

        <div className="space-y-3 text-center">
          <h2 className="font-editorial text-2xl font-bold leading-snug sm:text-3xl">
            {episode.title[lang]}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">{series.title[lang]}</p>
          <div dir="ltr" className="font-mono text-3xl font-bold tabular-nums text-[var(--text)]">
            {formatClock(currentTimeSec, lang)}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pb-6">
          <button
            type="button"
            onClick={() => onSkip(-15)}
            className="flex h-28 flex-col items-center justify-center gap-2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] text-lg font-bold"
          >
            <RotateCcw className="h-9 w-9" />
            <span dir="ltr" className="tabular-nums">-{localizeNumber(15, lang)}</span>
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-28 flex-col items-center justify-center gap-2 rounded-3xl bg-[var(--accent-amber)] text-[var(--accent-amber-ink)] text-lg font-bold"
            aria-label={isPlaying ? t.player.pause : t.player.play}
          >
            {isPlaying ? <Pause className="h-12 w-12 fill-current" /> : <Play className="h-12 w-12 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => onSkip(15)}
            className="flex h-28 flex-col items-center justify-center gap-2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] text-lg font-bold"
          >
            <RotateCw className="h-9 w-9" />
            <span dir="ltr" className="tabular-nums">+{localizeNumber(15, lang)}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={episode.title[lang]}
      onClick={onClose}
    >
      <div
        className="animate-sheet-in flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2.5px] w-full rgb-hairline shrink-0" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            aria-label={t.player.close}
          >
            <ChevronDown className="h-5 w-5" />
          </button>
          <span className="truncate text-xs font-medium text-[var(--text-muted)]">
            {series.title[lang]}
          </span>
          <button
            type="button"
            onClick={() => setDrivingMode(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--rgb-b)]"
          >
            <Car className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.player.drivingMode}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-start">
            <div className="w-36 shrink-0 sm:w-32">
              <ProceduralCover
                title={series.title[lang]}
                motif={series.coverMotif}
                palette={series.coverPalette}
                size="md"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="font-editorial text-xl font-bold leading-snug text-[var(--text)] sm:text-2xl">
                {episode.title[lang]}
              </h2>
              {activeSpeaker && (
                <p className="text-xs font-medium" style={{ color: activeSpeaker.accentColor }}>
                  {activeSpeaker.name[lang]}
                </p>
              )}
              <p className="text-xs text-[var(--text-muted)]">{t.player.synthNote}</p>
              {smartRewindNotice && (
                <p className="text-xs font-medium text-[var(--accent-teal-text)]">
                  {t.player.smartRewind}
                </p>
              )}
            </div>
          </div>

          {/* Interactive Speaker Wave Seek Bar */}
          {segments.length > 0 ? (
            <SpeakerWave
              segments={segments}
              peopleById={peopleById}
              totalDurationSec={episode.durationSec}
              lang={lang}
              activeSpeakerId={activeSpeakerId}
              onSelectSpeaker={setActiveSpeakerId}
              allLabel={t.podcasts.allSpeakers}
              currentTimeSec={currentTimeSec}
              onSeekSec={onSeek}
              showLegend={false}
            />
          ) : (
            <div className="space-y-2">
              <input
                dir="ltr"
                type="range"
                min={0}
                max={episode.durationSec}
                value={currentTimeSec}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full accent-[#4DA3FF]"
                aria-label="Seek position"
              />
              <div dir="ltr" className="flex justify-between font-mono text-xs text-[var(--text-muted)] tabular-nums">
                <span>{formatClock(currentTimeSec, lang)}</span>
                <span>-{formatClock(remaining, lang)} {t.player.remaining}</span>
              </div>
            </div>
          )}

          {/* Primary Transport Controls */}
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => onSkip(-15)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--rgb-b)]"
              aria-label={t.player.skipBack}
            >
              <RotateCcw className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-amber)] text-[var(--accent-amber-ink)] shadow-lg transition-transform active:scale-95"
              aria-label={isPlaying ? t.player.pause : t.player.play}
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSkip(15)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--rgb-b)]"
              aria-label={t.player.skipForward}
            >
              <RotateCw className="h-5 w-5" />
            </button>
          </div>

          {/* Utility Row: Speed, Volume, Bookmark, Queue */}
          <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 sm:grid-cols-2">
            {/* Speed */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)]">{t.player.speed}</span>
              <select
                value={speed}
                onChange={(e) => onChangeSpeed(Number(e.target.value))}
                className="min-h-[36px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold tabular-nums text-[var(--text)]"
                aria-label={t.player.speed}
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {localizeNumber(s, lang)}×
                  </option>
                ))}
              </select>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onChangeVolume(volume > 0 ? 0 : 0.7)}
                className="text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label={t.player.volume}
              >
                {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                dir="ltr"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onChangeVolume(Number(e.target.value))}
                className="w-full accent-[#2EE59D]"
                aria-label={t.player.volume}
              />
            </div>

            {/* Sleep Timer */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                {t.player.sleepTimer}
                {sleepRemainingSec !== null && (
                  <span dir="ltr" className="font-mono tabular-nums text-[var(--accent-teal-text)]">
                    ({formatClock(sleepRemainingSec, lang)})
                  </span>
                )}
              </span>
              <select
                value={String(sleepTimer)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'off' || val === 'end_chapter') {
                    onChangeSleepTimer(val);
                  } else {
                    onChangeSleepTimer(Number(val));
                  }
                }}
                className="min-h-[36px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)]"
              >
                <option value="off">{t.player.sleepOff}</option>
                <option value="5">{localizeNumber(5, lang)} {t.player.sleepMin}</option>
                <option value="15">{localizeNumber(15, lang)} {t.player.sleepMin}</option>
                <option value="30">{localizeNumber(30, lang)} {t.player.sleepMin}</option>
                <option value="end_chapter">{t.player.sleepEndChapter}</option>
              </select>
            </div>

            {/* Bookmark & Queue Toggles */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleBookmark}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--rgb-r)]"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bookmarkSaved ? t.player.bookmarkSaved : t.player.bookmarkNow}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQueue((v) => !v)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                  showQueue
                    ? 'border-[var(--rgb-b)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.player.queue} ({localizeNumber(queue.length, lang)})</span>
              </button>
            </div>
          </div>

          {/* Reorderable Queue */}
          {showQueue && (
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--text)]">{t.player.queue}</h3>
              <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {queue.map((item, idx) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <button
                      type="button"
                      onClick={() => onPlayQueueItem(item)}
                      className={`min-w-0 flex-1 text-start ${
                        item.id === episode.id ? 'font-bold text-[var(--accent-amber-text)]' : 'text-[var(--text)]'
                      }`}
                    >
                      <div className="truncate">{item.title[lang]}</div>
                      <div className="text-xs text-[var(--text-subtle)]">
                        {allSeriesById[item.seriesId]?.title[lang]}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueueItem(idx, -1)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border)] disabled:opacity-30"
                        aria-label={t.player.moveUp}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queue.length - 1}
                        onClick={() => onMoveQueueItem(idx, 1)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border)] disabled:opacity-30"
                        aria-label={t.player.moveDown}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveQueueItem(item.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border)] text-[var(--accent-coral-text)]"
                        aria-label={t.player.removeQueue}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Chapter Jump List */}
          <div className="space-y-2 border-t border-[var(--border)] pt-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">{t.player.chapters}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {chapters.map((ch) => {
                const isCurrent = currentTimeSec >= ch.startSec && currentTimeSec < ch.endSec;
                return (
                  <button
                    key={ch.index}
                    type="button"
                    onClick={() => onSeek(ch.startSec)}
                    className={`rounded-xl border p-2.5 text-start text-xs transition-colors ${
                      isCurrent
                        ? 'border-[var(--rgb-b)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <div>{localizeNumber(ch.index, lang)}</div>
                    <div dir="ltr" className="font-mono tabular-nums mt-0.5">
                      {formatClock(ch.startSec, lang)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
