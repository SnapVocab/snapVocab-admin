import React from 'react';
import { cn, isBlankValue } from '../../lib/utils';
import { NOT_MEASURED_LABEL, pct, RATE_STATE_LABEL, thresholdsOf, trendOf } from '../../domains/admin-overview/mappers';
import type { AdminOverview, StatsThresholds } from '../../domains/admin-overview/types';
import type { AdminAnalytics } from '../../domains/admin-analytics/types';
import { COIN_BAND_NOTE, cohortWeek, coinVerdict, recall, retentionShowsPct, sum } from '../../domains/admin-analytics/mappers';

const n = (x: number) => x.toLocaleString('vi-VN');

/* ── Xu hướng ──────────────────────────────────────────────────────────────── */

/**
 * "▲ 12%", marked only from the approved trendRate (`flagged`); then coloured when a direction means better or worse
 * (learning), bold otherwise (Coin, scan volume move either way).
 */
const Delta: React.FC<{ value: number; flagged: boolean; judged?: boolean; title?: string }> = ({ value, flagged, judged, title }) => {
  const tone = !flagged ? 'font-medium text-text-muted' : !judged ? 'font-semibold text-text' : value > 0 ? 'font-semibold text-primary-dark' : 'font-semibold text-danger-dark';
  return <span title={title} className={cn('tabular-nums', tone)}>{value >= 0 ? '▲' : '▼'} {pct(Math.abs(value))}</span>;
};

/**
 * A count against the previous window of the same length (trendOf, PO 2026-11-29): a percentage from trendMinPrev in
 * that window, both counts below it, "Mới phát sinh" from 0. `vs` names the window ("7 ngày trước").
 */
export const TrendNote: React.FC<{ cur: number; prev?: number; t: StatsThresholds; vs: string; judged?: boolean }> = ({ cur, prev, t, vs, judged }) => {
  const r = trendOf(cur, prev, t);
  if (r.kind === 'none') return null;
  if (r.kind === 'new') return <><span className="font-semibold text-text">Mới phát sinh</span> · {vs}: 0</>;
  if (r.kind === 'few') return <span title={`Dưới ${t.trendMinPrev} ở kỳ trước: so hai số đếm, không tính %`}>{vs}: {n(r.prev)}</span>;
  return <><Delta value={r.change} flagged={r.flagged} judged={judged} title={`${vs}: ${n(prev!)}`} /> so với {vs}</>;
};

/**
 * The count against the previous window of the same length (B4), said as "kỳ trước": the period line above the strip
 * names that window once. Nothing on an older backend (no `previous`).
 * `judged`: more is better (learning); Coin and scan volume stay neutral.
 */
export const VsPrev: React.FC<{ a: AdminAnalytics; cur: number; k: keyof NonNullable<AdminAnalytics['previous']>; judged?: boolean }> = ({ a, cur, k, judged }) =>
  (a.previous ? <TrendNote cur={cur} prev={a.previous[k]} t={thresholdsOf(a)} vs="kỳ trước" judged={judged} /> : null);

/* ── Chỉ số chính ──────────────────────────────────────────────────────────── */

/** One headline number, read-only (PO 2026-12-10: the tabs it used to open are gone). */
const Vital: React.FC<{ label: string; value: React.ReactNode; of?: React.ReactNode; foot: React.ReactNode; hint?: string }> = ({ label, value, of, foot, hint }) => (
  <div title={hint} className="min-w-0 px-4 py-3">
    <span className="block text-xs font-medium text-text-muted">{label}</span>
    <span className={cn('mt-1 block whitespace-nowrap text-2xl font-semibold leading-none tabular-nums', isBlankValue(value) ? 'text-text-light' : 'text-text')}>
      {value}{of && <span className="ml-1 text-body font-normal text-text-muted">{of}</span>}
    </span>
    <span className="mt-2 block min-h-[2lh] text-xs leading-snug text-text-muted">{foot}</span>
  </div>
);

/**
 * The four numbers the page opens with: are learners learning, do they remember, do they come back, is the Coin economy
 * balanced. All read the chosen period except the week-1 return, which reads sign-up cohorts and says so.
 */
export const HeadlineStrip: React.FC<{ a: AdminAnalytics; o?: AdminOverview }> = ({ a, o }) => {
  const t = thresholdsOf(a);
  const d = a.days;
  const activated = a.retention.activated;
  // undefined on a backend older than A-RATINGS / learners: said as "chưa đo được", never drawn as 0.
  const learners: number | undefined = a.learning.learners;
  const rec = recall(a.learning, t);
  const w1 = cohortWeek(a.retention.cohorts, 1);
  const coinIn = sum(a.economy.daily.map((x) => x.coinIn));
  const coinOut = sum(a.economy.daily.map((x) => x.coinOut));
  const coin = coinVerdict(coinIn, coinOut, t);
  // VsPrev draws nothing for some reads (no previous window, both 0): ask first, so no orphan " · " is left.
  const learnerTrend = learners !== undefined && trendOf(learners, a.previous?.learners, t).kind !== 'none' && <VsPrev a={a} cur={learners} k="learners" judged />;
  const today = o && <>hôm nay {n(o.learners.activeToday)}</>;
  return (
    <div role="group" aria-label="Chỉ số chính" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border xl:grid-cols-4 [&>*]:bg-surface">
      <Vital label={`Học trong ${d} ngày`}
        value={learners === undefined ? '—' : n(learners)} of={learners === undefined ? undefined : `/ ${n(activated)}`}
        foot={learners === undefined ? NOT_MEASURED_LABEL : <>{learnerTrend}{learnerTrend && today && ' · '}{today}</>}
        hint="Người học có ít nhất một hoạt động học trong kỳ (ôn thẻ, làm quiz hoặc lưu từ), trên số người đã kích hoạt" />
      <Vital label={`Nhớ khi ôn · ${d} ngày`}
        value={!rec?.rated ? '—' : rec.small ? `${n(rec.recalled)}/${n(rec.rated)}` : pct(rec.rate)}
        foot={!rec ? NOT_MEASURED_LABEL
          : !rec.rated ? (rec.unrated ? NOT_MEASURED_LABEL : RATE_STATE_LABEL.NO_DATA)
            : rec.small ? `lượt nhớ; dưới ${t.minRateSample} lượt chưa tính %`
              : `${n(rec.recalled)}/${n(rec.rated)} lượt${rec.learners !== undefined ? ` · ${n(rec.learners)} người` : ''}`}
        hint='Lượt ôn người học còn nhớ thẻ ("Khó", "Tốt" hoặc "Dễ") ở lần ôn thứ hai trở đi' />
      <Vital label="Quay lại ở tuần 1"
        value={w1.size ? n(w1.active) : '—'} of={w1.size ? `/ ${n(w1.size)}` : undefined}
        foot={w1.size ? `${retentionShowsPct(w1.size, t) ? `${pct(w1.active / w1.size)} · ` : ''}8 tuần đăng ký gần nhất, không theo kỳ` : 'Chưa ai đủ thời gian quan sát tuần 1'}
        hint="Người đăng ký trong 8 tuần gần nhất, đã đi hết tuần ngay sau tuần đăng ký, và có học trong tuần đó" />
      <Vital label={`Coin tiêu/phát · ${d} ngày`}
        value={coin ? pct(coin.ratio) : '—'}
        foot={coin ? <>{coin.label} tham chiếu <span className="whitespace-nowrap">{pct(t.coinBandLow)}–{pct(t.coinBandHigh)}</span></> : 'Không có Coin nào được phát trong kỳ'}
        hint={COIN_BAND_NOTE} />
    </div>
  );
};
