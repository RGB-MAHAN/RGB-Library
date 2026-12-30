import type {
  AppPreferences,
  Book,
  Entitlement,
  Plan,
  Progress,
  Report,
  Review,
  SearchResults,
  Shelf,
  User,
} from '../../domain/model/index.ts';
import type {
  AdminRepository,
  AnalyticsSink,
  AuthGateway,
  ContentFilter,
  ContentRepository,
  LibraryRepository,
  MediaStorage,
  PreferencesStore,
  ProgressRepository,
  SubscriptionGateway,
} from '../../domain/repository/index.ts';
import {
  SEED_BOOKMARKS,
  SEED_BOOKS,
  SEED_CHAPTERS,
  SEED_COLLECTIONS,
  SEED_DEFAULT_ENTITLEMENT,
  SEED_EPISODES,
  SEED_NOTES,
  SEED_NOTIFICATIONS,
  SEED_PEOPLE,
  SEED_PLANS,
  SEED_PROGRESS,
  SEED_PUBLISHERS,
  SEED_REPORTS,
  SEED_REVIEWS,
  SEED_SERIES,
  SEED_SHELVES,
  SEED_TRANSCRIPTS,
  SEED_USERS,
} from '../mock/seedData.ts';

const STORAGE_KEYS = {
  preferences: 'rgblibrary.preferences.v1',
  favorites: 'rgblibrary.favorites.v1',
  progress: 'rgblibrary.progress.v1',
  entitlement: 'rgblibrary.entitlement.v1',
  shelves: 'rgblibrary.shelves.v1',
  reviews: 'rgblibrary.reviews.v1',
  helpfulReviews: 'rgblibrary.helpful_reviews.v1',
  searchHistory: 'rgblibrary.search_history.v1',
  reports: 'rgblibrary.reports.v1',
  bookmarks: 'rgblibrary.bookmarks.v1',
  notes: 'rgblibrary.notes.v1',
};

const DEFAULT_PREFERENCES: AppPreferences = {
  language: 'fa',
  theme: 'dark',
  reducedMotion: false,
  fontScale: 1,
  simulatedOffline: false,
  simulatedError: false,
};

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Normalizes Persian/Arabic characters (ي/ی, ك/ک, zero-width non-joiner, extra spaces)
 * so search behaves naturally across Persian and Arabic keyboards.
 */
export function normalizePersianText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ي|ى/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesDuration(sec: number, bucket: ContentFilter['duration']): boolean {
  if (!bucket || bucket === 'all') return true;
  if (bucket === 'short') return sec < 18000; // < 5h
  if (bucket === 'medium') return sec >= 18000 && sec <= 25200; // 5h–7h
  return sec > 25200; // > 7h
}

function applyUserReviewsToBook(book: Book, userReviews: Review[]): Book {
  const custom = userReviews.filter((r) => r.bookId === book.id);
  if (custom.length === 0) return book;
  const totalCount = book.reviewCount + custom.length;
  const sum = book.rating * book.reviewCount + custom.reduce((acc, r) => acc + r.rating, 0);
  return {
    ...book,
    rating: Math.round((sum / Math.max(1, totalCount)) * 10) / 10,
    reviewCount: totalCount,
  };
}

export class LocalContentRepository implements ContentRepository {
  private getAllStoredReviews(): Review[] {
    return safeReadJson<Review[]>(STORAGE_KEYS.reviews, []);
  }

