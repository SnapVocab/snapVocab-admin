import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { checkOutcome, DEFAULT_THRESHOLDS, missionState, NOT_MEASURED_LABEL, openIssues, p95State, RATE_STATE_LABEL, rateState, recentChanges, runChecks, scanErrorState, signed, SUGGESTED, verdict, wilson, type Check } from '../src/domains/admin-overview/mappers';
import { fixtureOverview } from '../src/domains/admin-overview/fixtures';
import { fixtureAnalytics } from '../src/domains/admin-analytics/fixtures';
import { fixtureList } from '../src/domains/admin-learners/fixtures';
import type { MissionTemplate } from '../src/domains/admin-missions/types';
import type { AdminShopItemDTO } from '../src/domains/shop/types';
import { missionKeys } from '../src/domains/admin-missions/queries';
import { adminShopKeys, CATALOG_PARAMS } from '../src/domains/shop/queries';
import { overviewKeys } from '../src/domains/admin-overview/queries';
import { analyticsKeys } from '../src/domains/admin-analytics/queries';
import { contentKeys } from '../src/domains/admin-content/queries';
import { DashboardPage } from '../src/features/dashboard/DashboardPage';
import { isBlankValue } from '../src/lib/utils';

const NOW = new Date('2026-10-19T02:30:00Z');
const T0 = '2026-10-01T00:00:00Z';
const DAY = 86_400_000;
const at = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();

const tpl = (id: number, code: string, extra: Partial<MissionTemplate> = {}): MissionTemplate => ({
  id, code, name: code, description: '', category: 'QUIZ', triggerEvent: 'QUIZ_COMPLETED', minQuizAccuracyPercent: null, quizRequestedCount: 5,
  targetValue: 1, rewardCoin: 15, rewardXp: 30, rewardItemCode: null, rewardItemFallbackCoin: null, weight: 1, eligibilityRule: 'NONE',
  isActive: true, version: 1, createdAt: T0, updatedAt: T0, ...extra,
});
/** Valid catalog shaped like MissionCatalogSeeder: 4 core + 1 slot-5 template, 70 Coin/day. */
const seed = [
  tpl(1, 'ADD_5_WORDS', { category: 'VOCABULARY', triggerEvent: 'TOPIC_ITEM_CREATED', name: 'Góp Nhặt Từ Mới' }),
  tpl(2, 'QUIZ_SCORE_80'), tpl(3, 'FINISH_2_SHORT_QUIZZES'), tpl(4, 'PERFECT_MINI_QUIZ', { name: 'Quiz Ngắn Hoàn Hảo' }),
  tpl(5, 'KEEP_DAILY_STREAK', { category: 'RETENTION', triggerEvent: 'LEARNING_ACTIVITY_RECORDED', rewardCoin: 10 }),
];
const item = (id: number, extra: Partial<AdminShopItemDTO> = {}) => ({
  id, version: 1, code: `ITEM_${id}`, type: 'AVATAR_FRAME', behavior: 'EQUIP', name: `Khung ${id}`, status: 'PUBLISHED', purchasable: true,
  price: 500 + id * 50, availableFrom: null, availableUntil: null, publishedAt: T0, createdAt: T0, updatedAt: T0, ...extra,
}) as AdminShopItemDTO;
const shop = [item(1), item(2), item(3)];
const issue = (checks: Check[], id: string) => checks.find((c) => c.id === id)!.issue;

test('O1. healthy real catalogs pass every NOW rule, and each rule is listed', () => {
  const checks = runChecks({ missions: seed, shop, now: NOW });
  assert.deepEqual(checks.map((c) => c.id), ['mission-invariant', 'mission-reward-item', 'mission-budget', 'shop-ending', 'shop-price', 'shop-stale-draft']);
  assert.ok(checks.every((c) => c.scope === 'NOW' && c.issue === null));
  // A source that has not loaded contributes no rule (no false "all clear" for it).
  assert.deepEqual(runChecks({ shop, now: NOW }).map((c) => c.area), ['SHOP', 'SHOP', 'SHOP']);
});

