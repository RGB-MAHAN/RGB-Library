import type { User as SupabaseUser } from '@supabase/supabase-js';
import { CheckCircle2, LogIn, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appContainer } from './di/AppContainer.ts';
import { studioAudioEngine } from './audio/AudioEngine.ts';
import { MiniPlayer } from './audio/MiniPlayer.tsx';
import { FullPlayerSheet, type SleepTimerMode } from './audio/FullPlayerSheet.tsx';
import {
  extractAndClearOAuthErrorFromUrl,
  extractAuthUserDisplayName,
  extractAuthUserPhotoUrl,
  fetchUserProfile,
  getInitialSession,
  profileToDomainUser,
  signOutSupabase,
  subscribeToAuthState,
  suggestUsernameFromEmailOrName,
  syncUserPreferencesToCloud,
  type UserProfileRecord,
} from './data/supabase/supabaseAuthService.ts';
import type {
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
  Progress,
  Publisher,
  Review,
  Shelf,
  TranscriptSegment,
  User,
} from './domain/model/index.ts';
import { NavigationShell, type AppRoute } from './navigation/NavigationShell.tsx';
import { ErrorState, LoadingState, OfflineNotice } from './core/design/DesignPrimitives.tsx';
import { STRINGS } from './core/i18n/translations.ts';
import { HomeView } from './feature/home/HomeView.tsx';
import { DiscoverView } from './feature/discover/DiscoverView.tsx';
import { PodcastsView } from './feature/podcasts/PodcastsView.tsx';
import { LibraryView } from './feature/library/LibraryView.tsx';
import { ProfileView } from './feature/profile/ProfileView.tsx';
import { BookDetailSheet } from './feature/details/BookDetailSheet.tsx';
import { SeriesDetailSheet } from './feature/details/SeriesDetailSheet.tsx';
import { PersonDetailSheet } from './feature/details/PersonDetailSheet.tsx';
import { SearchOverlay } from './feature/search/SearchOverlay.tsx';
import {
  AuthScreen,
  type AuthScreenMode,
  type PendingGoogleProfile,
} from './feature/auth/AuthScreen.tsx';

function getSystemTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [prefs, setPrefs] = useState<AppPreferences>(() =>
    appContainer.preferencesStore.getPreferences(),
  );
  const [route, setRoute] = useState<AppRoute>('home');
  const [discoverGenre, setDiscoverGenre] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [retryToken, setRetryToken] = useState(0);

  // Supabase Auth Readiness Gate state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [profileRecord, setProfileRecord] = useState<UserProfileRecord | null>(null);
  const [pendingGoogleProfile, setPendingGoogleProfile] = useState<PendingGoogleProfile | null>(
    null,
  );
  const [authScreenOpen, setAuthScreenOpen] = useState(true);
  const [authScreenMode, setAuthScreenMode] = useState<AuthScreenMode>('login');
  const [guestBypassed, setGuestBypassed] = useState(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);
  const [authInitialError, setAuthInitialError] = useState<string | null>(null);
  const guestBaseUserRef = useRef<User | null>(null);

  // Domain state loaded strictly via Repository interfaces inside AppContainer
  const [user, setUser] = useState<User | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<Array<{ key: string; label: { fa: string; en: string }; count: number }>>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [publishers, setPublishers] = useState<Publisher[]>([]);
  const [series, setSeries] = useState<AudioSeries[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [favoriteBookIds, setFavoriteBookIds] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [progressList, setProgressList] = useState<Progress[]>([]);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [transcriptBySeries, setTranscriptBySeries] = useState<Record<string, TranscriptSegment[]>>({});
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [helpfulReviewIds, setHelpfulReviewIds] = useState<string[]>([]);

  // Overlays & Detail sheets
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [selectedBookChapters, setSelectedBookChapters] = useState<Chapter[]>([]);
  const [selectedBookReviews, setSelectedBookReviews] = useState<Review[]>([]);
  const [selectedBookSimilar, setSelectedBookSimilar] = useState<Book[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<AudioSeries | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);

  // Single-source-of-truth Audio Player state (persists across all navigation tabs)
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(0.75);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [sleepTimer, setSleepTimer] = useState<SleepTimerMode>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [smartRewindNotice, setSmartRewindNotice] = useState(false);
  const lastPausedAtRef = useRef<number | null>(null);
  const lastSavedTickRef = useRef<number>(0);

  const resolvedTheme: 'dark' | 'light' =
    prefs.theme === 'system' ? getSystemTheme() : prefs.theme;

  useEffect(() => {
    const html = document.documentElement;
    html.lang = prefs.language;
    html.dir = prefs.language === 'fa' ? 'rtl' : 'ltr';
    html.classList.toggle('dark', resolvedTheme === 'dark');
    html.classList.toggle('reduced-motion', prefs.reducedMotion);
    html.style.setProperty('--app-font-scale', String(prefs.fontScale));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0A0B12' : '#F6F7FA');
    }
    document.title =
      prefs.language === 'fa'
        ? 'RGB Library — کتابخانهٔ شبانه و استودیوی گفت‌وگو'
        : 'RGB Library — Nocturnal Library & Dialogue Studio';
  }, [prefs.language, prefs.fontScale, prefs.reducedMotion, resolvedTheme]);

  useEffect(() => {
    if (prefs.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      document.documentElement.classList.toggle('dark', mq.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [prefs.theme]);

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoading(true);
      const currentUser = await appContainer.authGateway.getCurrentUser();
      const [
        allBooks,
        allGenres,
        allPeople,
        allPublishers,
        allSeries,
        allEpisodes,
        allCollections,
        allTranscripts,
        userShelves,
        userFavorites,
        userBookmarks,
        userNotes,
        userProgress,
        userEntitlement,
        history,
        helpfulIds,
      ] = await Promise.all([
        appContainer.contentRepository.getBooks(),
        appContainer.contentRepository.getGenres(),
        appContainer.contentRepository.getPeople(),
        appContainer.contentRepository.getPublishers(),
        appContainer.contentRepository.getAudioSeries(),
        appContainer.contentRepository.getAllEpisodes(),
        appContainer.contentRepository.getCollections(),
        appContainer.contentRepository.getAllTranscripts(),
        appContainer.libraryRepository.getShelves(currentUser.id),
        appContainer.libraryRepository.getFavoriteBookIds(currentUser.id),
        appContainer.libraryRepository.getBookmarks(currentUser.id),
        appContainer.libraryRepository.getNotes(currentUser.id),
        appContainer.progressRepository.getAllProgress(currentUser.id),
        appContainer.subscriptionGateway.getEntitlement(currentUser.id),
        appContainer.libraryRepository.getSearchHistory(),
        appContainer.contentRepository.getHelpfulReviewIds(),
      ]);

      if (!active) return;

      const groupedTranscripts: Record<string, TranscriptSegment[]> = {};
      for (const seg of allTranscripts) {
        const ep = allEpisodes.find((e) => e.id === seg.episodeId);
        if (!ep) continue;
        if (!groupedTranscripts[ep.seriesId]) groupedTranscripts[ep.seriesId] = [];
        groupedTranscripts[ep.seriesId].push(seg);
      }

      guestBaseUserRef.current = currentUser;
      setUser((prev) => (prev && prev.syncStatus === 'synced' ? prev : currentUser));
      setBooks(allBooks);
      setGenres(allGenres);
      setPeople(allPeople);
      setPublishers(allPublishers);
      setSeries(allSeries);
      setEpisodes(allEpisodes);
      setCollections(allCollections);
      setTranscriptBySeries(groupedTranscripts);
      setShelves(userShelves);
      setFavoriteBookIds(userFavorites);
      setBookmarks(userBookmarks);
      setNotes(userNotes);
      setProgressList(userProgress);
      setEntitlement(userEntitlement);
      setSearchHistory(history);
      setHelpfulReviewIds(helpfulIds);

      // Hydrate last listened episode paused cleanly for instant resume
      const lastEpProgress = userProgress.find((p) => p.contentType === 'episode');
      if (lastEpProgress) {
        setActiveEpisodeId(lastEpProgress.contentId);
        setCurrentTimeSec(lastEpProgress.positionSecOrPage);
        setQueueIds([lastEpProgress.contentId]);
      }

      setIsLoading(false);
    }
    load();
    return () => {
      active = false;
      studioAudioEngine.pause();
    };
  }, [retryToken]);

  // Step 1: Track Supabase Auth session WITHOUT running DB calls inside onAuthStateChange lock
  useEffect(() => {
    let active = true;
    const urlError = extractAndClearOAuthErrorFromUrl();
    if (urlError) {
      setAuthInitialError(urlError);
      setAuthScreenOpen(true);
    }

    void getInitialSession().then((session) => {
      if (!active) return;
      if (session?.user) {
        setAuthUser(session.user);
        if (window.location.hash.includes('access_token=')) {
          window.history.replaceState(
            {},
            document.title,
            window.location.pathname + window.location.search,
          );
        }
      } else {
        setAuthUser(null);
        setAuthReady(true);
      }
    });

    const unsubscribe = subscribeToAuthState((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setAuthUser(session.user);
        setAuthInitialError(null);
        if (window.location.hash.includes('access_token=')) {
          window.history.replaceState(
            {},
            document.title,
            window.location.pathname + window.location.search,
          );
        }
      } else {
        setAuthUser(null);
        setProfileRecord(null);
        setPendingGoogleProfile(null);
        if (guestBaseUserRef.current) {
          setUser(guestBaseUserRef.current);
        }
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Step 2: Safely fetch public.profiles outside the auth state lock whenever authUser changes
  const authUserId = authUser?.id ?? null;
  useEffect(() => {
    if (!authUserId || !authUser) return;
    let active = true;
    async function loadProfile() {
      try {
        const profile = await fetchUserProfile(authUserId!);
        if (!active) return;
        if (profile) {
          setProfileRecord(profile);
          setPendingGoogleProfile(null);
          setAuthScreenOpen(false);
          if (guestBaseUserRef.current) {
            setUser(profileToDomainUser(profile, guestBaseUserRef.current));
          }
        } else {
          const fullName = extractAuthUserDisplayName(authUser!);
          setProfileRecord(null);
          setPendingGoogleProfile({
            authUser: authUser!,
            email: authUser!.email ?? '',
            displayName: fullName,
            photoUrl: extractAuthUserPhotoUrl(authUser!),
            suggestedUsername: suggestUsernameFromEmailOrName(authUser!.email ?? '', fullName),
          });
          setAuthScreenMode('complete_google');
          setAuthScreenOpen(true);
        }
      } catch (err) {
        console.error('Supabase profile check failed:', err);
        if (active) {
          setAuthInitialError(
            err instanceof Error ? err.message : 'Unable to load user profile.',
          );
          setAuthScreenOpen(true);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, [authUserId]);

  // Re-merge synced profile once guest base domain object finishes loading
  useEffect(() => {
    if (profileRecord && guestBaseUserRef.current) {
      setUser(profileToDomainUser(profileRecord, guestBaseUserRef.current));
    }
  }, [profileRecord, isLoading]);

  const peopleById = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, p])),
    [people],
  );
  const publishersById = useMemo(
    () => Object.fromEntries(publishers.map((p) => [p.id, p])),
    [publishers],
  );
  const seriesById = useMemo(
    () => Object.fromEntries(series.map((s) => [s.id, s])),
    [series],
  );
  const episodesById = useMemo(
    () => Object.fromEntries(episodes.map((e) => [e.id, e])),
    [episodes],
  );

  const activeEpisode = activeEpisodeId ? episodesById[activeEpisodeId] ?? null : null;
  const activeSeries = activeEpisode ? seriesById[activeEpisode.seriesId] ?? null : null;
  const activeSegments = activeSeries ? transcriptBySeries[activeSeries.id] ?? [] : [];
  const queueEpisodes = useMemo(
    () => queueIds.map((id) => episodesById[id]).filter((e): e is Episode => Boolean(e)),
    [queueIds, episodesById],
  );

  const persistEpisodeProgress = useCallback(
    async (ep: Episode, sec: number) => {
      if (!user) return;
      const now = new Date().toISOString();
      const clamped = Math.max(0, Math.min(ep.durationSec, Math.round(sec)));
      const entry: Progress = {
        id: `prg-${ep.id}`,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'local_only',
        userId: user.id,
        contentId: ep.id,
        contentType: 'episode',
        positionSecOrPage: clamped,
        totalSecOrPages: ep.durationSec,
        percentComplete: Math.round((clamped / Math.max(1, ep.durationSec)) * 100),
        lastAccessedAt: now,
      };
      await appContainer.progressRepository.saveProgress(entry);
      setProgressList((prev) => {
        const rest = prev.filter((p) => !(p.contentType === 'episode' && p.contentId === ep.id));
        return [entry, ...rest];
      });
    },
    [user],
  );

  // Playback tick loop + speaker timbre reactive switch + periodic resume save + sleep timer fade-out
  useEffect(() => {
    if (!isPlaying || !activeEpisode) {
      studioAudioEngine.pause();
      return;
    }

    const activeSeg = activeSegments.find(
      (s) => currentTimeSec >= s.startSec && currentTimeSec < s.endSec,
    );
    const speakerId =
      activeSeg?.speakerId ?? activeSeries?.hostId ?? activeEpisode.speakerIds[0] ?? 'per-001';
    studioAudioEngine.setVolume(volume);
    studioAudioEngine.play(speakerId, speed);

    const timer = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + 0.5 * speed;

        // End of chapter stop
        if (sleepTimer === 'end_chapter') {
          const chapterLen = Math.ceil(activeEpisode.durationSec / Math.max(1, activeEpisode.chapterCount));
          const curCh = Math.floor(prev / chapterLen);
          const nextCh = Math.floor(next / chapterLen);
          if (nextCh > curCh) {
            setIsPlaying(false);
            setSleepTimer('off');
            setSleepRemainingSec(null);
            studioAudioEngine.setFadeMultiplier(1);
            persistEpisodeProgress(activeEpisode, next);
            return Math.min(activeEpisode.durationSec, nextCh * chapterLen);
          }
        }

        // End of episode -> advance to next permitted queued item
        if (next >= activeEpisode.durationSec) {
          persistEpisodeProgress(activeEpisode, activeEpisode.durationSec);
          const curIdx = queueIds.indexOf(activeEpisode.id);
          const nextId = queueIds.slice(curIdx + 1).find((id) => {
            const candidate = episodesById[id];
            if (!candidate) return false;
            return appContainer.accessPolicy.evaluate({ tier: candidate.accessTier, entitlement }).allowed;
          });
          if (nextId) {
            setActiveEpisodeId(nextId);
            return 0;
          }
          setIsPlaying(false);
          return activeEpisode.durationSec;
        }

        // Update speaker synthesis timbre dynamically
        const nextSeg = activeSegments.find((s) => next >= s.startSec && next < s.endSec);
        if (nextSeg) {
          studioAudioEngine.updateSpeaker(nextSeg.speakerId, speed);
        }

        // Periodic persistence every ~4 seconds
        if (Math.floor(next) - lastSavedTickRef.current >= 4) {
          lastSavedTickRef.current = Math.floor(next);
          persistEpisodeProgress(activeEpisode, next);
        }

        return next;
      });

      // Sleep timer countdown with 5-second fade-out
      if (typeof sleepTimer === 'number') {
        setSleepRemainingSec((prev) => {
          if (prev === null) return sleepTimer * 60;
          const next = prev - 0.5;
          if (next <= 5 && next > 0) {
            studioAudioEngine.setFadeMultiplier(next / 5);
          }
          if (next <= 0) {
            setIsPlaying(false);
            setSleepTimer('off');
            studioAudioEngine.setFadeMultiplier(1);
            return null;
          }
          return next;
        });
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    activeEpisode,
    activeSegments,
    activeSeries,
    speed,
    volume,
    sleepTimer,
    queueIds,
    episodesById,
    entitlement,
    persistEpisodeProgress,
  ]);

  // Browser MediaSession API hook (for hardware keyboard/lock-screen controls where supported)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeEpisode) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeEpisode.title[prefs.language],
        artist: activeSeries?.title[prefs.language] ?? 'RGB Library',
        album: 'RGB Library',
      });
      navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
      navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
      navigator.mediaSession.setActionHandler('seekbackward', () =>
        setCurrentTimeSec((p) => Math.max(0, p - 15)),
      );
      navigator.mediaSession.setActionHandler('seekforward', () =>
        setCurrentTimeSec((p) => Math.min(activeEpisode.durationSec, p + 15)),
      );
    } catch {
      // Gracefully ignore browsers with partial MediaSession support
    }
  }, [activeEpisode, activeSeries, prefs.language]);

  const handlePlayEpisode = useCallback(
    (ep: Episode, startSec?: number) => {
      // Strict AccessPolicy check: locked episodes never play from any path
      const decision = appContainer.accessPolicy.evaluate({ tier: ep.accessTier, entitlement });
      if (!decision.allowed) return;

      const saved = progressList.find((p) => p.contentType === 'episode' && p.contentId === ep.id);
      const targetSec =
        typeof startSec === 'number'
          ? startSec
          : saved && saved.positionSecOrPage < ep.durationSec - 5
            ? saved.positionSecOrPage
            : 0;

      setQueueIds((prev) => (prev.includes(ep.id) ? prev : [...prev, ep.id]));
      setActiveEpisodeId(ep.id);
      setCurrentTimeSec(targetSec);
      lastSavedTickRef.current = Math.floor(targetSec);
      setIsPlaying(true);
    },
    [entitlement, progressList],
  );

  const handleTogglePlay = useCallback(() => {
    if (!activeEpisode) return;
    const decision = appContainer.accessPolicy.evaluate({
      tier: activeEpisode.accessTier,
      entitlement,
    });
    if (!decision.allowed) {
      setIsPlaying(false);
      return;
    }

    if (isPlaying) {
      lastPausedAtRef.current = Date.now();
      persistEpisodeProgress(activeEpisode, currentTimeSec);
      setIsPlaying(false);
    } else {
      // Smart rewind after pause > 10 seconds
      if (lastPausedAtRef.current && Date.now() - lastPausedAtRef.current > 10000 && currentTimeSec > 4) {
        setCurrentTimeSec((prev) => Math.max(0, prev - 3));
        setSmartRewindNotice(true);
        window.setTimeout(() => setSmartRewindNotice(false), 3200);
      }
      setIsPlaying(true);
    }
  }, [activeEpisode, entitlement, isPlaying, currentTimeSec, persistEpisodeProgress]);

  const handleSeek = useCallback(
    (sec: number) => {
      if (!activeEpisode) return;
      const clamped = Math.max(0, Math.min(activeEpisode.durationSec, sec));
      setCurrentTimeSec(clamped);
      lastSavedTickRef.current = Math.floor(clamped);
      persistEpisodeProgress(activeEpisode, clamped);
    },
    [activeEpisode, persistEpisodeProgress],
  );

  const handleSkip = useCallback(
    (delta: number) => {
      if (!activeEpisode) return;
      handleSeek(currentTimeSec + delta);
    },
    [activeEpisode, currentTimeSec, handleSeek],
  );

  const handleChangeVolume = useCallback((vol: number) => {
    setVolume(vol);
    studioAudioEngine.setVolume(vol);
  }, []);

  const handleChangeSleepTimer = useCallback((mode: SleepTimerMode) => {
    setSleepTimer(mode);
    studioAudioEngine.setFadeMultiplier(1);
    if (typeof mode === 'number') {
      setSleepRemainingSec(mode * 60);
    } else {
      setSleepRemainingSec(null);
    }
  }, []);

  const handleAddToQueue = useCallback(
    (ep: Episode) => {
      const decision = appContainer.accessPolicy.evaluate({ tier: ep.accessTier, entitlement });
      if (!decision.allowed) return;
      setQueueIds((prev) => (prev.includes(ep.id) ? prev : [...prev, ep.id]));
    },
    [entitlement],
  );

  const handleMoveQueueItem = useCallback((index: number, direction: -1 | 1) => {
    setQueueIds((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }, []);

  const handleRemoveQueueItem = useCallback((episodeId: string) => {
    setQueueIds((prev) => prev.filter((id) => id !== episodeId));
  }, []);

  const handleBookmarkNow = useCallback(async () => {
    if (!user || !activeEpisode) return;
    const bm = await appContainer.libraryRepository.addBookmark({
      userId: user.id,
      contentId: activeEpisode.id,
      contentType: 'episode',
      positionSecOrPage: Math.round(currentTimeSec),
      label: {
        fa: `نشانک از ${activeEpisode.title.fa}`,
        en: `Bookmark in ${activeEpisode.title.en}`,
      },
    });
    setBookmarks((prev) => [bm, ...prev]);
  }, [user, activeEpisode, currentTimeSec]);

  const handleSaveClipNote = useCallback(
    async (input: { episodeId: string; timestampSec: number; excerpt: string; body: string }) => {
      if (!user) return;
      const note = await appContainer.libraryRepository.addNote({
        userId: user.id,
        contentId: input.episodeId,
        contentType: 'episode',
        positionSecOrPage: input.timestampSec,
        excerpt: input.excerpt,
        body: input.body,
      });
      setNotes((prev) => [note, ...prev]);
    },
    [user],
  );

  const updatePrefs = useCallback(
    (patch: Partial<AppPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        appContainer.preferencesStore.savePreferences(next);
        if (authUser && profileRecord) {
          void syncUserPreferencesToCloud(authUser.id, {
            language: next.language,
            theme: next.theme,
            reducedMotion: next.reducedMotion,
            fontScale: next.fontScale,
          }).catch(() => {
            // Non-blocking cloud preference sync
          });
        }
        return next;
      });
    },
    [authUser, profileRecord],
  );

  const handleToggleLanguage = useCallback(() => {
    updatePrefs({ language: prefs.language === 'fa' ? 'en' : 'fa' });
  }, [prefs.language, updatePrefs]);

  const handleToggleTheme = useCallback(() => {
    updatePrefs({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  }, [resolvedTheme, updatePrefs]);

  const handleOpenBook = useCallback(async (book: Book) => {
    setSelectedSeries(null);
    setSelectedPerson(null);
    setSelectedBook(book);
    const [ch, rev, sim] = await Promise.all([
      appContainer.contentRepository.getChaptersByParent(book.id),
      appContainer.contentRepository.getReviewsByBookId(book.id),
      appContainer.contentRepository.getSimilarBooks(book.id, 4),
    ]);
    setSelectedBookChapters(ch);
    setSelectedBookReviews(rev);
    setSelectedBookSimilar(sim);
  }, []);

  const handleOpenSeries = useCallback((ser: AudioSeries) => {
    setSelectedBook(null);
    setSelectedPerson(null);
    setSelectedSeries(ser);
  }, []);

  const handleOpenPerson = useCallback((person: Person) => {
    setSelectedBook(null);
    setSelectedSeries(null);
    setSelectedPerson(person);
  }, []);

  const handleToggleFavorite = useCallback(
    async (bookId: string) => {
      if (!user) return;
      const next = await appContainer.libraryRepository.toggleFavoriteBook(user.id, bookId);
      setFavoriteBookIds(next);
    },
    [user],
  );

  const handleToggleBookInShelf = useCallback(async (shelfId: string, bookId: string) => {
    const updated = await appContainer.libraryRepository.toggleBookInShelf(shelfId, bookId);
    setShelves(updated);
  }, []);

  const handleCreateShelf = useCallback(
    async (name: string) => {
      if (!user) return;
      const created = await appContainer.libraryRepository.createShelf(user.id, name);
      setShelves((prev) => [...prev, created]);
    },
    [user],
  );

  const handleCreateShelfAndAdd = useCallback(
    async (name: string, bookId: string) => {
      if (!user) return;
      const created = await appContainer.libraryRepository.createShelf(user.id, name);
      const updated = await appContainer.libraryRepository.toggleBookInShelf(created.id, bookId);
      setShelves(updated);
    },
    [user],
  );

  const handleStartSession = useCallback(
    async (book: Book, mode: 'reading' | 'listening') => {
      if (!user) return;
      if (mode === 'listening') {
        const targetEp = episodes.find((e) => e.seriesId === book.audioSeriesId) ?? episodes[0];
        if (targetEp) {
          handlePlayEpisode(targetEp);
          setSelectedBook(null);
          setPlayerExpanded(true);
        }
        return;
      }

      const now = new Date().toISOString();
      const existing = progressList.find(
        (p) => p.contentType === 'book' && p.contentId === book.id,
      );
      const nextPage = existing ? Math.min(book.pageCount, existing.positionSecOrPage + 12) : 12;
      const pct = Math.max(5, Math.round((nextPage / Math.max(1, book.pageCount)) * 100));
      const entry: Progress = {
        id: existing?.id ?? `prg-${book.id}`,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        syncStatus: 'local_only',
        userId: user.id,
        contentId: book.id,
        contentType: 'book',
        positionSecOrPage: nextPage,
        totalSecOrPages: book.pageCount,
        percentComplete: pct,
        lastAccessedAt: now,
      };
      await appContainer.progressRepository.saveProgress(entry);
      const all = await appContainer.progressRepository.getAllProgress(user.id);
      setProgressList(all);
    },
    [user, progressList, episodes, handlePlayEpisode],
  );

  const handleAddReview = useCallback(
    async (bookId: string, rating: number, body: string) => {
      if (!user) return;
      await appContainer.contentRepository.addReview({
        bookId,
        userId: user.id,
        userName: user.displayName,
        rating,
        body,
        lang: prefs.language,
      });
      const [rev, updatedBook, allBooks] = await Promise.all([
        appContainer.contentRepository.getReviewsByBookId(bookId),
        appContainer.contentRepository.getBookById(bookId),
        appContainer.contentRepository.getBooks(),
      ]);
      setSelectedBookReviews(rev);
      setBooks(allBooks);
      if (updatedBook) setSelectedBook(updatedBook);
    },
    [user, prefs.language],
  );

  const handleToggleHelpful = useCallback(async (reviewId: string) => {
    const next = await appContainer.contentRepository.toggleHelpfulReview(reviewId);
    setHelpfulReviewIds(next);
  }, []);

  const handleSubmitReport = useCallback(
    async (bookId: string, reason: { fa: string; en: string }, note: string) => {
      if (!user) return;
      await appContainer.libraryRepository.submitReport({
        contentId: bookId,
        contentType: 'book',
        reporterUserId: user.id,
        reason,
        note,
      });
    },
    [user],
  );

  const handleCommitHistory = useCallback(async (query: string) => {
    const next = await appContainer.libraryRepository.addSearchHistory(query);
    setSearchHistory(next);
  }, []);

  const handleRemoveHistoryItem = useCallback(async (query: string) => {
    const next = await appContainer.libraryRepository.removeSearchHistoryItem(query);
    setSearchHistory(next);
  }, []);

  const handleClearHistory = useCallback(async () => {
    await appContainer.libraryRepository.clearSearchHistory();
    setSearchHistory([]);
  }, []);

  const handleSearchAll = useCallback((q: string) => {
    return appContainer.contentRepository.searchAll(q);
  }, []);

  const handleActivateDemo = useCallback(async () => {
    if (!user) return;
    const next = await appContainer.subscriptionGateway.activateDemoPlan(user.id, 'annual');
    setEntitlement(next);
  }, [user]);

  const handleCancelDemo = useCallback(async () => {
    if (!user) return;
    const next = await appContainer.subscriptionGateway.cancelDemoPlan(user.id);
    setEntitlement(next);
    // Immediately pause if active episode becomes locked
    if (activeEpisode) {
      const decision = appContainer.accessPolicy.evaluate({ tier: activeEpisode.accessTier, entitlement: next });
      if (!decision.allowed) setIsPlaying(false);
    }
  }, [user, activeEpisode]);

  const handleResetAll = useCallback(() => {
    studioAudioEngine.pause();
    setIsPlaying(false);
    appContainer.preferencesStore.resetAll();
    setPrefs(appContainer.preferencesStore.getPreferences());
    setRetryToken((n) => n + 1);
  }, []);

  const handleNavigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleNavigateGenre = useCallback((genreKey: string) => {
    setDiscoverGenre(genreKey);
    setRoute('discover');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleAuthSuccess = useCallback(
    (result: {
      authUser: SupabaseUser;
      profile: UserProfileRecord;
      passwordLinkWarning?: string;
      isNewSignup: boolean;
    }) => {
      setAuthUser(result.authUser);
      setProfileRecord(result.profile);
      setPendingGoogleProfile(null);
      setAuthScreenOpen(false);
      setGuestBypassed(false);
      if (guestBaseUserRef.current) {
        setUser(profileToDomainUser(result.profile, guestBaseUserRef.current));
      }
      if (result.passwordLinkWarning) {
        setAuthBanner(result.passwordLinkWarning);
      } else if (result.isNewSignup) {
        setAuthBanner(
          prefs.language === 'fa'
            ? `خوش آمدید ${result.profile.display_name}! حساب شما (@${result.profile.username}) در Supabase ثبت شد.`
            : `Welcome ${result.profile.display_name}! Your account (@${result.profile.username}) is ready on Supabase.`,
        );
        window.setTimeout(() => setAuthBanner(null), 5000);
      }
    },
    [prefs.language],
  );

  const handleOpenAuth = useCallback((mode: 'login' | 'signup' = 'login') => {
    setAuthScreenMode(mode);
    setAuthScreenOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    studioAudioEngine.pause();
    setIsPlaying(false);
    await signOutSupabase();
    setAuthUser(null);
    setProfileRecord(null);
    setPendingGoogleProfile(null);
    setGuestBypassed(false);
    setAuthScreenMode('login');
    setAuthScreenOpen(true);
    setAuthBanner(null);
    if (guestBaseUserRef.current) {
      setUser(guestBaseUserRef.current);
    }
  }, []);

  const handleProfileUpdated = useCallback((next: UserProfileRecord) => {
    setProfileRecord(next);
    if (guestBaseUserRef.current) {
      setUser(profileToDomainUser(next, guestBaseUserRef.current));
    }
  }, []);

  const t = STRINGS[prefs.language];

  // Show sleek loading screen until Supabase auth state resolves
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <LoadingState lang={prefs.language} />
      </div>
    );
  }

  // Flagship Auth Gate (Entry Login / Signup / New Google Profile Completion)
  if (pendingGoogleProfile || (authScreenOpen && !authUser && !guestBypassed)) {
    return (
      <AuthScreen
        lang={prefs.language}
        resolvedTheme={resolvedTheme}
        prefs={prefs}
        initialMode={pendingGoogleProfile ? 'complete_google' : authScreenMode}
        pendingProfile={pendingGoogleProfile}
        initialError={authInitialError}
        onToggleLanguage={handleToggleLanguage}
        onToggleTheme={handleToggleTheme}
        onAuthSuccess={handleAuthSuccess}
        onContinueAsGuest={() => {
          setGuestBypassed(true);
          setAuthScreenOpen(false);
        }}
      />
    );
  }

  const headerAccountSlot =
    authUser && profileRecord ? (
      <button
        type="button"
        onClick={() => handleNavigate('profile')}
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--rgb-b)]"
        title={profileRecord.display_name}
      >
        {profileRecord.photo_url ? (
          <img
            src={profileRecord.photo_url}
            alt={profileRecord.display_name}
            className="h-6 w-6 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[11px] font-bold text-[var(--accent-amber-text)]">
            {profileRecord.display_name.slice(0, 1)}
          </span>
        )}
        <span className="hidden max-w-[96px] truncate sm:inline">{profileRecord.display_name}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => {
          setGuestBypassed(false);
          handleOpenAuth('login');
        }}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-amber)] px-3.5 text-xs font-bold text-[var(--accent-amber-ink)] transition-all hover:brightness-110 shrink-0 whitespace-nowrap"
      >
        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{prefs.language === 'fa' ? 'ورود' : 'Sign in'}</span>
      </button>
    );

  return (
    <NavigationShell
      route={route}
      onNavigate={handleNavigate}
      lang={prefs.language}
      resolvedTheme={resolvedTheme}
      onToggleTheme={handleToggleTheme}
      onToggleLanguage={handleToggleLanguage}
      themeMode={prefs.theme}
      isPlaying={isPlaying}
      hasMiniPlayer={Boolean(activeEpisode && activeSeries)}
      headerAccountSlot={headerAccountSlot}
      topBanner={
        <>
          {prefs.simulatedOffline ? <OfflineNotice lang={prefs.language} /> : undefined}
          {authBanner && (
            <div className="border-t border-[var(--accent-teal)]/30 bg-[var(--accent-teal-soft)]/90 px-4 py-2 text-xs text-[var(--text)]">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-teal-text)]" />
                  <span>{authBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthBanner(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      }
    >
      {prefs.simulatedError && route !== 'profile' ? (
        <ErrorState
          title={t.states.errorTitle}
          description={t.states.errorDesc}
          retryLabel={t.states.retry}
          onRetry={() => updatePrefs({ simulatedError: false })}
        />
      ) : isLoading || !user || !entitlement ? (
        <LoadingState lang={prefs.language} />
      ) : (
        <>
          {route === 'home' && (
            <HomeView
              books={books}
              series={series}
              episodes={episodes}
              collections={collections}
              genres={genres}
              progressList={progressList}
              favoriteBookIds={favoriteBookIds}
              peopleById={peopleById}
              featuredTranscript={transcriptBySeries['ser-001'] ?? []}
              lang={prefs.language}
              onOpenSearch={() => setSearchOpen(true)}
              onSelectBook={handleOpenBook}
              onSelectSeries={handleOpenSeries}
              onNavigateGenre={handleNavigateGenre}
              onNavigateDiscover={() => {
                setDiscoverGenre('all');
                handleNavigate('discover');
              }}
            />
          )}

          {route === 'discover' && (
            <DiscoverView
              books={books}
              collections={collections}
              genres={genres}
              peopleById={peopleById}
              initialGenre={discoverGenre}
              lang={prefs.language}
              onSelectBook={handleOpenBook}
              onOpenSearch={() => setSearchOpen(true)}
            />
          )}

          {route === 'podcasts' && (
            <PodcastsView
              series={series}
              episodes={episodes}
              peopleById={peopleById}
              transcriptBySeries={transcriptBySeries}
              entitlement={entitlement}
              accessPolicy={appContainer.accessPolicy}
              activeEpisodeId={activeEpisodeId}
              isPlaying={isPlaying}
              currentTimeSec={currentTimeSec}
              lang={prefs.language}
              onSelectSeries={handleOpenSeries}
              onSelectPerson={handleOpenPerson}
              onPlayEpisode={handlePlayEpisode}
              onTogglePlay={handleTogglePlay}
              onSaveClipNote={handleSaveClipNote}
            />
          )}

          {route === 'library' && (
            <LibraryView
              books={books}
              shelves={shelves}
              favoriteBookIds={favoriteBookIds}
              bookmarks={bookmarks}
              notes={notes}
              peopleById={peopleById}
              entitlement={entitlement}
              accessPolicy={appContainer.accessPolicy}
              lang={prefs.language}
              onSelectBook={handleOpenBook}
              onCreateShelf={handleCreateShelf}
              onActivateDemo={handleActivateDemo}
              onCancelDemo={handleCancelDemo}
            />
          )}

          {route === 'profile' && (
            <ProfileView
              user={user}
              authUser={authUser}
              profileRecord={profileRecord}
              prefs={prefs}
              onUpdatePrefs={updatePrefs}
              onResetAll={handleResetAll}
              onOpenAuth={(mode) => {
                setGuestBypassed(false);
                handleOpenAuth(mode);
              }}
              onSignOut={handleSignOut}
              onProfileUpdated={handleProfileUpdated}
              lang={prefs.language}
            />
          )}
        </>
      )}

      {/* Persistent Mini Player (survives all tab switches) */}
      {activeEpisode && activeSeries && !playerExpanded && (
        <MiniPlayer
          episode={activeEpisode}
          series={activeSeries}
          isPlaying={isPlaying}
          currentTimeSec={currentTimeSec}
          lang={prefs.language}
          onTogglePlay={handleTogglePlay}
          onExpand={() => setPlayerExpanded(true)}
          onClose={() => {
            setIsPlaying(false);
            persistEpisodeProgress(activeEpisode, currentTimeSec);
            setActiveEpisodeId(null);
          }}
        />
      )}

      {/* Full Audio Player Sheet */}
      {activeEpisode && activeSeries && playerExpanded && (
        <FullPlayerSheet
          episode={activeEpisode}
          series={activeSeries}
          segments={activeSegments}
          peopleById={peopleById}
          isPlaying={isPlaying}
          currentTimeSec={currentTimeSec}
          speed={speed}
          volume={volume}
          sleepTimer={sleepTimer}
          sleepRemainingSec={sleepRemainingSec}
          queue={queueEpisodes}
          allSeriesById={seriesById}
          smartRewindNotice={smartRewindNotice}
          lang={prefs.language}
          onTogglePlay={handleTogglePlay}
          onSeek={handleSeek}
          onSkip={handleSkip}
          onChangeSpeed={setSpeed}
          onChangeVolume={handleChangeVolume}
          onChangeSleepTimer={handleChangeSleepTimer}
          onBookmarkNow={handleBookmarkNow}
          onPlayQueueItem={(ep) => handlePlayEpisode(ep)}
          onMoveQueueItem={handleMoveQueueItem}
          onRemoveQueueItem={handleRemoveQueueItem}
          onClose={() => setPlayerExpanded(false)}
        />
      )}

      {/* Universal Search Overlay */}
      {searchOpen && (
        <SearchOverlay
          lang={prefs.language}
          history={searchHistory}
          peopleById={peopleById}
          onSearch={handleSearchAll}
          onCommitHistory={handleCommitHistory}
          onRemoveHistoryItem={handleRemoveHistoryItem}
          onClearHistory={handleClearHistory}
          onSelectBook={handleOpenBook}
          onSelectSeries={handleOpenSeries}
          onSelectPerson={handleOpenPerson}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {/* Book Detail Sheet */}
      {selectedBook && entitlement && (
        <BookDetailSheet
          book={selectedBook}
          author={peopleById[selectedBook.authorId]}
          translator={selectedBook.translatorId ? peopleById[selectedBook.translatorId] : undefined}
          narrator={selectedBook.narratorId ? peopleById[selectedBook.narratorId] : undefined}
          publisher={publishersById[selectedBook.publisherId]}
          chapters={selectedBookChapters}
          reviews={selectedBookReviews}
          helpfulReviewIds={helpfulReviewIds}
          similarBooks={selectedBookSimilar}
          shelves={shelves}
          peopleById={peopleById}
          entitlement={entitlement}
          decision={appContainer.accessPolicy.evaluate({
            tier: selectedBook.accessTier,
            entitlement,
          })}
          isFavorite={favoriteBookIds.includes(selectedBook.id)}
          onToggleFavorite={handleToggleFavorite}
          onToggleBookInShelf={handleToggleBookInShelf}
          onCreateShelfAndAdd={handleCreateShelfAndAdd}
          onStartSession={handleStartSession}
          onSelectPerson={handleOpenPerson}
          onSelectBook={handleOpenBook}
          onAddReview={handleAddReview}
          onToggleHelpful={handleToggleHelpful}
          onSubmitReport={handleSubmitReport}
          onClose={() => setSelectedBook(null)}
          lang={prefs.language}
        />
      )}

      {/* Audio Series Detail Sheet */}
      {selectedSeries && entitlement && (
        <SeriesDetailSheet
          series={selectedSeries}
          episodes={episodes
            .filter((e) => e.seriesId === selectedSeries.id)
            .sort((a, b) => a.number - b.number)}
          peopleById={peopleById}
          entitlement={entitlement}
          accessPolicy={appContainer.accessPolicy}
          activeEpisodeId={activeEpisodeId}
          isPlaying={isPlaying}
          queuedIds={queueIds}
          onPlayEpisode={(ep) => handlePlayEpisode(ep)}
          onTogglePlay={handleTogglePlay}
          onAddToQueue={handleAddToQueue}
          onSelectPerson={handleOpenPerson}
          onClose={() => setSelectedSeries(null)}
          lang={prefs.language}
        />
      )}

      {/* Person / Creator Detail Sheet */}
      {selectedPerson && (
        <PersonDetailSheet
          person={selectedPerson}
          books={books}
          series={series}
          lang={prefs.language}
          onSelectBook={handleOpenBook}
          onSelectSeries={handleOpenSeries}
          onClose={() => setSelectedPerson(null)}
        />
      )}
    </NavigationShell>
  );
}
