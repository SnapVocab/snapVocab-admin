import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Bar, Mini, MiniStrip, Panel, PanelEmpty, SourceError, Spark, SummaryStrip, TextLink } from '../../components/ui';
import { LineChart } from '../../components/charts';
import { navigate } from '../../lib/router';
import { cn, isBlankValue } from '../../lib/utils';
import { formatAgo } from '../../domains/admin-learners/mappers';
import { deriveSaleState, formatVnDateTime, MAX_COIN_PER_DAY, type SaleState } from '../../domains/shop/mappers';
import type { AdminShopItemDTO } from '../../domains/shop/types';
import type { MissionTemplate } from '../../domains/admin-missions/types';
import { catalogSummary, categoryLabels, CLIENTS, dailyOutlook } from '../../domains/admin-missions/mappers';
import { checkOutcome, openIssues, P95_MIN_SAMPLE, p95State, pct, RATE_STATE_LABEL, rateState, type RateState, scanErrorState, seconds, signed, SUGGESTED, THRESHOLDS, verdict, type ChangeEvent, type CheckOutcome, type Check as Rule, type CheckArea, type Severity } from '../../domains/admin-overview/mappers';
import type { AdminOverview } from '../../domains/admin-overview/types';
import { overviewUsesFixtures } from '../../domains/admin-overview/api';
import { change, COIN_BAND, coinVerdict } from '../../domains/admin-analytics/mappers';
import { RELIABILITY_LABEL, scanErrorLabel } from '../../domains/scan/labels';
import { MissionTile } from '../admin-missions/MissionCard';
import { ItemThumb } from '../shop/components/ShopItemCard';

const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const n = (x: number) => x.toLocaleString('vi-VN');

/** Sub-heading of a column inside a band: same weight as running text, no rule. */
const ColumnTitle: React.FC<{ children: React.ReactNode; meta?: React.ReactNode; action?: React.ReactNode }> = ({ children, meta, action }) => (
  <div className="flex items-baseline justify-between gap-3">
    <h3 className="text-body font-semibold text-text">{children}{meta && <span className="ml-2 text-xs font-normal text-text-muted">{meta}</span>}</h3>
    {action}
  </div>
);

/* ── Chỉ số hôm nay ────────────────────────────────────────────────────────── */

const sumOf = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
/** "▲ 12%" coloured only when a direction means better or worse (learners); Coin moves are neither, so they stay neutral. */
export const Delta: React.FC<{ value: number | null; judged?: boolean; title?: string }> = ({ value, judged, title }) => {
  if (value === null) return null;
  const tone = !judged || Math.abs(value) < 0.005 ? 'text-text-muted' : value > 0 ? 'text-primary-dark' : 'text-danger-dark';
  return <span title={title} className={cn('font-medium tabular-nums', tone)}>{value >= 0 ? '▲' : '▼'} {pct(Math.abs(value))}</span>;
};

const Vital: React.FC<{ label: string; value: React.ReactNode; of?: React.ReactNode; foot: React.ReactNode; spark?: number[]; hint?: string; to?: string }> = ({ label, value, of, foot, spark, hint, to }) => {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-text-muted">{label}{to && <ChevronRight size={14} aria-hidden className="text-text-light" />}</div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className={cn('whitespace-nowrap text-2xl font-semibold leading-none tabular-nums', isBlankValue(value) ? 'text-text-light' : 'text-text')}>
          {value}{of && <span className="ml-1 text-body font-normal text-text-muted">{of}</span>}
        </p>
        {spark && <Spark values={spark} label={label} className="h-7 w-20" />}
      </div>
      <p className="mt-2 min-h-[2lh] text-xs leading-snug text-text-muted">{foot}</p>
    </>
  );
  const cls = 'block min-w-0 px-4 py-3 text-left';
  return to
    ? <a href={to} title={hint} onClick={(e) => { e.preventDefault(); navigate(to); }} className={cn(cls, 'transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info')}>{body}</a>
    : <div title={hint} className={cls}>{body}</div>;
};

/**
 * Today and the last 7 days, with the 14-day shape beside each number. Trends compare the daily average of the last 7
 * finished days with the days before them; today is left out because it is not over yet.
 */
