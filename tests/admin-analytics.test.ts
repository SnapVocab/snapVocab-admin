import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fixtureAnalytics } from '../src/domains/admin-analytics/fixtures';
import { fixtureList } from '../src/domains/admin-learners/fixtures';
import {
  cardBreakdown, change, coinVerdict, cohortWeek, funnelSteps, isSmallSample, itemPerformance, missionIncome, recall, rootAccuracy, streakDrop, sum, toCsv, topicAccuracy,
  wrongRateLow,
} from '../src/domains/admin-analytics/mappers';
import type { AdminShopItemDTO } from '../src/domains/shop/types';
import { analyticsKeys } from '../src/domains/admin-analytics/queries';
import { adminShopKeys, CATALOG_PARAMS } from '../src/domains/shop/queries';
import { missionKeys } from '../src/domains/admin-missions/queries';
import { AnalyticsPage } from '../src/features/analytics/AnalyticsPage';

const NOW = new Date('2026-10-19T02:30:00Z');
const T0 = '2026-10-01T00:00:00Z';
const item = (id: number, code: string, extra: Partial<AdminShopItemDTO> = {}) => ({
  id, version: 1, code, type: 'AVATAR_FRAME', behavior: 'EQUIP', name: `Khung ${id}`, status: 'PUBLISHED', purchasable: true,
  price: 500, availableFrom: null, availableUntil: null, publishedAt: T0, createdAt: T0, updatedAt: T0, ...extra,
}) as AdminShopItemDTO;

test('A1. fixtures add up: series follow the period, totals match their breakdowns and the Learners fixtures', async () => {
  const { data: learners } = await fixtureList({ size: 100 });
  const activated = learners.filter((l) => l.status !== 'PENDING');
  for (const days of [7, 30, 90] as const) {
    const a = await fixtureAnalytics(days);
    for (const s of [a.learning.daily, a.economy.daily, a.scan.daily]) assert.equal(s.length, days);
    assert.equal(a.retention.activated, activated.length);
    assert.equal(cardBreakdown(a.learning.cards).total, sum(activated.map((l) => l.wordsSaved)));
    assert.equal(sum(a.economy.daily.map((d) => d.coinOut)), sum(a.economy.sales.map((s) => s.coin)), 'Coin out = purchases');
    assert.equal(sum(a.economy.daily.map((d) => d.coinIn)), sum(a.economy.inByMission.map((m) => m.coin)) + a.economy.inBadges!, 'Coin in = mission + badge rewards (F1)');
    assert.ok(a.retention.currentReached!.every((x, i) => x <= a.retention.longestReached[i]), 'a chain alive today is never longer than the longest');
    assert.equal(a.economy.circulation, sum(activated.map((l) => l.coin)));
    const f = a.scan.funnel;
    assert.ok(f.submitted >= f.done && f.done >= f.withLabels && f.withLabels >= f.withWord && f.withWord >= f.saved, 'funnel never grows');
    assert.equal(sum(a.scan.errors.map((e) => e.count)), f.submitted - f.done);
    assert.ok(sum(a.retention.cohorts.map((c) => c.size)) <= activated.length);
    for (const c of a.retention.cohorts) assert.ok(c.active.every((x) => x <= c.size));
    assert.ok(a.retention.longestReached.every((x, i, xs) => i === 0 || x <= xs[i - 1]), 'longest streak curve never rises');
    const low = a.learning.hardWords.map((w) => wrongRateLow(w.wrong, w.answers));
    assert.ok(low.every((x, i) => i === 0 || x <= low[i - 1]), 'hard words in the backend order');
  }
});

test('A1b. hard-word order = Wilson lower bound (AdminAnalyticsHttpTest hardWordsRankByConfidentWrongRate…)', () => {
  // 18/20 ranks above 3/3, which ranks above 10/100, although 10 wrong > 3 wrong.
  assert.ok(wrongRateLow(18, 20) > wrongRateLow(3, 3) && wrongRateLow(3, 3) > wrongRateLow(10, 100));
  assert.equal(wrongRateLow(18, 20).toFixed(3), '0.699');
  assert.equal(wrongRateLow(0, 0), 0);
});

test('A2. funnel: conversions from start and from the previous step; worst step = lowest step conversion', () => {
  const { steps, worst } = funnelSteps({ submitted: 100, done: 95, withLabels: 90, withWord: 45, saved: 40 });
  assert.deepEqual(steps.map((s) => s.count), [100, 90, 45, 40]);
  assert.equal(steps[2].fromPrev, 0.5);
  assert.equal(steps[2].lost, 45);
  assert.equal(steps[3].fromStart, 0.4);
  assert.equal(steps[worst].key, 'withWord');
  // "saved" not measured yet (backend returns null): the step is left out, not drawn as 0 and never the worst.
  const unmeasured = funnelSteps({ submitted: 100, done: 95, withLabels: 90, withWord: 45, saved: null });
  assert.deepEqual(unmeasured.steps.map((s) => s.key), ['submitted', 'withLabels', 'withWord']);
  assert.equal(unmeasured.steps[unmeasured.worst].key, 'withWord');
});

