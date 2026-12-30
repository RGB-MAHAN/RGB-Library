import { Clock, Search, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  AudioSeries,
  Book,
  LanguageCode,
  Person,
  SearchResults,
} from '../../domain/model/index.ts';
import { formatClock, formatDuration, STRINGS } from '../../core/i18n/translations.ts';
import { AccessLabel, AvatarMonogram } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface SearchOverlayProps {
  lang: LanguageCode;
  history: string[];
  peopleById: Record<string, Person>;
  onSearch: (query: string) => Promise<SearchResults>;
  onCommitHistory: (query: string) => void;
  onRemoveHistoryItem: (query: string) => void;
  onClearHistory: () => void;
  onSelectBook: (book: Book) => void;
  onSelectSeries: (series: AudioSeries) => void;
  onSelectPerson: (person: Person) => void;
  onClose: () => void;
}

const SUGGESTIONS_FA = ['معماری', 'سکوت', 'مریم سپهر', 'اسطرلاب', 'توجه', 'حاشیه'];
const SUGGESTIONS_EN = ['architecture', 'silence', 'Maryam', 'time', 'attention', 'margin'];

export function SearchOverlay({
  lang,
  history,
  peopleById,
  onSearch,
  onCommitHistory,
  onRemoveHistoryItem,
  onClearHistory,
  onSelectBook,
  onSelectSeries,
  onSelectPerson,
  onClose,
}: SearchOverlayProps) {
  const t = STRINGS[lang];
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({
    books: [],
    episodes: [],
    people: [],
    transcripts: [],
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ books: [], episodes: [], people: [], transcripts: [] });
      return;
    }
    onSearch(trimmed).then((res) => {
      if (active) setResults(res);
    });
    return () => {
      active = false;
    };
  }, [query, onSearch]);

  const totalMatches =
    results.books.length +
    results.episodes.length +
    results.people.length +
    results.transcripts.length;

  const suggestions = lang === 'fa' ? SUGGESTIONS_FA : SUGGESTIONS_EN;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onCommitHistory(query.trim());
    }
  };

  const applyTerm = (term: string) => {
    setQuery(term);
    onCommitHistory(term);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm sm:p-6 sm:pt-12"
      role="dialog"
      aria-modal="true"
      aria-label={t.search.title}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col overflow-hidden bg-[var(--surface)] text-[var(--text)] shadow-2xl sm:max-h-[82vh] sm:rounded-2xl sm:border sm:border-[var(--border)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full rgb-hairline shrink-0" aria-hidden="true" />

        {/* Search Input Header */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 sm:px-5"
        >
          <Search className="h-5 w-5 shrink-0 text-[var(--accent-amber-text)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none sm:text-base"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"
              aria-label={t.discover.clearSearch}
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)] whitespace-nowrap shrink-0"
          >
            {t.search.close}
          </button>
        </form>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {!query.trim() ? (
            <div className="space-y-6">
              <p className="text-xs text-[var(--text-muted)]">{t.search.promptHint}</p>

              {/* Suggestions */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[var(--text-subtle)]">
                  {t.search.suggestions}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => applyTerm(term)}
                      className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rgb-b)]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search History */}
              {history.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[var(--text-subtle)]">
                      {t.search.history}
                    </h3>
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-coral-text)] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.search.clearHistory}</span>
                    </button>
                  </div>
                  <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {history.map((term) => (
                      <li key={term} className="flex items-center justify-between gap-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => applyTerm(term)}
                          className="flex flex-1 items-center gap-2.5 text-start text-sm text-[var(--text)] hover:text-[var(--accent-amber-text)]"
                        >
                          <Clock className="h-4 w-4 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
                          <span className="truncate">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveHistoryItem(term)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-subtle)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                          aria-label={t.discover.clearSearch}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : totalMatches === 0 ? (
            <div className="py-12 text-center">
              <h3 className="text-base font-semibold text-[var(--text)]">{t.search.noResults}</h3>
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">{t.search.noResultsDesc}</p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Books */}
              {results.books.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--accent-amber-text)]">
                    {t.search.groupBooks} · {results.books.length}
                  </h3>
                  <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {results.books.map((book) => (
                      <li key={book.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onCommitHistory(query.trim());
                            onSelectBook(book);
                            onClose();
                          }}
                          className="flex w-full items-center gap-3.5 py-3 text-start transition-colors hover:bg-[var(--surface-elevated)]/60"
                        >
                          <div className="w-11 shrink-0">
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
                            <div className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                              {peopleById[book.authorId]?.name[lang]} · {book.genreLabel[lang]} ·{' '}
                              {formatDuration(book.audioDurationSec, lang)}
                            </div>
                          </div>
                          <div className="hidden sm:block shrink-0">
                            <AccessLabel tier={book.accessTier} lang={lang} />
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* People */}
              {results.people.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--accent-teal-text)]">
                    {t.search.groupPeople} · {results.people.length}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {results.people.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory(query.trim());
                          onSelectPerson(person);
                          onClose();
                        }}
                        className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-start transition-colors hover:border-[var(--rgb-g)]"
                      >
                        <AvatarMonogram
                          initials={person.initials[lang]}
                          palette={person.avatarPalette}
                          accentColor={person.accentColor}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-[var(--text)]">
                            {person.name[lang]}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {person.roles.map((r) => t.roles[r]).join(' · ')}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Episodes */}
              {results.episodes.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--accent-coral-text)]">
                    {t.search.groupEpisodes} · {results.episodes.length}
                  </h3>
                  <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {results.episodes.map((ep) => (
                      <li key={ep.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[var(--text)]">
                            {ep.title[lang]}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {ep.description[lang]}
                          </div>
                        </div>
                        <span className="text-xs text-[var(--text-subtle)] tabular-nums shrink-0">
                          {formatDuration(ep.durationSec, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Transcript hits */}
              {results.transcripts.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--accent-amber-text)]">
                    {t.search.groupTranscripts} · {results.transcripts.length}
                  </h3>
                  <div className="space-y-3">
                    {results.transcripts.map(({ segment, episode, series, speaker }) => (
                      <button
                        key={segment.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory(query.trim());
                          onSelectSeries(series);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-start transition-colors hover:border-[var(--rgb-b)]"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)]">
                          <span
                            className="font-semibold"
                            style={{ color: speaker?.accentColor ?? 'var(--rgb-g)' }}
                          >
                            {speaker?.name[lang]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{series.title[lang]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums" dir="ltr">
                            {formatClock(segment.startSec, lang)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
                          «{segment.text[lang]}»
                        </p>
                        <div className="mt-1 text-xs text-[var(--text-subtle)]">{episode.title[lang]}</div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