  async getBooks(filter?: ContentFilter): Promise<Book[]> {
    const customReviews = this.getAllStoredReviews();
    let items = SEED_BOOKS.map((b) => applyUserReviewsToBook(b, customReviews));
    if (!filter) return items;

    if (filter.genre && filter.genre !== 'all') {
      items = items.filter((b) => b.genre === filter.genre);
    }
    if (filter.accessTier && filter.accessTier !== 'all') {
      items = items.filter((b) => b.accessTier === filter.accessTier);
    }
    if (filter.language && filter.language !== 'all') {
      items = items.filter((b) => b.originalLanguage === filter.language);
    }
    if (filter.duration && filter.duration !== 'all') {
      items = items.filter((b) => matchesDuration(b.audioDurationSec, filter.duration));
    }
    if (filter.minRating && filter.minRating > 0) {
      items = items.filter((b) => b.rating >= (filter.minRating ?? 0));
    }
    if (filter.query && filter.query.trim()) {
      const q = normalizePersianText(filter.query);
      items = items.filter((b) => {
        const author = SEED_PEOPLE.find((p) => p.id === b.authorId)?.name;
        const hay = normalizePersianText(
          `${b.title.fa} ${b.title.en} ${b.subtitle.fa} ${b.subtitle.en} ${b.genreLabel.fa} ${b.genreLabel.en} ${author?.fa ?? ''} ${author?.en ?? ''}`,
        );
        return hay.includes(q);
      });
    }

    switch (filter.sortBy) {
      case 'rating':
        items.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      case 'newest':
        items.sort((a, b) => b.publishYear - a.publishYear || b.reviewCount - a.reviewCount);
        break;
      case 'duration_asc':
        items.sort((a, b) => a.audioDurationSec - b.audioDurationSec);
        break;
      case 'duration_desc':
        items.sort((a, b) => b.audioDurationSec - a.audioDurationSec);
        break;
      case 'title':
        items.sort((a, b) => a.title.fa.localeCompare(b.title.fa, 'fa'));
        break;
      case 'popular':
      default:
        items.sort(
          (a, b) =>
            (a.popularityRank ?? 999) - (b.popularityRank ?? 999) ||
            b.reviewCount - a.reviewCount,
        );
        break;
    }

    return items;
  }

  async getBookById(id: string) {
    const found = SEED_BOOKS.find((b) => b.id === id);
    if (!found) return null;
    return applyUserReviewsToBook(found, this.getAllStoredReviews());
  }

  async getSimilarBooks(bookId: string, limit = 4): Promise<Book[]> {
    const target = SEED_BOOKS.find((b) => b.id === bookId);
    if (!target) return [];
    const customReviews = this.getAllStoredReviews();
    return SEED_BOOKS.filter((b) => b.id !== bookId)
      .map((b) => {
        let score = 0;
        if (b.genre === target.genre) score += 3;
        if (b.authorId === target.authorId) score += 2;
        if (b.originalLanguage === target.originalLanguage) score += 1;
        if (b.audioSeriesId && target.audioSeriesId) score += 1;
        return { book: applyUserReviewsToBook(b, customReviews), score };
      })
      .sort((a, b) => b.score - a.score || b.book.rating - a.book.rating)
      .slice(0, limit)
      .map((item) => item.book);
  }

  async getPeople() {
    return [...SEED_PEOPLE];
  }

  async getPersonById(id: string) {
    return SEED_PEOPLE.find((p) => p.id === id) ?? null;
  }

  async getPublishers() {
    return [...SEED_PUBLISHERS];
  }

  async getPublisherById(id: string) {
    return SEED_PUBLISHERS.find((p) => p.id === id) ?? null;
  }

  async getAudioSeries() {
    return [...SEED_SERIES];
  }

  async getAudioSeriesById(id: string) {
    return SEED_SERIES.find((s) => s.id === id) ?? null;
  }

  async getEpisodesBySeriesId(seriesId: string) {
    return SEED_EPISODES.filter((e) => e.seriesId === seriesId).sort((a, b) => a.number - b.number);
  }

  async getAllEpisodes() {
    return [...SEED_EPISODES];
  }

  async getTranscriptByEpisodeId(episodeId: string) {
    return SEED_TRANSCRIPTS.filter((t) => t.episodeId === episodeId).sort(
      (a, b) => a.startSec - b.startSec,
    );
  }

  async getAllTranscripts() {
    return [...SEED_TRANSCRIPTS];
  }

  async getChaptersByParent(parentId: string) {
    return SEED_CHAPTERS.filter((c) => c.parentId === parentId).sort((a, b) => a.index - b.index);
  }

  async getCollections() {
    return [...SEED_COLLECTIONS];
  }

  async getReviewsByBookId(bookId: string) {
    const custom = this.getAllStoredReviews().filter((r) => r.bookId === bookId);
    const seeded = SEED_REVIEWS.filter((r) => r.bookId === bookId);
    return [...custom, ...seeded];
  }

