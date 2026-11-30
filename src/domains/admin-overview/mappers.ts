/**
 * Dashboard C · "Cần xử lý": every rule the page checks, pass or fail (admin_product_review_2026-10-19 §6).
 * Shop and Missions rules read the real catalogs; overview rules read GET /api/admin/overview (types.ts), and are
 * MOCK only while that runs on fixtures.
 */
import type { AdminShopItemDTO } from '../shop/types';
import { deriveSaleState, formatShopItemStatusLabel, formatVnDateTime, MAX_COIN_PER_DAY, priceBand, priceHint } from '../shop/mappers';
import type { MissionTemplate } from '../admin-missions/types';
import { catalogSummary, CLIENTS, dailyOutlook, poolShortage } from '../admin-missions/mappers';
import { scanErrorLabel } from '../scan/labels';
import type { AdminOverview, StatsThresholds } from './types';

export type Severity = 'danger' | 'warning' | 'info';
export type CheckArea = 'MISSIONS' | 'SHOP' | 'SCAN';
export interface Issue {
  severity: Severity;
  title: string;
  detail: string;
  cta: string;
  /** Deep link: the one object when there is one, else its list. */
  path: string;
}
export interface Check {
  id: string;
  area: CheckArea;
  scope: 'NOW' | 'MOCK';
  /** What is checked, phrased as the healthy state. */
  rule: string;
  issue: Issue | null;
  /** K-05: set when the data cannot decide the rule yet; such a rule is neither passed nor an issue. */
  undecided?: 'INCONCLUSIVE' | 'NO_DATA';
  /** Shown instead of the state label when NO_DATA comes from a missing server value, not from zero events. */
  undecidedLabel?: string;
}

export type CheckOutcome = 'VIOLATION' | 'PASS' | 'INCONCLUSIVE' | 'NO_DATA';
/** The one classification the rule list, its counts and the "all passed" line use. */
export const checkOutcome = (c: Check): CheckOutcome => (c.issue ? 'VIOLATION' : c.undecided ?? 'PASS');

/**
 * The approved thresholds as the backend serves them (StatsDTOs.Thresholds.APPROVED). Used only until a stats response
 * has loaded, or from an older backend that sends none; the API's own values win (thresholdsOf).
 */
export const DEFAULT_THRESHOLDS: StatsThresholds = {
  endingSoonDays: 7, endingUrgentDays: 2, staleDraftDays: 14, missionWindowDays: 7, missionMinRate: 0.25, missionMinAssigned: 20,
  minRateSample: 20, retentionMinLearners: 200, hardTopicRate: 0.6, recallGroupMinReviews: 150, recallGroupMinLearners: 30,
  coinBandLow: 0.5, coinBandHigh: 0.9, trendRate: 0.15, trendMinPrev: 20,
};
export const thresholdsOf = (src?: { thresholds?: StatsThresholds }) => src?.thresholds ?? DEFAULT_THRESHOLDS;

/** PD-ANL-02, for page descriptions: "không tính tài khoản quản trị và 3 tài khoản nội bộ". */
export const excludedText = (excluded?: number) =>
  `không tính tài khoản quản trị${excluded ? ` và ${excluded.toLocaleString('vi-VN')} tài khoản nội bộ` : ''}`;

/**
 * Scan hint thresholds: UI hints only, nothing blocks on them (design.md P7). Not approved: the PO decides them in the
 * scan round (2026-11-29), so they stay here and every scan verdict says "ngưỡng gợi ý".
 */
export const THRESHOLDS = {
  scanErrorRate: 0.05,
  scanErrorRateDanger: 0.15,
  /** F3: fewer scans than this are not judged (1 failed of 1 is not "Nghiêm trọng"); same floor as p95 and missions. */
  scanErrorMinTotal: 20,
  scanP95Ms: 10_000,
  unmappedScans7d: 10,
};

/**
 * K-05 (WI-03): a rate judged against a hint threshold says how sure it is. Wilson 95% interval of k/n:
 * VIOLATION when the whole interval is on the bad side, OK when it is all on the good side, NO_DATA when n = 0.
 */