test('O2. mission catalog: invariant, reward item status, Coin/day budget', () => {
  assert.equal(issue(runChecks({ missions: seed.slice(1), now: NOW }), 'mission-invariant')!.severity, 'danger');
  assert.match(issue(runChecks({ missions: seed.map((t) => ({ ...t, isActive: false })), now: NOW }), 'mission-invariant')!.title, /Chưa kích hoạt/);

  const withReward = (code: string, isActive = true) => [...seed, tpl(6, 'BUY_SHOP_ITEM', { category: 'SHOP', triggerEvent: 'SHOP_ITEM_PURCHASED', eligibilityRule: 'HAS_PURCHASABLE_ITEM', rewardItemCode: code, rewardItemFallbackCoin: 20, isActive })];
  const catalog = [...shop, item(7, { status: 'DRAFT' }), item(8, { status: 'ARCHIVED' })];
  const missing = issue(runChecks({ missions: withReward('NOPE'), shop: catalog, now: NOW }), 'mission-reward-item')!;
  assert.equal(missing.severity, 'danger');
  assert.equal(missing.path, '/missions/6');
  assert.match(missing.detail, /không tồn tại/);
  assert.match(issue(runChecks({ missions: withReward('ITEM_7'), shop: catalog, now: NOW }), 'mission-reward-item')!.detail, /Coin dự phòng/);
  assert.equal(issue(runChecks({ missions: withReward('ITEM_8'), shop: catalog, now: NOW }), 'mission-reward-item')!.severity, 'info');
  assert.equal(issue(runChecks({ missions: withReward('ITEM_1'), shop: catalog, now: NOW }), 'mission-reward-item'), null);
  assert.equal(issue(runChecks({ missions: withReward('NOPE', false), shop: catalog, now: NOW }), 'mission-reward-item'), null);

  const rich = seed.map((t) => ({ ...t, rewardCoin: 40 }));
  assert.match(issue(runChecks({ missions: rich, now: NOW }), 'mission-budget')!.title, /200 Coin/);
});

test('O3. shop: ending soon, off-band price, stale drafts', () => {
  const ending = runChecks({ shop: [...shop, item(4, { availableUntil: at(1) }), item(5, { availableUntil: at(5) }), item(6, { availableUntil: at(-1) })], now: NOW });
  const e = issue(ending, 'shop-ending')!;
  assert.match(e.title, /^2 vật phẩm/); // the ended one is not "ending soon"
  assert.equal(e.severity, 'warning'); // the soonest ends within 2 days
  assert.equal(issue(runChecks({ shop: [...shop, item(5, { availableUntil: at(5) })], now: NOW }), 'shop-ending')!.path, '/shop/5');

  const price = issue(runChecks({ shop: [...shop, item(9, { price: 5000 })], now: NOW }), 'shop-price')!;
  assert.match(price.detail, /Khung 9: 5000 Coin, cao/);
  assert.equal(price.path, '/shop/9');

  const drafts = runChecks({ shop: [...shop, item(10, { status: 'DRAFT', updatedAt: at(-20) }), item(11, { status: 'DRAFT', updatedAt: at(-3) })], now: NOW });
  assert.equal(issue(drafts, 'shop-stale-draft')!.path, '/shop/10');
});

test('O4. overview fixture agrees with the Learners fixture and drives the MOCK rules', async () => {
  const o = await fixtureOverview();
  const { summary } = await fixtureList({ size: 100 });
  assert.equal(o.learners.activated, summary.total - summary.pending);
  assert.equal(o.learners.active7d, summary.active7d);
  assert.ok(o.learners.activeToday <= o.learners.active7d);
  for (const series of [o.learners.daily, o.scan.daily, o.economy.daily]) assert.equal(series.length, 14);
  assert.equal(o.scan.daily.at(-1)!.done + o.scan.daily.at(-1)!.failed, o.scan.today.total);
  assert.equal(o.scan.errors7d.reduce((s, e) => s + e.count, 0), o.scan.daily.slice(-7).reduce((s, d) => s + d.failed, 0));

  const checks = runChecks({ missions: seed, shop, overview: o, overviewSample: true, now: NOW });
  const open = openIssues(checks);
  // K-05: 3/31 scan errors and 22/117 completions are not conclusive against the 5% / 25% hints (Wilson 95%).
  assert.deepEqual(open.map((c) => c.id).sort(), ['scan-queue', 'scan-unmapped']);
  assert.ok(open.every((c) => c.scope === 'MOCK'));
  assert.equal(issue(checks, 'scan-p95'), null);
  assert.equal(checkOutcome(checks.find((c) => c.id === 'scan-errors')!), 'INCONCLUSIVE');
  assert.equal(checkOutcome(checks.find((c) => c.id === 'mission-completion')!), 'INCONCLUSIVE');
  const clearlyLow = { ...o, missions: o.missions.map((m) => (m.code === 'PERFECT_MINI_QUIZ' ? { ...m, completed7d: 10 } : m)) };
  const low = issue(runChecks({ missions: seed, overview: clearlyLow, now: NOW }), 'mission-completion')!;
  assert.match(low.detail, /Quiz Ngắn Hoàn Hảo: 8,5% \(10\/117, khoảng tin cậy 95% dưới 25%\)/);
  assert.equal(low.path, '/missions/4');
  assert.match(issue(checks, 'scan-unmapped')!.title, /^3 nhãn/);
  // AC-DASH-07: the same numbers from the real API are real alerts.
  assert.ok(openIssues(runChecks({ missions: seed, shop, overview: o, now: NOW })).every((c) => c.scope === 'NOW'));
});