test('A3. Coin verdict bands', () => {
  assert.equal(coinVerdict(1000, 300).state, 'surplus');
  assert.equal(coinVerdict(1000, 700).state, 'balanced');
  assert.equal(coinVerdict(1000, 950).state, 'short');
  assert.equal(coinVerdict(0, 0).ratio, 0);
});

test('A4. item performance: on-sale or sold items only, biggest sink first, unsold flagged, shares over all purchases', () => {
  const shop = [
    item(1, 'A'), item(2, 'B'), item(3, 'UNSOLD'),
    item(4, 'DRAFT_SOLD', { status: 'DRAFT' }), item(5, 'OLD', { status: 'ARCHIVED' }),
  ];
  const sales = [
    { code: 'A', purchases: 2, coin: 1000, prevPurchases: 4 },
    { code: 'B', purchases: 6, coin: 3000, prevPurchases: 2 },
    { code: 'DRAFT_SOLD', purchases: 1, coin: 500, prevPurchases: 0 },
    { code: 'GONE', purchases: 1, coin: 500, prevPurchases: 1 },
  ];
  const p = itemPerformance(shop, sales, NOW);
  assert.deepEqual(p.rows.map((r) => r.item.code), ['B', 'A', 'DRAFT_SOLD', 'UNSOLD']);
  assert.equal(p.totalCoin, 5000);
  assert.equal(p.rows[0].share, 0.6);
  assert.deepEqual(p.rows.map((r) => r.trend), ['up', 'down', 'new', 'none']);
  assert.deepEqual(p.unsold.map((i) => i.code), ['UNSOLD']);
  assert.equal(p.byType.AVATAR_FRAME, 4500);
});

test('A5. topics: hardest first, small samples last and never "khó"; roots aggregate their children', () => {
  const t = (topicId: number, rootId: number, answers: number, correct: number) => ({ collectionId: 1, rootId, rootName: `R${rootId}`, topicId, name: `T${topicId}`, answers, correct, learners: 3 });
  const rows = topicAccuracy([t(1, 10, 100, 80), t(2, 10, 100, 50), t(3, 20, 5, 0), t(4, 20, 40, 30)]);
  assert.deepEqual(rows.map((r) => r.topicId), [2, 4, 1, 3]);
  assert.deepEqual(rows.map((r) => r.hard), [true, false, false, false]);
  assert.equal(rows[3].small, true);
  assert.equal(rows[0].path, '/topics/1/10/2');
  const roots = rootAccuracy([t(1, 10, 100, 80), t(2, 10, 100, 50), t(4, 20, 40, 30)]);
  assert.deepEqual(roots.map((r) => [r.rootId, r.accuracy, r.hard]), [[10, 0.65, 1], [20, 0.75, 0]]);
});

test('A6. retention helpers: small-sample gate, week-N totals over cohorts that finished week N, biggest streak drop', () => {
  assert.equal(isSmallSample(44), true);
  assert.equal(isSmallSample(200), false);
  // Each cohort's last cell is the running week (F2): it does not count yet.
  const cohorts = [{ weekStart: '2026-09-01', size: 10, active: [9, 6, 4] }, { weekStart: '2026-09-08', size: 5, active: [5, 2] }, { weekStart: '2026-09-15', size: 4, active: [3] }];
  assert.deepEqual(cohortWeek(cohorts, 0), { active: 14, size: 15 });
  assert.deepEqual(cohortWeek(cohorts, 1), { active: 6, size: 10 });
  assert.deepEqual(cohortWeek(cohorts, 2), { active: 0, size: 0 });
  assert.deepEqual(streakDrop([40, 35, 20, 18, 18]), { from: 2, lost: 15 });
});

test('A6c. previous-window change and badge Coin in the Coin-in shares (B4, F1)', () => {
  assert.equal(change(120, 100), 0.2);
  assert.equal(change(80, 100), -0.2);
  assert.equal(change(5, 0), null); // no base: no percentage
  assert.equal(change(5, undefined), null); // older backend
  const rows = missionIncome(undefined, [{ code: 'A', coin: 300 }, { code: 'B', coin: 100 }], 100);
  assert.deepEqual(rows.map((r) => [r.code, r.share]), [['A', 0.6], ['B', 0.2]]);
});

