import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { checkOutcome, DEFAULT_THRESHOLDS, missionState, NOT_MEASURED_LABEL, openIssues, p95State, RATE_STATE_LABEL, rateState, recentChanges, runChecks, scanErrorState, signed, SUGGESTED, verdict, wilson, type Check } from '../src/domains/admin-overview/mappers';
import { fixtureOverview } from '../src/domains/admin-overview/fixtures';
import { fixtureAnalytics } from '../src/domains/admin-analytics/fixtures';
import { ScanTab } from '../src/features/analytics/tabs';
import { fixtureList } from '../src/domains/admin-learners/fixtures';
import type { MissionTemplate } from '../src/domains/admin-missions/types';
import type { AdminShopItemDTO } from '../src/domains/shop/types';
import { missionKeys } from '../src/domains/admin-missions/queries';
import { adminShopKeys, CATALOG_PARAMS } from '../src/domains/shop/queries';
import { overviewKeys } from '../src/domains/admin-overview/queries';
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

  // An empty database shows no "Đạt" anywhere and says "Chưa có dữ liệu" (nothing happened, so nothing to compute from).
  const empty = {
    ...o,
    scan: { ...o.scan, today: { total: 0, failed: 0, p50Ms: null, p95Ms: null, queueFull: 0, quotaHit: 0 }, daily: o.scan.daily.map((d) => ({ ...d, done: 0, failed: 0 })), errors7d: [] },
    missions: o.missions.map((m) => ({ ...m, assigned7d: 0, completed7d: 0 })),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(missionKeys.list, seed);
  client.setQueryData(overviewKeys.all, empty);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  assert.ok(html.includes(RATE_STATE_LABEL.NO_DATA));
  assert.ok(!html.includes(`${RATE_STATE_LABEL.OK} ·`) && !html.includes(`· ${RATE_STATE_LABEL.OK}`), 'no OK state on an empty database');
  assert.ok(!/>100%</.test(html), 'no 100% success out of zero scans');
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

  // The rendered list uses the same classification: one marker per rule, and the header counts only PASS as "đạt".
  const render = (x: typeof o) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(missionKeys.list, seed);
    client.setQueryData(adminShopKeys.list(CATALOG_PARAMS), { data: shop, meta: { page: 0, size: 100, total: 3, pages: 1 } });
    client.setQueryData(overviewKeys.all, x);
    return renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  };
  for (const x of [scenario(0, 0, null, noMissions), scenario(19, 0, 30_000), scenario(29, 4, 30_000)]) {
    const html = render(x);
    const checks = runChecks({ missions: seed, shop, overview: x, now: NOW });
    for (const c of checks) assert.ok(html.includes(`data-outcome="${checkOutcome(c)}"`), `${c.id} rendered as ${checkOutcome(c)}`);
    const pass = checks.filter((c) => checkOutcome(c) === 'PASS').length;
    assert.match(html, new RegExp(`${checks.length} quy tắc · ${pass} đạt`));
    assert.equal((html.match(/data-outcome="PASS"/g) ?? []).length, pass);
    // The header groups add up to the total: every rule is counted once, none is left out.
    const header = html.match(/(\d+) quy tắc · ([^<]+)<\/span><\/summary>/)!;
    const groups = [...header[2].matchAll(/(\d+) (đạt|vi phạm|chưa kết luận|chưa có dữ liệu)/g)];
    assert.equal(groups.reduce((s, g) => s + Number(g[1]), 0), Number(header[1]), header[0]);
    assert.equal(groups.length, header[2].split(' · ').length, `every group is a known state: ${header[2]}`);
    for (const [label, outcome] of [['vi phạm', 'VIOLATION'], ['chưa kết luận', 'INCONCLUSIVE'], ['chưa có dữ liệu', 'NO_DATA']] as const) {
      const n = checks.filter((c) => checkOutcome(c) === outcome).length;
      assert.equal(Number(groups.find((g) => g[2] === label)?.[1] ?? 0), n, `${label} count`);
    }
  }
  const emptyHtml = render(scenario(0, 0, null, noMissions));
  assert.match(emptyHtml, /3 chưa có dữ liệu/);
  assert.ok(!emptyHtml.includes('tất cả đạt'));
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
  const a = await fixtureAnalytics(30);
  const states = Object.values(RATE_STATE_LABEL);
  const html = (total: number, failed: number, p95Ms: number | null) => {
    const x = { ...o, scan: { ...o.scan, today: { ...o.scan.today, total, failed, p95Ms }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: total - failed, failed }] } };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(overviewKeys.all, x);
    const done = total - failed;
    const y = { ...a, scan: { ...a.scan, funnel: { ...a.scan.funnel, submitted: total, done }, daily: a.scan.daily.map((d, i, all) => (i === all.length - 1 ? { ...d, done, failed } : { ...d, done: 0, failed: 0 })), latency: { ...a.scan.latency, p95Ms } } };
    return renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)))
      + renderToStaticMarkup(React.createElement(ScanTab, { a: y, now: NOW }));
  };
  // The five integration scenarios (seed.sql): empty, few, enough + violation, enough + pass, slow but few.
  for (const [total, failed, p95Ms] of [[0, 0, null], [5, 0, 6_000], [60, 15, 19_600], [100, 0, 5_800], [5, 0, 18_000]] as const) {
    const page = html(total, failed, p95Ms);
    // Mini and KPI value lines hold a number or "—"; a state word there was what got cut ("Chưa đo đ…").
    for (const [, value] of page.matchAll(/class="(?:truncate text-base|whitespace-nowrap text-figure)[^"]*">([^<]*)</g)) {
      assert.ok(!states.includes(value), `state "${value}" in a value line (${total}/${failed})`);
    }
    // A verdict word always comes with "ngưỡng gợi ý", except the two blanks, which compare nothing.
    for (const state of ['Vi phạm', 'Đạt', 'Chưa kết luận']) {
      for (const m of page.matchAll(new RegExp(`>([^<]*?)${state} · ([^<]*)<`, 'g'))) assert.match(m[2], /^ngưỡng gợi ý /, m[0]);
    }
    assert.ok(!/phê duyệt/i.test(page));
  }
  // S5: 18 s over 5 scans is not a percentile, so it is neither red nor a violation.
  // PO 20/11: enough finished scans but no p95 from the API is "Chưa đo được" everywhere, never "Đạt".
  const missing = { ...o, scan: { ...o.scan, today: { ...o.scan.today, total: 25, failed: 0, p95Ms: null }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: 25, failed: 0 }] } };
  const p95Check = runChecks({ overview: missing, now: NOW }).find((c) => c.id === 'scan-p95')!;
  assert.equal(checkOutcome(p95Check), 'NO_DATA');
  const noP95 = html(25, 0, null);
  assert.deepEqual([...noP95.matchAll(/>([^<]*)<\/div><div class="text-xs text-text-muted">(?:Thời gian p95|p95)<\/div><div class="[^"]*">([^<]*)</g)].map((m) => [m[1], m[2]]),
    [['—', NOT_MEASURED_LABEL], ['—', NOT_MEASURED_LABEL]], 'Dashboard and Analytics p95 cells');
  assert.match(noP95, new RegExp(`Thời gian xử lý p95</div><div class="[^"]*">${NOT_MEASURED_LABEL}<`), 'Analytics p95 KPI');
  assert.ok(!noP95.includes(verdict('OK', SUGGESTED.scanP95)));

  const p95Violation = verdict('VIOLATION', SUGGESTED.scanP95);
  assert.ok(!html(5, 0, 18_000).includes(p95Violation));
  assert.ok(html(60, 15, 19_600).includes(p95Violation));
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

  const quietDay = {
    ...o, unmappedLabels: [],
    scan: { ...o.scan, today: { total: 100, failed: 0, p50Ms: 2_000, p95Ms: 3_000, queueFull: 0, quotaHit: 0 }, daily: [...o.scan.daily.slice(0, -1), { date: o.scan.daily.at(-1)!.date, done: 100, failed: 0 }] },
    missions: o.missions.map((m) => ({ ...m, assigned7d: 7, completed7d: 1 })),
    internalExcluded: 3, learners: { ...o.learners, activePrev7d: o.learners.active7d },
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(missionKeys.list, seed);
  client.setQueryData(adminShopKeys.list(CATALOG_PARAMS), { data: shop, meta: { page: 0, size: 100, total: 3, pages: 1 } });
  client.setQueryData(overviewKeys.all, quietDay);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  const checks = runChecks({ missions: seed, shop, overview: quietDay, now: NOW });
  // Every assert.ok has a message: without one, a failure under tsx hangs while Node reads the source for the expression.
  assert.ok(!openIssues(checks).length, 'a quiet day has no open issue');
  const undecided = checks.filter((c) => !c.issue && c.undecided).length;
  assert.match(html, new RegExp(`Không có vi phạm trong ${checks.length - undecided} quy tắc đủ dữ liệu; ${undecided} chưa kết luận`));
  assert.ok(!html.includes('Quy tắc đã kiểm'), 'one line, not a header plus a fold');
  assert.ok(html.indexOf('Cần xử lý') < html.indexOf('Chỉ số vận hành'), '"Cần xử lý" before the KPI strip');
  assert.ok(html.includes('không tính tài khoản quản trị và 3 tài khoản nội bộ') && !html.includes('Số liệu đang bao gồm tài khoản nội bộ'), 'internal accounts said in the description');
  // An older backend (no flag) and one with nobody marked both say the numbers still include team accounts.
  for (const internalExcluded of [undefined, 0]) {
    client.setQueryData(overviewKeys.all, { ...o, internalExcluded });
    const page = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
    assert.ok(page.includes('Số liệu đang bao gồm tài khoản nội bộ'), `notice when internalExcluded = ${internalExcluded}`);
  }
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
  client.setQueryData(contentKeys.collections, [{ id: 1, name: 'Oxford 3000', translation: null, type: 'SYSTEM', ownerId: null, createdAt: T0, updatedAt: T0 }]);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  for (const s of ['Cần xử lý', 'Quy tắc đã kiểm', 'Vận hành scan', 'Nhãn chưa có từ', 'Nhịp học', 'Nhiệm vụ hằng ngày', 'Kinh tế Coin', 'Cửa hàng', 'Thay đổi gần đây']) {
    assert.ok(html.includes(s), s);
  }
  // AC-DASH-07: the overview API is real by default, so no notice, alert or rule says "mẫu" (O4 covers fixtures).
  for (const s of ['Dữ liệu mẫu', ' · dữ liệu mẫu', '(mẫu)']) assert.ok(!html.includes(s), s);
  for (const s of ['CEFR', 'SLA', 'Gems', 'League', 'Streak Freeze', 'R2', 'Snapshot']) assert.ok(!html.includes(s), s);
  // design.md §3.7: enums and spec references never show as visible text.
  for (const s of ['>AI_QUEUE_FULL<', 'AI_QUEUE_FULL)', 'invariant', 'design.md', 'MISSION_REWARD', 'ADMIN_ADJUSTMENT']) assert.ok(!html.includes(s), s);
  // Label → word mapping is not built: no button may promise it.
  assert.ok(!html.includes('Gán nhãn'), 'no fake mapping action');
});