  async addReview(input: {
    bookId: string;
    userId: string;
    userName: { fa: string; en: string };
    rating: number;
    body: string;
    lang: 'fa' | 'en';
  }): Promise<Review> {
    const now = new Date().toISOString();
    const trimmed = input.body.trim();
    const review: Review = {
      id: `rev-user-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only',
      bookId: input.bookId,
      userId: input.userId,
      userName: input.userName,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      body: { fa: trimmed, en: trimmed },
      helpfulCount: 0,
    };
    const existing = this.getAllStoredReviews();
    safeWriteJson(STORAGE_KEYS.reviews, [review, ...existing]);
    return review;
  }

  async toggleHelpfulReview(reviewId: string): Promise<string[]> {
    const current = safeReadJson<string[]>(STORAGE_KEYS.helpfulReviews, []);
    const next = current.includes(reviewId)
      ? current.filter((id) => id !== reviewId)
      : [...current, reviewId];
    safeWriteJson(STORAGE_KEYS.helpfulReviews, next);
    return next;
  }

  async getHelpfulReviewIds(): Promise<string[]> {
    return safeReadJson<string[]>(STORAGE_KEYS.helpfulReviews, []);
  }

  async searchAll(query: string): Promise<SearchResults> {
    const q = normalizePersianText(query);
    if (!q) {
      return { books: [], episodes: [], people: [], transcripts: [] };
    }

    const customReviews = this.getAllStoredReviews();
    const books = SEED_BOOKS.map((b) => applyUserReviewsToBook(b, customReviews)).filter((b) => {
      const author = SEED_PEOPLE.find((p) => p.id === b.authorId)?.name;
      const hay = normalizePersianText(
        `${b.title.fa} ${b.title.en} ${b.subtitle.fa} ${b.subtitle.en} ${b.shortIntro.fa} ${b.shortIntro.en} ${b.genreLabel.fa} ${b.genreLabel.en} ${author?.fa ?? ''} ${author?.en ?? ''}`,
      );
      return hay.includes(q);
    });

    const episodes = SEED_EPISODES.filter((ep) => {
      const series = SEED_SERIES.find((s) => s.id === ep.seriesId);
      const hay = normalizePersianText(
        `${ep.title.fa} ${ep.title.en} ${ep.description.fa} ${ep.description.en} ${series?.title.fa ?? ''} ${series?.title.en ?? ''}`,
      );
      return hay.includes(q);
    });

    const people = SEED_PEOPLE.filter((p) => {
      const hay = normalizePersianText(
        `${p.name.fa} ${p.name.en} ${p.bio.fa} ${p.bio.en}`,
      );
      return hay.includes(q);
    });

    const transcripts = SEED_TRANSCRIPTS.filter((seg) => {
      const hay = normalizePersianText(`${seg.text.fa} ${seg.text.en}`);
      return hay.includes(q);
    })
      .map((segment) => {
        const episode = SEED_EPISODES.find((e) => e.id === segment.episodeId);
        const series = episode ? SEED_SERIES.find((s) => s.id === episode.seriesId) : undefined;
        const speaker = SEED_PEOPLE.find((p) => p.id === segment.speakerId);
        if (!episode || !series) return null;
        return { segment, episode, series, speaker };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return { books, episodes, people, transcripts };
  }

  async getGenres() {
    const map = new Map<string, { key: string; label: { fa: string; en: string }; count: number }>();
    for (const book of SEED_BOOKS) {
      const existing = map.get(book.genre);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(book.genre, { key: book.genre, label: book.genreLabel, count: 1 });
      }
    }
    return Array.from(map.values());
  }
}

export class LocalLibraryRepository implements LibraryRepository {
  private readShelves(userId: string): Shelf[] {
    const stored = safeReadJson<Shelf[]>(STORAGE_KEYS.shelves, SEED_SHELVES);
    return stored.filter((s) => s.userId === userId);
  }

  async getShelves(userId: string): Promise<Shelf[]> {
    return this.readShelves(userId);
  }

  async createShelf(userId: string, name: string, description = ''): Promise<Shelf> {
    const now = new Date().toISOString();
    const trimmed = name.trim();
    const shelf: Shelf = {
      id: `shf-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only',
      userId,
      name: { fa: trimmed, en: trimmed },
      description: {
        fa: description.trim() || 'فهرست شخصی ساخته‌شده توسط شما',
        en: description.trim() || 'Personal reading list created by you',
      },
      bookIds: [],
      isSystem: false,
    };
    const all = safeReadJson<Shelf[]>(STORAGE_KEYS.shelves, SEED_SHELVES);
    safeWriteJson(STORAGE_KEYS.shelves, [...all, shelf]);
    return shelf;
  }

