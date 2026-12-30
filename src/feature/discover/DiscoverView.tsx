import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  AccessTier,
  Book,
  Collection,
  LanguageCode,
  Person,
} from '../../domain/model/index.ts';
import type { DurationBucket, SortOption } from '../../domain/repository/index.ts';
import { normalizePersianText } from '../../data/repository/localRepositories.ts';
import {
  formatDecimal,
  formatDuration,
  localizeNumber,
  STRINGS,
} from '../../core/i18n/translations.ts';
import { AccessLabel, EmptyState } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface DiscoverViewProps {
  books: Book[];
  collections: Collection[];
  genres: Array<{ key: string; label: { fa: string; en: string }; count: number }>;
  peopleById: Record<string, Person>;
  initialGenre?: string;
  lang: LanguageCode;
  onSelectBook: (book: Book) => void;
  onOpenSearch: () => void;
}

const TIER_OPTIONS: Array<AccessTier | 'all'> = [
  'all',
  'free_intro',
  'free_chapter',
  'sample',
  'premium_chapter',
  'subscription_full',
];

export function DiscoverView({
  books,
  collections,
  genres,
  peopleById,
  initialGenre = 'all',
  lang,
  onSelectBook,
  onOpenSearch,
}: DiscoverViewProps) {
  const t = STRINGS[lang];
  const [contentTab, setContentTab] = useState<'all' | 'books' | 'audiobooks'>('all');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<string>(initialGenre);
  const [tier, setTier] = useState<AccessTier | 'all'>('all');
  const [origLang, setOrigLang] = useState<'all' | 'fa' | 'en'>('all');
  const [duration, setDuration] = useState<DurationBucket>('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  useEffect(() => {
    setGenre(initialGenre || 'all');
  }, [initialGenre]);

  const filtered = useMemo(() => {
    const q = normalizePersianText(query);
    const list = books.filter((b) => {
      if (contentTab === 'audiobooks' && !b.audioSeriesId && b.audioDurationSec < 18000) return false;
      if (genre !== 'all' && b.genre !== genre) return false;
      if (tier !== 'all' && b.accessTier !== tier) return false;
      if (origLang !== 'all' && b.originalLanguage !== origLang) return false;
      if (duration === 'short' && b.audioDurationSec >= 18000) return false;
      if (duration === 'medium' && (b.audioDurationSec < 18000 || b.audioDurationSec > 25200)) return false;
      if (duration === 'long' && b.audioDurationSec <= 25200) return false;
      if (minRating > 0 && b.rating < minRating) return false;
      if (q) {
        const author = peopleById[b.authorId]?.name;
        const hay = normalizePersianText(
          `${b.title.fa} ${b.title.en} ${b.subtitle.fa} ${b.subtitle.en} ${b.genreLabel.fa} ${b.genreLabel.en} ${author?.fa ?? ''} ${author?.en ?? ''}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      case 'newest':
        sorted.sort((a, b) => b.publishYear - a.publishYear || b.reviewCount - a.reviewCount);
        break;
      case 'duration_asc':
        sorted.sort((a, b) => a.audioDurationSec - b.audioDurationSec);
        break;
      case 'duration_desc':
        sorted.sort((a, b) => b.audioDurationSec - a.audioDurationSec);
        break;
      case 'title':
        sorted.sort((a, b) => a.title[lang].localeCompare(b.title[lang], lang));
        break;
      case 'popular':
      default:
        sorted.sort(
          (a, b) =>
            (a.popularityRank ?? 999) - (b.popularityRank ?? 999) ||
            b.reviewCount - a.reviewCount,
        );
        break;
    }
    return sorted;
  }, [books, contentTab, genre, tier, origLang, duration, minRating, sortBy, query, peopleById, lang]);

  const resetAll = () => {
    setContentTab('all');
    setQuery('');
    setGenre('all');
    setTier('all');
    setOrigLang('all');
    setDuration('all');
    setMinRating(0);
    setSortBy('popular');
  };

  return (
    <div className="space-y-8 pb-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-2xl font-bold text-[var(--text)] sm:text-3xl">
            {t.discover.title}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-muted)]">{t.discover.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--rgb-b)] bg-[var(--accent-amber-soft)] px-4 text-xs font-semibold text-[var(--accent-amber-text)] whitespace-nowrap shrink-0"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t.discover.openUniversalSearch}</span>
        </button>
      </header>

      {/* Books vs Audiobooks Segmented Tabs */}
      <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {([
          { key: 'all', label: t.discover.tabAll },
          { key: 'books', label: t.discover.tabBooks },
          { key: 'audiobooks', label: t.discover.tabAudiobooks },
        ] as const).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setContentTab(tab.key)}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              contentTab === tab.key
                ? 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Thematic Collections Row */}
      <section className="shelf-scroll flex gap-4 overflow-x-auto pb-2">
        {collections.map((col) => (
          <div
            key={col.id}
            className="flex w-72 shrink-0 items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
          >
            <div className="w-16 shrink-0">
              <ProceduralCover
                title={col.title[lang]}
                motif={col.coverMotif}
                palette={col.coverPalette}
                size="sm"
              />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[var(--text)]">{col.title[lang]}</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)] line-clamp-2">
                {col.subtitle[lang]}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Multi-Criteria Filter & Sort Bar */}
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.discover.searchPlaceholder}
            className="min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] ps-10 pe-10 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--rgb-b)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute end-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)]"
              aria-label={t.discover.clearSearch}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Genre Buttons */}
        <div className="shelf-scroll flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setGenre('all')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              genre === 'all'
                ? 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
                : 'border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {t.discover.allGenres}
          </button>
          {genres.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGenre(g.key)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                genre === g.key
                  ? 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
                  : 'border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {g.label[lang]} ({localizeNumber(g.count, lang)})
            </button>
          ))}
        </div>

        {/* Multi-Filters & Sort Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as AccessTier | 'all')}
              aria-label={t.discover.allTiers}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)]"
            >
              {TIER_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? t.discover.allTiers : t.tiers[opt]}
                </option>
              ))}
            </select>

            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as DurationBucket)}
              aria-label={t.discover.allDurations}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)]"
            >
              <option value="all">{t.discover.allDurations}</option>
              <option value="short">{t.discover.durationShort}</option>
              <option value="medium">{t.discover.durationMedium}</option>
              <option value="long">{t.discover.durationLong}</option>
            </select>

            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              aria-label={t.discover.minRating}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)]"
            >
              <option value={0}>{t.discover.anyRating}</option>
              <option value={4.5}>{localizeNumber('4.5', lang)}+</option>
              <option value={4.7}>{localizeNumber('4.7', lang)}+</option>
              <option value={4.8}>{localizeNumber('4.8', lang)}+</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label={t.discover.sortLabel}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text)]"
            >
              <option value="popular">{t.discover.sortPopular}</option>
              <option value="rating">{t.discover.sortRating}</option>
              <option value="newest">{t.discover.sortNewest}</option>
              <option value="duration_asc">{t.discover.sortDurationAsc}</option>
              <option value="duration_desc">{t.discover.sortDurationDesc}</option>
              <option value="title">{t.discover.sortTitle}</option>
            </select>

            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
              {(['all', 'fa', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setOrigLang(code)}
                  className={`min-h-[32px] rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    origLang === code
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {code === 'all'
                    ? t.discover.allLanguages
                    : code === 'fa'
                      ? t.discover.faOnly
                      : t.discover.enOnly}
                </button>
              ))}
            </div>
          </div>

          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {localizeNumber(filtered.length, lang)} {t.discover.resultsCount}
          </span>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title={t.discover.emptyTitle}
          description={t.discover.emptyDesc}
          actionLabel={t.discover.resetFilters}
          onAction={resetAll}
        />
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="group flex h-full flex-col text-start"
            >
              <ProceduralCover
                title={book.title[lang]}
                author={peopleById[book.authorId]?.name[lang]}
                motif={book.coverMotif}
                palette={book.coverPalette}
                size="md"
                className="w-full transition-transform duration-200 group-hover:-translate-y-1"
              />
              <div className="mt-3 flex flex-1 flex-col gap-1">
                <h2 className="text-sm font-semibold leading-snug text-[var(--text)] line-clamp-2 group-hover:text-[var(--accent-amber-text)]">
                  {book.title[lang]}
                </h2>
                <div className="text-xs text-[var(--text-muted)] line-clamp-1 tabular-nums">
                  {peopleById[book.authorId]?.name[lang]} · {formatDecimal(book.rating, lang)} ·{' '}
                  {formatDuration(book.audioDurationSec, lang)}
                </div>
                <div className="mt-auto pt-1">
                  <AccessLabel tier={book.accessTier} lang={lang} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