export type RateState = 'NO_DATA' | 'VIOLATION' | 'OK' | 'INCONCLUSIVE';
export const RATE_STATE_LABEL: Record<RateState, string> = { NO_DATA: 'Chưa có dữ liệu', VIOLATION: 'Vi phạm', OK: 'Đạt', INCONCLUSIVE: 'Chưa kết luận' };
/**
 * Three different blanks (PO 21/11): "0" = counted, nothing happened; NO_DATA "Chưa có dữ liệu" = no event in the period
 * to compute a rate from; this one = events exist but the server did not report the value (e.g. p95 null after 25 scans).
 */
export const NOT_MEASURED_LABEL = 'Chưa đo được';
/** p95 of fewer than this many finished scans is the slowest one or two, not a percentile. */
export const P95_MIN_SAMPLE = 20;

export function wilson(k: number, n: number): [number, number] {
  const z = 1.96, p = k / n, z2n = (z * z) / n;
  const mid = p + z2n / 2, half = z * Math.sqrt((p * (1 - p)) / n + z2n / (4 * n));
  return [Math.max(0, (mid - half) / (1 + z2n)), Math.min(1, (mid + half) / (1 + z2n))];
}

/** `badWhen: 'above'`: k/n should stay ≤ threshold (error rate); `'below'`: it should stay ≥ threshold (completion). */
export function rateState(k: number, n: number, threshold: number, badWhen: 'above' | 'below'): RateState {
  if (n <= 0) return 'NO_DATA';
  const [lo, hi] = wilson(k, n);
  if (badWhen === 'above') return lo > threshold ? 'VIOLATION' : hi <= threshold ? 'OK' : 'INCONCLUSIVE';
  return hi < threshold ? 'VIOLATION' : lo >= threshold ? 'OK' : 'INCONCLUSIVE';
}

/**
 * A mission template's 7-day completion (PO 2026-11-29): 0 given = NO_DATA; 1 to missionMinAssigned − 1 = INCONCLUSIVE
 * (too few to judge); from there Wilson 95% against missionMinRate.
 */
export function missionState(completed: number, assigned: number, t: StatsThresholds): RateState {
  if (assigned > 0 && assigned < t.missionMinAssigned) return 'INCONCLUSIVE';
  return rateState(completed, assigned, t.missionMinRate, 'below');
}

/**
 * How a count compares with the previous window of the same length (PO 2026-11-29). 'few': the previous one is under
 * trendMinPrev, so both counts are shown instead of a percentage; 'new': nothing before, something now. `flagged`
 * from trendRate either way. 'none': nothing to compare (an older backend sends no previous value, or both are 0).
 */
export type TrendRead = { kind: 'none' } | { kind: 'new' } | { kind: 'few'; prev: number } | { kind: 'change'; change: number; flagged: boolean };
export function trendOf(cur: number, prev: number | undefined, t: StatsThresholds): TrendRead {
  if (prev === undefined || (!prev && !cur)) return { kind: 'none' };
  if (!prev) return { kind: 'new' };
  if (prev < t.trendMinPrev) return { kind: 'few', prev };
  const change = (cur - prev) / prev;
  return { kind: 'change', change, flagged: Math.abs(change) >= t.trendRate };
}

const DAY = 86_400_000;
const RANK: Record<Severity, number> = { danger: 0, warning: 1, info: 2 };