  async toggleBookInShelf(shelfId: string, bookId: string): Promise<Shelf[]> {
    const all = safeReadJson<Shelf[]>(STORAGE_KEYS.shelves, SEED_SHELVES);
    const updated = all.map((s) => {
      if (s.id !== shelfId) return s;
      const exists = s.bookIds.includes(bookId);
      return {
        ...s,
        updatedAt: new Date().toISOString(),
        bookIds: exists ? s.bookIds.filter((id) => id !== bookId) : [bookId, ...s.bookIds],
      };
    });
    safeWriteJson(STORAGE_KEYS.shelves, updated);
    return updated;
  }

  async getFavoriteBookIds(_userId: string): Promise<string[]> {
    return safeReadJson<string[]>(STORAGE_KEYS.favorites, ['book-001', 'book-006']);
  }

  async toggleFavoriteBook(_userId: string, bookId: string): Promise<string[]> {
    const current = safeReadJson<string[]>(STORAGE_KEYS.favorites, ['book-001', 'book-006']);
    const next = current.includes(bookId)
      ? current.filter((id) => id !== bookId)
      : [...current, bookId];
    safeWriteJson(STORAGE_KEYS.favorites, next);
    return next;
  }

  async getBookmarks(userId: string) {
    const all = safeReadJson(STORAGE_KEYS.bookmarks, SEED_BOOKMARKS);
    return all.filter((b) => b.userId === userId);
  }

  async addBookmark(input: {
    userId: string;
    contentId: string;
    contentType: 'book' | 'episode';
    positionSecOrPage: number;
    label: { fa: string; en: string };
  }) {
    const now = new Date().toISOString();
    const bm = {
      id: `bmk-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only' as const,
      ...input,
    };
    const all = safeReadJson(STORAGE_KEYS.bookmarks, SEED_BOOKMARKS);
    safeWriteJson(STORAGE_KEYS.bookmarks, [bm, ...all]);
    return bm;
  }

  async getNotes(userId: string) {
    const all = safeReadJson(STORAGE_KEYS.notes, SEED_NOTES);
    return all.filter((n) => n.userId === userId);
  }

  async addNote(input: {
    userId: string;
    contentId: string;
    contentType: 'book' | 'episode';
    positionSecOrPage: number;
    excerpt: string;
    body: string;
  }) {
    const now = new Date().toISOString();
    const note = {
      id: `not-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only' as const,
      ...input,
    };
    const all = safeReadJson(STORAGE_KEYS.notes, SEED_NOTES);
    safeWriteJson(STORAGE_KEYS.notes, [note, ...all]);
    return note;
  }

  async getNotifications(userId: string) {
    return SEED_NOTIFICATIONS.filter((n) => n.userId === userId);
  }

  async getSearchHistory(): Promise<string[]> {
    return safeReadJson<string[]>(STORAGE_KEYS.searchHistory, []);
  }

  async addSearchHistory(query: string): Promise<string[]> {
    const clean = query.trim();
    if (!clean) return this.getSearchHistory();
    const current = await this.getSearchHistory();
    const norm = normalizePersianText(clean);
    const next = [clean, ...current.filter((item) => normalizePersianText(item) !== norm)].slice(0, 8);
    safeWriteJson(STORAGE_KEYS.searchHistory, next);
    return next;
  }

  async removeSearchHistoryItem(query: string): Promise<string[]> {
    const current = await this.getSearchHistory();
    const next = current.filter((item) => item !== query);
    safeWriteJson(STORAGE_KEYS.searchHistory, next);
    return next;
  }

  async clearSearchHistory(): Promise<void> {
    safeWriteJson(STORAGE_KEYS.searchHistory, []);
  }

