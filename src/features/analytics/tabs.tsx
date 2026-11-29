import React from 'react';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { Badge, Bar, KpiCell, Mini, MiniStrip, Panel, PanelEmpty, PanelSkeleton, SummaryStrip, TextLink } from '../../components/ui';
import { CoinIcon, StreakFlameIcon } from '../../components/brand/BrandIcons';
import { useAdminBadges } from '../../domains/admin-badges/queries';
import { adminBadgesEnabled } from '../../domains/admin-badges/config';
import { BadgeArtifact } from '../admin-badges/BadgeArtifact';
import { LineChart } from '../../components/charts';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { formatAgo } from '../../domains/admin-learners/mappers';
import { formatShopItemTypeLabel, MAX_COIN_PER_DAY } from '../../domains/shop/mappers';
import type { AdminShopItemDTO, ShopItemType } from '../../domains/shop/types';
import type { MissionTemplate } from '../../domains/admin-missions/types';
import { NOT_MEASURED_LABEL, P95_MIN_SAMPLE, p95State, pct, RATE_STATE_LABEL, scanErrorState, seconds, signed, SUGGESTED, THRESHOLDS, verdict } from '../../domains/admin-overview/mappers';
import type { AdminAnalytics, SegmentId } from '../../domains/admin-analytics/types';
import {
  ANALYTICS_THRESHOLDS, cardBreakdown, change, COIN_BAND, coinVerdict, cohortWeek, funnelSteps, isSmallSample, itemPerformance, missionIncome, rootAccuracy,
  recall, streakDrop, sum, topicAccuracy, type Trend,
} from '../../domains/admin-analytics/mappers';
import { RELIABILITY_LABEL, scanErrorLabel } from '../../domains/scan/labels';
import { MissionTile } from '../admin-missions/MissionCard';
import { ItemThumb } from '../shop/components/ShopItemCard';
import { Delta } from '../dashboard/blocks';

const n = (x: number) => x.toLocaleString('vi-VN');
const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const th = 'py-2 pr-3 font-medium';
const NEW_CARD_WARN = 0.3;
/** A sparkline of zeros is a flat grey row: drawn only when something happened. */
const spark = (xs: number[]) => (xs.some((x) => x) ? xs : undefined);
/** "30 ngày (23/10–21/11)": an empty block still says which dates it looked at. */
const period = (days: number, daily: { date: string }[]) => (daily.length ? `${days} ngày (${ddmm(daily[0].date)}–${ddmm(daily[daily.length - 1].date)})` : `${days} ngày`);

const Small: React.FC = () => <Badge tone="neutral" title={`Dưới ${ANALYTICS_THRESHOLDS.minAnswers} câu trả lời: tỉ lệ chưa đáng tin`}>mẫu nhỏ</Badge>;

/**
 * "▲ 12% so với 30 ngày trước" under a KPI (B4). Nothing without a base: an older backend sends no `previous`, and a
 * previous total of 0 has no percentage. `judged`: more is better (learning); Coin and scan volume stay neutral.
 */
const vsPrev = (a: AdminAnalytics, cur: number, key: keyof NonNullable<AdminAnalytics['previous']>, judged = false) => {
  const prev = a.previous?.[key];
  const c = change(cur, prev);
  return c === null ? undefined : <><Delta value={c} judged={judged} title={`${a.days} ngày trước đó: ${n(prev!)}`} /> so với {a.days} ngày trước</>;
};

/** Row that opens a screen: the whole row is the target, the name is a real link for new tabs. */
const go = (path: string) => () => navigate(path);
const RowLink: React.FC<{ to: string; className?: string; title?: string; children: React.ReactNode }> = ({ to, className, title, children }) => (
  <a href={to} title={title} className={className} onClick={(e) => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  }}>{children}</a>
);

/* ── Học tập ───────────────────────────────────────────────────────────────── */

/** Daily learning activity, bottom to top: one green family (SRS progress), darkest = rarest. */
const ACTIVITY = [
  { key: 'reviews', name: 'Ôn thẻ', color: '#58CC02' },
  { key: 'quizAnswers', name: 'Câu trả lời quiz', color: '#A0E063' },
  { key: 'newWords', name: 'Từ mới lưu', color: '#2F6E00' },
] as const;

