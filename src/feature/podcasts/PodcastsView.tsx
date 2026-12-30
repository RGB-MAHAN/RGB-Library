import {
  Check,
  Copy,
  Lock,
  MessageSquarePlus,
  Pause,
  Play,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AudioSeries,
  Entitlement,
  Episode,
  LanguageCode,
  Person,
  TranscriptSegment,
} from '../../domain/model/index.ts';
import type { AccessPolicy } from '../../domain/policy/AccessPolicy.ts';
import { normalizePersianText } from '../../data/repository/localRepositories.ts';
import { formatClock, formatDuration, localizeNumber, STRINGS } from '../../core/i18n/translations.ts';
import { AccessLabel, AvatarMonogram } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';
import { SpeakerWave } from '../../core/design/SpeakerWave.tsx';

interface PodcastsViewProps {
  series: AudioSeries[];
  episodes: Episode[];
  peopleById: Record<string, Person>;
  transcriptBySeries: Record<string, TranscriptSegment[]>;
  entitlement: Entitlement;
  accessPolicy: AccessPolicy;
  activeEpisodeId: string | null;
  isPlaying: boolean;
  currentTimeSec: number;
  lang: LanguageCode;
  onSelectSeries: (series: AudioSeries) => void;
  onSelectPerson: (person: Person) => void;
  onPlayEpisode: (ep: Episode, startSec?: number) => void;
  onTogglePlay: () => void;
  onSaveClipNote: (input: {
    episodeId: string;
    timestampSec: number;
    excerpt: string;
    body: string;
  }) => void;
}

