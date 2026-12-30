import { Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import type {
  AccessTier,
  Book,
  Bookmark,
  Entitlement,
  LanguageCode,
  Note,
  Person,
  Shelf,
} from '../../domain/model/index.ts';
import type { AccessPolicy } from '../../domain/policy/AccessPolicy.ts';
import { formatClock, formatDate, localizeNumber, STRINGS } from '../../core/i18n/translations.ts';
import { EmptyState } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface LibraryViewProps {
  books: Book[];
  shelves: Shelf[];
  favoriteBookIds: string[];
  bookmarks: Bookmark[];
  notes: Note[];
  peopleById: Record<string, Person>;
  entitlement: Entitlement;
  accessPolicy: AccessPolicy;
  lang: LanguageCode;
  onSelectBook: (book: Book) => void;
  onCreateShelf: (name: string) => void;
  onActivateDemo: () => void;
  onCancelDemo: () => void;
}

const ALL_TIERS: AccessTier[] = [
  'free_intro',
  'sample',
  'free_chapter',
  'premium_chapter',
  'subscription_full',
];

export function LibraryView({
  books,
  shelves,
  favoriteBookIds,
  bookmarks,
  notes,
  peopleById,
  entitlement,
  accessPolicy,
  lang,
  onSelectBook,
  onCreateShelf,
  onActivateDemo,
  onCancelDemo,
}: LibraryViewProps) {
  const t = STRINGS[lang];
  const [newShelfName, setNewShelfName] = useState('');
  const favorites = books.filter((b) => favoriteBookIds.includes(b.id));
  const isActive = entitlement.status === 'active';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfName.trim()) return;
    onCreateShelf(newShelfName.trim());
    setNewShelfName('');
  };

  return (
    <div className="space-y-10 pb-10">
      <header className="space-y-2">
        <h1 className="font-editorial text-2xl font-bold text-[var(--text)] sm:text-3xl">
          {t.library.title}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-muted)]">{t.library.subtitle}</p>
      </header>

      {/* Favorites */}
      <section className="space-y-4">
        <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
          {t.library.favoritesTitle} · {localizeNumber(favorites.length, lang)}
        </h2>
        {favorites.length === 0 ? (
          <EmptyState title={t.library.favoritesTitle} description={t.library.favoritesEmpty} />
        ) : (
          <div className="shelf-scroll flex gap-5 overflow-x-auto pb-2">
            {favorites.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                className="group w-40 shrink-0 text-start"
              >
                <ProceduralCover
                  title={book.title[lang]}
                  author={peopleById[book.authorId]?.name[lang]}
                  motif={book.coverMotif}
                  palette={book.coverPalette}
                  size="md"
                  className="transition-transform duration-200 group-hover:-translate-y-1"
                />
                <div className="mt-2.5 text-sm font-semibold text-[var(--text)] line-clamp-1">
                  {book.title[lang]}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Shelves */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
            {t.library.shelvesTitle}
          </h2>
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              value={newShelfName}
              onChange={(e) => setNewShelfName(e.target.value)}
              placeholder={t.library.createShelfPlaceholder}
              className="min-h-[40px] w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] sm:w-56"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] whitespace-nowrap"
            >
              {t.library.createShelfBtn}
            </button>
          </form>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {shelves.map((shelf) => (
            <div
              key={shelf.id}
              className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-bold text-[var(--text)]">{shelf.name[lang]}</h3>
                <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                  {localizeNumber(shelf.bookIds.length, lang)} {t.library.booksCount}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">{shelf.description[lang]}</p>
              <div className="flex gap-2 pt-1">
                {shelf.bookIds.slice(0, 4).map((bid) => {
                  const b = books.find((item) => item.id === bid);
                  if (!b) return null;
                  return (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => onSelectBook(b)}
                      className="w-16 shrink-0 transition-transform hover:-translate-y-0.5"
                      aria-label={b.title[lang]}
                    >
                      <ProceduralCover
                        title={b.title[lang]}
                        motif={b.coverMotif}
                        palette={b.coverPalette}
                        size="sm"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live AccessPolicy Evaluation Table */}
      <section className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
              {t.library.accessPolicyTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.library.accessPolicyDesc}</p>
            <p className="mt-1 text-xs text-[var(--text-subtle)]">
              {isActive
                ? `${t.library.demoPlanActive}${entitlement.expiresAt ? ` · ${formatDate(entitlement.expiresAt, lang)}` : ''}`
                : t.library.demoPlanFree}{' '}
              — {t.library.demoDisclaimer}
            </p>
          </div>

          <button
            type="button"
            onClick={isActive ? onCancelDemo : onActivateDemo}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 ${
              isActive
                ? 'border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--accent-coral)]'
                : 'bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]'
            }`}
          >
            {isActive ? t.library.cancelDemo : t.library.activateDemo}
          </button>
        </div>

        <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {ALL_TIERS.map((tier) => {
            const decision = accessPolicy.evaluate({ tier, entitlement });
            return (
              <li
                key={tier}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <span className="font-medium text-[var(--text)]">{t.tiers[tier]}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                    decision.allowed
                      ? 'text-[var(--accent-teal-text)]'
                      : 'text-[var(--accent-coral-text)]'
                  }`}
                >
                  {decision.allowed ? (
                    <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {decision.allowed ? t.library.allowedLabel : t.library.lockedLabel}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Bookmarks & Notes preview */}
      <section className="space-y-4">
        <h2 className="font-editorial text-xl font-bold text-[var(--text)]">
          {t.library.notesTitle}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {bookmarks.map((bm) => (
            <div
              key={bm.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
            >
              <div className="text-xs text-[var(--text-subtle)] tabular-nums">
                {t.library.savedAt}:{' '}
                {bm.contentType === 'episode'
                  ? formatClock(bm.positionSecOrPage, lang)
                  : localizeNumber(bm.positionSecOrPage, lang)}
              </div>
              <div className="mt-1 font-medium text-[var(--text)]">{bm.label[lang]}</div>
            </div>
          ))}
          {notes.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
            >
              <div className="text-xs text-[var(--text-subtle)] tabular-nums">
                {t.library.savedAt}: {formatClock(n.positionSecOrPage, lang)}
              </div>
              <p className="mt-1 text-[var(--text-muted)]">«{n.excerpt}»</p>
              <p className="mt-1.5 font-medium text-[var(--text)]">{n.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
