/**
 * Analytics: pure derivations behind each chart's conclusion and action (admin_product_review_2026-10-19 §3.2).
 * Tested in tests/admin-analytics.test.ts.
 */
import type { AdminShopItemDTO, ShopItemType } from '../shop/types';
import { deriveSaleState, type DerivedSaleState } from '../shop/mappers';
import type { MissionTemplate } from '../admin-missions/types';
import type { StatsThresholds } from '../admin-overview/types';
import { trendOf, wilson } from '../admin-overview/mappers';
import type { AdminAnalytics } from './types';

/* Thresholds come with the response (a.thresholds, PO 2026-11-29); thresholdsOf in admin-overview/mappers falls back. */

export const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Wilson 95% lower bound of wrong / answers: the backend's A-HARD order (fixtures sort by it). */
export const wrongRateLow = (wrong: number, answers: number) => {
  if (!answers) return 0;
  const z = 1.96, p = wrong / answers;
  return (p + (z * z) / (2 * answers) - z * Math.sqrt((p * (1 - p)) / answers + (z * z) / (4 * answers * answers))) / (1 + (z * z) / answers);
};
const ratio = (a: number, b: number) => (b ? a / b : 0);

/* ── Học tập ─────────────────────────────────────────────────────────────── */

/**
 * FSRS states in the order a card moves through them; SUSPENDED is reported apart. Colors run gray → green with
 * progress; only "Học lại" (forgotten) stands out. `code` is the fsrs_records.state the row counts, for tooltips.
 */
export const CARD_STATES = [
  { key: 'new', label: 'Mới', rule: 'Chưa ôn lần nào', code: 'NEW', color: '#D1D5DB' },
  { key: 'learning', label: 'Đang học', rule: 'Đang qua các bước học đầu', code: 'LEARNING', color: '#C2EE96' },
  { key: 'relearning', label: 'Học lại', rule: 'Vừa quên, đang học lại', code: 'RELEARNING', color: '#F59E0B' },
  { key: 'review', label: 'Ôn tập', rule: 'Đang ôn, độ ổn định dưới 21 ngày', code: 'REVIEW', color: '#7DD634' },
  { key: 'mastered', label: 'Thành thạo', rule: 'Đang ôn, độ ổn định từ 21 ngày', code: 'REVIEW', color: '#3C8C00' },
] as const;

export function cardBreakdown(cards: AdminAnalytics['learning']['cards']) {
  const total = sum(CARD_STATES.map((s) => cards[s.key])) + cards.suspended;
  return { total, rows: CARD_STATES.map((s) => ({ ...s, count: cards[s.key], share: ratio(cards[s.key], total) })) };
}

type TopicStat = AdminAnalytics['learning']['topics'][number];
export interface TopicRow extends TopicStat { accuracy: number; small: boolean; hard: boolean; path: string }

/**
 * "Khó" (PO 2026-11-29): correct / (correct + incorrect) from minRateSample answers on, and only when the upper Wilson 95%
 * bound is below hardTopicRate, so a topic is not called hard on a rate the sample cannot back. Fewer answers: "Mẫu nhỏ".
 */
export function accuracyRead(correct: number, answers: number, t: StatsThresholds) {
  const small = answers < t.minRateSample;
  return { accuracy: ratio(correct, answers), small, hard: !small && wilson(correct, answers)[1] < t.hardTopicRate };
}

/** Child topics, hardest first. Small samples sort last: their accuracy is noise. */
export function topicAccuracy(topics: TopicStat[], t: StatsThresholds): TopicRow[] {
  return topics
    .map((x) => ({ ...x, ...accuracyRead(x.correct, x.answers, t), path: `/topics/${x.collectionId}/${x.rootId}/${x.topicId}` }))
    .sort((a, b) => Number(a.small) - Number(b.small) || a.accuracy - b.accuracy);
}

/** Root topics (the "Vocabulary" collection groups by part of speech), hardest first; `low` by the same rule as a topic. */
export function rootAccuracy(topics: TopicStat[], t: StatsThresholds) {
  const rows = topicAccuracy(topics, t);
  const roots = new Map<number, { rootId: number; rootName: string; collectionId: number; answers: number; correct: number; topics: number; hard: number }>();
  for (const x of rows) {
    const r = roots.get(x.rootId) ?? { rootId: x.rootId, rootName: x.rootName, collectionId: x.collectionId, answers: 0, correct: 0, topics: 0, hard: 0 };
    r.answers += x.answers; r.correct += x.correct; r.topics++; if (x.hard) r.hard++;
    roots.set(x.rootId, r);
  }
  return [...roots.values()]
    .map((r) => {
      const read = accuracyRead(r.correct, r.answers, t);
      return { ...r, accuracy: read.accuracy, small: read.small, low: read.hard, path: `/topics/${r.collectionId}/${r.rootId}` };
    })
    .sort((a, b) => Number(a.small) - Number(b.small) || a.accuracy - b.accuracy);
}

