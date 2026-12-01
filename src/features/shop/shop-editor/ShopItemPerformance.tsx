import React, { useState } from 'react';
import { analyticsUsesFixtures } from '../../../domains/admin-analytics/api';
import { itemPerformance, type Trend } from '../../../domains/admin-analytics/mappers';
import { useAnalytics } from '../../../domains/admin-analytics/queries';
import type { AdminAnalytics, AnalyticsDays } from '../../../domains/admin-analytics/types';
import { DEFAULT_THRESHOLDS, thresholdsOf } from '../../../domains/admin-overview/mappers';
import type { StatsThresholds } from '../../../domains/admin-overview/types';
import type { AdminShopItemDTO } from '../../../domains/shop/types';
import { Mini, MiniStrip, PanelEmpty, PanelSkeleton, SectionLabel, TextLink } from '../../../components/ui';
import { cn } from '../../../lib/utils';

const PERIODS: AnalyticsDays[] = [7, 30, 90];
const n = (x: number) => x.toLocaleString('vi-VN');
const pct = (x: number) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
// 'few': the previous window is under the trend floor, so "kỳ trước N" alone says it.
const TREND: Record<Trend, string> = { up: 'tăng', down: 'giảm', flat: 'ổn định', new: 'mới phát sinh', few: '', none: '' };

/** One item's sales in the window, read from the Phân tích economy block (same numbers, same trend rule). */
export const PerformanceBody: React.FC<{ item: AdminShopItemDTO; sales: AdminAnalytics['economy']['sales']; days: AnalyticsDays; now: Date; t?: StatsThresholds }> = ({ item, sales, days, now, t = DEFAULT_THRESHOLDS }) => {
  const s = sales.find((x) => x.code === item.code);
  // itemPerformance drops an item that is off sale and sold nothing; that is the "no row" case below.
  const row = itemPerformance([item], sales, now, t).rows[0];
  if (!row && !item.purchasable && item.price == null) {
    return <PanelEmpty>Vật phẩm thưởng, không bán trong Cửa hàng: không có lượt mua.</PanelEmpty>;
  }
  if (!row) return <PanelEmpty>Không bán và không có lượt mua trong {days} ngày.</PanelEmpty>;
  const prev = s?.prevPurchases ?? 0;
  return (
    <div className="space-y-2">
      <MiniStrip cols="grid-cols-3">
        <Mini value={n(row.purchases)} label="Lượt mua" sub={prev || row.purchases ? `kỳ trước ${n(prev)}${TREND[row.trend] ? ` · ${TREND[row.trend]}` : ''}` : undefined} />
        <Mini value={n(row.coin)} label="Coin tiêu" />
        <Mini value={row.coin ? pct(row.share) : '—'} label="Tỉ trọng" hint="Phần Coin của vật phẩm này trong mọi Coin người học tiêu ở Cửa hàng trong kỳ" />
      </MiniStrip>
      {row.unsold && <p className="text-xs font-medium text-warning-dark">Đang bán, chưa ai mua trong {days} ngày.</p>}
    </div>
  );
};

/** Hiệu quả panel of the item editor: only for an item that has been on sale, since a draft has nothing to measure. */
export const ShopItemPerformance: React.FC<{ item: AdminShopItemDTO }> = ({ item }) => {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const q = useAnalytics(days);
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Hiệu quả</SectionLabel>
        <div role="radiogroup" aria-label="Kỳ" className="flex rounded-md border border-border p-0.5">
          {PERIODS.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={days === p} onClick={() => setDays(p)}
              className={cn('h-6 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info', days === p ? 'bg-text text-white' : 'text-text-muted hover:text-text')}>
              {p} ngày
            </button>
          ))}
        </div>
      </div>
      {analyticsUsesFixtures && <p className="text-xs text-warning-dark">Số liệu mẫu, chưa nối API Phân tích.</p>}
      {q.data ? (
        <div className={cn(q.isPlaceholderData && 'opacity-60 transition-opacity')}>
          <PerformanceBody item={item} sales={q.data.economy.sales} days={days} now={new Date()} t={thresholdsOf(q.data)} />
        </div>
      ) : q.isPending ? <PanelSkeleton rows={2} /> : <p className="text-xs text-text-muted">Không tải được số liệu Phân tích.</p>}
      <TextLink to="/analytics/economy">So với vật phẩm khác</TextLink>
    </div>
  );
};