test('O4b. K-05: rates state how sure they are; p95 needs 20 finished scans', async () => {
  // WI-03 acceptance: no scan → NO_DATA; mission 1/1 → INCONCLUSIVE; production 29/10–08/11, 4/29 errors → VIOLATION (5,5–30,6%).
  assert.equal(rateState(0, 0, 0.05, 'above'), 'NO_DATA');
  assert.equal(rateState(1, 1, 0.25, 'below'), 'INCONCLUSIVE');
  assert.equal(rateState(4, 29, 0.05, 'above'), 'VIOLATION');
  assert.deepEqual(wilson(4, 29).map((x) => Math.round(x * 1000) / 10), [5.5, 30.6]);
  assert.equal(rateState(0, 100, 0.05, 'above'), 'OK');
  assert.equal(rateState(10, 117, 0.25, 'below'), 'VIOLATION');

  const o = await fixtureOverview();
  const today = (total: number, failed: number, p95Ms: number | null) => ({
    ...o, scan: { ...o.scan, today: { ...o.scan.today, total, failed, p95Ms }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: total - failed, failed }] },
  });
  const p95 = (x: typeof o) => issue(runChecks({ overview: x, now: NOW }), 'scan-p95');
  assert.equal(p95(today(19, 0, 30_000)), null); // 19 finished: the "p95" is the slowest one
  assert.equal(p95(today(20, 0, 30_000))!.severity, 'warning');
  const errors = issue(runChecks({ overview: today(29, 4, null), now: NOW }), 'scan-errors')!;
  assert.match(errors.detail, /4\/29 lượt lỗi, khoảng tin cậy 95% 5,5%–30,6%/);
  // F3: 1 failed of 1 has a Wilson floor of 20.7%, above "danger"; under 20 scans the rule does not judge at all.
  const errorsRule = (x: typeof o) => runChecks({ overview: x, now: NOW }).find((c) => c.id === 'scan-errors')!;
  assert.equal(checkOutcome(errorsRule(today(1, 1, null))), 'INCONCLUSIVE');
  assert.equal(checkOutcome(errorsRule(today(19, 19, null))), 'INCONCLUSIVE');
  assert.equal(errorsRule(today(20, 20, null)).issue!.severity, 'danger');
  assert.equal(scanErrorState(0, 0), 'NO_DATA');
});

test('O4c. K-05: the rule list, its counts and the KPI cells classify a rule the same way', async () => {
  const o = await fixtureOverview();
  const scenario = (total: number, failed: number, p95Ms: number | null, missions = o.missions) => ({
    ...o, missions,
    scan: { ...o.scan, today: { ...o.scan.today, total, failed, p95Ms }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: total - failed, failed }] },
  });
  const outcomes = (x: typeof o) => Object.fromEntries(runChecks({ overview: x, now: NOW }).map((c) => [c.id, checkOutcome(c)]));
  const noMissions = o.missions.map((m) => ({ ...m, assigned7d: 0, completed7d: 0 }));

  // Empty: nothing can be judged, so nothing passes.
  const empty = outcomes(scenario(0, 0, null, noMissions));
  assert.deepEqual([empty['scan-errors'], empty['scan-p95'], empty['mission-completion']], ['NO_DATA', 'NO_DATA', 'NO_DATA']);
  // Few samples: undecided, not passed.
  const few = outcomes(scenario(19, 0, 30_000));
  assert.deepEqual([few['scan-errors'], few['scan-p95']], ['INCONCLUSIVE', 'INCONCLUSIVE']);
  // Enough samples: a real verdict either way.
  assert.deepEqual([outcomes(scenario(29, 4, 30_000))['scan-errors'], outcomes(scenario(29, 4, 30_000))['scan-p95']], ['VIOLATION', 'VIOLATION']);
  assert.deepEqual([outcomes(scenario(100, 0, 3_000))['scan-errors'], outcomes(scenario(100, 0, 3_000))['scan-p95']], ['PASS', 'PASS']);
});

