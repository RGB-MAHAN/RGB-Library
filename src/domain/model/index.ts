export const APP_PACKAGE_ID = 'com.rgb-library.app';
export const APP_DISPLAY_NAME = 'RGB Library';

export type SyncStatus = 'local_only' | 'synced' | 'pending_upload' | 'conflict';

export type LanguageCode = 'fa' | 'en';

export type ThemeMode = 'dark' | 'light' | 'system';

export type AccessTier =
  | 'free_intro'
  | 'sample'
  | 'free_chapter'
  | 'premium_chapter'
  | 'subscription_full';

export type SpeakerRole = 'host' | 'guest' | 'narrator' | 'author' | 'translator';

export type CoverMotif =
  | 'waves'
  | 'astrolabe'
  | 'arches'
  | 'folios'
  | 'meridian'
  | 'horizon'
  | 'pleats'
  | 'constellation';

export type CoverPaletteKey =
  | 'indigo_amber'
  | 'midnight_teal'
  | 'cedar_gold'
  | 'plum_coral'
  | 'slate_jade'
  | 'cobalt_sand'
  | 'espresso_ochre'
  | 'forest_pearl';

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface LocalizedText {
  fa: string;
  en: string;
}

export interface Person extends BaseEntity {
  name: LocalizedText;
  bio: LocalizedText;
  roles: SpeakerRole[];
  avatarPalette: CoverPaletteKey;
  initials: LocalizedText;
  featuredBookIds: string[];
  featuredSeriesIds: string[];
  accentColor: string;
}

export interface Publisher extends BaseEntity {
  name: LocalizedText;
  city: LocalizedText;
  foundedYear: number;
  website?: string;
}

export interface Book extends BaseEntity {
  title: LocalizedText;
  subtitle: LocalizedText;
  shortIntro: LocalizedText;
  description: LocalizedText;
  authorId: string;
  translatorId?: string;
  narratorId?: string;
  publisherId: string;
  originalLanguage: LanguageCode;
  availableLanguages: LanguageCode[];
  genre: string;
  genreLabel: LocalizedText;
  coverMotif: CoverMotif;
  coverPalette: CoverPaletteKey;
  pageCount: number;
  audioDurationSec: number;
  chapterCount: number;
  publishYear: number;
  accessTier: AccessTier;
  audioSeriesId?: string;
  rating: number;
  reviewCount: number;
  isEditorPick?: boolean;
  isPopular?: boolean;
  popularityRank?: number;
  tags: string[];
}

export interface AudioSeries extends BaseEntity {
  bookId: string;
  title: LocalizedText;
  description: LocalizedText;
  hostId: string;
  guestIds: string[];
  narratorId: string;
  coverMotif: CoverMotif;
  coverPalette: CoverPaletteKey;
  episodeCount: number;
  totalDurationSec: number;
  accessTier: AccessTier;
  followerCount: number;
  latestEpisodeAt: string;
}

export interface Chapter extends BaseEntity {
  parentId: string;
  parentType: 'book' | 'episode';
  index: number;
  title: LocalizedText;
  startSec: number;
  endSec: number;
  accessTier: AccessTier;
}

export interface TranscriptSegment extends BaseEntity {
  episodeId: string;
  speakerId: string;
  startSec: number;
  endSec: number;
  text: LocalizedText;
}

export interface Episode extends BaseEntity {
  seriesId: string;
  number: number;
  title: LocalizedText;
  description: LocalizedText;
  durationSec: number;
  accessTier: AccessTier;
  speakerIds: string[];
  chapterCount: number;
  publishedAt: string;
  hasTranscript: boolean;
}

export interface Bookmark extends BaseEntity {
  userId: string;
  contentId: string;
  contentType: 'book' | 'episode';
  positionSecOrPage: number;
  label: LocalizedText;
}

export interface Note extends BaseEntity {
  userId: string;
  contentId: string;
  contentType: 'book' | 'episode';
  positionSecOrPage: number;
  excerpt: string;
  body: string;
}

export interface Progress extends BaseEntity {
  userId: string;
  contentId: string;
  contentType: 'book' | 'episode';
  positionSecOrPage: number;
  totalSecOrPages: number;
  percentComplete: number;
  lastAccessedAt: string;
}

export interface Shelf extends BaseEntity {
  userId: string;
  name: LocalizedText;
  description: LocalizedText;
  bookIds: string[];
  isSystem: boolean;
}

export interface Collection extends BaseEntity {
  title: LocalizedText;
  subtitle: LocalizedText;
  curatorName: LocalizedText;
  bookIds: string[];
  coverPalette: CoverPaletteKey;
  coverMotif: CoverMotif;
}

export interface Review extends BaseEntity {
  bookId: string;
  userId: string;
  userName: LocalizedText;
  rating: number;
  body: LocalizedText;
  helpfulCount: number;
}

export interface Plan extends BaseEntity {
  code: 'monthly' | 'quarterly' | 'annual';
  name: LocalizedText;
  description: LocalizedText;
  durationDays: number;
  priceDisplay: LocalizedText;
  discountLabel?: LocalizedText;
  features: LocalizedText[];
}

export interface Entitlement extends BaseEntity {
  userId: string;
  planCode: Plan['code'] | 'free';
  status: 'active' | 'expired' | 'cancelled' | 'none';
  startsAt?: string;
  expiresAt?: string;
  isDemo: true;
}

export interface Report extends BaseEntity {
  contentId: string;
  contentType: 'book' | 'episode' | 'review';
  reporterUserId: string;
  reason: LocalizedText;
  note?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
}

export interface User extends BaseEntity {
  displayName: LocalizedText;
  email: string;
  role: 'reader' | 'curator' | 'admin_demo';
  preferredLanguage: LanguageCode;
  avatarPalette: CoverPaletteKey;
  streakDays: number;
  dailyGoalMinutes: number;
  minutesListenedTotal: number;
  booksFinishedCount: number;
  accountStatus: 'active' | 'suspended';
  entitlementStatus: Entitlement['status'];
  planCode: Entitlement['planCode'];
}

export interface AppNotification extends BaseEntity {
  userId: string;
  title: LocalizedText;
  body: LocalizedText;
  category: 'release' | 'goal' | 'system';
  isRead: boolean;
  scheduledFor?: string;
}

export interface AppPreferences {
  language: LanguageCode;
  theme: ThemeMode;
  reducedMotion: boolean;
  fontScale: number;
  simulatedOffline: boolean;
  simulatedError: boolean;
}

export interface ActivityEvent {
  id: string;
  type: 'reading' | 'listening' | 'favorite' | 'review' | 'shelf';
  contentId: string;
  contentType: 'book' | 'episode';
  title: LocalizedText;
  meta: LocalizedText;
  timestamp: string;
}

export interface SearchResults {
  books: Book[];
  episodes: Episode[];
  people: Person[];
  transcripts: Array<{
    segment: TranscriptSegment;
    episode: Episode;
    series: AudioSeries;
    speaker?: Person;
  }>;
}
