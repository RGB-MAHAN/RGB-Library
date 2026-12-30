import { X } from 'lucide-react';
import type { AudioSeries, Book, LanguageCode, Person } from '../../domain/model/index.ts';
import { formatDuration, localizeNumber, STRINGS } from '../../core/i18n/translations.ts';
import { AccessLabel, AvatarMonogram } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface PersonDetailSheetProps {
  person: Person;
  books: Book[];
  series: AudioSeries[];
  lang: LanguageCode;
  onSelectBook: (book: Book) => void;
  onSelectSeries: (series: AudioSeries) => void;
  onClose: () => void;
}

export function PersonDetailSheet({
  person,
  books,
  series,
  lang,
  onSelectBook,
  onSelectSeries,
  onClose,
}: PersonDetailSheetProps) {
  const t = STRINGS[lang];
  const personBooks = books.filter(
    (b) =>
      b.authorId === person.id ||
      b.translatorId === person.id ||
      b.narratorId === person.id ||
      person.featuredBookIds.includes(b.id),
  );
  const personSeries = series.filter(
    (s) =>
      s.hostId === person.id ||
      s.narratorId === person.id ||
      s.guestIds.includes(person.id) ||
      person.featuredSeriesIds.includes(s.id),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-detail-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full rgb-hairline" aria-hidden="true" />
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-5 py-3.5 backdrop-blur-md">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {person.roles.map((r) => t.roles[r]).join(' · ')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            aria-label={t.person.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-8 p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <AvatarMonogram
              initials={person.initials[lang]}
              palette={person.avatarPalette}
              accentColor={person.accentColor}
              size="lg"
            />
            <div className="space-y-1.5">
              <h2
                id="person-detail-title"
                className="font-editorial text-2xl font-bold text-[var(--text)]"
              >
                {person.name[lang]}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {person.bio[lang]}
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[var(--text)]">
              {t.person.booksBy} · {localizeNumber(personBooks.length, lang)}
            </h3>
            {personBooks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">{t.person.emptyWorks}</p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {personBooks.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="group text-start"
                  >
                    <ProceduralCover
                      title={book.title[lang]}
                      motif={book.coverMotif}
                      palette={book.coverPalette}
                      size="md"
                      className="transition-transform duration-200 group-hover:-translate-y-1"
                    />
                    <div className="mt-2 text-xs font-semibold text-[var(--text)] line-clamp-1 group-hover:text-[var(--accent-amber-text)]">
                      {book.title[lang]}
                    </div>
                    <div className="mt-0.5">
                      <AccessLabel tier={book.accessTier} lang={lang} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {personSeries.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-[var(--text)]">
                {t.person.seriesBy} · {localizeNumber(personSeries.length, lang)}
              </h3>
              <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {personSeries.map((ser) => (
                  <li key={ser.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSeries(ser)}
                      className="flex w-full items-center justify-between gap-4 py-3.5 text-start hover:bg-[var(--surface-elevated)]/60"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--text)]">
                          {ser.title[lang]}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] tabular-nums">
                          {localizeNumber(ser.episodeCount, lang)} {t.podcasts.episodesCount} ·{' '}
                          {formatDuration(ser.totalDurationSec, lang)}
                        </div>
                      </div>
                      <AccessLabel tier={ser.accessTier} lang={lang} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
