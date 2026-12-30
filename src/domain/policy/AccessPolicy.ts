import type { AccessTier, Entitlement } from '../model/index.ts';

export type AccessDenyReason =
  | 'ok'
  | 'requires_subscription'
  | 'subscription_expired';

export interface AccessDecision {
  allowed: boolean;
  canDownload: boolean;
  reason: AccessDenyReason;
  tier: AccessTier;
  isPublicTier: boolean;
}

/**
 * Single source of truth for content access across Player, Downloads, and UI.
 */
export class AccessPolicy {
  private readonly publicTiers = new Set<AccessTier>(['free_intro', 'sample', 'free_chapter']);

  evaluate(params: {
    tier: AccessTier;
    entitlement: Entitlement | null;
    nowIso?: string;
  }): AccessDecision {
    const {
      tier,
      entitlement,
      nowIso = new Date().toISOString(),
    } = params;

    const isPublicTier = this.publicTiers.has(tier);

    if (isPublicTier) {
      return {
        allowed: true,
        canDownload: true,
        reason: 'ok',
        tier,
        isPublicTier: true,
      };
    }

    if (!entitlement || entitlement.status === 'none') {
      return {
        allowed: false,
        canDownload: false,
        reason: 'requires_subscription',
        tier,
        isPublicTier: false,
      };
    }

    if (entitlement.status === 'expired' || entitlement.status === 'cancelled') {
      return {
        allowed: false,
        canDownload: false,
        reason: 'subscription_expired',
        tier,
        isPublicTier: false,
      };
    }

    if (entitlement.expiresAt && new Date(entitlement.expiresAt).getTime() <= new Date(nowIso).getTime()) {
      return {
        allowed: false,
        canDownload: false,
        reason: 'subscription_expired',
        tier,
        isPublicTier: false,
      };
    }

    return {
      allowed: true,
      canDownload: true,
      reason: 'ok',
      tier,
      isPublicTier: false,
    };
  }
}
