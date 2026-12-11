import React, { useState } from 'react';
import { Badge, Bar, Mini, MiniStrip, Panel, PanelEmpty, PanelSkeleton, TextLink } from '../../components/ui';
import { LineChart } from '../../components/charts';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { NOT_MEASURED_LABEL, pct, RATE_STATE_LABEL, thresholdsOf } from '../../domains/admin-overview/mappers';
import type { AdminOverview, StatsThresholds } from '../../domains/admin-overview/types';
import type { AdminAnalytics } from '../../domains/admin-analytics/types';
import { cardBreakdown, recall, rootAccuracy, sum, topicAccuracy } from '../../domains/admin-analytics/mappers';
import { VsPrev } from '../dashboard/blocks';

const n = (x: number) => x.toLocaleString('vi-VN');
const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const th = 'py-2 pr-3 font-medium';
const NEW_CARD_WARN = 0.3;
/** "30 ngày (23/10–21/11)": an empty block still says which dates it looked at. */
const period = (days: number, daily: { date: string }[]) => (daily.length ? `${days} ngày (${ddmm(daily[0].date)}–${ddmm(daily[daily.length - 1].date)})` : `${days} ngày`);

const Small: React.FC<{ t: StatsThresholds; unit?: string }> = ({ t, unit = 'câu trả lời' }) => <Badge tone="neutral" title={`Dưới ${t.minRateSample} ${unit}: chỉ đọc số đếm`}>Mẫu nhỏ</Badge>;

/** "đúng 72% · 4 người" from minRateSample on, "đúng 3/5" below it: a rate the sample cannot back is not shown. */
const observed = (k: number, n0: number, t: StatsThresholds, word: string, learners?: number) =>
  (!n0 ? undefined : n0 < t.minRateSample ? `${word} ${n(k)}/${n(n0)}` : `${word} ${pct(k / n0)}${learners !== undefined ? ` · ${n(learners)} người` : ''}`);

/** Long lists show their first `limit` rows; the rest open in place (lowest/worst first, so the cut keeps what matters). */
const ROOT_LIMIT = 7;
const WORD_LIMIT = 10; // ~ the height of "Chủ đề khó" (7 two-line rows) beside it
const MoreToggle: React.FC<{ hidden: number; open: boolean; onClick: () => void; unit: string }> = ({ hidden, open, onClick, unit }) =>
  hidden > 0 ? <button type="button" onClick={onClick} className="text-xs font-medium text-text-muted hover:text-text hover:underline">{open ? 'Thu gọn' : `Xem thêm ${hidden} ${unit}`}</button> : null;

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

/**
 * Today so far, read from the overview and not from the period: the old Dashboard's morning numbers, beside the period's
 * activity instead of in a band of their own. Two rows need row hairlines too, so 1px gaps draw them.
 */
const TodayPanel: React.FC<{ a: AdminAnalytics; o?: AdminOverview }> = ({ a, o }) => {
  if (!o) return <PanelSkeleton className="xl:col-span-5" rows={3} />;
  const l = o.learners;
  const cards = cardBreakdown(a.learning.cards).total;
  return (
    <Panel className="xl:col-span-5" title="Hôm nay" meta="tính đến hiện tại, không theo kỳ" action={<TextLink to="/learners">Người học</TextLink>}>
      <MiniStrip cols="grid-cols-2 sm:grid-cols-3 divide-x-0 gap-px overflow-hidden bg-border [&>*]:bg-surface">
        <Mini value={<>{n(l.activeToday)}<span className="text-xs font-normal text-text-muted"> / {n(l.activated)}</span></>} label="Người học có học"
          sub={`hôm qua ${n(l.daily.at(-2)?.active ?? 0)}`} hint="Người học có ít nhất một hoạt động học hôm nay, trên số người đã kích hoạt" />
        <Mini value={n(l.today.reviews)} label="Lượt ôn thẻ" />
        <Mini value={n(l.today.newWords)} label="Từ mới lưu" />
        <Mini value={n(l.today.quizzes)} label="Bài quiz" />
        <Mini value={n(l.today.missionsCompleted)} label="Nhiệm vụ xong" sub={`đủ 5/5: ${n(l.today.fullSets)} người`} hint="Người hoàn thành đủ 5 nhiệm vụ hôm nay" />
        <Mini value={n(a.learning.cards.dueToday)} label="Thẻ đến hạn ôn" sub={cards ? `/ ${n(cards)} thẻ` : undefined} />
      </MiniStrip>
    </Panel>
  );
};