test('O4d. WI-03 W1/W3: status words never sit in a truncated value line, and every verdict names its suggested threshold', async () => {
  assert.equal(p95State(null, 0), 'NO_DATA');
  assert.equal(p95State(null, 25), 'NO_DATA'); // no p95 from the API is never a pass
  assert.equal(p95State(30_000, 19), 'INCONCLUSIVE');
  assert.equal(p95State(30_000, 20), 'VIOLATION');
  assert.equal(p95State(10_000, 20), 'OK'); // ≤ threshold
  const sp = (s: string) => s.replace(/ /g, ' '); // thresholds use no-break spaces
  assert.equal(sp(verdict('VIOLATION', SUGGESTED.scanP95)), 'Vi phạm · ngưỡng gợi ý ≤ 10 giây');
  assert.equal(sp(verdict('OK', SUGGESTED.scanError)), 'Đạt · ngưỡng gợi ý lỗi ≤ 5%');
  // PO 21/11: no event → "Chưa có dữ liệu"; events but no value from the server → "Chưa đo được".
  assert.equal(verdict('NO_DATA', SUGGESTED.scanP95), 'Chưa có dữ liệu');
  assert.equal(verdict('NO_DATA', SUGGESTED.scanP95, 25), NOT_MEASURED_LABEL);
  assert.equal(NOT_MEASURED_LABEL, 'Chưa đo được');

  const o = await fixtureOverview();
  // PO 20/11: enough finished scans but no p95 from the API is "Chưa đo được", never "Đạt".
  const missing = { ...o, scan: { ...o.scan, today: { ...o.scan.today, total: 25, failed: 0, p95Ms: null }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: 25, failed: 0 }] } };
  const p95Check = runChecks({ overview: missing, now: NOW }).find((c) => c.id === 'scan-p95')!;
  assert.equal(checkOutcome(p95Check), 'NO_DATA');

  // The headline value lines hold a number or "—"; a state word there was what got cut ("Chưa đo đ…").
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(overviewKeys.all, o);
  client.setQueryData(analyticsKeys.byDays(30), await fixtureAnalytics(30));
  const page = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  const states = Object.values(RATE_STATE_LABEL);
  for (const [, value] of page.matchAll(/class="(?:truncate text-base|whitespace-nowrap text-figure|mt-1 block whitespace-nowrap text-2xl)[^"]*">([^<]*)</g)) {
    assert.ok(!states.includes(value), `state "${value}" in a value line`);
  }
});