export function PodcastsView({
  series,
  episodes,
  peopleById,
  transcriptBySeries,
  entitlement,
  accessPolicy,
  activeEpisodeId,
  isPlaying,
  currentTimeSec,
  lang,
  onSelectSeries,
  onSelectPerson,
  onPlayEpisode,
  onTogglePlay,
  onSaveClipNote,
}: PodcastsViewProps) {
  const t = STRINGS[lang];
  const [selectedWaveSeriesId, setSelectedWaveSeriesId] = useState<string>(series[0]?.id ?? 'ser-001');
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [clipSegmentId, setClipSegmentId] = useState<string | null>(null);
  const [clipBody, setClipBody] = useState('');
  const [clipSavedId, setClipSavedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);

  const waveSeries = series.find((s) => s.id === selectedWaveSeriesId) ?? series[0];
  const waveEpisode = useMemo(
    () =>
      episodes.find((e) => e.seriesId === selectedWaveSeriesId && e.number === 1) ??
      episodes.find((e) => e.seriesId === selectedWaveSeriesId),
    [episodes, selectedWaveSeriesId],
  );
  const waveSegments = transcriptBySeries[selectedWaveSeriesId] ?? [];
  const totalWaveSec =
    waveEpisode?.durationSec ?? waveSegments.reduce((m, s) => Math.max(m, s.endSec), 720);

  const isWaveEpisodePlaying = Boolean(waveEpisode && activeEpisodeId === waveEpisode.id);
  const effectiveTimeSec = isWaveEpisodePlaying ? currentTimeSec : -1;

  const filteredSegments = useMemo(() => {
    const q = normalizePersianText(transcriptQuery);
    return waveSegments.filter((s) => {
      if (activeSpeakerId !== null && s.speakerId !== activeSpeakerId) return false;
      if (q && !normalizePersianText(`${s.text.fa} ${s.text.en}`).includes(q)) return false;
      return true;
    });
  }, [waveSegments, activeSpeakerId, transcriptQuery]);

  // Auto-scroll highlighted transcript segment into view
  useEffect(() => {
    if (!autoScroll || !isWaveEpisodePlaying || !activeLineRef.current) return;
    activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [autoScroll, isWaveEpisodePlaying, Math.floor(effectiveTimeSec / 5)]);

  const handleCopy = (seg: TranscriptSegment) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(seg.text[lang]).catch(() => {
        // Ignore clipboard errors gracefully
      });
    }
    setCopiedId(seg.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSaveClip = (seg: TranscriptSegment) => {
    if (!waveEpisode || !clipBody.trim()) return;
    onSaveClipNote({
      episodeId: waveEpisode.id,
      timestampSec: seg.startSec,
      excerpt: seg.text[lang],
      body: clipBody.trim(),
    });
    setClipBody('');
    setClipSegmentId(null);
    setClipSavedId(seg.id);
    window.setTimeout(() => setClipSavedId(null), 2400);
  };

  return (
    <div className="space-y-10 pb-10">
      <header className="space-y-2">
        <h1 className="font-editorial text-2xl font-bold text-[var(--text)] sm:text-3xl">
          {t.podcasts.title}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-muted)]">{t.podcasts.subtitle}</p>
      </header>

      {/* Series Showcase */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {series.map((ser) => {
          const host = peopleById[ser.hostId];
          const firstEp = episodes.find((e) => e.seriesId === ser.id && e.number === 1);
          const isWaveActive = ser.id === selectedWaveSeriesId;
          const isCurrent = Boolean(firstEp && activeEpisodeId === firstEp.id);
          const decision = firstEp
            ? accessPolicy.evaluate({ tier: firstEp.accessTier, entitlement })
            : { allowed: true };

          return (
            <article
              key={ser.id}
              className={`surface-interactive flex h-full flex-col rounded-2xl border bg-[var(--surface)]/95 p-4 backdrop-blur-sm ${
                isWaveActive ? 'border-[var(--rgb-g)]' : 'border-[var(--border)]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSeries(ser)}
                className="group flex items-start gap-4 text-start"
              >
                <div className="w-24 shrink-0">
                  <ProceduralCover
                    title={ser.title[lang]}
                    motif={ser.coverMotif}
                    palette={ser.coverPalette}
                    size="sm"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h2 className="text-base font-bold leading-snug text-[var(--text)] group-hover:text-[var(--accent-teal-text)]">
                    {ser.title[lang]}
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)] line-clamp-2">
                    {ser.description[lang]}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-subtle)] tabular-nums">
                    <span>
                      {localizeNumber(ser.episodeCount, lang)} {t.podcasts.episodesCount}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(ser.totalDurationSec, lang)}</span>
                  </div>
                </div>
              </button>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
                {host && (
                  <button
                    type="button"
                    onClick={() => onSelectPerson(host)}
                    className="flex items-center gap-2 min-w-0 hover:opacity-80"
                  >
                    <AvatarMonogram
                      initials={host.initials[lang]}
                      palette={host.avatarPalette}
                      accentColor={host.accentColor}
                      size="sm"
                    />
                    <span className="truncate text-xs font-medium text-[var(--text)]">
                      {host.name[lang]}
                    </span>
                  </button>
                )}
                <AccessLabel tier={ser.accessTier} lang={lang} />
              </div>

              <div className="mt-auto pt-3 flex items-center gap-2">
                {firstEp && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!decision.allowed) {
                        onSelectSeries(ser);
                        return;
                      }
                      if (isCurrent) {
                        onTogglePlay();
                      } else {
                        setSelectedWaveSeriesId(ser.id);
                        onPlayEpisode(firstEp);
                      }
                    }}
                    className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      decision.allowed
                        ? 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
                        : 'border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {!decision.allowed ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : isCurrent && isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    <span>
                      {isCurrent && isPlaying ? t.podcasts.pauseEpisode : t.podcasts.playEpisode}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectSeries(ser)}
                  className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--rgb-b)] whitespace-nowrap"
                >
                  {t.podcasts.viewSeries}
                </button>
                {transcriptBySeries[ser.id]?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWaveSeriesId(ser.id);
                      setActiveSpeakerId(null);
                    }}
                    className={`min-h-[40px] rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap ${
                      isWaveActive
                        ? 'border-[var(--rgb-g)] bg-[var(--accent-teal-soft)] text-[var(--accent-teal-text)]'
                        : 'border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {t.home.waveTitle}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Interactive Podcast Studio: Synced Speaker Wave & Transcript */}
      {waveSegments.length > 0 && waveSeries && (
        <section className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/95 p-5 backdrop-blur-sm sm:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
                {t.podcasts.transcriptPreview} — {waveSeries.title[lang]}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{t.podcasts.transcriptNote}</p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] shrink-0">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                className="h-4 w-4 accent-[#2EE59D]"
              />
              <span>{t.podcasts.autoScroll}</span>
            </label>
          </div>

          <SpeakerWave
            segments={waveSegments}
            peopleById={peopleById}
            totalDurationSec={totalWaveSec}
            lang={lang}
            activeSpeakerId={activeSpeakerId}
            onSelectSpeaker={setActiveSpeakerId}
            allLabel={t.podcasts.allSpeakers}
            currentTimeSec={isWaveEpisodePlaying ? currentTimeSec : 0}
            onSeekSec={
              waveEpisode
                ? (sec) => onPlayEpisode(waveEpisode, sec)
                : undefined
            }
          />

          {/* Transcript Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={transcriptQuery}
              onChange={(e) => setTranscriptQuery(e.target.value)}
              placeholder={t.podcasts.searchTranscript}
              className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] ps-10 pe-4 text-xs text-[var(--text)] focus:border-[var(--rgb-b)] focus:outline-none"
            />
          </div>

          <div className="max-h-[440px] divide-y divide-[var(--border)] overflow-y-auto border-t border-[var(--border)] pe-1">
            {filteredSegments.map((seg) => {
              const speaker = peopleById[seg.speakerId];
              const isActive =
                isWaveEpisodePlaying &&
                effectiveTimeSec >= seg.startSec &&
                effectiveTimeSec < seg.endSec;

              return (
                <div
                  key={seg.id}
                  ref={isActive ? activeLineRef : undefined}
                  className={`rounded-xl px-3 py-4 transition-colors ${
                    isActive ? 'bg-[var(--accent-amber-soft)]' : 'hover:bg-[var(--surface-elevated)]/50'
                  }`}
                >
                  <div className="grid gap-2 sm:grid-cols-[150px_1fr] sm:items-start">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => speaker && onSelectPerson(speaker)}
                        className="flex items-center gap-2 text-xs font-semibold text-[var(--text)] hover:underline"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: speaker?.accentColor ?? '#2EE59D' }}
                          aria-hidden="true"
                        />
                        <span>{speaker?.name[lang]}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => waveEpisode && onPlayEpisode(waveEpisode, seg.startSec)}
                        dir="ltr"
                        className="font-mono text-xs text-[var(--accent-amber-text)] tabular-nums hover:underline"
                      >
                        {formatClock(seg.startSec, lang)} – {formatClock(seg.endSec, lang)}
                      </button>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => waveEpisode && onPlayEpisode(waveEpisode, seg.startSec)}
                        className="text-start text-sm leading-relaxed text-[var(--text)]"
                      >
                        {seg.text[lang]}
                      </button>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-subtle)]">
                        <button
                          type="button"
                          onClick={() => setClipSegmentId(clipSegmentId === seg.id ? null : seg.id)}
                          className="inline-flex items-center gap-1 hover:text-[var(--accent-teal-text)]"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.podcasts.clipNote}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(seg)}
                          className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                        >
                          {copiedId === seg.id ? (
                            <Check className="h-3.5 w-3.5 text-[var(--accent-teal-text)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === seg.id ? t.podcasts.copied : t.podcasts.copyText}</span>
                        </button>
                        {clipSavedId === seg.id && (
                          <span className="font-medium text-[var(--accent-teal-text)]">
                            {t.podcasts.clipSaved}
                          </span>
                        )}
                      </div>

                      {clipSegmentId === seg.id && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={clipBody}
                            onChange={(e) => setClipBody(e.target.value)}
                            placeholder={t.podcasts.clipNotePlaceholder}
                            className="min-h-[36px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
                          />
                          <button
                            type="submit"
                            onClick={() => handleSaveClip(seg)}
                            className="min-h-[36px] rounded-lg bg-[var(--accent-teal)] px-3.5 text-xs font-semibold text-[var(--accent-teal-ink)]"
                          >
                            {t.podcasts.saveClip}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