  async submitReport(input: {
    contentId: string;
    contentType: Report['contentType'];
    reporterUserId: string;
    reason: { fa: string; en: string };
    note?: string;
  }): Promise<Report> {
    const now = new Date().toISOString();
    const report: Report = {
      id: `rep-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only',
      contentId: input.contentId,
      contentType: input.contentType,
      reporterUserId: input.reporterUserId,
      reason: input.reason,
      note: input.note?.trim() || undefined,
      status: 'open',
    };
    const existing = safeReadJson<Report[]>(STORAGE_KEYS.reports, SEED_REPORTS);
    safeWriteJson(STORAGE_KEYS.reports, [report, ...existing]);
    return report;
  }

  async getReports(): Promise<Report[]> {
    return safeReadJson<Report[]>(STORAGE_KEYS.reports, SEED_REPORTS);
  }
}

export class LocalProgressRepository implements ProgressRepository {
  async getAllProgress(userId: string): Promise<Progress[]> {
    const stored = safeReadJson<Progress[]>(STORAGE_KEYS.progress, SEED_PROGRESS);
    return stored
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime());
  }

  async getProgress(userId: string, contentId: string): Promise<Progress | null> {
    const list = await this.getAllProgress(userId);
    return list.find((p) => p.contentId === contentId) ?? null;
  }

  async saveProgress(progress: Progress): Promise<void> {
    const stored = safeReadJson<Progress[]>(STORAGE_KEYS.progress, SEED_PROGRESS);
    const idx = stored.findIndex(
      (p) => p.userId === progress.userId && p.contentId === progress.contentId,
    );
    if (idx >= 0) {
      stored[idx] = progress;
    } else {
      stored.unshift(progress);
    }
    safeWriteJson(STORAGE_KEYS.progress, stored);
  }
}

export class LocalAuthGateway implements AuthGateway {
  async getCurrentUser(): Promise<User> {
    return SEED_USERS[0];
  }

  async signInAsGuest(): Promise<User> {
    return SEED_USERS[0];
  }

  async signOut(): Promise<void> {
    // Local guest session
  }
}

export class LocalSubscriptionGateway implements SubscriptionGateway {
  async getPlans(): Promise<Plan[]> {
    return [...SEED_PLANS];
  }

  async getEntitlement(_userId: string): Promise<Entitlement> {
    return safeReadJson<Entitlement>(STORAGE_KEYS.entitlement, SEED_DEFAULT_ENTITLEMENT);
  }

  async activateDemoPlan(userId: string, planCode: Plan['code']): Promise<Entitlement> {
    const plan = SEED_PLANS.find((p) => p.code === planCode) ?? SEED_PLANS[0];
    const now = new Date();
    const expires = new Date(now.getTime() + plan.durationDays * 86400 * 1000);
    const next: Entitlement = {
      id: `ent-demo-${planCode}`,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local_only',
      userId,
      planCode,
      status: 'active',
      startsAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      isDemo: true,
    };
    safeWriteJson(STORAGE_KEYS.entitlement, next);
    return next;
  }

  async cancelDemoPlan(userId: string): Promise<Entitlement> {
    const now = new Date().toISOString();
    const next: Entitlement = {
      id: 'ent-guest-001',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local_only',
      userId,
      planCode: 'free',
      status: 'none',
      isDemo: true,
    };
    safeWriteJson(STORAGE_KEYS.entitlement, next);
    return next;
  }
}

export class LocalMediaStorage implements MediaStorage {
  async getDownloadedIds(): Promise<string[]> {
    return [];
  }

  async getUsedBytes(): Promise<number> {
    return 0;
  }

  async removeDownload(_contentId: string): Promise<void> {
    // Offline downloads arrive in Phase 5
  }
}

export class LocalAdminRepository implements AdminRepository {
  async getUsers() {
    return [...SEED_USERS];
  }

  async getReports() {
    return safeReadJson<Report[]>(STORAGE_KEYS.reports, SEED_REPORTS);
  }
}

export class NoOpAnalyticsSink implements AnalyticsSink {
  track(_eventName: string, _properties?: Record<string, string | number | boolean>): void {
    // Local-only; sends no external telemetry
  }
}

export class LocalPreferencesStore implements PreferencesStore {
  getPreferences(): AppPreferences {
    const saved = safeReadJson<Partial<AppPreferences>>(STORAGE_KEYS.preferences, {});
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      fontScale: Math.min(2, Math.max(1, Number(saved.fontScale ?? 1))),
    };
  }

  savePreferences(prefs: AppPreferences): void {
    safeWriteJson(STORAGE_KEYS.preferences, prefs);
  }

  resetAll(): void {
    if (typeof window === 'undefined') return;
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
  }
}
