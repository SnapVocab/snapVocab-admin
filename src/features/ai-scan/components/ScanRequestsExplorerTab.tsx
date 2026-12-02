import React, { useState } from 'react';
import {
  AIScanRequest,
  ScanHistoryFilter,
  ScanRequestStatus,
} from '../../../domains/ai-scan/types';
import { filterScanRequests, getConfidenceBadge } from '../../../domains/ai-scan/selectors';
import { RequestDetailDrawer } from './RequestDetailDrawer';
import {
  Search,
  Download,
  Eye,
  Inbox,
} from 'lucide-react';
import { Badge, Button } from '../../../components/ui';

interface ScanRequestsExplorerTabProps {
  requests: AIScanRequest[];
}

export const ScanRequestsExplorerTab: React.FC<ScanRequestsExplorerTabProps> = ({
  requests,
}) => {
  const [filter, setFilter] = useState<ScanHistoryFilter>({
    status: 'all',
    confidenceLevel: 'all',
    search: '',
    dateRange: '7d',
  });

  const [selectedRequest, setSelectedRequest] = useState<AIScanRequest | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const filteredRequests = filterScanRequests(requests, filter);

  const handleInspect = (req: AIScanRequest) => {
    setSelectedRequest(req);
    setIsDrawerOpen(true);
  };

  const handleExportCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      ['ID,Learner,Label,Status,Confidence,CLIP,LatencyMs,CreatedAt']
        .concat(
          filteredRequests.map(
            (r) =>
              `"${r.id}","${r.learnerName}","${r.predictedLabel}","${r.status}",${r.confidence},${r.clipScore},${r.processingTimeMs},"${r.createdAt}"`
          )
        )
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `snapvocab_scan_requests_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: ScanRequestStatus) => {
    switch (status) {
      case 'DONE':
        return 'bg-primary-light text-primary-dark border-primary/30';
      case 'PROCESSING':
        return 'bg-info-light text-info-dark border-info/30';
      case 'PENDING':
        return 'bg-surface-subtle text-text-muted border-border';
      case 'FAILED':
      case 'TIMEOUT':
        return 'bg-danger-light text-danger-dark border-danger/30';
      case 'QUOTA_EXCEEDED':
        return 'bg-warning-light text-warning-dark border-warning/40';
      default:
        return 'bg-surface-subtle text-text-muted border-border';
    }
  };

  return (
    <div className="space-y-3">
      {/* Search and Filters Toolbar */}
      <div className="p-3 bg-surface border border-border rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Search and Selects */}
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[240px] flex-1">
            <input
              type="text"
              aria-label="Tìm theo mã lượt quét, người học, nhãn hoặc lỗi"
              value={filter.search}
              onChange={(e) => setFilter({ ...filter, search: e.target.value })}
              placeholder="Tìm theo mã lượt quét, người học, nhãn hoặc lỗi..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface-subtle border border-border text-xs focus:outline-none focus:ring-2 focus:ring-info"
            />
            <Search
              size={13}
              aria-hidden="true"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
            />
          </div>

          {/* Status Filter */}
          <select
            aria-label="Lọc theo trạng thái lượt quét"
            value={filter.status}
            onChange={(e) =>
              setFilter({ ...filter, status: e.target.value as any })
            }
            className="px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-text focus:outline-none focus:ring-2 focus:ring-info"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="DONE">DONE (Thành công)</option>
            <option value="PROCESSING">PROCESSING (Đang xử lý)</option>
            <option value="FAILED">FAILED (Lỗi)</option>
            <option value="TIMEOUT">TIMEOUT (Quá hạn 60s)</option>
            <option value="QUOTA_EXCEEDED">QUOTA_EXCEEDED</option>
          </select>

          {/* Confidence Filter */}
          <select
            aria-label="Lọc theo độ tin cậy"
            value={filter.confidenceLevel}
            onChange={(e) =>
              setFilter({ ...filter, confidenceLevel: e.target.value as any })
            }
            className="px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-text focus:outline-none focus:ring-2 focus:ring-info"
          >
            <option value="all">Độ tin cậy: Tất cả</option>
            <option value="high">Cao (&gt;= 90%)</option>
            <option value="medium">Vừa (70% - 89%)</option>
            <option value="low">Thấp (&lt; 70%)</option>
          </select>
        </div>

        {/* Right: Export CSV & Count */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <span className="text-xs font-mono text-text-muted tabular-nums">
            Tìm thấy <strong className="text-text">{filteredRequests.length}</strong> logs
          </span>

          <Button size="sm" icon={<Download />} onClick={handleExportCsv}>
            Xuất CSV
          </Button>
        </div>
      </div>

      {/* Dense Table */}
      <div className="bg-surface border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-2xs font-bold text-text-muted uppercase tracking-wider">
                <th className="p-3">Request ID</th>
                <th className="p-3">Người học</th>
                <th className="p-3">Ảnh &amp; vật thể</th>
                <th className="p-3">Nguồn</th>
                <th className="p-3">Độ tin cậy</th>
                <th className="p-3">Độ trễ</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredRequests.length > 0 ? (
                filteredRequests.map((req) => {
                  const conf = getConfidenceBadge(req.confidence);
                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-surface-subtle/50 transition-colors group"
                    >
                      {/* Request ID */}
                      <td className="p-3 font-mono font-bold text-text whitespace-nowrap">
                        <span className="group-hover:text-primary-dark transition-colors">
                          {req.id}
                        </span>
                        {req.priority === 'P1' && (
                          <Badge tone="danger" className="ml-1.5 font-mono">
                            P1
                          </Badge>
                        )}
                      </td>

                      {/* Learner */}
                      <td className="p-3">
                        <div className="font-semibold text-text truncate max-w-[140px]">
                          {req.learnerName}
                        </div>
                        <div className="text-2xs text-text-muted font-mono">
                          {req.learnerId}
                        </div>
                      </td>

                      {/* Thumbnail & Label */}
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-9 h-9 rounded-md overflow-hidden bg-surface-subtle border border-border shrink-0">
                            <img
                              src={req.imageUrl}
                              alt={req.predictedLabel}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="font-bold text-text font-mono">
                              {req.predictedLabel}
                            </div>
                            {req.correctedLabel && (
                              <div className="text-2xs text-primary-dark font-semibold font-mono">
                                Sửa: {req.correctedLabel}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Source */}
                      <td className="p-3 font-mono text-2xs text-text-muted">
                        {req.detectionSource}
                      </td>

                      {/* Confidence */}
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-full font-mono text-2xs font-bold tabular-nums border ${conf.badgeClass}`}
                          >
                            {Math.round(req.confidence * 100)}%
                          </span>
                          <span className="text-2xs text-text-muted font-mono tabular-nums">
                            ({req.clipScore})
                          </span>
                        </div>
                      </td>

                      {/* Latency */}
                      <td className="p-3 font-mono text-2xs whitespace-nowrap tabular-nums">
                        <div className="text-text font-semibold">
                          {(req.processingTimeMs / 1000).toFixed(2)}s
                        </div>
                        <div className="text-2xs text-text-muted">
                          Chờ {req.queueWaitTimeMs}ms
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-2xs font-mono font-bold uppercase border ${getStatusBadge(
                            req.status
                          )}`}
                        >
                          {req.status}
                        </span>
                      </td>

                      {/* Created At */}
                      <td className="p-3 text-2xs text-text-muted font-mono whitespace-nowrap tabular-nums">
                        {new Date(req.createdAt).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          icon={<Eye />}
                          onClick={() => handleInspect(req)}
                        >
                          Xem
                        </Button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <Inbox size={24} aria-hidden="true" className="text-text-muted mb-1.5" />
                      <span className="text-xs">Không có request nào khớp với bộ lọc</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer / Pagination Info */}
        <div className="p-3 border-t border-border bg-surface-subtle/50 flex items-center justify-between text-xs text-text-muted">
          <span className="tabular-nums">
            Hiển thị <strong>{filteredRequests.length}</strong> / <strong>{requests.length}</strong> scan requests
          </span>
          <div className="text-2xs font-mono">
            Lưu lịch sử quét trong 30 ngày.
          </div>
        </div>
      </div>

      {/* Drawer */}
      <RequestDetailDrawer
        request={selectedRequest}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
};
