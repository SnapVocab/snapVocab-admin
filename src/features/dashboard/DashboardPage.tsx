import React from 'react';
import { RotateCw } from 'lucide-react';
import { Button, PageHeader, PanelSkeleton, SampleDataNotice } from '../../components/ui';
import { useMissionTemplates } from '../../domains/admin-missions/queries';
import { useShopCatalog } from '../../domains/shop/queries';
import { useOverview } from '../../domains/admin-overview/queries';
import { overviewUsesFixtures } from '../../domains/admin-overview/api';
import { excludedText, recentChanges, runChecks, scanErrorState, SUGGESTED, verdict } from '../../domains/admin-overview/mappers';
import { ActionCenter, EconomyBand, InternalNotice, LearningBand, RecentChangesPanel, ScanBand, VitalsStrip } from './blocks';

/**
 * Dashboard · direction C "Bảng điều phối vận hành" (design.md §4.1, dashboard_ui.md).
 * Order (PO 2026-11-29) = what an operator does each morning: fix what is broken → today's numbers → is scan healthy →
 * are learners learning → is the economy balanced → what changed.
 */
export function DashboardPage() {
  const missions = useMissionTemplates();
  const shop = useShopCatalog();
  const overview = useOverview();
  const now = new Date();
  const o = overview.data;
  const items = shop.data?.data;

  const checks = runChecks({ missions: missions.data, shop: items, overview: o, overviewSample: overviewUsesFixtures, now });
  const sources = [
    { what: 'catalog nhiệm vụ', q: missions },
    { what: 'catalog Cửa hàng', q: shop },
    { what: 'số liệu vận hành', q: overview },
  ];
  const pending = sources.filter((s) => s.q.isPending).map((s) => s.what);
  const failed = sources.filter((s) => s.q.isError && !s.q.data).map((s) => ({ what: s.what, retry: () => void s.q.refetch() }));
  const fetching = sources.some((s) => s.q.isFetching);
  const updated = Math.max(missions.dataUpdatedAt, shop.dataUpdatedAt, overview.dataUpdatedAt);
  const refresh = () => { void missions.refetch(); void shop.refetch(); void overview.refetch(); };

  const scanVerdict = o && o.scan.today.total ? verdict(scanErrorState(o.scan.today.failed, o.scan.today.total), SUGGESTED.scanError) : undefined;

  return (
    <div className="h-full min-w-0 space-y-4 overflow-y-auto bg-background p-4 text-text sm:p-6">
      <PageHeader
        title="Dashboard"
        description={`Hôm nay và 14 ngày gần nhất. Chỉ tính người học, ${excludedText(o?.internalExcluded)}; ngày theo giờ Việt Nam.`}
        actions={<>
          {updated > 0 && <span className="text-xs tabular-nums text-text-muted">Cập nhật {new Date(updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>}
          <Button icon={<RotateCw />} label="Làm mới" loading={fetching} onClick={refresh} />
        </>}
      />
      {overviewUsesFixtures && (
        <SampleDataNotice>
          Số liệu scan, nhịp học, Coin, tỉ lệ hoàn thành nhiệm vụ và lượt mua đang chờ <code className="font-mono">GET /api/admin/overview</code>.
          Quy tắc và trạng thái của Cửa hàng, Nhiệm vụ, collection và “Thay đổi gần đây” là dữ liệu thật.
        </SampleDataNotice>
      )}

      {o && <InternalNotice excluded={o.internalExcluded} />}

      {/* 1 · What is broken, with every rule that was checked; one line when nothing is. */}
      <ActionCenter checks={checks} pending={pending} failed={failed} />

      {/* 2 · Today in numbers, each with its comparison and 14-day shape. */}
      {o && <VitalsStrip o={o} scanVerdict={scanVerdict} />}

      {/* 3 · Is scan healthy (sample data until the overview API ships). */}
      {o ? <ScanBand o={o} /> : overview.isPending && <PanelSkeleton rows={5} />}

      {/* 4 · Are learners learning; which missions get skipped. */}
      {(o || missions.data || missions.isPending) && <LearningBand o={o} missions={missions.data} missionsPending={missions.isPending} />}

      {/* 5 · Is the economy balanced; what sells. */}
      {(o || items || shop.isPending) && <EconomyBand o={o} shop={items} shopPending={shop.isPending} now={now} />}

      {/* 6 · Real lifecycle timestamps; the audit trail itself belongs to Nhật ký hoạt động. */}
      {(items || missions.data) && <RecentChangesPanel events={recentChanges(items, missions.data)} now={now} shop={items} missions={missions.data} />}
    </div>
  );
}
