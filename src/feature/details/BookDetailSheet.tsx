import {
  BookmarkPlus,
  BookOpen,
  Check,
  Flag,
  Headphones,
  Heart,
  Lock,
  Plus,
  Star,
  ThumbsUp,
  Unlock,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  Book,
  Chapter,
  Entitlement,
  LanguageCode,
  Person,
  Publisher,
  Review,
  Shelf,
} from '../../domain/model/index.ts';
import type { AccessDecision } from '../../domain/policy/AccessPolicy.ts';
import {
  formatDecimal,
  formatDuration,
  localizeNumber,
  STRINGS,
} from '../../core/i18n/translations.ts';
import { AccessLabel } from '../../core/design/DesignPrimitives.tsx';
import { ProceduralCover } from '../../core/design/ProceduralCover.tsx';

interface BookDetailSheetProps {
  book: Book;
  author?: Person;
  translator?: Person;
  narrator?: Person;
  publisher?: Publisher;
  chapters: Chapter[];
  reviews: Review[];
  helpfulReviewIds: string[];
  similarBooks: Book[];
  shelves: Shelf[];
  peopleById: Record<string, Person>;
  decision: AccessDecision;
  entitlement: Entitlement;
  isFavorite: boolean;
  onToggleFavorite: (bookId: string) => void;
  onToggleBookInShelf: (shelfId: string, bookId: string) => void;
  onCreateShelfAndAdd: (name: string, bookId: string) => void;
  onStartSession: (book: Book, mode: 'reading' | 'listening') => void;
  onSelectPerson: (person: Person) => void;
  onSelectBook: (book: Book) => void;
  onAddReview: (bookId: string, rating: number, body: string) => void;
  onToggleHelpful: (reviewId: string) => void;
  onSubmitReport: (bookId: string, reason: { fa: string; en: string }, note: string) => void;
  onClose: () => void;
  lang: LanguageCode;
}

