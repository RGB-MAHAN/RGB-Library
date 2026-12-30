import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AudioSeries,
  Book,
  Collection,
  Episode,
  LanguageCode,
  Person,
  Progress,
  TranscriptSegment,
} from '../../domain/model/index.ts';
import {
  formatClock,
  formatDate,
  formatDecimal,
  formatDuration,
  localizeNumber,
  STRINGS,
} from '../../core/i18n/translations.ts';
import { AccessLabel } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';
import { SpeakerWave } from '../../core/design/SpeakerWave.tsx';

interface HomeViewProps {
  books: Book[];
  series: AudioSeries[];
  episodes: Episode[];
  collections: Collection[];
  genres: Array<{ key: string; label: { fa: string; en: string }; count: number }>;
  progressList: Progress[];
  favoriteBookIds: string[];
  peopleById: Record<string, Person>;
  featuredTranscript: TranscriptSegment[];
  lang: LanguageCode;
  onOpenSearch: () => void;
  onSelectBook: (book: Book) => void;
  onSelectSeries: (series: AudioSeries) => void;
  onNavigateGenre: (genreKey: string) => void;
  onNavigateDiscover: () => void;
}

export function HomeView({
  books,
  series,
  episodes,
  collections,
  genres,
  progressList,
  favoriteBookIds,
  peopleById,
  featuredTranscript,
  lang,
  onOpenSearch,
  onSelectBook,
  onSelectSeries,
  onNavigateGenre,
  onNavigateDiscover,
}: HomeViewProps) {
  const t = STRINGS[lang];
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const ArrowIcon = lang === 'fa' ? ArrowLeft : ArrowRight;

  const heroBook = books[0];
  const heroAuthor = heroBook ? peopleById[heroBook.authorId] : undefined;
  const heroSeries = series[0];

  const continueReading = useMemo(
    () =>
      progressList
        .filter((p) => p.contentType === 'book')
        .map((p) => {
          const book = books.find((b) => b.id === p.contentId);
          return book ? { progress: p, book } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [progressList, books],
  );

  const continueListening = useMemo(
    () =>
      progressList
        .filter((p) => p.contentType === 'episode')
        .map((p) => {
          const ep = episodes.find((e) => e.id === p.contentId);
          const ser = ep ? series.find((s) => s.id === ep.seriesId) : undefined;
          return ep && ser ? { progress: p, episode: ep, series: ser } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [progressList, episodes, series],
  );

  // Rule-based personal recommendations derived from favorites & reading progress genres
  const recommended = useMemo(() => {
    const favoriteBooks = books.filter((b) => favoriteBookIds.includes(b.id));
    const readGenres = new Set<string>([
      ...favoriteBooks.map((b) => b.genre),
      ...continueReading.map((r) => r.book.genre),
    ]);
    const preferredGenre = favoriteBooks[0]?.genre ?? continueReading[0]?.book.genre ?? 'architecture';
    const preferredLabel =
      books.find((b) => b.genre === preferredGenre)?.genreLabel ?? { fa: 'معماری و طراحی', en: 'Architecture' };

    return books
      .filter((b) => !favoriteBookIds.includes(b.id))
      .map((b) => {
        let score = b.rating;
        let reasonFa = `امتیاز بالای خوانندگان (${formatDecimal(b.rating, 'fa')})`;
        let reasonEn = `Highly rated by readers (${formatDecimal(b.rating, 'en')})`;
        if (readGenres.has(b.genre)) {
          score += 2.5;
          reasonFa = `چون به دستهٔ «${b.genreLabel.fa}» علاقه نشان دادید`;
          reasonEn = `Because you follow ${b.genreLabel.en}`;
        } else if (b.audioSeriesId) {
          score += 0.8;
          reasonFa = `همراه با مجموعهٔ صوتی مرتبط و نزدیک به «${preferredLabel.fa}»`;
          reasonEn = `Companion audio series near ${preferredLabel.en}`;
        }
        return { book: b, score, reason: { fa: reasonFa, en: reasonEn } };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [books, favoriteBookIds, continueReading]);

  const editorPicks = books.filter((b) => b.isEditorPick);
  const freeBooks = books.filter((b) => b.accessTier === 'free_intro' || b.accessTier === 'free_chapter').slice(0, 6);
  const premiumBooks = books.filter((b) => b.accessTier === 'premium_chapter' || b.accessTier === 'subscription_full').slice(0, 6);
  const popularBooks = books
    .filter((b) => b.isPopular)
    .sort((a, b) => (a.popularityRank ?? 99) - (b.popularityRank ?? 99));
  const freshSeries = [...series].sort(
    (a, b) => new Date(b.latestEpisodeAt).getTime() - new Date(a.latestEpisodeAt).getTime(),
  );
  const featuredCollection = collections[0];
  const totalWaveSec = featuredTranscript.reduce((m, s) => Math.max(m, s.endSec), 720);
  const activeSegment =
    activeSpeakerId !== null
      ? featuredTranscript.find((s) => s.speakerId === activeSpeakerId)
      : featuredTranscript[0];

  return (
    <div className="space-y-12 pb-10">
      {/* Quick Search Trigger */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-start text-sm text-[var(--text-subtle)] transition-colors hover:border-[var(--rgb-b)]"
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--accent-amber-text)]" aria-hidden="true" />
        <span className="truncate">{t.home.searchTrigger}</span>
      </button>

      {/* Hero Showcase */}
      {heroBook && (
        <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]/88 backdrop-blur-md">
          <div className="h-[2px] w-full rgb-hairline" aria-hidden="true" />
          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--accent-coral-text)]">
                  {t.home.heroKicker}
                </span>
                <span aria-hidden="true">·</span>
                <span>{heroBook.genreLabel[lang]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDuration(heroBook.audioDurationSec, lang)}</span>
              </div>

              <h1
                className="font-editorial text-3xl font-bold leading-tight text-[var(--text)] sm:text-4xl lg:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                {heroBook.title[lang]}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--text-muted)]">
                {heroBook.shortIntro[lang]}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--text-muted)]">
                <span>{heroAuthor?.name[lang]}</span>
                <span aria-hidden="true">·</span>
                <AccessLabel tier={heroBook.accessTier} lang={lang} />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onSelectBook(heroBook)}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-6 py-3 text-sm font-semibold text-[var(--accent-amber-ink)] transition-transform hover:brightness-105 active:scale-[0.98] whitespace-nowrap"
                >
                  <span>{t.home.heroCta}</span>
                  <ArrowIcon className="h-4 w-4" aria-hidden="true" />
                </button>
                {heroSeries && (
                  <button
                    type="button"
                    onClick={() => onSelectSeries(heroSeries)}
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-3 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--rgb-g)] whitespace-nowrap"
                  >
                    {t.home.heroSecondary}
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectBook(heroBook)}
              className="mx-auto w-full max-w-[260px] text-start transition-transform duration-200 hover:-translate-y-1 lg:max-w-[280px]"
              aria-label={heroBook.title[lang]}
            >
              <ProceduralCover
                title={heroBook.title[lang]}
                author={heroAuthor?.name[lang]}
                motif={heroBook.coverMotif}
                palette={heroBook.coverPalette}
                size="lg"
                className="shadow-xl"
              />
            </button>
          </div>
        </section>
      )}

      {/* Continue Listening & Continue Reading */}
      {(continueListening.length > 0 || continueReading.length > 0) && (
        <section className="grid gap-6 lg:grid-cols-2">
          {continueListening.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="font-editorial text-lg font-bold text-[var(--text)]">
                {t.home.continueListening}
              </h2>
              <div className="space-y-3">
                {continueListening.slice(0, 2).map(({ progress, episode, series: ser }) => (
                  <button
                    key={progress.id}
                    type="button"
                    onClick={() => onSelectSeries(ser)}
                    className="flex w-full items-center gap-3.5 rounded-xl bg-[var(--surface-elevated)] p-3 text-start transition-colors hover:bg-[var(--border)]/40"
                  >
                    <div className="w-12 shrink-0">
                      <ProceduralCover
                        title={ser.title[lang]}
                        motif={ser.coverMotif}
                        palette={ser.coverPalette}
                        size="sm"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="truncate text-sm font-semibold text-[var(--text)]">
                        {episode.title[lang]}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] tabular-nums">
                        {ser.title[lang]} · {localizeNumber(progress.percentComplete, lang)}% {t.home.percentDone}
                      </div>
                      <div dir="ltr" className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className="h-full rounded-full bg-[var(--rgb-g)]"
                          style={{ width: `${Math.min(100, progress.percentComplete)}%` }}
                        />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {continueReading.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="font-editorial text-lg font-bold text-[var(--text)]">
                {t.home.continueReading}
              </h2>
              <div className="space-y-3">
                {continueReading.slice(0, 2).map(({ progress, book }) => (
                  <button
                    key={progress.id}
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="flex w-full items-center gap-3.5 rounded-xl bg-[var(--surface-elevated)] p-3 text-start transition-colors hover:bg-[var(--border)]/40"
                  >
                    <div className="w-12 shrink-0">
                      <ProceduralCover
                        title={book.title[lang]}
                        motif={book.coverMotif}
                        palette={book.coverPalette}
                        size="sm"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="truncate text-sm font-semibold text-[var(--text)]">
                        {book.title[lang]}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] tabular-nums">
                        {peopleById[book.authorId]?.name[lang]} · {localizeNumber(progress.percentComplete, lang)}% {t.home.percentDone}
                      </div>
                      <div dir="ltr" className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className="h-full rounded-full bg-[var(--rgb-b)]"
                          style={{ width: `${Math.min(100, progress.percentComplete)}%` }}
                        />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Rule-Based Personal Recommendations with "Why this?" */}
      <section className="space-y-4">
        <div>
          <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
            {t.home.personalTitle}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t.home.personalSub}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recommended.map(({ book, reason }) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="group flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-start transition-colors hover:border-[var(--rgb-b)]"
            >
              <ProceduralCover
                title={book.title[lang]}
                author={peopleById[book.authorId]?.name[lang]}
                motif={book.coverMotif}
                palette={book.coverPalette}
                size="md"
              />
              <h3 className="mt-3 text-sm font-semibold text-[var(--text)] line-clamp-1">
                {book.title[lang]}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--accent-amber-text)]">
                {t.home.whyThis} {reason[lang]}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Signature Speaker Wave */}
      {featuredTranscript.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
              {t.home.waveTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.home.waveCaption}</p>
          </div>
          <SpeakerWave
            segments={featuredTranscript}
            peopleById={peopleById}
            totalDurationSec={totalWaveSec}
            lang={lang}
            activeSpeakerId={activeSpeakerId}
            onSelectSpeaker={setActiveSpeakerId}
            allLabel={t.podcasts.allSpeakers}
          />
          {activeSegment && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                <span
                  className="font-semibold"
                  style={{ color: peopleById[activeSegment.speakerId]?.accentColor ?? 'var(--rgb-g)' }}
                >
                  {peopleById[activeSegment.speakerId]?.name[lang]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {formatClock(activeSegment.startSec, lang)} – {formatClock(activeSegment.endSec, lang)}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
                {activeSegment.text[lang]}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Editor's Selection */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
              {t.home.editorsShelf}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.home.editorsSub}</p>
          </div>
          <button
            type="button"
            onClick={onNavigateDiscover}
            className="text-sm font-medium text-[var(--accent-amber-text)] hover:underline whitespace-nowrap shrink-0"
          >
            {t.discover.allGenres}
          </button>
        </div>
        <div className="shelf-scroll flex gap-5 overflow-x-auto pb-3">
          {editorPicks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="group w-44 shrink-0 text-start sm:w-52"
            >
              <ProceduralCover
                title={book.title[lang]}
                author={peopleById[book.authorId]?.name[lang]}
                motif={book.coverMotif}
                palette={book.coverPalette}
                size="md"
                className="transition-transform duration-200 group-hover:-translate-y-1"
              />
              <h3 className="mt-2.5 text-sm font-semibold text-[var(--text)] line-clamp-1 group-hover:text-[var(--accent-amber-text)]">
                {book.title[lang]}
              </h3>
              <div className="text-xs text-[var(--text-muted)] tabular-nums">
                {book.genreLabel[lang]} · {formatDecimal(book.rating, lang)}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Ranked Popular + Collection Spotlight */}
      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="space-y-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
              {t.home.rankedTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.home.rankedSub}</p>
          </div>
          <ol className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {popularBooks.map((book, idx) => (
              <li key={book.id}>
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="flex w-full items-center gap-4 py-3.5 text-start transition-colors hover:bg-[var(--surface-elevated)]/60"
                >
                  <span className="w-7 shrink-0 font-editorial text-2xl font-bold tabular-nums text-[var(--accent-coral-text)]">
                    {localizeNumber(idx + 1, lang)}
                  </span>
                  <div className="w-12 shrink-0">
                    <ProceduralCover
                      title={book.title[lang]}
                      motif={book.coverMotif}
                      palette={book.coverPalette}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[var(--text)]">
                      {book.title[lang]}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                      {peopleById[book.authorId]?.name[lang]} · {formatDecimal(book.rating, lang)}
                    </div>
                  </div>
                  <div className="hidden sm:block shrink-0">
                    <AccessLabel tier={book.accessTier} lang={lang} />
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </div>

        {featuredCollection && (
          <div className="space-y-4">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
                {t.home.collectionsTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{t.home.collectionsSub}</p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <ProceduralCover
                title={featuredCollection.title[lang]}
                author={featuredCollection.curatorName[lang]}
                motif={featuredCollection.coverMotif}
                palette={featuredCollection.coverPalette}
                size="wide"
                className="rounded-none"
              />
              <div className="space-y-3 p-5">
                <p className="text-sm text-[var(--text-muted)]">
                  {featuredCollection.subtitle[lang]}
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {featuredCollection.bookIds.map((bid) => {
                    const b = books.find((item) => item.id === bid);
                    if (!b) return null;
                    return (
                      <button
                        key={bid}
                        type="button"
                        onClick={() => onSelectBook(b)}
                        className="border-b border-[var(--border)] pb-0.5 font-medium text-[var(--text)] hover:border-[var(--rgb-b)] hover:text-[var(--accent-amber-text)]"
                      >
                        {b.title[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Fresh Podcasts */}
      <section className="space-y-4">
        <h2 className="font-editorial text-xl font-bold text-[var(--text)] sm:text-2xl">
          {t.home.freshPodcasts}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {freshSeries.slice(0, 3).map((ser) => (
            <button
              key={ser.id}
              type="button"
              onClick={() => onSelectSeries(ser)}
              className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-start transition-colors hover:border-[var(--rgb-g)]"
            >
              <div className="w-16 shrink-0">
                <ProceduralCover
                  title={ser.title[lang]}
                  motif={ser.coverMotif}
                  palette={ser.coverPalette}
                  size="sm"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="truncate text-sm font-bold text-[var(--text)]">{ser.title[lang]}</div>
                <div className="text-xs text-[var(--text-muted)] tabular-nums">
                  {localizeNumber(ser.episodeCount, lang)} {t.podcasts.episodesCount} ·{' '}
                  {formatDate(ser.latestEpisodeAt, lang)}
                </div>
                <AccessLabel tier={ser.accessTier} lang={lang} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Free & Premium Compact Shelves */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-editorial text-lg font-bold text-[var(--accent-teal-text)]">
            {t.home.freeShelf}
          </h2>
          <div className="shelf-scroll flex gap-4 overflow-x-auto pb-2">
            {freeBooks.map((b) => (
              <button key={b.id} type="button" onClick={() => onSelectBook(b)} className="w-32 shrink-0 text-start">
                <ProceduralCover title={b.title[lang]} motif={b.coverMotif} palette={b.coverPalette} size="sm" />
                <div className="mt-1.5 text-xs font-medium text-[var(--text)] line-clamp-1">{b.title[lang]}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <h2 className="font-editorial text-lg font-bold text-[var(--accent-amber-text)]">
            {t.home.premiumShelf}
          </h2>
          <div className="shelf-scroll flex gap-4 overflow-x-auto pb-2">
            {premiumBooks.map((b) => (
              <button key={b.id} type="button" onClick={() => onSelectBook(b)} className="w-32 shrink-0 text-start">
                <ProceduralCover title={b.title[lang]} motif={b.coverMotif} palette={b.coverPalette} size="sm" />
                <div className="mt-1.5 text-xs font-medium text-[var(--text)] line-clamp-1">{b.title[lang]}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Categories & Recent Activity */}
      <section className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-3">
          <h2 className="font-editorial text-lg font-bold text-[var(--text)]">{t.home.genresTitle}</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {genres.map((g, i) => {
              const barColor =
                i % 3 === 0 ? 'var(--rgb-r)' : i % 3 === 1 ? 'var(--rgb-g)' : 'var(--rgb-b)';
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => onNavigateGenre(g.key)}
                  className="flex flex-col items-start justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-start transition-colors hover:border-[var(--rgb-b)]"
                >
                  <span className="h-1 w-6 rounded-full" style={{ backgroundColor: barColor }} aria-hidden="true" />
                  <span className="mt-3 text-sm font-semibold text-[var(--text)]">{g.label[lang]}</span>
                  <span className="text-xs text-[var(--text-subtle)] tabular-nums">
                    {localizeNumber(g.count, lang)} {t.library.booksCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-editorial text-lg font-bold text-[var(--text)]">{t.home.recentActivity}</h2>
          <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4">
            {progressList.slice(0, 4).map((p) => {
              const book = p.contentType === 'book' ? books.find((b) => b.id === p.contentId) : undefined;
              const ep = p.contentType === 'episode' ? episodes.find((e) => e.id === p.contentId) : undefined;
              const title = book?.title[lang] ?? ep?.title[lang] ?? p.contentId;
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="truncate font-medium text-[var(--text)]">{title}</span>
                  <span className="text-xs text-[var(--text-subtle)] tabular-nums shrink-0">
                    {formatDate(p.lastAccessedAt, lang)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