test('O4e. PO 2026-11-29: 1–19 given is "Chưa kết luận", only 0 is "Chưa có dữ liệu"; a quiet day is one line; work comes first', async () => {
  assert.equal(missionState(0, 0, DEFAULT_THRESHOLDS), 'NO_DATA');
  assert.equal(missionState(0, 5, DEFAULT_THRESHOLDS), 'INCONCLUSIVE'); // 0/5 is not judged either
  assert.equal(missionState(19, 19, DEFAULT_THRESHOLDS), 'INCONCLUSIVE');
  assert.equal(missionState(2, 20, DEFAULT_THRESHOLDS), 'INCONCLUSIVE'); // 10%, but the interval reaches 30%
  assert.equal(missionState(1, 30, DEFAULT_THRESHOLDS), 'VIOLATION'); // upper bound 16,7%
  const o = await fixtureOverview();
  const rule = (missions: typeof o.missions) => runChecks({ overview: { ...o, missions }, now: NOW }).find((c) => c.id === 'mission-completion')!;
  // The bug: no template reaching 20 used to make the whole rule "Chưa có dữ liệu".
  assert.equal(checkOutcome(rule(o.missions.map((m) => ({ ...m, assigned7d: 7, completed7d: 1 })))), 'INCONCLUSIVE');
  assert.equal(checkOutcome(rule(o.missions.map((m) => ({ ...m, assigned7d: 0, completed7d: 0 })))), 'NO_DATA');
  // Thresholds come from the API when it sends them.
  assert.equal(checkOutcome(rule([{ code: 'X', assigned7d: 40, completed7d: 4 }])), 'VIOLATION');
  const lenient = { ...o, missions: [{ code: 'X', assigned7d: 40, completed7d: 4 }], thresholds: { ...DEFAULT_THRESHOLDS, missionMinRate: 0.05 } };
  assert.equal(checkOutcome(runChecks({ overview: lenient, now: NOW }).find((c) => c.id === 'mission-completion')!), 'INCONCLUSIVE');

  // PO 2026-12-10: no "Cần xử lý", no internal-accounts banner, no tabs; the description names the excluded accounts.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(overviewKeys.all, { ...o, internalExcluded: 3 });
  client.setQueryData(analyticsKeys.byDays(30), await fixtureAnalytics(30));
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  // Every assert.ok has a message: without one, a failure under tsx hangs while Node reads the source for the expression.
  assert.ok(html.includes('không tính tài khoản quản trị và 3 tài khoản nội bộ'), 'internal accounts said in the description');
  for (const x of ['Cần xử lý', 'Quy tắc đã kiểm', 'Số liệu đang bao gồm tài khoản nội bộ', 'role="tablist"']) assert.ok(!html.includes(x), `removed: ${x}`);
  assert.ok(html.indexOf('Chỉ số chính') < html.indexOf('Người học mỗi ngày'), 'the headline numbers before the learning blocks');
});

test('O5. open issues: most severe first, real before sample at the same severity', () => {
  const c = (id: string, scope: 'NOW' | 'MOCK', severity: 'danger' | 'warning' | 'info' | null): Check =>
    ({ id, area: 'SHOP', scope, rule: id, issue: severity && { severity, title: id, detail: '', cta: '', path: '/' } });
  const sorted = openIssues([c('a', 'MOCK', 'info'), c('b', 'MOCK', 'warning'), c('ok', 'NOW', null), c('d', 'NOW', 'warning'), c('e', 'NOW', 'danger')]);
  assert.deepEqual(sorted.map((x) => x.id), ['e', 'd', 'b', 'a']);
});

test('O6. recent changes: newest first; "edited" only when it is later than the last lifecycle step', () => {
  const events = recentChanges(
    [item(1, { createdAt: at(-5), publishedAt: at(-4), updatedAt: at(-4) }), item(2, { status: 'DRAFT', publishedAt: null, createdAt: at(-3), updatedAt: at(-1) })],
    [tpl(4, 'Q', { createdAt: at(-9), updatedAt: at(-2), version: 3 })],
  );
  assert.deepEqual(events.map((e) => `${e.code}:${e.event}`), ['ITEM_2:Sửa gần nhất', 'Q:Sửa gần nhất', 'ITEM_2:Tạo bản nháp', 'ITEM_1:Phát hành', 'ITEM_1:Tạo bản nháp', 'Q:Tạo mẫu']);
  assert.equal(events[1].path, '/missions/4');
  assert.equal(recentChanges(shop, seed, 3).length, 3);
});

