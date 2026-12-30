import type {
  AccessTier,
  AppNotification,
  AppPreferences,
  AudioSeries,
  Book,
  Bookmark,
  Chapter,
  Collection,
  Entitlement,
  Episode,
  Note,
  Person,
  Plan,
  Progress,
  Publisher,
  Report,
  Review,
  SearchResults,
  Shelf,
  TranscriptSegment,
  User,
} from '../model/index.ts';

export type SortOption =
  | 'popular'
  | 'rating'
  | 'newest'
  | 'duration_asc'
  | 'duration_desc'
  | 'title';

export type DurationBucket = 'all' | 'short' | 'medium' | 'long';

export interface ContentFilter {
  genre?: string;
  accessTier?: AccessTier | 'all';
  language?: 'fa' | 'en' | 'all';
  duration?: DurationBucket;
  minRating?: number;
  sortBy?: SortOption;
  query?: string;
}

export interface ContentRepository {
  getBooks(filter?: ContentFilter): Promise<Book[]>;
  getBookById(id: string): Promise<Book | null>;
  getSimilarBooks(bookId: string, limit?: number): Promise<Book[]>;
  getPeople(): Promise<Person[]>;
  getPersonById(id: string): Promise<Person | null>;
  getPublishers(): Promise<Publisher[]>;
  getPublisherById(id: string): Promise<Publisher | null>;
  getAudioSeries(): Promise<AudioSeries[]>;
  getAudioSeriesById(id: string): Promise<AudioSeries | null>;
  getEpisodesBySeriesId(seriesId: string): Promise<Episode[]>;
  getAllEpisodes(): Promise<Episode[]>;
  getTranscriptByEpisodeId(episodeId: string): Promise<TranscriptSegment[]>;
  getAllTranscripts(): Promise<TranscriptSegment[]>;
  getChaptersByParent(parentId: string): Promise<Chapter[]>;
  getCollections(): Promise<Collection[]>;
  getReviewsByBookId(bookId: string): Promise<Review[]>;
  addReview(input: {
    bookId: string;
    userId: string;
    userName: { fa: string; en: string };
    rating: number;
    body: string;
    lang: 'fa' | 'en';
  }): Promise<Review>;
  toggleHelpfulReview(reviewId: string): Promise<string[]>;
  getHelpfulReviewIds(): Promise<string[]>;
  searchAll(query: string): Promise<SearchResults>;
  getGenres(): Promise<Array<{ key: string; label: { fa: string; en: string }; count: number }>>;
}

export interface LibraryRepository {
  getShelves(userId: string): Promise<Shelf[]>;
  createShelf(userId: string, name: string, description?: string): Promise<Shelf>;
  toggleBookInShelf(shelfId: string, bookId: string): Promise<Shelf[]>;
  getFavoriteBookIds(userId: string): Promise<string[]>;
  toggleFavoriteBook(userId: string, bookId: string): Promise<string[]>;
  getBookmarks(userId: string): Promise<Bookmark[]>;
  addBookmark(input: {
    userId: string;
    contentId: string;
    contentType: 'book' | 'episode';
    positionSecOrPage: number;
    label: { fa: string; en: string };
  }): Promise<Bookmark>;
  getNotes(userId: string): Promise<Note[]>;
  addNote(input: {
    userId: string;
    contentId: string;
    contentType: 'book' | 'episode';
    positionSecOrPage: number;
    excerpt: string;
    body: string;
  }): Promise<Note>;
  getNotifications(userId: string): Promise<AppNotification[]>;
  getSearchHistory(): Promise<string[]>;
  addSearchHistory(query: string): Promise<string[]>;
  removeSearchHistoryItem(query: string): Promise<string[]>;
  clearSearchHistory(): Promise<void>;
  submitReport(input: {
    contentId: string;
    contentType: Report['contentType'];
    reporterUserId: string;
    reason: { fa: string; en: string };
    note?: string;
  }): Promise<Report>;
  getReports(): Promise<Report[]>;
}

export interface ProgressRepository {
  getAllProgress(userId: string): Promise<Progress[]>;
  getProgress(userId: string, contentId: string): Promise<Progress | null>;
  saveProgress(progress: Progress): Promise<void>;
}

export interface AuthGateway {
  getCurrentUser(): Promise<User>;
  signInAsGuest(): Promise<User>;
  signOut(): Promise<void>;
}

export interface SubscriptionGateway {
  getPlans(): Promise<Plan[]>;
  getEntitlement(userId: string): Promise<Entitlement>;
  activateDemoPlan(userId: string, planCode: Plan['code']): Promise<Entitlement>;
  cancelDemoPlan(userId: string): Promise<Entitlement>;
}

export interface MediaStorage {
  getDownloadedIds(): Promise<string[]>;
  getUsedBytes(): Promise<number>;
  removeDownload(contentId: string): Promise<void>;
}

export interface AdminRepository {
  getUsers(): Promise<User[]>;
  getReports(): Promise<Report[]>;
}

export interface AnalyticsSink {
  track(eventName: string, properties?: Record<string, string | number | boolean>): void;
}

export interface PreferencesStore {
  getPreferences(): AppPreferences;
  savePreferences(prefs: AppPreferences): void;
  resetAll(): void;
}
