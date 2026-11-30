/**
 * Contract for the Dashboard's overview blocks (admin_product_review_2026-10-19 §6, design.md §4.1 · Dashboard C).
 * Backend spec, with the source and formula of every field: docs/sa/admin_overview_backend.md.
 * Implemented by the backend (module vn.ptit.snapvocab.adminstats); fixtures only with VITE_ADMIN_OVERVIEW_FIXTURES=true (api.ts).
 *
 *   GET /api/admin/overview → AdminOverview   (every series: 14 days ending today, Asia/Ho_Chi_Minh, oldest first)
 *
 * "Cần xử lý" for Shop/Missions does not need it: it reads the real catalogs.
 */
import type { ScanErrorCode } from '../admin-learners/types';

export type { ScanErrorCode };

/**
 * Reading thresholds the PO approved 2026-11-29 (OQ-DASH-01, OQ-ANL-01, PD-ANL-03), served by both stats endpoints
 * (backend StatsDTOs.Thresholds). Rates are 0–1; the coin band is inclusive; trendMinPrev is in the metric's unit.
 * Scan thresholds are not here: they wait for the scan round and stay client-side (mappers THRESHOLDS).
 */
export interface StatsThresholds {
  endingSoonDays: number;
  endingUrgentDays: number;
  staleDraftDays: number;
  missionWindowDays: number;
  missionMinRate: number;
  missionMinAssigned: number;
  /** Floor for showing an observed rate of quiz answers or rated reviews. */
  minRateSample: number;
  /** Per retention milestone (W1, W4): learners who have had the whole week, before a %. */
  retentionMinLearners: number;
  /** A topic is "Khó" when the upper Wilson 95% bound of its correct rate is below this. */
  hardTopicRate: number;
  /** A statement about the group's recall needs both. */
  recallGroupMinReviews: number;
  recallGroupMinLearners: number;
  coinBandLow: number;
  coinBandHigh: number;
  trendRate: number;
  trendMinPrev: number;
}

export interface AdminOverview {
  generatedAt: string;
  /** Non-admin accounts left out for users.is_internal (PD-ANL-02). Absent on an older backend: they are still counted. */
  internalExcluded?: number;
  /** Absent on an older backend: the client falls back to DEFAULT_THRESHOLDS, the same values. */
  thresholds?: StatsThresholds;
  learners: {
    /** Activated accounts (status ACTIVE or BANNED): the denominator for every "x / N" on the page. */
    activated: number;
    active7d: number;
    /** Learners active in the 7 days before the last 7, for active7d's trend. Absent on an older backend. */
    activePrev7d?: number;
    activeToday: number;
    daily: { date: string; active: number }[];
    today: { newWords: number; reviews: number; quizzes: number; missionsCompleted: number; fullSets: number };
  };
  scan: {
    /** application.yaml `scan.*` as the server runs it. */
    config: { workers: number; queueCapacity: number; quotaPerDay: number; minReliability: 'LOW' | 'MEDIUM' | 'HIGH' };
    /** p50Ms/p95Ms: null when no scan finished today. quotaHit: learners refused for quota today. */
    today: { total: number; failed: number; p50Ms: number | null; p95Ms: number | null; queueFull: number; quotaHit: number };
    daily: { date: string; done: number; failed: number }[];
    errors7d: { code: ScanErrorCode; count: number }[];
  };
  /** Scan labels with no dictionary word (F-DICT-06), most frequent first. */
  unmappedLabels: { label: string; scans7d: number; learners: number }[];
  economy: {
    /** coin_transactions: in = MISSION_REWARD + BADGE_REWARD, out = SHOP_PURCHASE (ADMIN_ADJUSTMENT has no API yet). */
    daily: { date: string; coinIn: number; coinOut: number }[];
    avgBalance: number;
  };
  /** Per mission template code, last 7 days of user_daily_missions. */
  missions: { code: string; assigned7d: number; completed7d: number }[];
  /** Per shop item code, purchases in the last 30 days; items not listed sold nothing. */
  shopSales30d: { code: string; purchases: number }[];
}