export const LearningTab: React.FC<{ a: AdminAnalytics }> = ({ a }) => {
  const { cards, daily, quizSessions: qs, topics, hardWords } = a.learning;
  const abandoned = qs.cancelled + qs.expired;
  const started = abandoned + qs.completed + qs.inProgress;
  const cb = cardBreakdown(cards);
  const roots = rootAccuracy(topics);
  const rows = topicAccuracy(topics);
  const hard = rows.filter((t) => t.hard);
  const reviews = sum(daily.map((d) => d.reviews));
  const newWords = sum(daily.map((d) => d.newWords));
  const answers = sum(daily.map((d) => d.quizAnswers));
  const correct = sum(daily.map((d) => d.quizCorrect));
  // Daily answers count every completed quiz; topic rows only SYSTEM topics. The gap is quizzes on learners' own topics.
  const outside = answers - sum(topics.map((t) => t.answers));
  const outsideNote = outside > 0 && <p className="text-xs text-text-muted">{n(outside)} câu trả lời không thuộc chủ đề hệ thống nên không tính ở đây.</p>;
  const totals = daily.map((d) => d.reviews + d.quizAnswers + d.newWords);
  const peak = totals.reduce((m, x, i) => (x > totals[m] ? i : m), 0);
  const maxAnswers = Math.max(...roots.map((r) => r.answers), 1);
  const activated = a.retention.activated;
  // undefined on a backend older than A-RATINGS / learners: said as "chưa đo được", never drawn as 0.
  const learners: number | undefined = a.learning.learners;
  const dayLearners = daily.map((d) => d.learners ?? 0);
  const learnerDays = sum(dayLearners);
  const rec = recall(a.learning.ratings);
  return (
    <div className="space-y-4">
      <SummaryStrip label="Chỉ số học tập">
        <KpiCell value={learners === undefined ? '—' : n(learners)} of={learners !== undefined ? `/ ${n(activated)}` : undefined} label={`Học trong ${a.days} ngày`}
          sub={learners === undefined ? NOT_MEASURED_LABEL : learners ? `TB ${n(Math.round(learnerDays / daily.length))} người/ngày` : undefined}
          trend={learners === undefined ? undefined : vsPrev(a, learners, 'learners', true)}
          hint="Người học có ít nhất một hoạt động học trong kỳ (ôn thẻ, làm quiz hoặc lưu từ đã quét), trên số người đã kích hoạt" />
        <KpiCell value={n(reviews)} of={rec?.rated ? `nhớ ${pct(rec.rate)}` : undefined} label={`Lượt ôn thẻ · ${a.days} ngày`} trend={vsPrev(a, reviews, 'reviews', true)} />
        <KpiCell value={n(newWords)} label={`Từ mới lưu · ${a.days} ngày`} trend={vsPrev(a, newWords, 'newWords', true)} />
        <KpiCell value={n(answers)} of={answers ? `đúng ${pct(correct / answers)}` : undefined} label="Câu trả lời quiz" trend={vsPrev(a, answers, 'quizAnswers', true)} />
        <KpiCell value={n(abandoned)} of={started ? `/ ${n(started)} bài` : undefined} label={`Quiz bỏ dở · ${a.days} ngày`}
          sub={abandoned ? `tự hủy ${n(qs.cancelled)} · quá 24 giờ ${n(qs.expired)}` : undefined}
          hint={`Bài quiz bắt đầu trong kỳ: ${n(qs.completed)} nộp, ${n(qs.cancelled)} tự hủy, ${n(qs.expired)} để quá 24 giờ không nộp, ${n(qs.inProgress)} đang làm. Câu trả lời và độ chính xác chỉ tính bài đã nộp.`} />
        <KpiCell value={n(cards.dueToday)} of={cb.total ? `/ ${n(cb.total)} thẻ` : undefined} label="Đến hạn ôn hôm nay" />
      </SummaryStrip>

      <Panel title="Hoạt động học theo ngày" meta={`${period(a.days, daily)} · cột chồng: ôn thẻ, câu trả lời quiz, từ mới lưu`}>
        <LineChart kind="columns" stacked height={210} labels={daily.map((d) => ddmm(d.date))} empty={`Không có lượt học nào trong ${period(a.days, daily)}.`}
          series={ACTIVITY.map((s) => ({ name: s.name, color: s.color, data: daily.map((d) => d[s.key]) }))}
          detail={(i) => {
            const d = daily[i];
            return [d.rated ? `Nhớ ${pct(d.recalled / d.rated)} khi ôn` : '', d.quizAnswers ? `Quiz đúng ${pct(d.quizCorrect / d.quizAnswers)}` : ''].filter(Boolean).join(' · ') || undefined;
          }} />
        {totals[peak] > 0 && (
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-text-muted">
            <span>Có người học <strong className="font-semibold tabular-nums text-text">{totals.filter(Boolean).length}</strong>/{daily.length} ngày</span>
            <span>Trung bình <strong className="font-semibold tabular-nums text-text">{n(Math.round(reviews / daily.length))}</strong> lượt ôn/ngày</span>
            <span>Ngày học nhiều nhất <strong className="font-semibold tabular-nums text-text">{ddmm(daily[peak].date)}</strong> ({n(totals[peak])} lượt)</span>
          </p>
        )}
      </Panel>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-7" title="Người học mỗi ngày" meta={`${period(a.days, daily)} · có học trong ngày`}>
          {learners === undefined ? <PanelEmpty><span className="font-medium text-text">{NOT_MEASURED_LABEL}.</span> Máy chủ chưa trả số người học theo ngày.</PanelEmpty> : <>
            <LineChart kind="columns" height={170} showLegend={false} labels={daily.map((d) => ddmm(d.date))} empty={`Không có người học nào học trong ${period(a.days, daily)}.`}
              series={[{ name: 'Người học', color: '#58CC02', data: dayLearners }]} detail={(i) => `${dayLearners[i]}/${activated} người học đã kích hoạt`} />
            {learners > 0 && (
              <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-text-muted">
                <span>Trung bình <strong className="font-semibold tabular-nums text-text">{n(Math.round(learnerDays / daily.length))}</strong> người/ngày</span>
                <span><strong className="font-semibold tabular-nums text-text">{n(learners)}</strong>/{n(activated)} người học ít nhất 1 ngày</span>
                <span title="Tổng số ngày-người có học chia cho số người có học trong kỳ">Mỗi người trung bình <strong className="font-semibold tabular-nums text-text">{(learnerDays / learners).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</strong>/{daily.length} ngày</span>
              </p>
            )}
          </>}
        </Panel>

        <Panel className="xl:col-span-5" title="Nhớ khi ôn" meta={`${a.days} ngày · lần ôn thứ hai trở đi của mỗi thẻ`}>
          {!rec ? <PanelEmpty><span className="font-medium text-text">{NOT_MEASURED_LABEL}.</span> Máy chủ chưa trả mức chấm khi ôn.</PanelEmpty>
            : !rec.rated ? (
              <PanelEmpty>
                {rec.unrated
                  ? <><span className="font-medium text-text">{NOT_MEASURED_LABEL}.</span> {n(rec.unrated)} lượt ôn trong kỳ không ghi mức chấm, nên chưa tính được tỉ lệ nhớ.</>
                  : <><span className="font-medium text-text">{RATE_STATE_LABEL.NO_DATA}.</span> Không có lượt ôn lại nào trong {period(a.days, daily)}{rec.firstReviews ? `; ${n(rec.firstReviews)} lượt đều là lần đầu gặp thẻ` : ''}.</>}
              </PanelEmpty>
            ) : <>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-semibold tabular-nums text-text">{pct(rec.rate)}</span>
                {rec.small && <Badge tone="neutral" title={`Dưới ${ANALYTICS_THRESHOLDS.minRatings} lượt ôn có mức chấm: tỉ lệ chưa đáng tin`}>mẫu nhỏ</Badge>}
              </div>
              <p className="text-xs text-text-muted">Phần lượt ôn người học còn nhớ thẻ (không bấm "Học lại"), trên {n(rec.rated)} lượt.</p>
              <div className="flex h-3 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={rec.rows.map((r) => `${r.label} ${pct(r.share)}`).join(', ')}>
                {rec.rows.map((r) => <span key={r.key} style={{ width: `${r.share * 100}%`, backgroundColor: r.color }} />)}
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-text-muted">
                  <tr><th className={th}>Mức chấm</th><th className={cn(th, 'hidden sm:table-cell')}>Nghĩa là</th><th className={cn(th, 'text-right')}>Lượt</th><th className="py-2 text-right font-medium">Tỉ lệ</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rec.rows.map((r) => (
                    <tr key={r.key} title={`Mức chấm FSRS: ${r.key.toUpperCase()}`}>
                      <td className="py-1.5 pr-3"><span className="inline-flex items-center gap-2 font-medium text-text"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: r.color }} />{r.label}</span></td>
                      <td className="hidden py-1.5 pr-3 text-text-muted sm:table-cell">{r.rule}</td>
                      <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{n(r.count)}</td>
                      <td className="py-1.5 text-right tabular-nums text-text-muted">{pct(r.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>}
          {rec && (rec.firstReviews > 0 || rec.unrated > 0) && rec.rated > 0 && (
            <p className="text-xs text-text-muted">
              Không tính {[rec.firstReviews && `${n(rec.firstReviews)} lượt chấm lần đầu gặp thẻ (đang học, chưa phải nhớ lại)`, rec.unrated && `${n(rec.unrated)} lượt không ghi mức chấm`].filter(Boolean).join(' và ')}.
            </p>
          )}
        </Panel>
      </div>

      {!cb.total && !rows.length && !hardWords.length ? (
        <Panel title="Thẻ và chủ đề" meta={period(a.days, daily)}>
          <PanelEmpty>
            Chưa có thẻ nào trong vòng ôn và chưa có câu trả lời quiz nào ở chủ đề hệ thống. Khi có, nơi này hiện trạng thái thẻ, độ chính xác theo nhóm chủ đề, chủ đề khó và từ hay sai.
          </PanelEmpty>
          {outsideNote}
        </Panel>
      ) : <>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Trạng thái thẻ" meta={`${n(cb.total)} thẻ của mọi người học, tại thời điểm này`}>
          {cb.total ? <>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={cb.rows.map((r) => `${r.label} ${pct(r.share)}`).join(', ')}>
            {cb.rows.map((r) => <span key={r.key} style={{ width: `${r.share * 100}%`, backgroundColor: r.color }} />)}
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Trạng thái</th><th className={cn(th, 'hidden sm:table-cell')}>Nghĩa là</th><th className={cn(th, 'text-right')}>Thẻ</th><th className="py-2 text-right font-medium">Tỉ lệ</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cb.rows.map((r) => {
                const warn = r.key === 'new' && r.share > NEW_CARD_WARN;
                return (
                  <tr key={r.key} title={`Trạng thái FSRS: ${r.code}`}>
                    <td className="py-1.5 pr-3"><span className="inline-flex items-center gap-2 font-medium text-text"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: r.color }} />{r.label}</span></td>
                    <td className="hidden py-1.5 pr-3 text-text-muted sm:table-cell">{r.rule}</td>
                    <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{n(r.count)}</td>
                    <td className={cn('py-1.5 text-right tabular-nums', warn ? 'font-semibold text-warning-dark' : 'text-text-muted')}>
                      {pct(r.share)}{warn && <span className="block text-2xs font-normal">trên ngưỡng {pct(NEW_CARD_WARN)}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="text-xs text-text-muted">{n(cards.suspended)} thẻ tạm ngưng tính vào tổng nhưng không có dòng riêng.</p>
          </> : <PanelEmpty>Chưa có thẻ nào trong vòng ôn của người học.</PanelEmpty>}
        </Panel>

        <Panel title="Độ chính xác quiz theo nhóm chủ đề" meta={`${a.days} ngày · thấp nhất trước`}>
          {roots.length ? <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-muted">
                <tr><th className={th}>Nhóm</th><th className={cn(th, 'text-right')}>Chủ đề con</th><th className={th}>Câu trả lời</th><th className="py-2 font-medium">Đúng</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {roots.map((r) => {
                  const low = r.accuracy < ANALYTICS_THRESHOLDS.hardTopicRate;
                  return (
                    <tr key={r.rootId} onClick={go(r.path)} className="cursor-pointer hover:bg-surface-subtle/60">
                      <td className="py-2 pr-3"><RowLink to={r.path} className="font-medium text-text hover:underline">{r.rootName}</RowLink></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{r.topics}{r.hard > 0 && <span className="ml-1.5 font-medium text-danger-dark">{r.hard} khó</span>}</td>
                      <td className="w-32 py-2 pr-3"><div className="flex items-center gap-2"><Bar value={r.answers} max={maxAnswers} tone="bg-border-strong" /><span className="w-10 text-right tabular-nums">{n(r.answers)}</span></div></td>
                      <td className="w-32 py-2"><div className="flex items-center gap-2"><Bar value={r.accuracy} max={1} tone={low ? 'bg-danger/60' : 'bg-primary'} /><span className={cn('w-12 text-right font-medium tabular-nums', low && 'text-danger-dark')}>{pct(r.accuracy)}</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-text-muted">Chữ đỏ: đúng dưới {pct(ANALYTICS_THRESHOLDS.hardTopicRate)}. Bấm một nhóm để mở trong Chủ đề.</p>
          </> : <PanelEmpty>Chưa có câu trả lời quiz nào ở chủ đề hệ thống trong {period(a.days, daily)}.</PanelEmpty>}
          {outsideNote}
        </Panel>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-5" title="Chủ đề khó" meta={!rows.length ? `${a.days} ngày` : hard.length ? `${hard.length} chủ đề con đúng dưới ${pct(ANALYTICS_THRESHOLDS.hardTopicRate)}` : `không có chủ đề con nào dưới ${pct(ANALYTICS_THRESHOLDS.hardTopicRate)}`}>
          {rows.length ? <>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Chủ đề con</th><th className={cn(th, 'text-right')}>Câu</th><th className={cn(th, 'hidden text-right sm:table-cell')}>Người học</th><th className="py-2 text-right font-medium">Đúng</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.slice(0, 7).map((t) => (
                <tr key={t.topicId} onClick={go(t.path)} className="cursor-pointer hover:bg-surface-subtle/60">
                  <td className="min-w-[180px] py-2 pr-3">
                    <RowLink to={t.path} className={cn('block font-medium hover:underline', t.hard ? 'text-danger-dark' : 'text-text')}>{t.name}</RowLink>
                    <span className="block text-text-muted">{t.rootName}</span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{n(t.answers)}</td>
                  <td className="hidden py-2 pr-3 text-right tabular-nums text-text-muted sm:table-cell">{t.learners}</td>
                  <td className="w-36 py-2"><div className="flex items-center justify-end gap-2">{t.small ? <Small /> : <span className="w-16"><Bar value={t.accuracy} max={1} tone={t.hard ? 'bg-danger/60' : 'bg-primary'} /></span>}<span className="w-12 text-right font-medium tabular-nums">{pct(t.accuracy)}</span></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-text-muted">Chỉ xét chủ đề có từ {ANALYTICS_THRESHOLDS.minAnswers} câu trả lời; ít hơn là mẫu nhỏ, xếp cuối.</p>
          </> : <PanelEmpty>Chưa có chủ đề nào được làm quiz trong {a.days} ngày.</PanelEmpty>}
        </Panel>

        <Panel className="xl:col-span-7" title="Từ hay sai và hay quên" meta={`${a.days} ngày · tỉ lệ sai cao nhất trước, tính cả cỡ mẫu`}>
          {hardWords.length ? <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-muted">
                <tr>
                  <th className={th}>Từ</th><th className={th}>Chủ đề</th><th className={cn(th, 'text-right')}>Câu</th><th className={th}>Tỉ lệ sai</th>
                  <th className={cn(th, 'text-right')} title="Số lần thẻ rớt khỏi vòng ôn từ trước tới nay, cộng trên mọi người học (FSRS lapses)">Quên</th><th className="py-2 text-right font-medium">Người học</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hardWords.map((w) => {
                  const rate = w.wrong / Math.max(1, w.answers);
                  const topic = `/topics/${w.collectionId}/${w.rootId}/${w.topicId}`;
                  const word = `/dictionary/${encodeURIComponent(w.word)}`;
                  return (
                    <tr key={`${w.topicId}:${w.word}`}>
                      <td className="py-2 pr-3"><RowLink to={word} title="Mở trong Từ điển" className="font-semibold text-text underline decoration-border-strong underline-offset-2 hover:decoration-text">{w.word}</RowLink></td>
                      <td className="max-w-[180px] py-2 pr-3"><RowLink to={topic} className="block text-text-muted hover:text-text hover:underline">{w.topicName}</RowLink></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{n(w.answers)}</td>
                      <td className="w-36 py-2 pr-3"><div className="flex items-center gap-2">{w.answers < ANALYTICS_THRESHOLDS.minAnswers ? <Small /> : <span className="w-16"><Bar value={rate} max={1} tone="bg-danger/60" /></span>}<span className="w-12 text-right font-medium tabular-nums text-danger-dark">{pct(rate)}</span></div></td>
                      <td className="py-2 pr-3 text-right tabular-nums">{w.lapses}</td>
                      <td className="py-2 text-right tabular-nums text-text-muted">{w.learners}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-text-muted">Từ ít câu trả lời xếp sau từ cùng tỉ lệ sai nhưng nhiều câu hơn. Bấm vào từ để kiểm tra nghĩa và ví dụ trong Từ điển.</p>
          </> : <PanelEmpty>Chưa có từ nào bị trả lời sai trong {a.days} ngày.</PanelEmpty>}
        </Panel>
      </div>
      </>}
    </div>
  );
};

/* ── Giữ chân ──────────────────────────────────────────────────────────────── */

/**
 * `learners`: the Người học strip cell closest to the segment, for a "Xem" link. Only two have one; the list there is
 * looser than the rule (it also counts accounts outside the segment), which the link's title says.
 */
const SEGMENTS: Record<SegmentId, { title: string; rule: string; action: string; urgent: boolean; learners?: { filter: string; note: string } }> = {
  STREAK_AT_RISK: { title: 'Chuỗi sắp đứt', rule: 'Chuỗi từ 3 ngày, hôm nay chưa học', action: 'Nhắc ôn trước khi hết ngày', urgent: true },
  IDLE_8_30: { title: 'Ngừng học 8–30 ngày', rule: 'Có học trong 30 ngày, không học trong 7 ngày gần nhất', action: 'Mời quay lại; xem nhiệm vụ có quá khó không', urgent: true },
  NEVER_STUDIED: { title: 'Kích hoạt nhưng chưa học', rule: 'Đã kích hoạt, chưa có lần học nào', action: 'Xem lại hướng dẫn lần đầu', urgent: false,
    learners: { filter: 'NEVER', note: 'Mở Người học, lọc "Chưa học lần nào" (gồm cả tài khoản chưa kích hoạt)' } },
  PENDING_EMAIL: { title: 'Chưa xác minh email', rule: 'Đã đăng ký, chưa kích hoạt tài khoản', action: 'Kiểm tra email xác minh có tới không', urgent: false,
    learners: { filter: 'PENDING', note: 'Mở Người học, lọc "Chờ kích hoạt" (không gồm tài khoản đã khóa)' } },
};
/** Streak milestones; a day that is also a LONGEST_STREAK_DAYS badge threshold shows that badge's art and name. */
const MILESTONES = [3, 7, 14, 30];

function cohortCell(active: number, size: number) {
  const r = size ? active / size : 0;
  if (!active) return 'text-text-light';
  if (r >= 0.6) return 'bg-primary/25 font-semibold text-primary-dark';
  if (r >= 0.4) return 'bg-primary/15 font-medium text-primary-dark';
  if (r >= 0.2) return 'bg-warning-light text-warning-dark';
  return 'bg-danger-light text-danger-dark';
}

export const RetentionTab: React.FC<{ a: AdminAnalytics }> = ({ a }) => {
  const { activated, cohorts, longestReached, segments } = a.retention;
  const small = isSmallSample(activated);
  const w1 = cohortWeek(cohorts, 1);
  const w4 = cohortWeek(cohorts, 4);
  const drop = streakDrop(longestReached);
  const reachable = segments.filter((s) => SEGMENTS[s.id].urgent).reduce((s, x) => s + x.count, 0);
  const week = (iso: string) => {
    const end = new Date(new Date(`${iso}T00:00:00Z`).getTime() + 6 * 86_400_000).toISOString().slice(0, 10);
    return `${ddmm(iso)}–${ddmm(end)}`;
  };
  const filled = cohorts.filter((c) => c.size);
  const blank = cohorts.filter((c) => !c.size);
  // Week 7 of the oldest cohort is the running week, so no cohort has finished it yet: 7 rows, not 8.
  const curve = Array.from({ length: 7 }, (_, w) => cohortWeek(cohorts, w));
  const badges = useAdminBadges(adminBadgesEnabled).data;
  const streakBadge = (d: number) => badges?.find((b) => b.metric === 'LONGEST_STREAK_DAYS' && b.threshold === d && b.isActive);
  const weekHint = 'Tuần 0 là tuần đăng ký, tuần 1 là tuần ngay sau đó. Chỉ cộng các cohort đã qua hết tuần này; tuần đang chạy chưa tính.';
  // undefined on a backend older than B3: said as "chưa đo được", never drawn as 0.
  const alive = a.retention.currentReached;
  const freeze = a.retention.freeze30d;
  return (
    <div className="space-y-4">
      {small && (
        <p role="note" className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text-muted">
          <strong className="font-semibold text-text">Mẫu nhỏ: {activated} người học đã kích hoạt</strong>, dưới ngưỡng {ANALYTICS_THRESHOLDS.minRetentionN} để đọc tỉ lệ giữ chân.
          Bảng cohort hiện số người; tỉ lệ % và so sánh giữa các cohort chỉ có khi đủ người.
        </p>
      )}

      <SummaryStrip label="Chỉ số giữ chân">
        <KpiCell value={activated} label="Người học đã kích hoạt" onClick={() => navigate('/learners')} />
        <KpiCell value={w1.size ? w1.active : '—'} of={w1.size ? `/ ${w1.size}` : undefined} label="Còn học ở tuần 1" hint={weekHint} sub={w1.size ? undefined : `${RATE_STATE_LABEL.NO_DATA}: chưa có cohort đủ 1 tuần`} />
        <KpiCell value={w4.size ? w4.active : '—'} of={w4.size ? `/ ${w4.size}` : undefined} label="Còn học ở tuần 4" hint={weekHint} sub={w4.size ? undefined : `${RATE_STATE_LABEL.NO_DATA}: chưa có cohort đủ 4 tuần`} />
        <KpiCell value={alive ? alive[0] : '—'} of={alive ? `/ ${activated}` : undefined} label="Đang giữ chuỗi"
          sub={!alive ? NOT_MEASURED_LABEL : alive[2] ? `${alive[2]} người từ 3 ngày` : undefined}
          hint="Người học có chuỗi học còn giữ hôm nay, đúng như app hiển thị: đã học hôm nay hoặc hôm qua, hoặc các ngày lỡ được Streak Freeze giữ" />
        <KpiCell value={freeze ? freeze.days : '—'} of={freeze?.days ? `${freeze.learners} người` : undefined} label="Ngày dùng Streak Freeze · 30 ngày"
          sub={freeze ? undefined : NOT_MEASURED_LABEL}
          hint="Số ngày lỡ học được Streak Freeze giữ chuỗi. Ngày chỉ được ghi khi người học quay lại app, nên chưa gồm những ngày đang chờ." />
      </SummaryStrip>

      {filled.length ? (
        <div className="grid items-start gap-4 xl:grid-cols-12">
          <Panel className="xl:col-span-8" title="Cohort theo tuần đăng ký" meta={small ? 'số người còn học ở tuần N sau đăng ký' : '% còn học ở tuần N sau đăng ký'}
            action={<span className="hidden text-xs text-text-muted sm:inline">Ô đậm hơn: còn học nhiều hơn</span>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-center text-xs">
                <thead className="border-b border-border text-text-muted">
                  <tr><th className="py-2 pr-3 text-left font-medium">Tuần đăng ký</th><th className="px-2 py-2 font-medium">Người</th>{Array.from({ length: 8 }, (_, w) => <th key={w} className="px-1 py-2 font-medium">Tuần {w}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filled.map((c) => (
                    <tr key={c.weekStart}>
                      <td className="whitespace-nowrap py-1.5 pr-3 text-left font-medium tabular-nums text-text">{week(c.weekStart)}</td>
                      <td className="px-2 py-1.5 tabular-nums text-text-muted">{c.size}</td>
                      {Array.from({ length: 8 }, (_, w) => {
                        const v = c.active[w];
                        if (v === undefined) return <td key={w} className="px-1 py-1.5 text-text-light">—</td>;
                        const running = w === c.active.length - 1;
                        return (
                          <td key={w} className="p-0.5">
                            <span title={`${v}/${c.size} người${small ? '' : ` · ${pct(v / c.size)}`}${running ? ' · tuần đang chạy, chưa tính vào "Còn học"' : ''}`}
                              className={cn('block rounded px-1 py-1 tabular-nums', cohortCell(v, c.size), running && 'italic')}>{small ? v : pct(v / c.size)}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-text-muted">
              Chữ nghiêng: tuần đang chạy, chưa kết thúc.
              {blank.length > 0 && <> Không có ai đăng ký trong {blank.length} tuần: {blank.map((c) => week(c.weekStart)).join(', ')}.</>}
            </p>
          </Panel>

          <Panel className="xl:col-span-4" title="Còn học sau N tuần" meta="mọi cohort cộng lại">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-border">
                {curve.map((c, w) => (
                  <tr key={w} title={c.size ? `${c.active}/${c.size} người của các cohort đã qua hết tuần ${w}` : `Chưa có cohort nào qua hết tuần ${w}`}>
                    <td className="w-14 whitespace-nowrap py-1.5 pr-3 text-text-muted">Tuần {w}</td>
                    <td className="py-1.5 pr-3">{c.size > 0 && <Bar value={c.active} max={c.size} tone="bg-primary" />}</td>
                    <td className="w-16 whitespace-nowrap py-1.5 text-right tabular-nums">
                      {c.size ? <><span className={c.active ? 'font-medium text-text' : 'text-text-light'}>{c.active}</span><span className="text-text-muted"> / {c.size}</span></> : <span className="text-text-light">—</span>}
                    </td>
                    {!small && <td className="w-12 py-1.5 text-right font-medium tabular-nums">{c.size ? pct(c.active / c.size) : ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-text-muted">Mỗi tuần chỉ cộng các cohort đã qua hết tuần đó, nên mẫu số nhỏ dần về cuối.</p>
          </Panel>
        </div>
      ) : (
        <Panel title="Cohort theo tuần đăng ký" meta="8 tuần gần nhất">
          <PanelEmpty>Không có người học nào đăng ký trong 8 tuần gần nhất.</PanelEmpty>
        </Panel>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-7" title="Chuỗi học đi được bao xa" meta={`số người từng giữ chuỗi ít nhất N ngày liền, trên ${activated} người`}>
          {/* Axis up to every activated learner: 1 of 40 sits near the floor instead of filling the frame. */}
          <LineChart height={170} showLegend={false} labels={longestReached.map((_, i) => `Ngày ${i + 1}`)} yMax={activated}
            series={[{ name: 'Người học đã đạt', color: '#FF8A00', data: longestReached, fill: true }]} empty="Chưa có người học nào giữ được chuỗi học."
            marks={drop.lost ? [{ index: drop.from - 1, note: `rơi ${drop.lost} người` }] : []} />
          {drop.lost > 0 && <p className="text-xs text-text-muted">Rơi nhiều nhất từ ngày {drop.from} sang ngày {drop.from + 1}: <span className="font-semibold text-text">{drop.lost} người</span> dừng chuỗi ở đó.</p>}
          <ul className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3 sm:grid-cols-4">
            {MILESTONES.map((d) => {
              const b = streakBadge(d);
              const v = longestReached[d - 1] ?? 0;
              return (
                <li key={d} className="flex min-w-0 items-center gap-2.5" title={b ? `Huy hiệu ${b.name}: ${b.description}` : undefined}>
                  {b?.imageUrl
                    ? <BadgeArtifact imageUrl={b.imageUrl} state={v ? 'earned' : 'locked'} size={36} />
                    : <span className="grid h-9 w-9 shrink-0 place-items-center"><StreakFlameIcon size={24} className={cn(!v && 'opacity-35')} /></span>}
                  <div className="min-w-0">
                    <div className={cn('text-base font-semibold tabular-nums', v ? 'text-text' : 'text-text-light')}>{v}<span className="text-xs font-normal text-text-muted"> / {activated}</span></div>
                    <div className="whitespace-nowrap text-xs text-text-muted">≥ {d} ngày{alive && <> · đang giữ <span className="tabular-nums text-text">{alive[d - 1] ?? 0}</span></>}</div>
                    {b && <div className="text-2xs leading-tight text-text-muted">{b.name}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel className="xl:col-span-5" title="Nhóm cần chú ý" meta={`đếm tại thời điểm này · ${reachable} người kéo lại được ngay`}>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Nhóm</th><th className={cn(th, 'text-right')}>Người</th><th className="py-2 font-medium">Gợi ý xử lý</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {segments.map((s) => {
                const m = SEGMENTS[s.id];
                return (
                  <tr key={s.id} className="align-top">
                    <td className="py-2 pr-3"><span className="block font-medium text-text">{m.title}</span><span className="text-text-muted">{m.rule}</span></td>
                    <td className={cn('py-2 pr-3 text-right text-base font-semibold tabular-nums', s.count && m.urgent ? 'text-warning-dark' : 'text-text')}>{s.count}</td>
                    <td className="py-2 text-text-muted">
                      {m.action}
                      {m.learners && s.count > 0 && <div className="mt-1"><TextLink to={`/learners?filter=${m.learners.filter}`} title={m.learners.note} className="whitespace-nowrap">Xem trong Người học</TextLink></div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
};

/* ── Kinh tế ───────────────────────────────────────────────────────────────── */

const TREND: Record<Trend, React.ReactNode> = {
  up: <span className="inline-flex items-center gap-0.5 text-primary-dark"><ArrowUp size={12} />Tăng</span>,
  down: <span className="inline-flex items-center gap-0.5 text-danger-dark"><ArrowDown size={12} />Giảm</span>,
  flat: <span className="inline-flex items-center gap-0.5 text-text-muted"><Minus size={12} />Ổn định</span>,
  new: <span className="text-text">Mới có lượt mua</span>,
  none: <span className="text-text-light">—</span>,
};

/** Where the spent / earned ratio sits against the reading band: a scale, not a sentence. */
const BandScale: React.FC<{ ratio: number }> = ({ ratio }) => {
  const at = Math.min(1, Math.max(0, ratio)) * 100;
  return (
    <div aria-hidden className="pt-1">
      <div className="relative h-2 rounded-full bg-surface-subtle">
        <div className="absolute inset-y-0 rounded-full bg-primary/25" style={{ left: `${COIN_BAND.low * 100}%`, width: `${(COIN_BAND.high - COIN_BAND.low) * 100}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded bg-text" style={{ left: `${at}%` }} />
      </div>
      <div className="relative mt-1 h-3 text-2xs tabular-nums text-text-light">
        <span className="absolute left-0">0%</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${COIN_BAND.low * 100}%` }}>{pct(COIN_BAND.low)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${COIN_BAND.high * 100}%` }}>{pct(COIN_BAND.high)}</span>
      </div>
    </div>
  );
};

export const EconomyTab: React.FC<{ a: AdminAnalytics; shop?: AdminShopItemDTO[]; shopPending: boolean; missions?: MissionTemplate[]; now: Date }> = ({ a, shop, shopPending, missions, now }) => {
  const d = a.economy.daily;
  const coinIn = sum(d.map((x) => x.coinIn));
  const coinOut = sum(d.map((x) => x.coinOut));
  const v = coinVerdict(coinIn, coinOut);
  const inBadges = a.economy.inBadges;
  const income = missionIncome(missions, a.economy.inByMission, inBadges);
  const incomeTotal = sum(income.map((m) => m.coin)) + (inBadges ?? 0);
  const maxIncome = Math.max(...income.map((m) => m.coin), inBadges ?? 0, 1);
  const perf = shop ? itemPerformance(shop, a.economy.sales, now) : null;
  const peakIndex = d.reduce((m, x, i) => (x.coinOut > d[m].coinOut ? i : m), 0);
  const peak = d[peakIndex];
  const activated = a.retention.activated;
  const types = perf ? (Object.keys(perf.byType) as ShopItemType[]).map((t) => ({ t, coin: perf.byType[t] })).sort((x, y) => y.coin - x.coin) : [];
  // A row per item with a purchase now or in the previous period (its trend says something); never-sold items are a shelf, not rows of zeros.
  const sellers = perf ? perf.rows.filter((r) => !r.unsold || r.trend !== 'none') : [];
  const shelf = perf ? perf.rows.filter((r) => r.unsold && r.trend === 'none') : [];
  return (
    <div className="space-y-4">
      <SummaryStrip label="Chỉ số kinh tế">
        <KpiCell value={signed(coinIn, '+')} label={`Coin phát · ${a.days} ngày`} spark={spark(d.map((x) => x.coinIn))} hint="Thưởng nhiệm vụ và huy hiệu" trend={vsPrev(a, coinIn, 'coinIn')} />
        <KpiCell value={signed(coinOut, '−')} label={`Coin tiêu · ${a.days} ngày`} spark={spark(d.map((x) => x.coinOut))} hint="Mua vật phẩm" trend={vsPrev(a, coinOut, 'coinOut')} />
        {/* Spent / earned needs Coin earned: with none it is not 0%. */}
        <KpiCell value={coinIn ? pct(v.ratio) : '—'} label="Tiêu / phát" sub={coinIn ? undefined : RATE_STATE_LABEL.NO_DATA} />
        <KpiCell value={n(a.economy.circulation)} label="Coin đang lưu hành" hint="Tổng số dư ví của người học đã kích hoạt" />
        <KpiCell value={n(Math.round(a.economy.circulation / Math.max(1, activated)))} label="Số dư TB/người" />
      </SummaryStrip>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-4" title="Cân bằng Coin" meta={`${a.days} ngày`}>
          {coinIn ? <>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold tabular-nums text-text">{pct(v.ratio)}</span>
              <Badge tone={v.state === 'balanced' ? 'success' : 'warning'}>{v.label}</Badge>
            </div>
            <p className="text-xs text-text-muted">Phần Coin người học đã tiêu trên số Coin nhận được.</p>
            <BandScale ratio={v.ratio} />
            <p className="text-xs text-text-light">Vùng {pct(COIN_BAND.low)}–{pct(COIN_BAND.high)} là mốc đọc, không phải quy tắc.</p>
          </> : <PanelEmpty><span className="font-medium text-text">{RATE_STATE_LABEL.NO_DATA}.</span> Không có Coin nào được phát trong {period(a.days, d)}, nên chưa tính được tỉ lệ tiêu / phát.</PanelEmpty>}
          <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-border pt-3 text-xs">
            <dt className="text-text-muted">Trần thưởng nhiệm vụ</dt><dd className="text-right tabular-nums text-text">{MAX_COIN_PER_DAY} Coin/người/ngày</dd>
            <dt className="text-text-muted">Điều chỉnh thủ công</dt><dd className="text-right text-text-light" title="ADMIN_ADJUSTMENT: được phép, kèm lý do và audit; chưa có API">Chưa hỗ trợ</dd>
          </dl>
        </Panel>

        <Panel className="xl:col-span-8" title="Coin phát và tiêu theo ngày" meta={`${a.days} ngày · phát = thưởng nhiệm vụ và huy hiệu, tiêu = mua vật phẩm`}>
          <LineChart kind="columns" height={210} labels={d.map((x) => ddmm(x.date))} empty={`Không có Coin phát hay tiêu trong ${period(a.days, d)}.`} series={[
            { name: 'Phát', color: '#E0AB26', data: d.map((x) => x.coinIn) },
            { name: 'Tiêu', color: '#8A6100', data: d.map((x) => x.coinOut) },
          ]} marks={peak?.coinOut ? [{ index: peakIndex, note: 'tiêu nhiều nhất' }] : []} />
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-text-muted">
            <span>Phát trung bình <strong className="font-semibold tabular-nums text-text">{n(Math.round(coinIn / Math.max(1, d.length)))}</strong> Coin/ngày</span>
            {peak?.coinOut > 0 && <span>Ngày tiêu nhiều nhất <strong className="font-semibold tabular-nums text-text">{ddmm(peak.date)}</strong> (−{n(peak.coinOut)})</span>}
          </p>
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Nguồn Coin vào" meta={`theo mẫu nhiệm vụ và huy hiệu, ${a.days} ngày, gồm Coin dự phòng của quà vật phẩm`}>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Nguồn</th><th className={th} /><th className={cn(th, 'text-right')}>Coin</th><th className="py-2 text-right font-medium">Tỉ trọng</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {income.map((m) => {
                const tpl = missions?.find((t) => t.code === m.code);
                return (
                <tr key={m.code} title={m.code} onClick={m.id ? go(`/missions/${m.id}`) : undefined} className={cn(m.id && 'cursor-pointer hover:bg-surface-subtle/60')}>
                  <td className="py-1.5 pr-3"><span className="flex items-center gap-2.5">{tpl && <MissionTile category={tpl.category} size="sm" />}<span className="text-body font-medium text-text">{m.name}</span></span></td>
                  <td className="w-28 py-1.5 pr-3"><Bar value={m.coin} max={maxIncome} tone="bg-reward" /></td>
                  <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{n(m.coin)}</td>
                  <td className="py-1.5 text-right tabular-nums text-text-muted">{pct(m.share)}</td>
                </tr>
                );
              })}
              {inBadges !== undefined && (
                <tr title="BADGE_REWARD: Coin thưởng khi đạt huy hiệu" onClick={adminBadgesEnabled ? go('/badges') : undefined} className={cn(adminBadgesEnabled && 'cursor-pointer hover:bg-surface-subtle/60')}>
                  <td className="py-1.5 pr-3 text-body font-medium text-text">Thưởng huy hiệu</td>
                  <td className="w-28 py-1.5 pr-3"><Bar value={inBadges} max={maxIncome} tone="bg-reward" /></td>
                  <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{n(inBadges)}</td>
                  <td className="py-1.5 text-right tabular-nums text-text-muted">{incomeTotal ? pct(inBadges / incomeTotal) : '—'}</td>
                </tr>
              )}
              <tr title="ADMIN_ADJUSTMENT: được phép, kèm lý do và audit; chưa có API">
                <td className="py-1.5 pr-3 text-text-muted">Điều chỉnh thủ công</td>
                <td className="py-1.5 pr-3 text-text-light">chưa hỗ trợ</td>
                <td className="py-1.5 pr-3 text-right tabular-nums text-text-light">{n(a.economy.adjustments)}</td>
                <td className="py-1.5 text-right text-text-light">—</td>
              </tr>
            </tbody>
          </table>
        </Panel>

        <Panel title="Coin tiêu theo loại vật phẩm" meta={`${a.days} ngày`}>
          {perf && !perf.totalCoin ? <PanelEmpty>Chưa có Coin nào được tiêu trong {period(a.days, d)}.</PanelEmpty> : perf ? (
            <ul className="space-y-3">
              {types.map(({ t, coin }) => (
                <li key={t} className="space-y-1 text-xs">
                  <div className="flex items-baseline gap-2"><span className="flex-1 font-medium text-text">{formatShopItemTypeLabel(t)}</span><span className="font-medium tabular-nums">{n(coin)}</span><span className="w-12 text-right tabular-nums text-text-muted">{pct(coin / Math.max(1, perf.totalCoin))}</span></div>
                  <Bar value={coin} max={Math.max(1, perf.totalCoin)} tone="bg-reward-dark" />
                </li>
              ))}
            </ul>
          ) : shopPending ? <PanelSkeleton rows={3} /> : <p className="text-xs text-text-muted">Không tải được catalog Cửa hàng.</p>}
        </Panel>
      </div>

      {perf ? (
        <Panel title="Hiệu quả vật phẩm" meta={`đang bán hoặc có lượt mua trong ${a.days} ngày · xu hướng so với ${a.days} ngày trước`} action={<TextLink to="/shop">Cửa hàng</TextLink>}>
          {sellers.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-border text-text-muted">
                <tr><th className={th}>Vật phẩm</th><th className={th}>Trạng thái bán</th><th className={cn(th, 'text-right')}>Giá</th><th className={cn(th, 'text-right')}>Lượt mua</th><th className={cn(th, 'text-right')}>Coin tiêu</th><th className={th}>Tỉ trọng tiêu</th><th className="py-2 font-medium">Xu hướng</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sellers.map((r) => (
                  <tr key={r.item.id} title={r.item.code} onClick={go(`/shop/${r.item.id}`)} className="cursor-pointer hover:bg-surface-subtle/60">
                    <td className="py-1.5 pr-3"><span className="flex items-center gap-2.5"><ItemThumb item={r.item} size={36} /><span><span className="block text-body font-medium text-text">{r.item.name}</span><span className="text-text-muted">{formatShopItemTypeLabel(r.item.type)}</span></span></span></td>
                    <td className="py-2 pr-3">{r.sale.state === 'ON_SALE' ? <span className="text-text-muted" title={r.sale.detail}>{r.sale.label}</span> : <Badge tone={r.sale.tone} title={r.sale.detail}>{r.sale.label}</Badge>}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.item.price != null ? n(r.item.price) : <span className="text-text-light">—</span>}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.unsold ? <Badge tone="warning">Chưa ai mua</Badge> : n(r.purchases)}</td>
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">{r.coin ? n(r.coin) : <span className="text-text-light">0</span>}</td>
                    <td className="w-32 py-2 pr-3"><div className="flex items-center gap-2"><Bar value={r.share} max={1} tone="bg-reward" /><span className="w-10 text-right tabular-nums text-text-muted">{pct(r.share)}</span></div></td>
                    <td className="py-2">{TREND[r.trend]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div> : <PanelEmpty>Chưa có lượt mua nào trong {period(a.days, d)} hay {a.days} ngày trước đó.</PanelEmpty>}
          {shelf.length > 0 && (
            <div>
              <p className="text-xs text-text-muted"><span className="font-medium text-warning-dark">Đang bán, chưa ai mua trong {a.days} ngày:</span> {shelf.length} vật phẩm</p>
              <ul className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {shelf.map((r) => (
                  <li key={r.item.id}>
                    <RowLink to={`/shop/${r.item.id}`} title={r.item.code} className="flex h-full items-center gap-2.5 rounded-md border border-border px-2 py-1.5 hover:border-border-strong hover:bg-surface-subtle/60">
                      <ItemThumb item={r.item} size={36} />
                      <span className="min-w-0">
                        <span className="block text-body font-medium text-text">{r.item.name}</span>
                        <span className="inline-flex items-center gap-1 text-xs tabular-nums text-text-muted">{r.item.price != null ? <><CoinIcon size={12} />{n(r.item.price)}</> : formatShopItemTypeLabel(r.item.type)}</span>
                      </span>
                    </RowLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      ) : shopPending && <PanelSkeleton rows={6} />}
    </div>
  );
};

/* ── Scan ──────────────────────────────────────────────────────────────────── */

const RELIABILITY = [
  { key: 'HIGH', source: 'Phát hiện vật thể', codes: 'od, od_tile', color: 'bg-primary' },
  { key: 'MEDIUM', source: 'Định vị theo mô tả vùng ảnh', codes: 'self, dense', color: 'bg-info' },
  { key: 'LOW', source: 'Chú thích cả ảnh, dễ "thấy" vật không có', codes: 'base', color: 'bg-warning' },
] as const;

export const ScanTab: React.FC<{ a: AdminAnalytics; now: Date }> = ({ a, now }) => {
  const s = a.scan;
  const { steps, worst } = funnelSteps(s.funnel);
  const failed = sum(s.daily.map((x) => x.failed));
  const errorState = scanErrorState(failed, s.funnel.submitted);
  const p95 = p95State(s.latency.p95Ms, s.funnel.done);
  const p95Value = p95 === 'OK' || p95 === 'VIOLATION' ? seconds(s.latency.p95Ms) : '—';
  const p95Hint = `${n(s.funnel.done)} lượt hoàn tất; p95 cần ≥ ${P95_MIN_SAMPLE} lượt`;
  const relCount = s.reliability.HIGH + s.reliability.MEDIUM + s.reliability.LOW;
  const relTotal = Math.max(1, relCount);
  // p50/p99 have no threshold: blank with no finished scan, "not measured" when scans finished but the server sent none.
  const latencySub = (ms: number | null) => (ms === null ? verdict('NO_DATA', '', s.funnel.done) : undefined);
  const maxErr = Math.max(...s.errors.map((e) => e.count), 1);
  const maxLabel = Math.max(...s.unmappedLabels.map((l) => l.scans), 1);
  const hotAt = Math.ceil((THRESHOLDS.unmappedScans7d * a.days) / 7);
  const w = steps[worst];
  // "Mất nhiều nhất" only names a step that lost something: with no loss (or no scan) every step ties at 0.
  const lossy = !!w && w.lost > 0;
  const lossText: Record<string, string> = {
    withLabels: 'lượt bị lỗi hoặc AI không thấy vật nào.',
    withWord: 'lượt có nhãn nhưng từ điển không có từ khớp, nên người học không lưu được.',
    saved: 'lượt có từ nhưng người học không lưu.',
  };
  return (
    <div className="space-y-4">
      <SummaryStrip label="Chỉ số scan" wrap>
        <KpiCell value={n(s.funnel.submitted)} label={`Lượt scan · ${a.days} ngày`} spark={spark(s.daily.map((x) => x.done + x.failed))} trend={vsPrev(a, s.funnel.submitted, 'scans')} />
        <KpiCell value={s.funnel.submitted ? pct(s.funnel.done / s.funnel.submitted) : '—'}
          of={s.funnel.submitted ? `${n(s.funnel.done)}/${n(s.funnel.submitted)}` : undefined}
          label="Xử lý thành công" sub={verdict(errorState, SUGGESTED.scanError)} spark={spark(s.daily.map((x) => x.failed))}
          hint={`${n(failed)} lượt lỗi · khoảng tin cậy 95%; cần ≥ ${THRESHOLDS.scanErrorMinTotal} lượt để kết luận`} />
        <KpiCell value={p95Value} label="Thời gian xử lý p95" sub={verdict(p95, SUGGESTED.scanP95, s.funnel.done)} hint={p95Hint} />
        <KpiCell value={s.unmappedLabels.length} label="Nhãn chưa có từ" onClick={() => navigate('/ai-scan')} />
        <KpiCell value={s.quotaHitLearners} of={`quota ${s.config.quotaPerDay}/ngày`} label="Người từng hết lượt" />
      </SummaryStrip>

      <Panel title="Phễu scan → từ học" meta={s.funnel.submitted ? `${a.days} ngày · hoàn tất phễu ${pct(steps[steps.length - 1].fromStart)}` : `${a.days} ngày`}>
        {s.funnel.submitted ? <>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border text-text-muted">
            <tr><th className={th}>Bước</th><th className={th}>Số lượt</th><th className={cn(th, 'text-right')}>Từ bước trước</th><th className="py-2 text-right font-medium">Mất</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {steps.map((st, i) => (
              <tr key={st.key} title={st.hint} className={cn(i === worst && lossy && 'bg-warning-light/50')}>
                <td className="py-2 pr-3">
                  <span className="mr-2 tabular-nums text-text-light">{i + 1}</span><span className="font-medium text-text">{st.label}</span>
                  {i === worst && lossy && <span className="ml-2 font-medium text-warning-dark">mất nhiều nhất</span>}
                </td>
                <td className="w-[40%] py-2 pr-3"><div className="flex items-center gap-2"><Bar value={st.count} max={Math.max(1, s.funnel.submitted)} tone={i === worst && lossy ? 'bg-warning' : 'bg-snapy'} /><span className="w-14 text-right font-medium tabular-nums">{n(st.count)}</span></div></td>
                <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{i ? pct(st.fromPrev) : '—'}</td>
                <td className={cn('py-2 text-right tabular-nums', i === worst && lossy ? 'font-semibold text-warning-dark' : 'text-text-muted')}>{i && st.lost ? `−${n(st.lost)}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lossy && lossText[w.key] && <p className="text-xs text-text-muted">Ở bước “{w.label}”: <span className="font-semibold text-text">{n(w.lost)}</span> {lossText[w.key]}</p>}
        </> : <PanelEmpty>Không có lượt scan nào trong {period(a.days, s.daily)}.</PanelEmpty>}
        {s.funnel.saved === null && <p className="text-xs text-text-muted">Bước “Lưu thành từ học”: {NOT_MEASURED_LABEL.toLowerCase()}, máy chủ chưa ghi từ nào được lưu từ lượt scan nào.</p>}
      </Panel>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Độ tin cậy nhãn" meta="theo nguồn sinh ra nhãn">
          {relCount ? <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-border">
              {RELIABILITY.map((r) => {
                const c = s.reliability[r.key];
                return (
                  <tr key={r.key} title={`Nguồn: ${r.codes}`}>
                    <td className="py-2 pr-3"><span className="flex items-center gap-2 font-medium text-text"><span className={cn('h-2 w-2 rounded-sm', r.color)} />{RELIABILITY_LABEL[r.key]}</span><span className="block text-text-muted">{r.source}</span></td>
                    <td className="w-32 py-2 pr-3"><Bar value={c} max={relTotal} tone={r.color} /></td>
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">{pct(c / relTotal)}</td>
                    <td className="py-2 text-right tabular-nums text-text-muted">{n(c)} nhãn</td>
                  </tr>
                );
              })}
            </tbody>
          </table> : <PanelEmpty>Không có nhãn nào được sinh ra trong {a.days} ngày.</PanelEmpty>}
          <p className="text-xs text-text-muted">
            Người học đang thấy nhãn từ mức <span className="font-semibold text-text">{RELIABILITY_LABEL[s.config.minReliability].toLowerCase()}</span>
            {s.config.minReliability === 'LOW' ? ', tức là thấy cả nhãn độ tin cậy thấp.' : '; nhãn thấp hơn bị ẩn.'} Không có % độ tin cậy: AI chỉ xếp mức theo nguồn.
          </p>
        </Panel>

        <Panel title="Thời gian xử lý và lỗi" meta={`${a.days} ngày · từ lúc worker nhận ảnh tới khi có kết quả`}>
          <MiniStrip cols="grid-cols-3">
            <Mini value={seconds(s.latency.p50Ms)} label="p50" sub={latencySub(s.latency.p50Ms)} />
            <Mini value={p95Value} label="p95" bad={p95 === 'VIOLATION'} sub={verdict(p95, SUGGESTED.scanP95, s.funnel.done)} hint={p95Hint} />
            <Mini value={seconds(s.latency.p99Ms)} label="p99" sub={latencySub(s.latency.p99Ms)} />
          </MiniStrip>
          {s.errors.length ? <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted"><tr><th className={th}>Lỗi · {n(failed)} lượt</th><th className={th} /><th className="py-2 text-right font-medium">Lượt</th></tr></thead>
            <tbody className="divide-y divide-border">
              {s.errors.map((e) => (
                <tr key={e.code} title={e.code}>
                  <td className="py-1.5 pr-3 text-text">{scanErrorLabel(e.code)}</td>
                  <td className="w-32 py-1.5 pr-3"><Bar value={e.count} max={maxErr} tone="bg-danger/60" /></td>
                  <td className="py-1.5 text-right font-medium tabular-nums">{e.count}</td>
                </tr>
              ))}
            </tbody>
          </table> : <PanelEmpty>Không có lượt lỗi trong {a.days} ngày.</PanelEmpty>}
          <p className="text-xs text-text-muted">Máy chủ: {s.config.workers} worker, hàng đợi {s.config.queueCapacity} chỗ, quota {s.config.quotaPerDay} lượt/người/ngày, mô hình {s.modelVersion ? <span className="font-mono">{s.modelVersion}</span> : NOT_MEASURED_LABEL.toLowerCase()}.</p>
        </Panel>
      </div>

      <Panel title="Nhãn chưa có từ" meta={`${a.days} ngày · đậm khi từ ${hotAt} lượt`} action={<TextLink to="/ai-scan">AI Scan</TextLink>}>
        <p className="text-xs text-text-muted">AI nhận ra vật nhưng từ điển không có từ khớp, nên người học không lưu được.</p>
        {s.unmappedLabels.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Nhãn AI</th><th className={th}>Lượt scan</th><th className={cn(th, 'text-right')}>Người học</th><th className="py-2 font-medium">Gặp lần cuối</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {s.unmappedLabels.map((l) => {
                const hot = l.scans >= hotAt;
                return (
                  <tr key={l.label}>
                    <td className={cn('py-2 pr-3 font-mono', hot ? 'font-semibold text-text' : 'text-text-muted')}>{l.label}</td>
                    <td className="w-56 py-2 pr-3"><div className="flex items-center gap-2"><Bar value={l.scans} max={maxLabel} tone={hot ? 'bg-snapy' : 'bg-border-strong'} /><span className="w-8 text-right font-medium tabular-nums">{l.scans}</span></div></td>
                    <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{l.learners}</td>
                    <td className="py-2 tabular-nums text-text-muted">{formatAgo(l.lastSeen, now)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div> : <PanelEmpty>Không có nhãn nào thiếu từ trong {a.days} ngày.</PanelEmpty>}
      </Panel>
    </div>
  );
};
