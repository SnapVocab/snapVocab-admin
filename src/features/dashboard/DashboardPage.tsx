import React, { useState } from 'react';
import { Download, RotateCw } from 'lucide-react';
import { Button, PageHeader, PanelSkeleton, SampleDataNotice, SourceError } from '../../components/ui';
import { cn, downloadCsv } from '../../lib/utils';
import { useOverview } from '../../domains/admin-overview/queries';
import { overviewUsesFixtures } from '../../domains/admin-overview/api';
import { excludedText, thresholdsOf } from '../../domains/admin-overview/mappers';
import { useAnalytics } from '../../domains/admin-analytics/queries';
import { analyticsUsesFixtures } from '../../domains/admin-analytics/api';
import { toCsv, topicAccuracy } from '../../domains/admin-analytics/mappers';
import type { AdminAnalytics, AnalyticsDays } from '../../domains/admin-analytics/types';
import { LearningTab } from '../analytics/tabs';
import { HeadlineStrip } from './blocks';

const PERIODS: AnalyticsDays[] = [7, 30, 90];

/** The table an operator would paste into a weekly report: quiz accuracy per topic. Same learners as the page (internal accounts out). */
function learningCsv(a: AdminAnalytics) {
  const t = thresholdsOf(a);
  return [['Nhóm', 'Chủ đề', 'Câu trả lời', 'Đúng', 'Tỉ lệ đúng', 'Mẫu nhỏ', 'Khó'], ...topicAccuracy(a.learning.topics, t).map((x) => [x.rootName, x.name, x.answers, x.correct, x.accuracy.toFixed(3), x.small ? 'có' : '', x.hard ? 'có' : ''])];
}

/**
 * Dashboard (PO 2026-12-10): the period, its four headline numbers, then the learning breakdown on the page itself.
 * The Giữ chân / LiveOps / Scan tabs, "Cần xử lý" and the internal-accounts banner were removed; old /dashboard/:tab and
 * /analytics/:tab links still land here.
 */
export function DashboardPage() {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const overview = useOverview();
  const analytics = useAnalytics(days);
  const o = overview.data;
  const a = analytics.data;
  const all = [overview, analytics];
  const updated = Math.max(...all.map((q) => q.dataUpdatedAt));
  const refresh = () => all.forEach((q) => void q.refetch());

  return (
    <div className="h-full min-w-0 space-y-4 overflow-y-auto bg-background p-4 text-text sm:p-6">
      <PageHeader
        title="Dashboard"
        description={`Chỉ tính người học, ${excludedText(o?.internalExcluded ?? a?.internalExcluded)}; ngày theo giờ Việt Nam; tỉ lệ chỉ kết luận khi đủ mẫu.`}
        actions={<>
          {updated > 0 && <span className="text-xs tabular-nums text-text-muted">Cập nhật {new Date(updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>}
          <Button icon={<RotateCw />} label="Làm mới" loading={all.some((q) => q.isFetching)} onClick={refresh} />
        </>}
      />
      {(overviewUsesFixtures || analyticsUsesFixtures) && (
        <SampleDataNotice>
          Số liệu đang chờ {[overviewUsesFixtures && 'GET /api/admin/overview', analyticsUsesFixtures && 'GET /api/admin/analytics'].filter(Boolean).map((x, i) => <React.Fragment key={i}>{i > 0 && ' và '}<code className="font-mono">{x}</code></React.Fragment>)}.
        </SampleDataNotice>
      )}

      <section aria-labelledby="period-title" className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="period-title" className="text-sm font-semibold text-text">Theo kỳ</h2>
          <div role="radiogroup" aria-labelledby="period-title" className="inline-flex rounded-md border border-border bg-surface p-0.5">
            {PERIODS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={days === p} onClick={() => setDays(p)}
                className={cn('h-7 rounded px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info', days === p ? 'bg-surface-subtle font-semibold text-text ring-1 ring-inset ring-border-strong' : 'text-text-muted hover:text-text')}>
                {p} ngày
              </button>
            ))}
          </div>
          <p className="min-w-0 flex-1 text-xs text-text-muted">
            {analytics.isPlaceholderData ? <span role="status">Đang tải kỳ {days} ngày…</span>
              : <>“Kỳ trước” là {days} ngày liền trước đó. Không đổi theo kỳ: khối “Hôm nay” và “Quay lại ở tuần 1” (theo tuần đăng ký).</>}
          </p>
          <Button size="sm" icon={<Download />} disabled={!a} title={`Độ chính xác quiz theo chủ đề, kỳ ${days} ngày`}
            onClick={() => a && downloadCsv(`snapvocab-learning-${days}d.csv`, toCsv(learningCsv(a)))}>Xuất CSV</Button>
        </div>
        {analytics.isError && <SourceError what="số liệu theo kỳ" stale={!!a} onRetry={() => void analytics.refetch()} />}
        {overview.isError && !o && <SourceError what="số liệu hôm nay" onRetry={() => void overview.refetch()} />}
        {a ? <div className={cn(analytics.isPlaceholderData && 'opacity-60 transition-opacity')}><HeadlineStrip a={a} o={o} /></div>
          : analytics.isPending && <PanelSkeleton rows={1} />}
      </section>

      {a ? (
        <div className={cn(analytics.isPlaceholderData && 'opacity-60 transition-opacity')}><LearningTab a={a} o={o} /></div>
      ) : analytics.isPending && (
        <div className="grid gap-4 xl:grid-cols-12"><PanelSkeleton className="xl:col-span-7" rows={5} /><PanelSkeleton className="xl:col-span-5" rows={5} /></div>
      )}
    </div>
  );
}
