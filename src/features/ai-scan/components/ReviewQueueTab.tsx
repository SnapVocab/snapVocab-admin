import React, { useState } from 'react';
import {
  AIScanQueueItem,
  ReviewQueueFilter,
} from '../../../domains/ai-scan/types';
import { filterQueueItems, getConfidenceBadge } from '../../../domains/ai-scan/selectors';
import { InspectionCorrectionPanel } from './InspectionCorrectionPanel';
import { CEFRLevel } from '../../../domains/flashcard/types';
import {
  Search,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import { Badge } from '../../../components/ui';

interface ReviewQueueTabProps {
  queueItems: AIScanQueueItem[];
  onApproveItem: (itemId: string) => void;
  onRejectItem: (itemId: string) => void;
  onApplyCorrection: (
    itemId: string,
    correctedWord: string,
    cefr: CEFRLevel,
    meaningVi: string,
    reason: string
  ) => void;
  onNavigateToContentStudio?: (wordName: string) => void;
}

export const ReviewQueueTab: React.FC<ReviewQueueTabProps> = ({
  queueItems,
  onApproveItem,
  onRejectItem,
  onApplyCorrection,
  onNavigateToContentStudio,
}) => {
  // Filters
  const [filter, setFilter] = useState<ReviewQueueFilter>({
    priority: 'all',
    status: 'all',
    search: '',
  });

  // Selected item for Inspection Panel
  const [selectedItemId, setSelectedItemId] = useState<string>(
    queueItems[0]?.id || ''
  );

  const filteredItems = filterQueueItems(queueItems, filter);
  const selectedItem =
    queueItems.find((q) => q.id === selectedItemId) || filteredItems[0] || queueItems[0];

  const p1Count = queueItems.filter((q) => q.priority === 'P1' && q.status === 'pending').length;
  const p2Count = queueItems.filter((q) => q.priority === 'P2' && q.status === 'pending').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-[calc(100vh-250px)] min-h-[580px]">
      {/* Left Column: Queue List (4 cols) */}
      <div className="lg:col-span-4 bg-surface border border-border rounded-lg flex flex-col overflow-hidden">
        {/* Search & Priority Pills */}
        <div className="p-3 border-b border-border bg-surface-subtle/50 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5">
              <span>Hàng đợi duyệt</span>
              <Badge tone="warning" className="font-mono">{filteredItems.length}</Badge>
            </h3>

            <div className="flex items-center gap-1">
              <label htmlFor="review-queue-status" className="text-2xs text-text-muted">Trạng thái:</label>
              <select
                id="review-queue-status"
                aria-label="Lọc trạng thái hàng đợi"
                value={filter.status}
                onChange={(e) =>
                  setFilter({ ...filter, status: e.target.value as any })
                }
                className="text-2xs font-medium bg-surface border border-border rounded px-1.5 py-0.5 focus:outline-none focus:ring-2 focus:ring-info"
              >
                <option value="all">Tất cả ({queueItems.length})</option>
                <option value="pending">Chờ xử lý</option>
                <option value="corrected">Đã sửa</option>
                <option value="rejected">Đã loại</option>
              </select>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <input
              type="text"
              aria-label="Tìm theo nhãn, ID hoặc ghi chú"
              value={filter.search}
              onChange={(e) => setFilter({ ...filter, search: e.target.value })}
              placeholder="Tìm theo nhãn, ID, hoặc ghi chú..."
              className="w-full pl-7 pr-3 py-1 rounded-md bg-surface border border-border text-xs focus:outline-none focus:ring-2 focus:ring-info"
            />
            <Search
              size={12}
              aria-hidden="true"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
            />
          </div>

          {/* Priority Filter Buttons */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => setFilter({ ...filter, priority: 'all' })}
              className={`flex-1 py-1 rounded-md text-2xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                filter.priority === 'all'
                  ? 'bg-text text-white border-text'
                  : 'bg-surface hover:bg-surface-subtle border-border text-text-muted'
              }`}
            >
              Tất cả ({queueItems.length})
            </button>

            <button
              type="button"
              onClick={() => setFilter({ ...filter, priority: 'P1' })}
              className={`flex-1 py-1 rounded-md text-2xs font-semibold border flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                filter.priority === 'P1'
                  ? 'bg-danger-solid text-white border-danger-solid font-bold'
                  : 'bg-surface hover:bg-danger-light/50 border-danger/30 text-danger-dark'
              }`}
            >
              <AlertTriangle size={11} aria-hidden="true" />
              <span>P1 Báo lỗi ({p1Count})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilter({ ...filter, priority: 'P2' })}
              className={`flex-1 py-1 rounded-md text-2xs font-semibold border flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                filter.priority === 'P2'
                  ? 'bg-text text-white border-text font-bold'
                  : 'bg-surface hover:bg-warning-light/50 border-warning/40 text-warning-dark'
              }`}
            >
              <AlertCircle size={11} aria-hidden="true" />
              <span>P2 Low-Conf ({p2Count})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Items List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/60">
          {filteredItems.length > 0 ? (
            filteredItems.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const conf = getConfidenceBadge(item.confidence);
              const isP1 = item.priority === 'P1';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItemId(item.id)}
                  className={`w-full text-left p-3 flex items-start gap-2.5 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${
                    isSelected
                      ? 'bg-surface-subtle ring-1 ring-inset ring-border-strong'
                      : 'hover:bg-surface-subtle/60'
                  }`}
                >
                  {/* Thumbnail with BBox hint */}
                  <div className="w-12 h-12 rounded-md overflow-hidden bg-surface-subtle border border-border shrink-0 relative">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.predictedLabel}
                      className="w-full h-full object-cover"
                    />
                    {isP1 && (
                      <div className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-danger-solid" aria-hidden="true" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-bold text-xs text-text truncate">
                        {item.predictedLabel}
                      </span>
                      <span
                        className={`text-2xs font-mono font-bold px-1.5 py-0.5 rounded border shrink-0 ${conf.badgeClass}`}
                      >
                        {Math.round(item.confidence * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-2xs text-text-muted mb-1">
                      <span
                        className={`font-mono font-bold px-1 py-0.5 rounded ${
                          isP1
                            ? 'bg-danger-solid text-white'
                            : 'bg-warning-light text-warning-dark border border-warning/40'
                        }`}
                      >
                        {item.priority}
                      </span>
                      <span>·</span>
                      <span className="font-mono">
                        {item.requestId || item.id}
                      </span>
                    </div>

                    {/* Learner Note snippet */}
                    {item.learnerNote && (
                      <p className="text-2xs text-text-muted line-clamp-1 italic">
                        {item.learnerNote}
                      </p>
                    )}

                    {/* If corrected */}
                    {item.correctedWord && (
                      <div className="mt-1 flex items-center gap-1 text-2xs text-primary-dark font-semibold font-mono">
                        <CheckCircle2 size={10} aria-hidden="true" />
                        <span>Đã sửa thành: {item.correctedWord}</span>
                      </div>
                    )}
                  </div>

                  <ChevronRight
                    size={13}
                    aria-hidden="true"
                    className={`self-center transition-transform ${
                      isSelected ? 'text-text translate-x-0.5' : 'text-text-light'
                    }`}
                  />
                </button>
              );
            })
          ) : (
            <div className="p-8 text-center text-text-muted flex flex-col items-center justify-center">
              <Inbox size={28} className="text-text-muted mb-2" aria-hidden="true" />
              <div className="text-xs font-semibold text-text">Không tìm thấy ảnh phù hợp</div>
              <div className="text-2xs mt-0.5">Thử đổi bộ lọc hoặc từ khóa tìm kiếm</div>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Visual Inspection & Correction Panel (8 cols) */}
      <div className="lg:col-span-8 h-full">
        {selectedItem ? (
          <InspectionCorrectionPanel
            item={selectedItem}
            onApprove={onApproveItem}
            onReject={onRejectItem}
            onApplyCorrection={onApplyCorrection}
            onNavigateToContentStudio={onNavigateToContentStudio}
          />
        ) : (
          <div className="h-full rounded-lg bg-surface border border-border flex items-center justify-center p-8 text-center text-text-muted">
            Chọn một ảnh trong danh sách để kiểm tra.
          </div>
        )}
      </div>
    </div>
  );
};