export function BookDetailSheet({
  book,
  author,
  translator,
  narrator,
  publisher,
  chapters,
  reviews,
  helpfulReviewIds,
  similarBooks,
  shelves,
  peopleById,
  decision,
  isFavorite,
  onToggleFavorite,
  onToggleBookInShelf,
  onCreateShelfAndAdd,
  onStartSession,
  onSelectPerson,
  onSelectBook,
  onAddReview,
  onToggleHelpful,
  onSubmitReport,
  onClose,
  lang,
}: BookDetailSheetProps) {
  const t = STRINGS[lang];
  const [showShelfPicker, setShowShelfPicker] = useState(false);
  const [newShelfName, setNewShelfName] = useState('');
  const [sessionToast, setSessionToast] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);

  const [showReport, setShowReport] = useState(false);
  const [reportReasonIdx, setReportReasonIdx] = useState(0);
  const [reportNote, setReportNote] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const handleStart = (mode: 'reading' | 'listening') => {
    onStartSession(book, mode);
    setSessionToast(true);
    window.setTimeout(() => setSessionToast(false), 2600);
  };

  const handleCreateShelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfName.trim()) return;
    onCreateShelfAndAdd(newShelfName.trim(), book.id);
    setNewShelfName('');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBody.trim()) return;
    onAddReview(book.id, reviewRating, reviewBody.trim());
    setReviewBody('');
    setReviewRating(5);
    setReviewSaved(true);
    window.setTimeout(() => setReviewSaved(false), 2600);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reason = t.detail.reportReasons[reportReasonIdx] ?? t.detail.reportReasons[0];
    onSubmitReport(book.id, reason, reportNote);
    setReportNote('');
    setShowReport(false);
    setReportSent(true);
    window.setTimeout(() => setReportSent(false), 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full rgb-hairline" aria-hidden="true" />
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-5 py-3.5 backdrop-blur-md">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {book.genreLabel[lang]} · {localizeNumber(book.publishYear, lang)}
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

        <div className="space-y-7 p-5 sm:p-7">
          {/* Header Split */}
          <div className="grid gap-6 sm:grid-cols-[175px_1fr] sm:items-start">
            <ProceduralCover
              title={book.title[lang]}
              author={author?.name[lang]}
              motif={book.coverMotif}
              palette={book.coverPalette}
              size="lg"
              className="mx-auto w-40 sm:w-full"
            />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <AccessLabel tier={book.accessTier} lang={lang} />
                <span aria-hidden="true" className="text-[var(--text-subtle)]">·</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {formatDecimal(book.rating, lang)} ({localizeNumber(book.reviewCount, lang)})
                </span>
              </div>

              <h2
                id="book-detail-title"
                className="font-editorial text-2xl font-bold leading-tight text-[var(--text)]"
                style={{ textWrap: 'balance' }}
              >
                {book.title[lang]}
              </h2>

              <p className="text-sm text-[var(--text-muted)]">{book.subtitle[lang]}</p>

              <p className="text-sm leading-relaxed text-[var(--text)]">{book.description[lang]}</p>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleStart('reading')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-transform active:scale-[0.98]"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{t.detail.startReading}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStart('listening')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--rgb-g)] bg-[var(--accent-teal-soft)] px-4 text-xs font-semibold text-[var(--accent-teal-text)] transition-transform active:scale-[0.98]"
                >
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                  <span>{t.detail.startListening}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(book.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                    isFavorite
                      ? 'border-[var(--rgb-r)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral-text)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--rgb-r)]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  <span>{isFavorite ? t.detail.removeFavorite : t.detail.addFavorite}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowShelfPicker((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--rgb-b)]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.detail.addToShelf}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowReport((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.detail.reportContent}</span>
                </button>
              </div>

              {sessionToast && (
                <p className="text-xs font-medium text-[var(--accent-teal-text)]">
                  {t.detail.sessionRecorded}
                </p>
              )}
              {reportSent && (
                <p className="text-xs font-medium text-[var(--accent-teal-text)]">
                  {t.detail.reportSent}
                </p>
              )}
            </div>
          </div>

          {/* Shelf Picker Drawer */}
          {showShelfPicker && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
              <div className="text-xs font-semibold text-[var(--text)]">{t.detail.addToShelf}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {shelves.map((shelf) => {
                  const inShelf = shelf.bookIds.includes(book.id);
                  return (
                    <button
                      key={shelf.id}
                      type="button"
                      onClick={() => onToggleBookInShelf(shelf.id, book.id)}
                      className={`flex min-h-[40px] items-center justify-between gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        inShelf
                          ? 'border-[var(--rgb-g)] bg-[var(--accent-teal-soft)] text-[var(--accent-teal-text)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                      }`}
                    >
                      <span className="truncate">{shelf.name[lang]}</span>
                      {inShelf ? <Check className="h-4 w-4 shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <form onSubmit={handleCreateShelf} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newShelfName}
                  onChange={(e) => setNewShelfName(e.target.value)}
                  placeholder={t.detail.newShelfPlaceholder}
                  className="min-h-[38px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
                />
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[var(--accent-amber)] px-3.5 text-xs font-semibold text-[var(--accent-amber-ink)] whitespace-nowrap"
                >
                  {t.detail.createAndAdd}
                </button>
              </form>
            </div>
          )}

          {/* Lightweight Report Form */}
          {showReport && (
            <form
              onSubmit={handleReportSubmit}
              className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
            >
              <div className="text-xs font-semibold text-[var(--text)]">{t.detail.reportContent}</div>
              <div className="space-y-1.5">
                {t.detail.reportReasons.map((r, idx) => (
                  <label key={r.en} className="flex items-center gap-2 text-xs text-[var(--text)]">
                    <input
                      type="radio"
                      name="report-reason"
                      checked={reportReasonIdx === idx}
                      onChange={() => setReportReasonIdx(idx)}
                      className="accent-[#FF5C77]"
                    />
                    <span>{r[lang]}</span>
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder={t.detail.reportNotePlaceholder}
                className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[var(--accent-coral)] px-4 text-xs font-semibold text-[var(--accent-coral-ink)]"
                >
                  {t.detail.sendReport}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReport(false)}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] px-3 text-xs text-[var(--text-muted)]"
                >
                  {t.detail.cancel}
                </button>
              </div>
            </form>
          )}

          <p className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
            <span>{t.detail.phaseNote}</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${
                decision.allowed ? 'text-[var(--accent-teal-text)]' : 'text-[var(--accent-coral-text)]'
              }`}
            >
              {decision.allowed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {decision.allowed ? t.library.allowedLabel : t.library.lockedLabel}
            </span>
          </p>

          {/* Clickable People & Edition Metadata */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[var(--border)] py-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--text-subtle)]">{t.detail.author}</dt>
              <dd className="mt-0.5">
                {author ? (
                  <button
                    type="button"
                    onClick={() => onSelectPerson(author)}
                    className="font-medium text-[var(--accent-amber-text)] hover:underline"
                  >
                    {author.name[lang]}
                  </button>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            {translator && (
              <div>
                <dt className="text-xs text-[var(--text-subtle)]">{t.detail.translator}</dt>
                <dd className="mt-0.5">
                  <button
                    type="button"
                    onClick={() => onSelectPerson(translator)}
                    className="font-medium text-[var(--accent-amber-text)] hover:underline"
                  >
                    {translator.name[lang]}
                  </button>
                </dd>
              </div>
            )}
            {narrator && (
              <div>
                <dt className="text-xs text-[var(--text-subtle)]">{t.detail.narrator}</dt>
                <dd className="mt-0.5">
                  <button
                    type="button"
                    onClick={() => onSelectPerson(narrator)}
                    className="font-medium text-[var(--accent-teal-text)] hover:underline"
                  >
                    {narrator.name[lang]}
                  </button>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-[var(--text-subtle)]">{t.detail.publisher}</dt>
              <dd className="mt-0.5 font-medium">{publisher?.name[lang] ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-subtle)]">{t.detail.audioDuration}</dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {formatDuration(book.audioDurationSec, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-subtle)]">
                {t.detail.pages} / {t.detail.chapters}
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {localizeNumber(book.pageCount, lang)} · {localizeNumber(book.chapterCount, lang)}
              </dd>
            </div>
          </dl>

          {/* Sample Chapters */}
          {chapters.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text)]">{t.detail.sampleChapters}</h3>
              <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {chapters.map((ch) => (
                  <li key={ch.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span className="truncate font-medium text-[var(--text)]">{ch.title[lang]}</span>
                    <AccessLabel tier={ch.accessTier} lang={lang} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Reviews & Interactive Submission */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              {t.detail.reviews} · {formatDecimal(book.rating, lang)} ({localizeNumber(book.reviewCount, lang)})
            </h3>

            <form
              onSubmit={handleReviewSubmit}
              className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--text)]">{t.detail.writeReview}</span>
                <div className="flex items-center gap-1" role="group" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-0.5 text-[var(--accent-amber)] transition-transform hover:scale-110"
                      aria-label={`${star} stars`}
                    >
                      <Star
                        className={`h-4 w-4 ${star <= reviewRating ? 'fill-current' : 'opacity-35'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                placeholder={t.detail.reviewPlaceholder}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--rgb-b)] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)]"
                >
                  {t.detail.submitReview}
                </button>
                {reviewSaved && (
                  <span className="text-xs font-medium text-[var(--accent-teal-text)]">
                    {t.detail.reviewSaved}
                  </span>
                )}
              </div>
            </form>

            {reviews.length > 0 && (
              <div className="space-y-3">
                {reviews.map((rev) => {
                  const marked = helpfulReviewIds.includes(rev.id);
                  return (
                    <div
                      key={rev.id}
                      className="border-b border-[var(--border)] pb-3.5 last:border-b-0"
                    >
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text)]">{rev.userName[lang]}</span>
                        <span className="tabular-nums">
                          {formatDecimal(rev.rating, lang)} / {localizeNumber(5, lang)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">{rev.body[lang]}</p>
                      <button
                        type="button"
                        onClick={() => onToggleHelpful(rev.id)}
                        className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                          marked ? 'text-[var(--accent-teal-text)]' : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
                        }`}
                      >
                        <ThumbsUp className={`h-3.5 w-3.5 ${marked ? 'fill-current' : ''}`} />
                        <span>
                          {t.detail.helpful} ({localizeNumber(rev.helpfulCount + (marked ? 1 : 0), lang)})
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Similar Books */}
          {similarBooks.length > 0 && (
            <div className="space-y-3 border-t border-[var(--border)] pt-5">
              <h3 className="text-sm font-semibold text-[var(--text)]">{t.detail.similarBooks}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {similarBooks.map((sb) => (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => onSelectBook(sb)}
                    className="group text-start"
                  >
                    <ProceduralCover
                      title={sb.title[lang]}
                      author={peopleById[sb.authorId]?.name[lang]}
                      motif={sb.coverMotif}
                      palette={sb.coverPalette}
                      size="sm"
                      className="transition-transform duration-150 group-hover:-translate-y-0.5"
                    />
                    <div className="mt-1.5 text-xs font-semibold text-[var(--text)] line-clamp-1 group-hover:text-[var(--accent-amber-text)]">
                      {sb.title[lang]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