/**
 * The four SRS buttons, colours as the app draws them (SnapVocab study-session-screen). AGAIN is called "Quên" here: its
 * button says "Học lại", which on this page is already a card state (RELEARNING).
 */
export const RATINGS = [
  { key: 'again', label: 'Quên', rule: 'Bấm "Học lại": chưa nhớ', color: '#E11D48' },
  { key: 'hard', label: 'Khó', rule: 'Bấm "Khó": nhớ nhưng khó khăn', color: '#D97706' },
  { key: 'good', label: 'Tốt', rule: 'Bấm "Tốt": đã nhớ', color: '#059669' },
  { key: 'easy', label: 'Dễ', rule: 'Bấm "Dễ": nhớ dễ dàng', color: '#0284C7' },
] as const;

/**
 * "Nhớ khi ôn" (PO 2026-11-29): a card's second and later reviews with a valid rating; recalled = HARD, GOOD or EASY.
 * small: under minRateSample, counts only. group: the group's recall may be stated only from recallGroupMinReviews
 * reviews AND recallGroupMinLearners learners (PD-ANL-03), read per learner (byLearner). null on an older backend.
 */
export function recall(learning: AdminAnalytics['learning'], t: StatsThresholds) {
  const r = learning.ratings;
  if (!r) return null;
  const rated = r.again + r.hard + r.good + r.easy;
  const byLearner = learning.recallByLearner;
  return {
    ...r,
    rated,
    recalled: rated - r.again,
    rate: ratio(rated - r.again, rated),
    small: rated < t.minRateSample,
    learners: byLearner?.learners,
    byLearner,
    group: !!byLearner && byLearner.mean !== null && rated >= t.recallGroupMinReviews && byLearner.learners >= t.recallGroupMinLearners,
    rows: RATINGS.map((x) => ({ ...x, count: r[x.key], share: ratio(r[x.key], rated) })),
  };
}

/* ── Giữ chân ────────────────────────────────────────────────────────────── */

/** A retention % needs retentionMinLearners in its own denominator (PO 2026-11-29: each milestone apart). */
export const retentionShowsPct = (size: number, t: StatsThresholds) => size >= t.retentionMinLearners;

/**
 * Learners still studying w weeks after sign-up, summed over the cohorts whose week w is over. A cohort's last cell is
 * the running week, so counting it would read low early in the week (F2).
 */
export function cohortWeek(cohorts: AdminAnalytics['retention']['cohorts'], w: number) {
  const old = cohorts.filter((c) => c.active.length > w + 1);
  return { active: sum(old.map((c) => c.active[w])), size: sum(old.map((c) => c.size)) };
}

/** Biggest loss between streak day d and d + 1 (longestReached[d - 1] → longestReached[d]). */
export function streakDrop(longestReached: number[]) {
  let best = { from: 1, lost: 0 };
  for (let d = 1; d < longestReached.length; d++) {
    const lost = longestReached[d - 1] - longestReached[d];
    if (lost > best.lost) best = { from: d, lost };
  }
  return best;
}

/* ── Kinh tế ─────────────────────────────────────────────────────────────── */

/**
 * Spent / earned Coin against the reference band, both ends inside (PO 2026-11-29). Only where the ratio sits: learners
 * can spend last period's balance, so it does not say "dư" or "thiếu" Coin. null when no Coin was earned (no ratio).
 */
export function coinVerdict(coinIn: number, coinOut: number, t: StatsThresholds) {
  if (!coinIn) return null;
  const r = coinOut / coinIn;
  if (r < t.coinBandLow) return { ratio: r, state: 'below' as const, label: 'Tiêu dưới dải' };
  if (r > t.coinBandHigh) return { ratio: r, state: 'above' as const, label: 'Tiêu trên dải' };
  return { ratio: r, state: 'within' as const, label: 'Trong dải' };
}
export const COIN_BAND_NOTE = 'Người học có thể tiêu từ số dư kỳ trước, nên tỉ lệ này chưa đủ để kết luận dư hay thiếu Coin.';

