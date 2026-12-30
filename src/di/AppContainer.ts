import { AccessPolicy } from '../domain/policy/AccessPolicy.ts';
import type {
  AdminRepository,
  AnalyticsSink,
  AuthGateway,
  ContentRepository,
  LibraryRepository,
  MediaStorage,
  PreferencesStore,
  ProgressRepository,
  SubscriptionGateway,
} from '../domain/repository/index.ts';
import {
  LocalAdminRepository,
  LocalAuthGateway,
  LocalContentRepository,
  LocalLibraryRepository,
  LocalMediaStorage,
  LocalPreferencesStore,
  LocalProgressRepository,
  LocalSubscriptionGateway,
  NoOpAnalyticsSink,
} from '../data/repository/localRepositories.ts';

/**
 * Simple manual dependency injection container.
 * Swapping local/mock implementations with remote backends later only changes this file.
 */
export interface AppContainer {
  contentRepository: ContentRepository;
  libraryRepository: LibraryRepository;
  progressRepository: ProgressRepository;
  authGateway: AuthGateway;
  subscriptionGateway: SubscriptionGateway;
  mediaStorage: MediaStorage;
  adminRepository: AdminRepository;
  analyticsSink: AnalyticsSink;
  preferencesStore: PreferencesStore;
  accessPolicy: AccessPolicy;
}

export function createAppContainer(): AppContainer {
  return {
    contentRepository: new LocalContentRepository(),
    libraryRepository: new LocalLibraryRepository(),
    progressRepository: new LocalProgressRepository(),
    authGateway: new LocalAuthGateway(),
    subscriptionGateway: new LocalSubscriptionGateway(),
    mediaStorage: new LocalMediaStorage(),
    adminRepository: new LocalAdminRepository(),
    analyticsSink: new NoOpAnalyticsSink(),
    preferencesStore: new LocalPreferencesStore(),
    accessPolicy: new AccessPolicy(),
  };
}

export const appContainer = createAppContainer();