test('O9. sparse data (PO 21/11): zero, no data and not measured stay apart; empty blocks say so in one line with their dates', async () => {
  // Counted zeros and blanks are drawn light; real numbers are not.
  for (const v of [0, '0', '0 lần', '0%', '—']) assert.ok(isBlankValue(v), String(v));
  for (const v of [1, '10', '+50', '0,5%', '2,4 giây']) assert.ok(!isBlankValue(v), String(v));
  assert.equal(signed(0, '−'), '0'); // never "−0"
  assert.equal(signed(350, '−'), '−350');

  const o = await fixtureOverview();
  const zero = <T extends object>(xs: T[], keys: (keyof T)[]) => xs.map((x) => ({ ...x, ...Object.fromEntries(keys.map((k) => [k, 0])) }));
  const empty = {
    ...o,
    learners: { ...o.learners, activeToday: 0, active7d: 0, daily: zero(o.learners.daily, ['active']) },
    scan: { ...o.scan, today: { total: 0, failed: 0, p50Ms: null, p95Ms: null, queueFull: 0, quotaHit: 0 }, daily: zero(o.scan.daily, ['done', 'failed']), errors7d: [] },
    unmappedLabels: [],
    economy: { ...o.economy, daily: zero(o.economy.daily, ['coinIn', 'coinOut']) },
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(missionKeys.list, seed);
  client.setQueryData(overviewKeys.all, empty);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  const first = o.scan.daily[0].date, last = o.scan.daily.at(-1)!.date;
  const span = `${first.slice(8, 10)}/${first.slice(5, 7)}–${last.slice(8, 10)}/${last.slice(5, 7)}`;
  for (const s of [`Không có lượt scan, lượt lỗi hay nhãn thiếu từ nào trong 14 ngày (${span}).`, 'Không có người học nào học trong 14 ngày', 'Không có Coin phát hay tiêu trong 14 ngày']) {
    assert.ok(html.includes(s), s);
  }
  // A scan window with nothing in it is one line, not a band of zeros and empty notices.
  assert.ok(!html.includes('Không có lượt lỗi trong 7 ngày.') && !html.includes('Lượt hôm nay'), 'quiet scan band collapses');
  // One scan today brings the full band back, with one shared cell for the rates when none finished.
  const oneQuota = { ...empty, scan: { ...empty.scan, today: { ...empty.scan.today, quotaHit: 1 } } };
  client.setQueryData(overviewKeys.all, oneQuota);
  const html2 = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(DashboardPage)));
  assert.ok(html2.includes(`${RATE_STATE_LABEL.NO_DATA}: hôm nay chưa có lượt scan nào`) && html2.includes('Không có lượt lỗi trong 7 ngày.'), 'full band when anything happened');
  assert.ok(!html.includes('−0') && !html.includes('Dư Coin'), 'no signed zero, no Coin verdict without Coin earned');
  assert.ok(!html.includes('<svg viewBox="0 0 100 100"'), 'no chart drawn from zeros');

  // A funnel with no loss names no "worst" step.
  const a = await fixtureAnalytics(30);
  const flat = { ...a, scan: { ...a.scan, funnel: { submitted: 5, done: 5, withLabels: 5, withWord: 5, saved: null } } };
  assert.ok(!renderToStaticMarkup(React.createElement(ScanTab, { a: flat, now: NOW })).includes('mất nhiều nhất'));
  assert.ok(renderToStaticMarkup(React.createElement(ScanTab, { a, now: NOW })).includes('mất nhiều nhất'));
});