test('A6b. recall reads later reviews only; no ratings from an older server is null, not 0%', () => {
  const r = recall({ again: 3, hard: 2, good: 10, easy: 5, firstReviews: 40, unrated: 7 })!;
  assert.equal(r.rated, 20);
  assert.equal(r.rate, 0.85);
  assert.equal(r.small, false);
  assert.deepEqual(r.rows.map((x) => [x.label, x.count]), [['Quên', 3], ['Khó', 2], ['Tốt', 10], ['Dễ', 5]]);
  assert.equal(recall({ again: 1, hard: 0, good: 2, easy: 0, firstReviews: 0, unrated: 0 })!.small, true);
  assert.equal(recall({ again: 0, hard: 0, good: 0, easy: 0, firstReviews: 4, unrated: 9 })!.rate, 0);
  assert.equal(recall(undefined), null);
});

test('A7. CSV quotes every cell, doubles quotes, starts with a BOM', () => {
  assert.equal(toCsv([['a', 'b "c"'], [1, 'x,y']]), '﻿"a","b ""c"""\r\n"1","x,y"');
});

test('A8. every tab renders from cached data: findings sit in the data, rows link out, no advice boxes, no raw codes, no out-of-scope concepts', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(analyticsKeys.byDays(30), await fixtureAnalytics(30));
  client.setQueryData(adminShopKeys.list(CATALOG_PARAMS), { data: [item(1, 'XP_BOOSTER_X2_30M', { type: 'XP_BOOSTER', name: 'Booster x2' }), item(2, 'FRAME_LEGENDARY', { name: 'Khung Huyền Thoại' })], meta: { page: 0, size: 100, total: 2, pages: 1 } });
  client.setQueryData(missionKeys.list, []);
  const render = (sub: string) => renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(AnalyticsPage, { sub })));
  const expect: Record<string, string[]> = {
    // Hard words open the Dictionary from the word itself; topics open from their rows.
    // Abandoned quizzes are counted next to the answers (DDR-ANL-02).
    learning: ['Học trong 30 ngày', 'Người học mỗi ngày', 'Nhớ khi ôn', 'Mức chấm', 'Trạng thái thẻ', 'Độ chính xác quiz theo nhóm chủ đề', 'Chủ đề khó', 'Từ hay sai và hay quên', 'Phrasal Verb', 'href="/dictionary/', 'href="/topics/', 'Quiz bỏ dở', 'tự hủy'],
    // The biggest streak drop is a computed finding: it must still be on the page.
    // B3: chains alive today and Streak Freeze days (PD-SF approved 2026-10-21, so no longer out of scope).
    retention: ['Mẫu nhỏ', 'Cohort theo tuần đăng ký', 'Chuỗi học đi được bao xa', 'Rơi nhiều nhất', 'Nhóm cần chú ý', 'Đang giữ chuỗi', 'đang giữ', 'Ngày dùng Streak Freeze'],
    // ADMIN_ADJUSTMENT stays reachable for support, as a tooltip only. F1: badge Coin is a Coin-in row.
    economy: ['Cân bằng Coin', 'Nguồn Coin vào', 'Thưởng huy hiệu', 'Coin tiêu theo loại vật phẩm', 'Hiệu quả vật phẩm', 'chưa ai mua trong 30 ngày', 'Ngày tiêu nhiều nhất', 'title="ADMIN_ADJUSTMENT', 'so với 30 ngày trước'],
    // The worst funnel step is marked in the funnel; AI Scan is a plain link (label mapping is not built).
    scan: ['Phễu scan → từ học', 'mất nhiều nhất', 'Độ tin cậy nhãn', 'Thời gian xử lý và lỗi', 'Nhãn chưa có từ', 'Hàng đợi đầy', 'href="/ai-scan"'],
  };
  for (const [tab, strings] of Object.entries(expect)) {
    const html = render(tab);
    for (const s of [...strings, 'Học tập', 'Giữ chân', 'Kinh tế', 'Scan']) assert.ok(html.includes(s), `${tab}: ${s}`);
    for (const s of ['CEFR', 'Leitner', 'Gems', 'League', 'Doanh thu', 'Gemini', 'GPU', 'R2']) assert.ok(!html.includes(s), `${tab}: ${s}`);
    // design.md §3.7: no appended advice boxes, no fake "map label" action, no enum shown as visible text.
    for (const s of ['Nên làm', 'Chẩn đoán', 'Gán nhãn → từ', 'Gán từ', '>AI_QUEUE_FULL<', '>ADMIN_ADJUSTMENT<', '>MISSION_REWARD<', 'NEW ·']) assert.ok(!html.includes(s), `${tab}: ${s}`);
    // AC-ANL-08: the analytics API is real by default, so no tab says its numbers are samples.
    assert.ok(!html.includes('Dữ liệu mẫu'), `${tab}: sample-data notice`);
  }
});