export const LearningTab: React.FC<{ a: AdminAnalytics; o?: AdminOverview }> = ({ a, o }) => {
  const t = thresholdsOf(a);
  const { cards, daily, quizSessions: qs, topics, hardWords } = a.learning;
  const abandoned = qs.cancelled + qs.expired;
  const started = abandoned + qs.completed + qs.inProgress;
  const cb = cardBreakdown(cards);
  const roots = rootAccuracy(topics, t);
  const rows = topicAccuracy(topics, t);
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
  const rec = recall(a.learning, t);
  const [allRoots, setAllRoots] = useState(false);
  const [allWords, setAllWords] = useState(false);
  return (
    <div className="space-y-4">
      {/* Row 1 = who learns (people per day, today); row 2 = how much and how well (activity, recall). */}
      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-7" title="Người học mỗi ngày" meta={`${period(a.days, daily)} · có học trong ngày`}>
          {learners === undefined ? <PanelEmpty><span className="font-medium text-text">{NOT_MEASURED_LABEL}.</span> Máy chủ chưa trả số người học theo ngày.</PanelEmpty> : <>
            <LineChart kind="columns" height={170} showLegend={false} labels={daily.map((d) => ddmm(d.date))} empty={`Không có người học nào học trong ${period(a.days, daily)}.`}
              series={[{ name: 'Người học', color: '#58CC02', data: dayLearners }]} detail={(i) => `${dayLearners[i]}/${activated} người học đã kích hoạt`} />
            {learners > 0 && (
              <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-text-muted">
                <span>Trung bình <strong className="font-semibold tabular-nums text-text">{n(Math.round(learnerDays / daily.length))}</strong> người/ngày</span>
                <span title="Tổng số ngày-người có học chia cho số người có học trong kỳ">Mỗi người trung bình <strong className="font-semibold tabular-nums text-text">{(learnerDays / learners).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</strong>/{daily.length} ngày</span>
              </p>
            )}
          </>}
        </Panel>

        <TodayPanel a={a} o={o} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-7" title="Hoạt động học theo ngày" meta={`${period(a.days, daily)} · cột chồng: ôn thẻ, câu trả lời quiz, từ mới lưu`}>
          {/* The window's totals sit on the chart they add up; each against the previous window of the same length.
              2 × 2 while the panel is 7 of 12 columns, so a cell's two lines of context do not wrap to five. */}
          <MiniStrip cols="grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4 divide-x-0 gap-px overflow-hidden bg-border [&>*]:bg-surface">
            <Mini value={n(reviews)} label="Lượt ôn thẻ" sub={<VsPrev a={a} cur={reviews} k="reviews" judged />} />
            <Mini value={n(answers)} label="Câu trả lời quiz" sub={<>{observed(correct, answers, t, 'đúng', a.learning.quizLearners)}{answers > 0 && a.previous && <br />}{<VsPrev a={a} cur={answers} k="quizAnswers" judged />}</>}
              hint={`Câu đúng trên câu đã trả lời đúng hoặc sai, trong bài đã nộp. Tỉ lệ hiện từ ${t.minRateSample} câu.`} />
            <Mini value={n(newWords)} label="Từ mới lưu" sub={<VsPrev a={a} cur={newWords} k="newWords" judged />} />
            <Mini value={n(abandoned)} label="Quiz bỏ dở" sub={started ? <>/ {n(started)} bài{abandoned > 0 && <><br />tự hủy {n(qs.cancelled)}, quá 24 giờ {n(qs.expired)}</>}</> : undefined}
              hint={`Bài quiz bắt đầu trong kỳ: ${n(qs.completed)} nộp, ${n(qs.cancelled)} tự hủy, ${n(qs.expired)} để quá 24 giờ không nộp, ${n(qs.inProgress)} đang làm. Câu trả lời và độ chính xác chỉ tính bài đã nộp.`} />
          </MiniStrip>
          <LineChart kind="columns" stacked height={210} labels={daily.map((d) => ddmm(d.date))} empty={`Không có lượt học nào trong ${period(a.days, daily)}.`}
            series={ACTIVITY.map((s) => ({ name: s.name, color: s.color, data: daily.map((d) => d[s.key]) }))}
            detail={(i) => {
              const d = daily[i];
              return [observed(d.recalled, d.rated, t, 'Nhớ khi ôn'), observed(d.quizCorrect, d.quizAnswers, t, 'Quiz đúng')].filter(Boolean).join(' · ') || undefined;
            }} />
          {totals[peak] > 0 && (
            <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-text-muted">
              <span>Có người học <strong className="font-semibold tabular-nums text-text">{totals.filter(Boolean).length}</strong>/{daily.length} ngày</span>
              <span>Trung bình <strong className="font-semibold tabular-nums text-text">{n(Math.round(reviews / daily.length))}</strong> lượt ôn/ngày</span>
              <span>Ngày học nhiều nhất <strong className="font-semibold tabular-nums text-text">{ddmm(daily[peak].date)}</strong> ({n(totals[peak])} lượt)</span>
            </p>
          )}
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
              {/* PO 2026-11-29: under minRateSample counts only; the % needs its numerator, denominator and contributors beside it. */}
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {rec.small
                  ? <span className="text-3xl font-semibold tabular-nums text-text">{n(rec.recalled)}<span className="text-base font-normal text-text-muted"> / {n(rec.rated)} lượt nhớ</span></span>
                  : <><span className="text-3xl font-semibold tabular-nums text-text">{pct(rec.rate)}</span>
                    <span className="text-body tabular-nums text-text-muted">{n(rec.recalled)}/{n(rec.rated)} lượt{rec.learners !== undefined && ` · ${n(rec.learners)} người`}</span></>}
                {rec.small && <Small t={t} unit="lượt ôn có mức chấm" />}
              </div>
              <p className="text-xs text-text-muted">Lượt ôn người học còn nhớ thẻ: bấm "Khó", "Tốt" hoặc "Dễ" ở lần ôn thứ hai trở đi.</p>
              {!rec.small && (
                <div className="flex h-3 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={rec.rows.map((r) => `${r.label} ${pct(r.share)}`).join(', ')}>
                  {rec.rows.map((r) => <span key={r.key} style={{ width: `${r.share * 100}%`, backgroundColor: r.color }} />)}
                </div>
              )}
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-text-muted">
                  <tr><th className={th}>Mức chấm</th><th className={cn(th, 'hidden sm:table-cell')}>Nghĩa là</th><th className={cn(th, 'text-right')}>Lượt</th>{!rec.small && <th className="py-2 text-right font-medium">Tỉ lệ</th>}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rec.rows.map((r) => (
                    <tr key={r.key} title={`Mức chấm FSRS: ${r.key.toUpperCase()}`}>
                      <td className="py-1.5 pr-3"><span className="inline-flex items-center gap-2 font-medium text-text"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: r.color }} />{r.label}</span></td>
                      <td className="hidden py-1.5 pr-3 text-text-muted sm:table-cell">{r.rule}</td>
                      <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{n(r.count)}</td>
                      {!rec.small && <td className="py-1.5 text-right tabular-nums text-text-muted">{pct(r.share)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* PD-ANL-03: a statement about the group needs both floors; it is read per learner, not per review. */}
              <p className="border-t border-border pt-2 text-xs text-text-muted">
                {rec.group && rec.byLearner
                  ? <>Theo người học: trung bình mỗi người nhớ <strong className="font-semibold tabular-nums text-text">{pct(rec.byLearner.mean!)}</strong> số lượt ôn, khoảng tin cậy 95% {pct(rec.byLearner.low!)}–{pct(rec.byLearner.high!)} ({n(rec.byLearner.learners)} người).</>
                  : <>Chưa đủ để nhận định khả năng nhớ của nhóm: cần từ {n(t.recallGroupMinReviews)} lượt và {n(t.recallGroupMinLearners)} người học, hiện {n(rec.rated)} lượt{rec.learners !== undefined ? `, ${n(rec.learners)} người` : ''}.</>}
              </p>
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
            Chưa có dữ liệu ôn thẻ hoặc quiz ở chủ đề hệ thống.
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
                {(allRoots ? roots : roots.slice(0, ROOT_LIMIT)).map((r) => {
                  const low = r.low;
                  return (
                    <tr key={r.rootId} onClick={go(r.path)} className="cursor-pointer hover:bg-surface-subtle/60">
                      <td className="py-2 pr-3"><RowLink to={r.path} className="font-medium text-text hover:underline">{r.rootName}</RowLink></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{r.topics}{r.hard > 0 && <span className="ml-1.5 font-medium text-danger-dark">{r.hard} khó</span>}</td>
                      <td className="w-32 py-2 pr-3"><div className="flex items-center gap-2"><Bar value={r.answers} max={maxAnswers} tone="bg-border-strong" /><span className="w-10 text-right tabular-nums">{n(r.answers)}</span></div></td>
                      <td className="w-32 py-2"><div className="flex items-center justify-end gap-2">{r.small ? <Small t={t} /> : <Bar value={r.accuracy} max={1} tone={low ? 'bg-danger/60' : 'bg-primary'} />}<span className={cn('w-12 text-right font-medium tabular-nums', low && 'text-danger-dark')}>{r.small ? `${n(r.correct)}/${n(r.answers)}` : pct(r.accuracy)}</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <MoreToggle hidden={roots.length - ROOT_LIMIT} open={allRoots} onClick={() => setAllRoots((v) => !v)} unit="nhóm" />
          <p className="text-xs text-text-muted">Chữ đỏ: từ {t.minRateSample} câu trở lên và tỉ lệ đúng dưới {pct(t.hardTopicRate)} (cận trên độ tin cậy 95%).</p>
          </> : <PanelEmpty>Chưa có câu trả lời quiz nào ở chủ đề hệ thống trong {period(a.days, daily)}.</PanelEmpty>}
          {outsideNote}
        </Panel>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-5" title="Chủ đề khó" meta={!rows.length ? `${a.days} ngày` : hard.length ? `${hard.length} chủ đề con chắc chắn đúng dưới ${pct(t.hardTopicRate)}` : `không có chủ đề con nào chắc chắn dưới ${pct(t.hardTopicRate)}`}>
          {rows.length ? <>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-text-muted">
              <tr><th className={th}>Chủ đề con</th><th className={cn(th, 'text-right')}>Câu</th><th className={cn(th, 'hidden text-right sm:table-cell')}>Người học</th><th className="py-2 text-right font-medium">Đúng</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.slice(0, 7).map((x) => (
                <tr key={x.topicId} onClick={go(x.path)} className="cursor-pointer hover:bg-surface-subtle/60">
                  <td className="min-w-[180px] py-2 pr-3">
                    <RowLink to={x.path} className={cn('block font-medium hover:underline', x.hard ? 'text-danger-dark' : 'text-text')}>{x.name}</RowLink>
                    <span className="block text-text-muted">{x.rootName}</span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{n(x.answers)}</td>
                  <td className="hidden py-2 pr-3 text-right tabular-nums text-text-muted sm:table-cell">{x.learners}</td>
                  <td className="w-36 py-2"><div className="flex items-center justify-end gap-2">{x.small ? <Small t={t} /> : <span className="w-16"><Bar value={x.accuracy} max={1} tone={x.hard ? 'bg-danger/60' : 'bg-primary'} /></span>}<span className="w-12 text-right font-medium tabular-nums">{x.small ? `${n(x.correct)}/${n(x.answers)}` : pct(x.accuracy)}</span></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-text-muted">Đúng trên số câu trả lời đúng hoặc sai. "Khó" khi từ {t.minRateSample} câu và cận trên khoảng tin cậy 95% vẫn dưới {pct(t.hardTopicRate)}; dưới {t.minRateSample} câu là mẫu nhỏ, xếp cuối.</p>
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
                {(allWords ? hardWords : hardWords.slice(0, WORD_LIMIT)).map((w) => {
                  const rate = w.wrong / Math.max(1, w.answers);
                  const topic = `/topics/${w.collectionId}/${w.rootId}/${w.topicId}`;
                  const word = `/dictionary/${encodeURIComponent(w.word)}`;
                  return (
                    <tr key={`${w.topicId}:${w.word}`}>
                      <td className="py-2 pr-3"><RowLink to={word} title="Mở trong Từ điển" className="font-semibold text-text underline decoration-border-strong underline-offset-2 hover:decoration-text">{w.word}</RowLink></td>
                      <td className="max-w-[180px] py-2 pr-3"><RowLink to={topic} className="block text-text-muted hover:text-text hover:underline">{w.topicName}</RowLink></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-text-muted">{n(w.answers)}</td>
                      <td className="w-36 py-2 pr-3"><div className="flex items-center gap-2">{w.answers < t.minRateSample ? <Small t={t} /> : <span className="w-16"><Bar value={rate} max={1} tone="bg-danger/60" /></span>}<span className="w-12 text-right font-medium tabular-nums text-danger-dark">{w.answers < t.minRateSample ? `${n(w.wrong)}/${n(w.answers)}` : pct(rate)}</span></div></td>
                      <td className="py-2 pr-3 text-right tabular-nums">{w.lapses}</td>
                      <td className="py-2 text-right tabular-nums text-text-muted">{w.learners}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <MoreToggle hidden={hardWords.length - WORD_LIMIT} open={allWords} onClick={() => setAllWords((v) => !v)} unit="từ" />
          <p className="text-xs text-text-muted">Từ có ít câu trả lời xếp sau từ cùng tỉ lệ sai nhưng nhiều câu hơn.</p>
          </> : <PanelEmpty>Chưa có từ nào bị trả lời sai trong {a.days} ngày.</PanelEmpty>}
        </Panel>
      </div>
      </>}
    </div>
  );
};
