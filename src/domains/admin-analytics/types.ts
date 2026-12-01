/**
 * Contract for the Analytics screen (admin_product_review_2026-10-19 §3.2, analytics_ui.md).
 * Backend spec, with the source and formula of every field: docs/sa/admin_analytics_backend.md.
 * Implemented by the backend (module vn.ptit.snapvocab.adminstats); fixtures only with VITE_ADMIN_ANALYTICS_FIXTURES=true (api.ts).
 *
 *   GET /api/admin/analytics?days=7|30|90 → AdminAnalytics
 *
 * Every daily series has `days` points ending today (Asia/Ho_Chi_Minh, oldest first). Totals cover the same window,
 * except `retention`, which is fixed (8 sign-up weeks, all-time streaks) and ignores `days`.
 */
import type { ScanErrorCode } from '../admin-learners/types';
import type { StatsThresholds } from '../admin-overview/types';

export type AnalyticsDays = 7 | 30 | 90;

export interface AdminAnalytics {
  generatedAt: string;
  days: AnalyticsDays;
  /** Non-admin accounts left out for users.is_internal (PD-ANL-02). Absent on an older backend: they are still counted. */
  internalExcluded?: number;
  /** Absent on an older backend: the client falls back to DEFAULT_THRESHOLDS, the same values. */
  thresholds?: StatsThresholds;
  learning: {
    /**
     * fsrs_records.state of every reviewed card (any collection), now; `new` also counts own saved words never reviewed.
     * mastered = REVIEW with stability ≥ 21 (ProgressService.MASTERED_STABILITY). dueToday = due ≤ now, as the app's dueCount.
     */
    cards: { new: number; learning: number; relearning: number; review: number; mastered: number; suspended: number; dueToday: number };
    /**
     * learners = learners with a learning event that day (the Dashboard's active learner); rated / recalled = that day's
     * later reviews with a rating / rated other than AGAIN (see `ratings`).
     */
    daily: { date: string; reviews: number; newWords: number; quizAnswers: number; quizCorrect: number; learners: number; rated: number; recalled: number }[];
    /** Learners with ≥ 1 learning event in the window. */
    learners: number;
    /**
     * SRS ratings in the window, from learning_events.metadata (written since 2026-10-31). The four ratings count a card's
     * second and later reviews; its first rating is learning, not recall (firstReviews). unrated = reviews without a rating.
     */
    ratings: { again: number; hard: number; good: number; easy: number; firstReviews: number; unrated: number };
    /**
     * PD-ANL-03: recall per learner, then averaged. learners = learners behind the four counts above; mean/low/high = mean of
     * each learner's rate and its 95% bootstrap interval over learners, null with no learner. Absent on an older backend.
     */
    recallByLearner?: { learners: number; mean: number | null; low: number | null; high: number | null };
    /** Learners behind the window's quiz answers. Absent on an older backend. */
    quizLearners?: number;
    /**
     * Quizzes started in the window (created_at), by outcome. expired = EXPIRED + IN_PROGRESS older than the 24 h session TTL
     * (a quiz only turns EXPIRED when its owner comes back); inProgress = still within it.
     */
    quizSessions: { completed: number; cancelled: number; expired: number; inProgress: number };
    /** quiz_questions.outcome (CORRECT / INCORRECT) per system child topic. */
    topics: { collectionId: number; rootId: number; rootName: string; topicId: number; name: string; answers: number; correct: number; learners: number }[];
    /**
     * Words with ≥ 1 INCORRECT answer, ranked by the Wilson 95% lower bound of wrong / answers (wrongRateLow), so a high rate on
     * few answers does not outrank it on many. lapses = sum of fsrs_records.lapses now (all-time, not windowed).
     */
    hardWords: { word: string; collectionId: number; rootId: number; topicId: number; topicName: string; answers: number; wrong: number; lapses: number; learners: number }[];
  };
  retention: {
    /** Denominator for every count below: accounts with status ACTIVE or BANNED. */
    activated: number;
    /** Sign-up week (users.created_at, weeks start Monday), oldest first. active[w] = learners of the cohort who studied in week w after sign-up. */
    cohorts: { weekStart: string; size: number; active: number[] }[];
    /** longestReached[d - 1] = learners whose longest_streak_days ≥ d, d = 1…30. */
    longestReached: number[];
    /**
     * Same shape over the chains alive today, as the app shows them: covered (studied or frozen) through yesterday, or a
     * chain of 2+ days with a Streak Freeze unit for every missed day. Absent on a backend older than B3.
     */
    currentReached?: number[];
    /** streak_freeze_days of the last 30 days (fixed, like the rest of retention). A unit is written when its learner comes back. */
    freeze30d?: { days: number; learners: number };
    /** Segments by rule (analytics_ui.md §2.2), counted now. */
    segments: { id: SegmentId; count: number }[];
  };
  economy: {
    /** coinIn = MISSION_REWARD + BADGE_REWARD, coinOut = SHOP_PURCHASE. */
    daily: { date: string; coinIn: number; coinOut: number }[];
    /** MISSION_REWARD per mission template code, item fallback Coin included. */
    inByMission: { code: string; coin: number }[];
    /** BADGE_REWARD total (PD-BDG-14). Absent on a backend older than F1. */
    inBadges?: number;
    /** ADMIN_ADJUSTMENT total. No API writes it yet (OQ-ADS-07, FUTURE), so it stays 0. */
    adjustments: number;
    /** SHOP_PURCHASE per item code in this window and the previous one of the same length. Items not listed sold nothing. */
    sales: { code: string; purchases: number; coin: number; prevPurchases: number }[];
    /** Sum of wallet balances of activated learners, now. */
    circulation: number;
  };
  scan: {
    config: { workers: number; queueCapacity: number; quotaPerDay: number; minReliability: 'LOW' | 'MEDIUM' | 'HIGH' };
    /** Model of the latest finished scan in the window; null when none finished. */
    modelVersion: string | null;
    daily: { date: string; done: number; failed: number }[];
    /**
     * submitted = scan_requests; done = DONE; withLabels = detection_count > 0; withWord = ≥ 1 label has a dictionary entry;
     * saved = learner saved ≥ 1 word from it, null until saved words record their source scan (OQ-ANL-02).
     */
    funnel: { submitted: number; done: number; withLabels: number; withWord: number; saved: number | null };
    /** Detections by reliability bucket (ai-service reliability_by_source). There is no confidence %. */
    reliability: { HIGH: number; MEDIUM: number; LOW: number };
    /** started_at → finished_at of DONE scans; null when none finished in the window. */
    latency: { p50Ms: number | null; p95Ms: number | null; p99Ms: number | null };
    errors: { code: ScanErrorCode; count: number }[];
    /** Learners refused at least once with QUOTA_EXCEEDED. */
    quotaHitLearners: number;
    unmappedLabels: { label: string; scans: number; learners: number; lastSeen: string }[];
  };
  /**
   * The same KPI totals over the previous window of `days` days, for ▲/▼: learners = Q-ACT7, reviews/newWords/quizAnswers as
   * `learning.daily`, coinIn/coinOut as `economy.daily`, scans = funnel.submitted. Absent on a backend older than B4.
   */
  previous?: { learners: number; reviews: number; newWords: number; quizAnswers: number; coinIn: number; coinOut: number; scans: number };
}

export type SegmentId = 'STREAK_AT_RISK' | 'IDLE_8_30' | 'NEVER_STUDIED' | 'PENDING_EMAIL';