test('O7. page renders every layer from cached data, no sample-data marks on the real API, no raw codes or out-of-scope concepts', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(missionKeys.list, seed);
  client.setQueryData(adminShopKeys.list(CATALOG_PARAMS), { data: shop, meta: { page: 0, size: 100, total: 3, pages: 1 } });
  client.setQueryData(overviewKeys.all, await fixtureOverview());
  client.setQueryData(analyticsKeys.byDays(30), await fixtureAnalytics(30));
  client.setQueryData(contentKeys.collections, [{ id: 1, name: 'Oxford 3000', translation: null, type: 'SYSTEM', ownerId: null, createdAt: T0, updatedAt: T0 }]);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  for (const x of ['Chỉ số chính', 'Học trong 30 ngày', 'Người học mỗi ngày', 'Hôm nay', 'Nhiệm vụ xong', 'Nhớ khi ôn']) assert.ok(html.includes(x), x);
  // AC-DASH-07: the APIs are real by default, so no notice says "mẫu" (O4 covers fixtures).
  for (const x of ['Dữ liệu mẫu', ' · dữ liệu mẫu', '(mẫu)']) assert.ok(!html.includes(x), x);
  for (const x of ['CEFR', 'SLA', 'Gems', 'League', 'R2', 'Snapshot']) assert.ok(!html.includes(x), x);
  // design.md §3.7: enums and spec references never show as visible text (a code may sit in a tooltip).
  for (const x of ['invariant', 'design.md', '>MISSION_REWARD', '>ADMIN_ADJUSTMENT']) assert.ok(!html.includes(x), x);
  // PO 2026-12-10: the Giữ chân / LiveOps / Scan sections and the old 14-day bands are gone.
  for (const x of ['Cân bằng Coin', 'Cohort theo tuần đăng ký', 'Lượt scan', 'Vận hành scan', 'Bán chạy 30 ngày', 'Kinh tế Coin', 'Thay đổi gần đây']) assert.ok(!html.includes(x), `removed: ${x}`);
});

test('O9. sparse data (PO 21/11): zero, no data and not measured stay apart; empty blocks say so in one line with their dates', async () => {
  // Counted zeros and blanks are drawn light; real numbers are not.
  for (const v of [0, '0', '0 lần', '0%', '—']) assert.ok(isBlankValue(v), String(v));
  for (const v of [1, '10', '+50', '0,5%', '2,4 giây']) assert.ok(!isBlankValue(v), String(v));
  assert.equal(signed(0, '−'), '0'); // never "−0"
  assert.equal(signed(350, '−'), '−350');

  const o = await fixtureOverview();
  const a = await fixtureAnalytics(30);
  const zero = <T extends object>(xs: T[], keys: (keyof T)[]) => xs.map((x) => ({ ...x, ...Object.fromEntries(keys.map((k) => [k, 0])) }));
  const empty = {
    ...o,
    learners: { ...o.learners, activeToday: 0, active7d: 0, daily: zero(o.learners.daily, ['active']) },
    scan: { ...o.scan, today: { total: 0, failed: 0, p50Ms: null, p95Ms: null, queueFull: 0, quotaHit: 0 }, daily: zero(o.scan.daily, ['done', 'failed']), errors7d: [] },
    unmappedLabels: [],
    economy: { ...o.economy, daily: zero(o.economy.daily, ['coinIn', 'coinOut']) },
  };
  const quiet = {
    ...a,
    learning: { ...a.learning, learners: 0, daily: zero(a.learning.daily, ['reviews', 'newWords', 'quizAnswers', 'quizCorrect', 'learners', 'rated', 'recalled']) },
    economy: { ...a.economy, daily: zero(a.economy.daily, ['coinIn', 'coinOut']), inByMission: [], inBadges: 0, sales: [] },
    scan: { ...a.scan, daily: zero(a.scan.daily, ['done', 'failed']), funnel: { submitted: 0, done: 0, withLabels: 0, withWord: 0, saved: null }, errors: [], unmappedLabels: [], latency: { p50Ms: null, p95Ms: null, p99Ms: null } },
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(missionKeys.list, seed);
  client.setQueryData(overviewKeys.all, empty);
  client.setQueryData(analyticsKeys.byDays(30), quiet);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  const first = a.learning.daily[0].date, last = a.learning.daily.at(-1)!.date;
  const span = `30 ngày (${first.slice(8, 10)}/${first.slice(5, 7)}–${last.slice(8, 10)}/${last.slice(5, 7)})`;
  assert.ok(html.includes(`Không có người học nào học trong ${span}`), 'empty learners chart says so with its dates');
  assert.ok(!html.includes('−0') && !html.includes('Dư Coin'), 'no signed zero, no Coin verdict without Coin earned');
  assert.ok(!html.includes('<svg viewBox="0 0 100 100"'), 'no chart drawn from zeros');
  // The headline says why a rate is blank instead of drawing 0%: no Coin earned.
  assert.ok(html.includes('Không có Coin nào được phát trong kỳ') && !html.includes('>0%<'), 'blank rates in the headline');
});