export const VitalsStrip: React.FC<{ o: AdminOverview; scanVerdict?: string }> = ({ o, scanVerdict }) => {
  const l = o.learners;
  const active = l.daily.map((d) => d.active);
  const yesterday = active.at(-2) ?? 0;
  const avg = (xs: number[]) => (xs.length ? sumOf(xs) / xs.length : 0);
  const [cur, prev] = [(xs: number[]) => avg(xs.slice(-8, -1)), (xs: number[]) => avg(xs.slice(0, -8))];
  const trend = (xs: number[]) => change(cur(xs), prev(xs));
  const coinIn = o.economy.daily.map((d) => d.coinIn);
  const coinOut = o.economy.daily.map((d) => d.coinOut);
  const [inCur, outCur] = [sumOf(coinIn.slice(-7)), sumOf(coinOut.slice(-7))];
  const scans = o.scan.daily.map((d) => d.done + d.failed);
  const t = o.scan.today;
  const one = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
  return (
    <SummaryStrip label="Chỉ số vận hành" wrap className="[&>*]:basis-52">
      <Vital label="Học hôm nay" value={l.activeToday} of={`/ ${n(l.activated)}`} spark={active} to="/learners"
        foot={<>{pct(l.activeToday / Math.max(1, l.activated))} tài khoản · hôm qua {n(yesterday)}</>} hint="Người học có ít nhất một hoạt động học trong ngày; hôm nay tính đến hiện tại" />
      <Vital label="Học trong 7 ngày" value={l.active7d} of={`/ ${n(l.activated)}`}
        foot={<>{pct(l.active7d / Math.max(1, l.activated))} tài khoản · <Delta value={trend(active)} judged /> TB/ngày so với tuần trước</>}
        hint={`Trung bình ${one(cur(active))} người/ngày, tuần trước ${one(prev(active))}; không tính hôm nay`} />
      <Vital label="Scan hôm nay" value={t.total} of={t.total ? `lỗi ${t.failed}/${t.total}` : undefined} spark={scans} to="/ai-scan"
        foot={scanVerdict ?? <>Hôm qua {n(scans.at(-2) ?? 0)} lượt</>} hint={`Ngưỡng gợi ý lỗi ${pct(THRESHOLDS.scanErrorRate)}, khoảng tin cậy 95%`} />
      <Vital label="Coin phát · 7 ngày" value={signed(inCur, '+')} spark={coinIn} hint={`Thưởng nhiệm vụ và huy hiệu. TB ${one(cur(coinIn))} Coin/ngày, tuần trước ${one(prev(coinIn))}; không tính hôm nay`}
        foot={<><Delta value={trend(coinIn)} /> TB/ngày so với tuần trước</>} />
      <Vital label="Coin tiêu · 7 ngày" value={signed(outCur, '−')} spark={coinOut} hint={`Mua vật phẩm. TB ${one(cur(coinOut))} Coin/ngày, tuần trước ${one(prev(coinOut))}; không tính hôm nay`}
        foot={<><Delta value={trend(coinOut)} /> TB/ngày so với tuần trước{inCur > 0 && <> · bằng {pct(outCur / inCur)} số phát</>}</>} />
    </SummaryStrip>
  );
};

/* ── Cần xử lý ─────────────────────────────────────────────────────────────── */

const SEVERITY: Record<Severity, { label: string; dot: string; text: string }> = {
  danger: { label: 'Nghiêm trọng', dot: 'bg-danger', text: 'text-danger-dark' },
  warning: { label: 'Cảnh báo', dot: 'bg-warning', text: 'text-warning-dark' },
  info: { label: 'Lưu ý', dot: 'bg-info', text: 'text-info-dark' },
};
const AREA: Record<CheckArea, string> = { MISSIONS: 'Nhiệm vụ', SHOP: 'Cửa hàng', SCAN: 'AI Scan' };
const ruleLabel = (c: Rule) => c.undecidedLabel ?? (c.undecided ? RATE_STATE_LABEL[c.undecided] : '');

/**
 * The page starts with work, not numbers: every broken rule as one row, worst first, each with the screen that fixes it.
 * Rules the data cannot decide yet stay in sight under the work (they are not "passed"); passed rules fold into one line
 * that opens the full list, so a quiet day is one short block instead of a tall checklist beside an empty column.
 */
