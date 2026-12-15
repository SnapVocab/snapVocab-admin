/** AdminBadgeDTO (docs/decisions/badges.md §8.4). P1 reads it; P2 (PATCH, refill estimate) is built in the backend. */
export type BadgeMetric = 'LONGEST_STREAK_DAYS' | 'QUIZ_COMPLETED' | 'PERFECT_QUIZ' | 'DISTINCT_WORDS_ADDED' | 'PRONUNCIATION_PRACTICED';

export interface AdminBadge {
  id: number;
  code: string;
  name: string;
  description: string;
  /** English copy for learners who chose English; null (or absent on an older server) shows the Vietnamese. */
  nameEn?: string | null;
  descriptionEn?: string | null;
  /** A metric the admin does not map yet must still render, so this is not narrowed to BadgeMetric. */
  metric: string;
  threshold: number;
  /** MinIO object key (public/badges/…); null until art is uploaded. */
  imageKey: string | null;
  /** Presigned download URL of imageKey. */
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  /** PD-BDG-14: paid once inside the sync that grants the badge; a change applies to later earners only. */
  rewardCoin: number;
  rewardXp: number;
  /** Reward-only frame (PUBLISHED, not for sale), usually on a series' last tier. */
  rewardItemCode: string | null;
  /** Server-resolved summary of rewardItemCode; null when there is none or the code no longer resolves. */
  rewardItem: BadgeRewardItem | null;
  /** Null on a server without migration_badges_v2.sql; never display a made-up version. */
  version: number | null;
  /** Null when unsupported; an actual count of zero is distinct from missing data. */
  earnerCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BadgeRewardItem { name: string; type: string; status: string; purchasable: boolean; previewUrl: string | null }

/** Strip filter: all, on, off, or the rows a client-side check flags (catalog.ts `reviewIssues`). */
export type StatusFilter = 'ALL' | 'ON' | 'OFF' | 'ISSUES';

/** P2 PATCH bodies (badges.md §8.4): content and on/off go separately; code, metric and threshold never. */
export interface BadgeContentPatch {
  version: number; name?: string; description?: string; nameEn?: string | null; descriptionEn?: string | null;
  imageKey?: string; sortOrder?: number;
  rewardCoin?: number; rewardXp?: number; rewardItemCode?: string | null;
}
export interface BadgeActivePatch { version: number; isActive: boolean }

/** PD-BDG-13d: activated accounts at or past the threshold that do not hold the badge yet, when it was counted. */
export interface BadgeRefillEstimate { eligibleCount: number; calculatedAt: string; version: number }

/** Editor draft; numbers stay text until they validate. */
export interface BadgeForm {
  name: string; description: string; nameEn: string; descriptionEn: string; imageKey: string | null; sortOrder: string;
  rewardCoin: string; rewardXp: string; rewardItemCode: string | null;
}