/** "+1.250" / "−350", but a plain "0": a signed zero reads as a movement that did not happen. */
export const signed = (x: number, sign: '+' | '−') => (x ? `${sign}${x.toLocaleString('vi-VN')}` : '0');
export const pct = (x: number) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
/** "2,4 giây"; "—" when there is nothing to measure (no scan finished in the range). */
export const seconds = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây`);

/** Scan error rate against its hint threshold, judged only from THRESHOLDS.scanErrorMinTotal scans on. */
export function scanErrorState(failed: number, total: number): RateState {
  if (total > 0 && total < THRESHOLDS.scanErrorMinTotal) return 'INCONCLUSIVE';
  return rateState(failed, total, THRESHOLDS.scanErrorRate, 'above');
}

/** p95 is judged only from P95_MIN_SAMPLE finished scans on; below that it is the slowest one or two, not a percentile. */
export function p95State(p95Ms: number | null, done: number): RateState {
  if (!done || p95Ms === null) return 'NO_DATA';
  if (done < P95_MIN_SAMPLE) return 'INCONCLUSIVE';
  return p95Ms > THRESHOLDS.scanP95Ms ? 'VIOLATION' : 'OK';
}
/** Visible threshold text for verdict lines; these are suggestions, the PO has not approved them. No-break spaces keep "≤ 5%" on one line. */
export const SUGGESTED = {
  scanError: `lỗi ≤ ${pct(THRESHOLDS.scanErrorRate)}`,
  scanP95: `≤ ${seconds(THRESHOLDS.scanP95Ms).replace(' ', ' ')}`,
};
/**
 * "Vi phạm · ngưỡng gợi ý ≤ 10 giây": every verdict names what it was compared with (W3); NO_DATA compares nothing.
 * `events`: how many events the value should have come from; NO_DATA with events is "Chưa đo được", not "Chưa có dữ liệu".
 */
export const verdict = (state: RateState, threshold: string, events = 0) =>
  (state === 'NO_DATA' ? (events > 0 ? NOT_MEASURED_LABEL : RATE_STATE_LABEL.NO_DATA) : `${RATE_STATE_LABEL[state]} · ngưỡng gợi ý ${threshold}`);
const pathFor = (base: string, ids: number[]) => (ids.length === 1 ? `${base}/${ids[0]}` : base);
const list = (xs: string[], max = 3) => xs.slice(0, max).join('; ') + (xs.length > max ? `; và ${xs.length - max} mục khác` : '');

function missionChecks(missions: MissionTemplate[], shop?: AdminShopItemDTO[]): Check[] {
  const s = catalogSummary(missions);
  const out: Check[] = [{
    id: 'mission-invariant', area: 'MISSIONS', scope: 'NOW', rule: 'Catalog nhiệm vụ đủ để cấp 5 nhiệm vụ mỗi ngày',
    issue: s.inactive
      ? { severity: 'warning', title: 'Chưa kích hoạt nhiệm vụ hằng ngày', detail: 'Không có mẫu nào đang bật nên người học chưa nhận nhiệm vụ.', cta: 'Mở Nhiệm vụ', path: '/missions' }
      : !s.valid
        ? { severity: 'danger', title: 'Catalog nhiệm vụ không đủ cấp 5 nhiệm vụ mỗi ngày', detail: `Đang bật ${s.core} mẫu cốt lõi và ${s.slotFive} mẫu slot 5 không có điều kiện cấp. ${poolShortage(missions)}`, cta: 'Mở Nhiệm vụ', path: '/missions' }
        : null,
  }];

  if (shop) {
    // ponytail: the catalog is one page of 100 (TD-ADS-10); past that a reward item can look missing when it is not.
    const byCode = new Map(shop.map((i) => [i.code, i]));
    const broken = missions.filter((m) => m.isActive && m.rewardItemCode && byCode.get(m.rewardItemCode)?.status !== 'PUBLISHED');
    const statusOf = (m: MissionTemplate) => byCode.get(m.rewardItemCode!)?.status;
    const missing = broken.some((m) => !statusOf(m));
    const draft = broken.some((m) => statusOf(m) === 'DRAFT');
    out.push({
      id: 'mission-reward-item', area: 'MISSIONS', scope: 'NOW', rule: 'Vật phẩm thưởng của nhiệm vụ đang bật còn ở trạng thái Đã phát hành',
      issue: broken.length ? {
        severity: missing ? 'danger' : draft ? 'warning' : 'info',
        title: `${broken.length} nhiệm vụ có vật phẩm thưởng không còn phát hành`,
        detail: `${list(broken.map((m) => `${m.name} → ${byCode.get(m.rewardItemCode!)?.name ?? `mã ${m.rewardItemCode}`} (${statusOf(m) ? formatShopItemStatusLabel(statusOf(m)) : 'không tồn tại'})`))}. ${
          missing ? 'Vật phẩm không tồn tại: nhận thưởng sẽ lỗi.'
            : draft ? 'Vật phẩm nháp: người học nhận Coin dự phòng thay vật phẩm.'
              : 'Vật phẩm đã lưu trữ vẫn được cấp, nhưng sửa thưởng hoặc bật lại mẫu sẽ bị chặn.'}`,
        cta: 'Sửa phần thưởng', path: pathFor('/missions', broken.map((m) => m.id)),
      } : null,
    });
  }

  const top = dailyOutlook(missions, [CLIENTS.current]).coin?.[1] ?? 0;
  out.push({
    id: 'mission-budget', area: 'MISSIONS', scope: 'NOW', rule: `Thưởng tối đa mỗi người/ngày ≤ ${MAX_COIN_PER_DAY} Coin`,
    issue: top > MAX_COIN_PER_DAY ? {
      severity: 'warning', title: `Thưởng nhiệm vụ lên tới ${top} Coin/ngày`,
      detail: `Vượt ${MAX_COIN_PER_DAY} Coin/ngày, mức kinh tế đã duyệt; giá Cửa hàng đang quy ra "ngày đủ" theo mức này.`,
      cta: 'Mở Nhiệm vụ', path: '/missions',
    } : null,
  });
  return out;
}

function shopChecks(shop: AdminShopItemDTO[], now: Date, t: StatsThresholds): Check[] {
  const onSale = shop.filter((i) => deriveSaleState(i, now).state === 'ON_SALE');
  const left = (i: AdminShopItemDTO) => (i.availableUntil ? new Date(i.availableUntil).getTime() - now.getTime() : Infinity);
  const ending = onSale.filter((i) => left(i) < t.endingSoonDays * DAY).sort((a, b) => left(a) - left(b));
  const offBand = onSale
    .map((i) => ({ i, hint: priceHint(i.price, priceBand(shop, i.type, i.id, now)) }))
    .filter((x) => x.hint);
  // Since the last edit (updatedAt), PO 2026-11-29.
  const stale = shop.filter((i) => i.status === 'DRAFT' && now.getTime() - new Date(i.updatedAt).getTime() > t.staleDraftDays * DAY);

  return [
    {
      id: 'shop-ending', area: 'SHOP', scope: 'NOW', rule: `Không có vật phẩm đang bán hết hạn trong ${t.endingSoonDays} ngày tới`,
      issue: ending.length ? {
        severity: left(ending[0]) < t.endingUrgentDays * DAY ? 'warning' : 'info',
        title: `${ending.length} vật phẩm sắp hết thời gian bán`,
        detail: `${list(ending.map((i) => `${i.name} đến ${formatVnDateTime(i.availableUntil)}`))}. Gia hạn, hoặc để hết hạn nếu đúng kế hoạch.`,
        cta: 'Xem vật phẩm', path: pathFor('/shop', ending.map((i) => i.id)),
      } : null,
    },
    {
      id: 'shop-price', area: 'SHOP', scope: 'NOW', rule: 'Giá vật phẩm đang bán nằm trong dải giá cùng loại (×1,5)',
      issue: offBand.length ? {
        severity: 'warning',
        title: `${offBand.length} vật phẩm có giá lệch dải cùng loại`,
        detail: `${list(offBand.map(({ i, hint }) => `${i.name}: ${i.price} Coin, ${hint === 'ABOVE' ? 'cao' : 'thấp'} bất thường`))}. Gợi ý để rà lại, không chặn bán.`,
        cta: 'Rà giá', path: pathFor('/shop', offBand.map(({ i }) => i.id)),
      } : null,
    },
    {
      id: 'shop-stale-draft', area: 'SHOP', scope: 'NOW', rule: `Không có bản nháp quá ${t.staleDraftDays} ngày kể từ lần sửa cuối`,
      issue: stale.length ? {
        severity: 'info',
        title: `${stale.length} bản nháp chưa sửa quá ${t.staleDraftDays} ngày`,
        detail: `${list(stale.map((i) => i.name))}. Phát hành hoặc xóa để kệ nháp gọn.`,
        cta: 'Rà bản nháp', path: pathFor('/shop', stale.map((i) => i.id)),
      } : null,
    },
  ];
}

function overviewChecks(o: AdminOverview, missions: MissionTemplate[] | undefined, scope: Check['scope'], th: StatsThresholds): Check[] {
  const t = o.scan.today;
  const rate = t.total ? t.failed / t.total : 0;
  const errorState = scanErrorState(t.failed, t.total);
  const [errLo, errHi] = t.total ? wilson(t.failed, t.total) : [0, 0];
  const doneToday = o.scan.daily.at(-1)?.done ?? 0;
  const topError = [...o.scan.errors7d].sort((a, b) => b.count - a.count)[0];
  const labels = o.unmappedLabels.filter((l) => l.scans7d >= THRESHOLDS.unmappedScans7d);
  const judged = o.missions.filter((m) => m.assigned7d > 0).map((m) => ({ m, state: missionState(m.completed7d, m.assigned7d, th) }));
  const low = judged.filter((j) => j.state === 'VIOLATION').map((j) => j.m);
  const undecided = (s: RateState): Check['undecided'] => (s === 'NO_DATA' || s === 'INCONCLUSIVE' ? s : undefined);
  // Only "nobody was given one" is NO_DATA; 1–19 given is INCONCLUSIVE, like a sample whose interval straddles the rate.
  const missionUndecided: Check['undecided'] = !judged.length ? 'NO_DATA' : judged.some((j) => j.state === 'INCONCLUSIVE') ? 'INCONCLUSIVE' : undefined;
  const p95 = p95State(t.p95Ms, doneToday);
  const template = (code: string) => missions?.find((m) => m.code === code);

  return [
    {
      id: 'scan-errors', area: 'SCAN', scope, rule: `Tỉ lệ scan lỗi hôm nay ≤ ${pct(THRESHOLDS.scanErrorRate)} (ngưỡng gợi ý; cần ≥ ${THRESHOLDS.scanErrorMinTotal} lượt, hôm nay ${t.total})`,
      undecided: undecided(errorState),
      issue: errorState === 'VIOLATION' ? {
        severity: errLo > THRESHOLDS.scanErrorRateDanger ? 'danger' : 'warning',
        title: `Scan lỗi ${pct(rate)} hôm nay`,
        detail: `${t.failed}/${t.total} lượt lỗi, khoảng tin cậy 95% ${pct(errLo)}–${pct(errHi)}${topError ? `; lỗi gặp nhiều nhất 7 ngày: ${scanErrorLabel(topError.code).toLowerCase()} (${topError.count} lượt)` : ''}. Lượt lỗi không trừ quota của người học.`,
        cta: 'Xem vận hành scan', path: '/ai-scan',
      } : null,
    },
    {
      id: 'scan-p95', area: 'SCAN', scope, rule: `p95 thời gian xử lý scan ≤ ${seconds(THRESHOLDS.scanP95Ms)} (ngưỡng gợi ý; cần ≥ ${P95_MIN_SAMPLE} lượt hoàn tất, hôm nay ${doneToday})`,
      undecided: undecided(p95),
      ...(p95 === 'NO_DATA' && doneToday > 0 && { undecidedLabel: NOT_MEASURED_LABEL }),
      issue: p95 === 'VIOLATION' ? {
        severity: 'warning', title: `Scan chậm: p95 ${seconds(t.p95Ms)}`,
        detail: `p50 ${seconds(t.p50Ms)}; máy chủ có ${o.scan.config.workers} worker xử lý lần lượt. Báo đội kỹ thuật kiểm tra dịch vụ AI.`,
        cta: 'Xem vận hành scan', path: '/ai-scan',
      } : null,
    },
    {
      id: 'scan-queue', area: 'SCAN', scope, rule: 'Hàng đợi scan không bị đầy hôm nay',
      issue: t.queueFull > 0 ? {
        severity: 'warning', title: `Hàng đợi scan đầy ${t.queueFull} lần hôm nay`,
        detail: `Máy chủ có ${o.scan.config.workers} worker và hàng đợi ${o.scan.config.queueCapacity} chỗ; người học bị báo "${scanErrorLabel('AI_QUEUE_FULL')}" và phải chụp lại. Tăng worker hoặc hàng đợi là cấu hình máy chủ.`,
        cta: 'Xem vận hành scan', path: '/ai-scan',
      } : null,
    },
    {
      id: 'scan-unmapped', area: 'SCAN', scope, rule: `Nhãn scan gặp ≥ ${THRESHOLDS.unmappedScans7d} lượt/7 ngày đều đã có từ`,
      issue: labels.length ? {
        severity: 'info', title: `${labels.length} nhãn hay gặp chưa ra từ vựng`,
        detail: `${list(labels.map((l) => `"${l.label}" ${l.scans7d} lượt`))}. Người học scan ra nhãn nhưng không lưu được từ.`,
        // Navigation only: label → word mapping (F-DICT-06) is not built, so the button must not promise it.
        cta: 'Mở AI Scan', path: '/ai-scan',
      } : null,
    },
    {
      id: 'mission-completion', area: 'MISSIONS', scope, rule: `Không mẫu nhiệm vụ nào có tỉ lệ hoàn thành chắc chắn dưới ${pct(th.missionMinRate)} (${th.missionWindowDays} ngày, xét từ ${th.missionMinAssigned} lượt giao)`,
      undecided: low.length ? undefined : missionUndecided,
      issue: low.length ? {
        severity: 'info', title: `${low.length} nhiệm vụ ít người hoàn thành`,
        detail: `${list(low.map((m) => `${template(m.code)?.name ?? m.code}: ${pct(m.completed7d / m.assigned7d)} (${m.completed7d}/${m.assigned7d}, khoảng tin cậy 95% dưới ${pct(th.missionMinRate)})`))}. Có thể quá khó hoặc bị bỏ qua.`,
        cta: 'Xem nhiệm vụ', path: pathFor('/missions', low.map((m) => template(m.code)?.id).filter((id): id is number => id !== undefined)),
      } : null,
    },
  ];
}

/** Checks for every source that has loaded; a source still loading or failed contributes none. */
export function runChecks(src: { missions?: MissionTemplate[]; shop?: AdminShopItemDTO[]; overview?: AdminOverview; overviewSample?: boolean; now: Date }): Check[] {
  const t = thresholdsOf(src.overview);
  return [
    ...(src.missions ? missionChecks(src.missions, src.shop) : []),
    ...(src.shop ? shopChecks(src.shop, src.now, t) : []),
    ...(src.overview ? overviewChecks(src.overview, src.missions, src.overviewSample ? 'MOCK' : 'NOW', t) : []),
  ];
}

/** Failing checks, most severe first; NOW before MOCK at the same severity. */
export const openIssues = (checks: Check[]) =>
  checks.filter((c): c is Check & { issue: Issue } => c.issue !== null)
    .sort((a, b) => RANK[a.issue.severity] - RANK[b.issue.severity] || (a.scope === b.scope ? 0 : a.scope === 'NOW' ? -1 : 1));

export interface ChangeEvent { at: string; area: 'SHOP' | 'MISSIONS'; name: string; code: string; event: string; version: number; path: string }

/**
 * Latest lifecycle timestamps of Shop items and mission templates. Not an audit log: who changed what
 * needs admin_audit_logs (design.md §8); this only shows when.
 */
export function recentChanges(shop: AdminShopItemDTO[] = [], missions: MissionTemplate[] = [], limit = 8): ChangeEvent[] {
  const after = (a: string, b: string | null) => !b || new Date(a).getTime() - new Date(b).getTime() > 60_000;
  const events: ChangeEvent[] = [];
  for (const i of shop) {
    const base = { area: 'SHOP' as const, name: i.name, code: i.code, version: i.version, path: `/shop/${i.id}` };
    events.push({ ...base, at: i.createdAt, event: 'Tạo bản nháp' });
    if (i.publishedAt) events.push({ ...base, at: i.publishedAt, event: 'Phát hành' });
    if (after(i.updatedAt, i.publishedAt ?? i.createdAt)) events.push({ ...base, at: i.updatedAt, event: i.status === 'ARCHIVED' ? 'Sửa gần nhất · đã lưu trữ' : 'Sửa gần nhất' });
  }
  for (const m of missions) {
    const base = { area: 'MISSIONS' as const, name: m.name, code: m.code, version: m.version, path: `/missions/${m.id}` };
    events.push({ ...base, at: m.createdAt, event: 'Tạo mẫu' });
    if (after(m.updatedAt, m.createdAt)) events.push({ ...base, at: m.updatedAt, event: m.isActive ? 'Sửa gần nhất' : 'Sửa gần nhất · đang tắt' });
  }
  return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, limit);
}