/** Shares are of every Coin in, so `inBadges` (the "Thưởng huy hiệu" row) counts in the total. */
export function missionIncome(templates: MissionTemplate[] | undefined, inByMission: AdminAnalytics['economy']['inByMission'], inBadges = 0) {
  const total = sum(inByMission.map((m) => m.coin)) + inBadges;
  return inByMission
    .map((m) => {
      const t = templates?.find((x) => x.code === m.code);
      return { code: m.code, name: t?.name ?? m.code, id: t?.id, coin: m.coin, share: ratio(m.coin, total) };
    })
    .sort((a, b) => b.coin - a.coin);
}

/**
 * Purchases vs the previous window of the same length, by trendOf: 'few' = under trendMinPrev purchases before, shown as
 * two counts; 'none' = no purchase in either.
 */
export type Trend = 'up' | 'down' | 'flat' | 'new' | 'few' | 'none';
export interface ItemRow { item: AdminShopItemDTO; sale: DerivedSaleState; purchases: number; prevPurchases: number; coin: number; share: number; trend: Trend; unsold: boolean }

function itemTrend(purchases: number, prev: number, t: StatsThresholds): Trend {
  const r = trendOf(purchases, prev, t);
  if (r.kind !== 'change') return r.kind;
  return !r.flagged ? 'flat' : r.change > 0 ? 'up' : 'down';
}

/**
 * Every item that is on sale or sold something in the window, biggest Coin sink first.
 * Shares use all purchase Coin, so a sold item missing from the catalog still counts in the total.
 */
export function itemPerformance(items: AdminShopItemDTO[], sales: AdminAnalytics['economy']['sales'], now: Date, t: StatsThresholds) {
  const totalCoin = sum(sales.map((s) => s.coin));
  const byCode = new Map(sales.map((s) => [s.code, s]));
  const rows: ItemRow[] = items
    .map((item) => {
      const s = byCode.get(item.code);
      const sale = deriveSaleState(item, now);
      const purchases = s?.purchases ?? 0;
      const prev = s?.prevPurchases ?? 0;
      return { item, sale, purchases, prevPurchases: prev, coin: s?.coin ?? 0, share: ratio(s?.coin ?? 0, totalCoin), trend: itemTrend(purchases, prev, t), unsold: sale.state === 'ON_SALE' && !purchases };
    })
    .filter((r) => r.sale.state === 'ON_SALE' || byCode.has(r.item.code))
    .sort((a, b) => b.coin - a.coin || a.item.name.localeCompare(b.item.name, 'vi'));
  const byType: Record<ShopItemType, number> = { XP_BOOSTER: 0, STREAK_FREEZE: 0, AVATAR_FRAME: 0, CARD_FRAME: 0 };
  for (const r of rows) byType[r.item.type] += r.coin;
  return { rows, totalCoin, byType, unsold: rows.filter((r) => r.unsold).map((r) => r.item) };
}

/* ── Scan ────────────────────────────────────────────────────────────────── */

const FUNNEL = [
  { key: 'submitted', label: 'Gửi scan', hint: 'Mọi lượt gửi ảnh' },
  { key: 'withLabels', label: 'Có nhãn', hint: 'Xử lý xong và AI tìm thấy ít nhất một vật' },
  { key: 'withWord', label: 'Có từ', hint: 'Ít nhất một nhãn khớp từ trong từ điển' },
  { key: 'saved', label: 'Lưu thành từ học', hint: 'Người học lưu ít nhất một từ từ lượt scan' },
] as const;

/**
 * scan → có nhãn → có từ → lưu (review §3.2). `worst` = step with the lowest conversion from the previous one.
 * A step the server cannot measure yet (null, e.g. "saved") is left out rather than drawn as 0.
 */
export function funnelSteps(f: AdminAnalytics['scan']['funnel']) {
  const known = FUNNEL.filter((s) => f[s.key] !== null);
  const steps = known.map((s, i) => {
    const count = f[s.key] ?? 0;
    const prev = i ? f[known[i - 1].key] ?? 0 : count;
    return { ...s, count, fromStart: ratio(count, f.submitted), fromPrev: ratio(count, prev), lost: prev - count };
  });
  const worst = steps.slice(1).reduce((w, s, i) => (s.fromPrev < steps[w].fromPrev ? i + 1 : w), 1);
  return { steps, worst };
}

/* ── Xuất CSV ────────────────────────────────────────────────────────────── */

/** Shared with Nhật ký hoạt động; lives in lib/utils. */
export { toCsv } from '../../lib/utils';