export const ActionCenter: React.FC<{ checks: Rule[]; pending: string[]; failed: { what: string; retry: () => void }[] }> = ({ checks, pending, failed }) => {
  const issues = openIssues(checks);
  const count = (s: Severity) => issues.filter((i) => i.issue.severity === s).length;
  const outcomes = checks.map(checkOutcome);
  const tally = (o: CheckOutcome) => outcomes.filter((x) => x === o).length;
  const passed = tally('PASS');
  const undecided = checks.filter((c) => !c.issue && c.undecided);
  // Every rule lands in exactly one group, so the groups always add up to checks.length.
  const breakdown = [
    `${passed} đạt`,
    ...(tally('VIOLATION') ? [`${tally('VIOLATION')} ${RATE_STATE_LABEL.VIOLATION.toLowerCase()}`] : []),
    ...(['INCONCLUSIVE', 'NO_DATA'] as const).filter((s) => tally(s)).map((s) => `${tally(s)} ${RATE_STATE_LABEL[s].toLowerCase()}`),
  ].join(' · ');
  return (
    <section aria-labelledby="todo-title" className="overflow-hidden rounded-lg border border-border bg-surface">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 pb-2.5 pt-3.5">
        <h2 id="todo-title" className="text-sm font-semibold text-text">Cần xử lý</h2>
        <span className="text-xs text-text-muted">
          {issues.length ? `${issues.length} việc` : 'Không có việc nào'}
          {(['danger', 'warning', 'info'] as const).map((s) => count(s) > 0 && (
            <span key={s} className={cn('ml-2 font-medium', SEVERITY[s].text)}>{count(s)} {SEVERITY[s].label.toLowerCase()}</span>
          ))}
        </span>
      </header>
      {failed.length > 0 && <div className="space-y-2 px-4 pb-3">{failed.map((f) => <SourceError key={f.what} what={f.what} onRetry={f.retry} />)}</div>}
      {issues.length > 0 && (
        <ol className="divide-y divide-border border-t border-border">
          {issues.map(({ id, area, scope, issue }) => {
            const sev = SEVERITY[issue.severity];
            return (
              // Two lines, action at the end of the text: severity is the dot (and the header count), not an eyebrow line.
              <li key={id} data-outcome="VIOLATION" className="flex items-start gap-3 px-4 py-2.5">
                <span role="img" aria-label={sev.label} className={cn('mt-[7px] h-2 w-2 shrink-0 rounded-sm', sev.dot)} />
                <div className="min-w-0 flex-1">
                  <p className="text-body">
                    <span className="font-semibold text-text">{issue.title}</span>
                    <span className="ml-2 text-xs text-text-muted">{AREA[area]}</span>
                    {scope === 'MOCK' && <span className="text-xs text-text-light" title="Quy tắc này đọc số liệu mẫu, chưa phải số liệu thật"> · dữ liệu mẫu</span>}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                    {issue.detail}<TextLink to={issue.path} className="ml-2 font-medium">{issue.cta}</TextLink>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {!issues.length && pending.length === 0 && failed.length === 0 && (
        <p className="flex items-center gap-2 border-t border-border px-4 py-3 text-body text-text-muted">
          <Check size={16} className="text-primary-dark" />
          {undecided.length ? `Không có vi phạm trong ${checks.length - undecided.length} quy tắc đã đủ dữ liệu.` : `Đã kiểm ${checks.length} quy tắc, tất cả đạt.`}
        </p>
      )}
      {pending.length > 0 && <p role="status" className="border-t border-border px-4 py-2.5 text-xs text-text-muted">Đang tải {pending.join(', ')}…</p>}

      <details className="group border-t border-border">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-xs text-text-muted hover:bg-surface-subtle/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info [&::-webkit-details-marker]:hidden">
          <ChevronRight size={14} aria-hidden className="transition-transform group-open:rotate-90" />
          <span className="font-medium text-text">Quy tắc đã kiểm</span>
          <span>{checks.length} quy tắc · {breakdown}</span>
        </summary>
        <div className="grid gap-x-6 gap-y-3 border-t border-border bg-background/60 px-4 py-3 md:grid-cols-3">
          {(Object.keys(AREA) as CheckArea[]).map((area) => {
            const rows = checks.filter((c) => c.area === area);
            if (!rows.length) return null;
            return (
              <div key={area}>
                <p className="text-xs font-medium text-text-muted">{AREA[area]}</p>
                <ul className="mt-1 space-y-1">
                  {rows.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 text-xs">
                      {c.issue
                        ? <span aria-label={SEVERITY[c.issue.severity].label} className={cn('mt-[5px] h-1.5 w-1.5 shrink-0 rounded-sm', SEVERITY[c.issue.severity].dot)} />
                        : c.undecided
                          ? <span aria-label={ruleLabel(c)} data-outcome={checkOutcome(c)} className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-sm bg-border-strong" />
                          : <Check size={12} aria-label="Đạt" data-outcome="PASS" className="mt-0.5 shrink-0 text-primary-dark" />}
                      <span className={c.issue ? 'text-text' : 'text-text-muted'}>
                        {c.rule}{c.scope === 'MOCK' && <span className="text-text-light"> (mẫu)</span>}
                        {c.undecided && <span className="text-text-light"> · {ruleLabel(c)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <p className="text-xs text-text-light md:col-span-3">Ngưỡng là gợi ý vận hành, không chặn thao tác.</p>
        </div>
      </details>
    </section>
  );
};

/* ── Vận hành scan ─────────────────────────────────────────────────────────── */

export const ScanBand: React.FC<{ o: AdminOverview }> = ({ o }) => {
  const { today, config, daily, errors7d } = o.scan;
  const rate = today.total ? today.failed / today.total : 0;
  const errorState = scanErrorState(today.failed, today.total);
  const doneToday = daily.at(-1)?.done ?? 0;
  const p95 = p95State(today.p95Ms, doneToday);
  const maxErr = Math.max(...errors7d.map((e) => e.count), 1);
  const errSum = errors7d.reduce((s, e) => s + e.count, 0);
  const maxLabel = Math.max(...o.unmappedLabels.map((l) => l.scans7d), 1);
  const period = daily.length ? `${daily.length} ngày (${ddmm(daily[0].date)}–${ddmm(daily[daily.length - 1].date)})` : '14 ngày';
  const server = `Máy chủ: ${config.workers} worker, hàng đợi ${config.queueCapacity} chỗ, quota ${config.quotaPerDay} lượt/người/ngày, hiện nhãn từ độ tin cậy ${RELIABILITY_LABEL[config.minReliability].toLowerCase()}. Lượt lỗi không trừ quota.`;
  // Nothing happened in the whole window: one line instead of a band of zeros and three empty notices.
  const quiet = !today.total && !today.queueFull && !today.quotaHit && !errSum && !o.unmappedLabels.length && daily.every((d) => !d.done && !d.failed);
  if (quiet) {
    return (
      <Panel title="Vận hành scan" meta="hôm nay và 14 ngày" action={<TextLink to="/ai-scan">AI Scan</TextLink>}>
        <p className="text-body text-text-muted">Không có lượt scan, lượt lỗi hay nhãn thiếu từ nào trong {period}.</p>
        <p className="text-xs text-text-muted">{server}</p>
      </Panel>
    );
  }
  return (
    <Panel title="Vận hành scan" meta="hôm nay và 14 ngày" action={<TextLink to="/ai-scan">AI Scan</TextLink>} bodyClassName="p-0 pt-0 gap-0">
      <div className="grid xl:grid-cols-12 xl:divide-x xl:divide-border">
        <div className="min-w-0 space-y-4 p-4 pt-3 xl:col-span-8">
          {today.total ? (
            // Six columns only from 2xl: below that a cell is ~105 px and a verdict line would wrap 4–5 times (W1).
            // Two rows need row hairlines too, so 1px gaps draw them instead of divide-x.
            <MiniStrip cols="grid-cols-3 2xl:grid-cols-6 divide-x-0 gap-px overflow-hidden bg-border [&>*]:bg-surface">
              <Mini value={n(today.total)} label="Lượt hôm nay" />
              {/* W1: the value line holds only a number or "—"; the verdict goes to `sub`, which wraps instead of truncating. */}
              <Mini value={pct(1 - rate)} label="Thành công" bad={errorState === 'VIOLATION'}
                sub={`${today.total - today.failed}/${today.total} · ${verdict(errorState, SUGGESTED.scanError)}`}
                hint={`${today.failed} lượt lỗi · khoảng tin cậy 95%`} />
              <Mini value={seconds(today.p50Ms)} label="Thời gian p50" sub={today.p50Ms === null ? verdict('NO_DATA', '', doneToday) : undefined} />
              <Mini value={p95 === 'OK' || p95 === 'VIOLATION' ? seconds(today.p95Ms) : '—'} label="Thời gian p95" bad={p95 === 'VIOLATION'}
                sub={verdict(p95, SUGGESTED.scanP95, doneToday)} hint={`${doneToday} lượt hoàn tất; p95 cần ≥ ${P95_MIN_SAMPLE} lượt`} />
              <Mini value={`${today.queueFull} lần`} label="Hàng đợi đầy" bad={today.queueFull > 0} />
              <Mini value={`${today.quotaHit} người`} label="Hết lượt" hint={`Quota ${config.quotaPerDay} lượt/người/ngày`} />
            </MiniStrip>
          ) : (
            // No scan today: the three rates have nothing to be computed from, so they share one cell instead of three "—".
            <MiniStrip cols="grid-cols-2 lg:grid-cols-4 divide-x-0 gap-px overflow-hidden bg-border [&>*]:bg-surface">
              <Mini value="0" label="Lượt hôm nay" />
              <Mini value="0 lần" label="Hàng đợi đầy" />
              <Mini value={`${today.quotaHit} người`} label="Hết lượt" hint={`Quota ${config.quotaPerDay} lượt/người/ngày`} />
              <Mini value="—" label="Thành công · p50 · p95" sub={`${RATE_STATE_LABEL.NO_DATA}: hôm nay chưa có lượt scan nào`} />
            </MiniStrip>
          )}
          <LineChart kind="columns" stacked height={150} labels={daily.map((d) => ddmm(d.date))} empty={`Không có lượt scan nào trong ${period}.`} series={[
            { name: 'Hoàn tất', color: '#FF8A00', data: daily.map((d) => d.done) },
            { name: 'Lỗi', color: '#DC2626', data: daily.map((d) => d.failed) },
          ]} />
          <div>
            <ColumnTitle meta={`7 ngày · ${errSum} lượt`}>Lỗi scan</ColumnTitle>
            {errors7d.length ? (
              <table className="mt-1.5 w-full text-left text-body">
                <tbody className="divide-y divide-border">
                  {errors7d.map((e) => (
                    <tr key={e.code} title={e.code}>
                      <td className="py-1.5 pr-3 text-text">{scanErrorLabel(e.code)}</td>
                      <td className="w-40 py-1.5 pr-3"><Bar value={e.count} max={maxErr} tone="bg-danger/60" /></td>
                      <td className="w-10 py-1.5 text-right font-medium tabular-nums">{e.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <PanelEmpty className="mt-1.5">Không có lượt lỗi trong 7 ngày.</PanelEmpty>}
          </div>
          <p className="text-xs text-text-muted">{server}</p>
        </div>

        <div className="min-w-0 space-y-2 border-t border-border p-4 pt-3 xl:col-span-4 xl:border-t-0">
          <ColumnTitle meta={`7 ngày · đậm khi từ ${THRESHOLDS.unmappedScans7d} lượt`}>Nhãn chưa có từ</ColumnTitle>
          <p className="text-xs text-text-muted">AI nhận ra vật nhưng từ điển không có từ khớp, nên người học không lưu được.</p>
          {o.unmappedLabels.length ? (
            <table className="w-full text-left text-body">
              <thead className="text-xs text-text-muted">
                <tr className="border-b border-border"><th className="py-1.5 font-medium">Nhãn AI</th><th className="py-1.5 font-medium">Lượt scan</th><th className="py-1.5 text-right font-medium">Người học</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {o.unmappedLabels.map((l) => {
                  const hot = l.scans7d >= THRESHOLDS.unmappedScans7d;
                  return (
                    <tr key={l.label}>
                      <td className={cn('py-1.5 pr-3 font-mono text-xs', hot ? 'font-semibold text-text' : 'text-text-muted')}>{l.label}</td>
                      <td className="py-1.5 pr-3"><div className="flex items-center gap-2"><Bar value={l.scans7d} max={maxLabel} tone={hot ? 'bg-snapy' : 'bg-border-strong'} /><span className="w-6 text-right font-medium tabular-nums">{l.scans7d}</span></div></td>
                      <td className="py-1.5 text-right tabular-nums text-text-muted">{l.learners}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <PanelEmpty>Không có nhãn nào thiếu từ trong 7 ngày.</PanelEmpty>}
        </div>
      </div>
    </Panel>
  );
};

/* ── Nhịp học + nhiệm vụ ───────────────────────────────────────────────────── */

const range = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);

export const LearningBand: React.FC<{ o?: AdminOverview; missions?: MissionTemplate[]; missionsPending: boolean }> = ({ o, missions, missionsPending }) => {
  const l = o?.learners;
  const period = l?.daily.length ? `${l.daily.length} ngày (${ddmm(l.daily[0].date)}–${ddmm(l.daily[l.daily.length - 1].date)})` : '14 ngày';
  return (
    <Panel title="Nhịp học" meta={l ? `mẫu số ${l.activated} tài khoản đã kích hoạt` : undefined} action={<TextLink to="/learners">Người học</TextLink>} bodyClassName="p-0 pt-0 gap-0">
      <div className="grid xl:grid-cols-12 xl:divide-x xl:divide-border">
        {l && (
          <div className="min-w-0 space-y-3 p-4 pt-3 xl:col-span-7">
            <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <span><span className={cn('text-figure tabular-nums', !l.activeToday && 'text-text-light')}>{l.activeToday}</span><span className="text-body text-text-muted"> / {l.activated} học hôm nay</span></span>
              <span><span className={cn('text-base font-semibold tabular-nums', !l.active7d && 'text-text-light')}>{l.active7d}</span><span className="text-body text-text-muted"> / {l.activated} trong 7 ngày ({pct(l.active7d / Math.max(1, l.activated))})</span></span>
            </p>
            <LineChart kind="columns" height={140} showLegend={false} labels={l.daily.map((d) => ddmm(d.date))} empty={`Không có người học nào học trong ${period}.`}
              series={[{ name: 'Người học', color: '#58CC02', data: l.daily.map((d) => d.active) }]} detail={(i) => `${l.daily[i].active}/${l.activated} người học`} />
            <div>
              <ColumnTitle meta="tính đến hiện tại">Hôm nay</ColumnTitle>
              <MiniStrip cols="mt-1.5 grid-cols-2 sm:grid-cols-5">
                <Mini value={n(l.today.newWords)} label="Từ mới lưu" />
                <Mini value={n(l.today.reviews)} label="Lượt ôn thẻ" />
                <Mini value={n(l.today.quizzes)} label="Bài quiz" />
                <Mini value={n(l.today.missionsCompleted)} label="Nhiệm vụ xong" />
                <Mini value={<span className={cn(!l.today.fullSets && 'text-text-light')}>{l.today.fullSets}<span className="text-xs font-normal text-text-muted"> / {l.activeToday}</span></span>} label="Xong đủ 5/5" hint="Người hoàn thành đủ 5 nhiệm vụ / người học hôm nay" />
              </MiniStrip>
            </div>
          </div>
        )}
        <div className={cn('min-w-0 space-y-3 p-4 pt-3', l ? 'border-t border-border xl:col-span-5 xl:border-t-0' : 'xl:col-span-12')}>
          {missions ? <MissionsColumn missions={missions} o={o} /> : missionsPending && <div role="status" className="h-40 animate-pulse rounded bg-surface-subtle" />}
        </div>
      </div>
    </Panel>
  );
};

const MissionsColumn: React.FC<{ missions: MissionTemplate[]; o?: AdminOverview }> = ({ missions, o }) => {
  const s = catalogSummary(missions);
  // What a learner on the current app gets: the approved ceiling applies to it (PD-DM-02).
  const outlook = dailyOutlook(missions, [CLIENTS.current]);
  const active = missions.filter((m) => m.isActive);
  const stat = (code: string) => o?.missions.find((m) => m.code === code);
  // Templates nobody was given in 7 days have no rate to show: one folded line instead of a column of blanks.
  const given = o ? active.filter((m) => (stat(m.code)?.assigned7d ?? 0) > 0) : active;
  const idle = o ? active.filter((m) => !given.includes(m)) : [];
  // Problems first, lowest rate first; passing rows past MISSION_ROWS fold so the list stays as tall as the learner column.
  const rows = given.map((m) => {
    const st = stat(m.code);
    const rate = st && st.assigned7d ? st.completed7d / st.assigned7d : null;
    const state = st ? rateState(st.completed7d, st.assigned7d, THRESHOLDS.missionMinRate, 'below') : 'NO_DATA';
    return { m, st, rate, state };
  }).sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || (a.rate ?? 1) - (b.rate ?? 1));
  const shown = rows.filter((r, i) => r.state !== 'OK' || i < MISSION_ROWS);
  const folded = rows.filter((r) => !shown.includes(r));
  const catalog = s.inactive ? { text: 'Chưa kích hoạt', tone: 'text-text-muted' } : s.valid ? { text: 'Đủ cấp 5 nhiệm vụ/ngày', tone: 'text-primary-dark' } : { text: 'Không đủ cấp 5 nhiệm vụ/ngày', tone: 'text-danger-dark' };
  return (
    <>
      <ColumnTitle meta={<span className={catalog.tone}>{catalog.text}</span>} action={<TextLink to="/missions">Nhiệm vụ</TextLink>}>Nhiệm vụ hằng ngày</ColumnTitle>
      <MiniStrip cols="grid-cols-3">
        <Mini value={`${active.length} / ${missions.length}`} label="Mẫu đang bật" />
        <Mini value={outlook.coin ? range(outlook.coin) : '—'} label="Coin mỗi người/ngày" bad={!!outlook.coin && outlook.coin[1] > MAX_COIN_PER_DAY} hint={`Trần đã duyệt ${MAX_COIN_PER_DAY} Coin/ngày`} />
        <Mini value={outlook.xp ? range(outlook.xp) : '—'} label="XP mỗi người/ngày" />
      </MiniStrip>
      <div>
        <p className="text-xs font-medium text-text-muted">Tỉ lệ hoàn thành 7 ngày{o && overviewUsesFixtures && <span className="font-normal text-text-light"> · dữ liệu mẫu</span>}</p>
        {shown.length > 0 && <MissionRateTable rows={shown} />}
        {folded.length > 0 && (
          <details className="group mt-1 border-t border-border">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 py-2 text-xs text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
              <ChevronRight size={14} aria-hidden className="transition-transform group-open:rotate-90" />
              {folded.length} mẫu khác đều đạt
            </summary>
            <MissionRateTable rows={folded} />
          </details>
        )}
        {idle.length > 0 && (
          <details className={cn('group', given.length > 0 && 'mt-1 border-t border-border')}>
            <summary className="flex cursor-pointer list-none items-center gap-1.5 py-2 text-xs text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
              <ChevronRight size={14} aria-hidden className="transition-transform group-open:rotate-90" />
              {idle.length === active.length ? `Chưa mẫu nào được giao trong 7 ngày (${idle.length} mẫu đang bật)` : `${idle.length} mẫu đang bật chưa được giao trong 7 ngày`}
            </summary>
            <ul className="grid gap-x-4 gap-y-1.5 pb-1 sm:grid-cols-2">
              {idle.map((m) => (
                <li key={m.id}>
                  <a href={`/missions/${m.id}`} onClick={(e) => { e.preventDefault(); navigate(`/missions/${m.id}`); }} className="flex items-center gap-2 text-body text-text hover:underline">
                    <MissionTile category={m.category} size="sm" /><span className="min-w-0 truncate">{m.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
        {!active.length && <p className="py-3 text-xs text-text-muted">Chưa có mẫu nào đang bật.</p>}
      </div>
    </>
  );
};

const MISSION_ROWS = 5;
const STATE_ORDER: Record<RateState, number> = { VIOLATION: 0, INCONCLUSIVE: 1, NO_DATA: 2, OK: 3 };

type MissionRateRow = { m: MissionTemplate; st?: AdminOverview['missions'][number]; rate: number | null; state: RateState };

const MissionRateTable: React.FC<{ rows: MissionRateRow[] }> = ({ rows }) => (
  <table className="mt-1 w-full text-left text-body">
    <tbody className="divide-y divide-border">
      {rows.map(({ m, st, rate, state }) => {
        const low = rate !== null && st!.assigned7d >= THRESHOLDS.missionMinAssigned && state === 'VIOLATION';
        // Only a sample under the minimum is "too small"; a big sample whose interval straddles the threshold shows its rate as "Chưa kết luận".
        const smallSample = st && st.assigned7d > 0 && st.assigned7d < THRESHOLDS.missionMinAssigned;
        return (
          <tr key={m.id} onClick={() => navigate(`/missions/${m.id}`)} className="cursor-pointer hover:bg-surface-subtle/60">
            <td className="py-1.5 pr-3">
              <span className="flex items-center gap-2.5">
                <MissionTile category={m.category} size="sm" />
                <span className="min-w-0">
                  <span className={cn('block truncate font-medium', low ? 'text-danger-dark' : 'text-text')}>{m.name}</span>
                  <span className="block text-xs text-text-muted">{categoryLabels[m.category]}</span>
                </span>
              </span>
            </td>
            {/* A rate the sample cannot back yet is omitted so a 1/1 sample does not look like a 100% full bar. */}
            <td className="w-24 py-1.5 pr-3">
              {rate !== null && !smallSample && (
                <Bar value={rate} max={1} tone={low ? 'bg-danger/60' : state === 'OK' ? 'bg-primary' : 'bg-border-strong'} />
              )}
            </td>
            <td className="w-28 whitespace-nowrap py-1.5 text-right tabular-nums" title={`${RATE_STATE_LABEL[state]} so với ngưỡng gợi ý ${pct(THRESHOLDS.missionMinRate)}`}>
              {smallSample ? (
                <span className="text-xs text-text-muted">n={st!.assigned7d} · chưa đủ mẫu</span>
              ) : rate !== null ? (
                <><span className="font-medium">{pct(rate)}</span><span className="block text-xs text-text-muted">{st!.completed7d}/{st!.assigned7d} · {RATE_STATE_LABEL[state]}</span></>
              ) : (
                <span className="text-xs text-text-light">{RATE_STATE_LABEL.NO_DATA}</span>
              )}
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

/* ── Kinh tế: Coin + Cửa hàng ──────────────────────────────────────────────── */

const SALE_ORDER: { state: SaleState; label: string; color: string }[] = [
  { state: 'ON_SALE', label: 'Đang bán', color: 'bg-primary' },
  { state: 'UPCOMING', label: 'Chờ mở bán', color: 'bg-info' },
  { state: 'REWARD_ONLY', label: 'Chỉ làm quà', color: 'bg-reward' },
  { state: 'DRAFT', label: 'Nháp', color: 'bg-neutral-400' },
  { state: 'ENDED', label: 'Hết hạn', color: 'bg-neutral-300' },
  { state: 'ARCHIVED', label: 'Lưu trữ', color: 'bg-neutral-200' },
];

export const EconomyBand: React.FC<{ o?: AdminOverview; shop?: AdminShopItemDTO[]; shopPending: boolean; now: Date }> = ({ o, shop, shopPending, now }) => (
  <Panel title="Kinh tế Coin" meta={o ? '14 ngày' : undefined} action={<TextLink to="/analytics/economy">Phân tích kinh tế</TextLink>} bodyClassName="p-0 pt-0 gap-0">
    <div className="grid xl:grid-cols-12 xl:divide-x xl:divide-border">
      {o && <div className="min-w-0 space-y-3 p-4 pt-3 xl:col-span-7"><CoinColumn o={o} /></div>}
      <div className={cn('min-w-0 space-y-3 p-4 pt-3', o ? 'border-t border-border xl:col-span-5 xl:border-t-0' : 'xl:col-span-12')}>
        {shop ? <ShopColumn shop={shop} o={o} now={now} /> : shopPending && <div role="status" className="h-40 animate-pulse rounded bg-surface-subtle" />}
      </div>
    </div>
  </Panel>
);

const CoinColumn: React.FC<{ o: AdminOverview }> = ({ o }) => {
  const d = o.economy.daily;
  const last7 = d.slice(-7);
  const coinIn = last7.reduce((s, x) => s + x.coinIn, 0);
  const coinOut = last7.reduce((s, x) => s + x.coinOut, 0);
  const verdict = coinVerdict(coinIn, coinOut);
  const period = d.length ? `${d.length} ngày (${ddmm(d[0].date)}–${ddmm(d[d.length - 1].date)})` : '14 ngày';
  const smallSample = o.learners.active7d < 5;
  return (
    <>
      <MiniStrip cols="grid-cols-2 sm:grid-cols-4">
        <Mini value={signed(coinIn, '+')} label="Phát · 7 ngày" hint="Thưởng nhiệm vụ và huy hiệu" />
        <Mini value={signed(coinOut, '−')} label="Tiêu · 7 ngày" hint="Mua vật phẩm" />
        {/* Spent / earned needs Coin earned and enough learners: with small sample it is not evaluated. */}
        <Mini value={coinIn ? (smallSample ? '—' : pct(verdict.ratio)) : '—'} label="Tiêu / phát" sub={!coinIn ? RATE_STATE_LABEL.NO_DATA : smallSample ? 'Chưa đủ mẫu' : undefined} />
        <Mini value={n(o.economy.avgBalance)} label="Số dư TB/người" />
      </MiniStrip>
      <LineChart kind="columns" height={150} labels={d.map((x) => ddmm(x.date))} empty={`Không có Coin phát hay tiêu trong ${period}.`} series={[
        { name: 'Phát (thưởng nhiệm vụ, huy hiệu)', color: '#E0AB26', data: d.map((x) => x.coinIn) },
        { name: 'Tiêu (mua vật phẩm)', color: '#8A6100', data: d.map((x) => x.coinOut) },
      ]} />
      {!coinIn ? (
        <p className="text-xs text-text-muted">Chưa đánh giá cân bằng Coin: 7 ngày qua không có Coin nào được phát.</p>
      ) : smallSample ? (
        <p className="text-xs text-text-muted">Chưa đánh giá cân bằng Coin: 7 ngày qua chỉ có {o.learners.active7d} người học hoạt động, chưa đủ mẫu để kết luận.</p>
      ) : (
        <p className="text-xs text-text-muted">
          <span className={cn('font-semibold', verdict.state === 'balanced' ? 'text-primary-dark' : 'text-warning-dark')}>{verdict.label}.</span>{' '}
          Người học tiêu {pct(verdict.ratio)} số Coin nhận được trong 7 ngày; vùng tham chiếu {pct(COIN_BAND.low)}–{pct(COIN_BAND.high)}.
        </p>
      )}
    </>
  );
};

/** How many artwork thumbnails fit one row of the column before "+N". */
const THUMBS = 6;

const ShopColumn: React.FC<{ shop: AdminShopItemDTO[]; o?: AdminOverview; now: Date }> = ({ shop, o, now }) => {
  const states = shop.map((i) => ({ i, s: deriveSaleState(i, now).state }));
  const total = Math.max(1, shop.length);
  const byCode = new Map(shop.map((i) => [i.code, i]));
  const sold = (o?.shopSales30d ?? []).map((x) => ({ ...x, item: byCode.get(x.code) })).filter((x) => x.item && x.purchases > 0).sort((a, b) => b.purchases - a.purchases);
  const maxSold = Math.max(...sold.map((x) => x.purchases), 1);
  const unsold = o ? states.filter((x) => x.s === 'ON_SALE' && !o.shopSales30d.some((s) => s.code === x.i.code && s.purchases > 0)).map((x) => x.i) : [];
  return (
    <>
      <ColumnTitle meta={`${shop.length} vật phẩm`} action={<TextLink to="/shop">Cửa hàng</TextLink>}>Cửa hàng</ColumnTitle>
      <div>
        <div className="flex h-2 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={SALE_ORDER.map((x) => `${x.label} ${states.filter((s) => s.s === x.state).length}`).join(', ')}>
          {SALE_ORDER.map((x) => <span key={x.state} className={x.color} style={{ width: `${(states.filter((s) => s.s === x.state).length / total) * 100}%` }} />)}
        </div>
        <ul className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
          {SALE_ORDER.map((x) => {
            const c = states.filter((s) => s.s === x.state).length;
            return <li key={x.state} className={cn('flex items-center gap-1.5', c ? 'text-text' : 'text-text-light')}><span className={cn('h-1.5 w-1.5 rounded-full', x.color)} />{x.label}<span className="ml-auto font-medium tabular-nums">{c}</span></li>;
          })}
        </ul>
      </div>
      {o && (
        <div>
          <p className="text-xs font-medium text-text-muted">Bán chạy 30 ngày{overviewUsesFixtures && <span className="font-normal text-text-light"> · dữ liệu mẫu</span>}</p>
          {sold.length ? (
            <ul className="mt-1.5 space-y-1">
              {sold.map((x) => (
                <li key={x.code}>
                  <button type="button" onClick={() => navigate(`/shop/${x.item!.id}`)} className="flex w-full items-center gap-2.5 rounded text-left text-body hover:bg-surface-subtle/60">
                    <ItemThumb item={x.item!} size={32} />
                    <span className="min-w-0 flex-1 truncate text-text">{x.item!.name}</span>
                    <span className="w-20 shrink-0"><Bar value={x.purchases} max={maxSold} tone="bg-reward" /></span>
                    <span className="w-14 text-right font-medium tabular-nums">{x.purchases} lượt</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <PanelEmpty className="mt-1.5">Chưa có lượt mua nào trong 30 ngày.</PanelEmpty>}
          {unsold.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-text-muted"><span className="font-medium text-warning-dark">Đang bán nhưng chưa ai mua:</span> {unsold.length} vật phẩm</p>
              <ul className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {unsold.slice(0, THUMBS).map((i) => (
                  <li key={i.id}>
                    <a href={`/shop/${i.id}`} title={i.name} aria-label={i.name} onClick={(e) => { e.preventDefault(); navigate(`/shop/${i.id}`); }}
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-background hover:border-border-strong">
                      <ItemThumb item={i} size={32} />
                    </a>
                  </li>
                ))}
                {unsold.length > THUMBS && <li><TextLink to="/shop" className="px-1">+{unsold.length - THUMBS}</TextLink></li>}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
};

/* ── Thay đổi gần đây ──────────────────────────────────────────────────────── */

export const RecentChangesPanel: React.FC<{ events: ChangeEvent[]; now: Date; shop?: AdminShopItemDTO[]; missions?: MissionTemplate[] }> = ({ events, now, shop, missions }) => (
  <Panel title="Thay đổi gần đây" meta="mốc thời gian thật · chưa ghi được ai sửa" action={<TextLink to="/activity-log">Nhật ký hoạt động</TextLink>}>
    {events.length ? (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-body">
          <thead className="border-b border-border text-xs text-text-muted">
            <tr><th className="py-2 pr-3 font-medium">Thời điểm</th><th className="py-2 pr-3 font-medium">Khu vực</th><th className="py-2 pr-3 font-medium">Đối tượng</th><th className="py-2 pr-3 font-medium">Sự kiện</th><th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Phiên bản</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {events.map((e) => {
              const item = e.area === 'SHOP' ? shop?.find((i) => i.code === e.code) : undefined;
              const mission = e.area === 'MISSIONS' ? missions?.find((m) => m.code === e.code) : undefined;
              return (
                <tr key={`${e.path}-${e.event}`} onClick={() => navigate(e.path)} className="cursor-pointer hover:bg-surface-subtle/60">
                  <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums text-text-muted" title={formatVnDateTime(e.at)}>{formatAgo(e.at, now)}</td>
                  <td className="whitespace-nowrap py-1.5 pr-3 text-text-muted">{e.area === 'SHOP' ? 'Cửa hàng' : 'Nhiệm vụ'}</td>
                  <td className="py-1.5 pr-3">
                    <span className="flex items-center gap-2.5">
                      {item ? <ItemThumb item={item} size={32} /> : mission && <MissionTile category={mission.category} size="sm" />}
                      <span className="min-w-0"><span className="font-medium text-text">{e.name}</span> <span className="ml-1 font-mono text-2xs text-text-light">{e.code}</span></span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-1.5 pr-3">{e.event}</td>
                  <td className="hidden py-1.5 pr-3 text-right tabular-nums text-text-muted sm:table-cell">v{e.version}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    ) : <PanelEmpty>Chưa có thay đổi nào.</PanelEmpty>}
  </Panel>
);
