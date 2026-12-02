import React, { useState } from 'react';
import { FineTuneSample, ConfusionPair } from '../../../domains/ai-scan/types';
import {
  Database,
  Download,
  AlertTriangle,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { Badge, Button } from '../../../components/ui';

interface FineTuningDatasetTabProps {
  samples: FineTuneSample[];
  confusionPairs: ConfusionPair[];
  onExportDataset: () => void;
}

export const FineTuningDatasetTab: React.FC<FineTuningDatasetTabProps> = ({
  samples,
  confusionPairs,
  onExportDataset,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'ready' | 'exported' | 'training'>('all');

  const filteredSamples =
    filterStatus === 'all'
      ? samples
      : samples.filter((s) => s.status === filterStatus);

  const readyCount = samples.filter((s) => s.status === 'ready').length;

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="p-4 rounded-lg bg-surface border border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Database size={16} className="text-info-dark mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-bold text-text">
              Dữ liệu huấn luyện từ phản hồi kiểm duyệt
            </h3>
            <p className="text-xs text-text-muted mt-0.5 leading-relaxed max-w-2xl">
              Mỗi lần duyệt sửa nhãn trong Hàng đợi duyệt sẽ lưu ảnh gốc, khung bao và nhãn chuẩn vào đây để huấn luyện lại Florence-2 và chỉnh ngưỡng CLIP.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          icon={<Download />}
          onClick={onExportDataset}
          className="shrink-0 self-start md:self-auto"
        >
          Xuất COCO ({samples.length} mẫu)
        </Button>
      </div>

      {/* Layer 1: Top Misclassification Pairs (Confusion Matrix Breakdown) */}
      <div className="p-4 rounded-lg bg-surface border border-border space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="text-warning-dark" aria-hidden="true" />
            <h4 className="text-xs font-bold text-text uppercase tracking-wider">
              Các cặp nhãn AI hay nhầm
            </h4>
          </div>
          <span className="text-2xs text-text-muted font-mono">
            Phát hiện từ phản hồi người học
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {confusionPairs.map((pair, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg bg-surface-subtle border border-border flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xs font-mono text-text-muted">
                    Xếp hạng #{idx + 1}
                  </span>
                  <Badge tone="danger" className="font-mono">
                    {pair.occurrences} lần nhầm
                  </Badge>
                </div>

                {/* AI Label -> Actual Label comparison */}
                <div className="flex items-center gap-2 my-1.5">
                  <div className="flex-1 p-2 rounded bg-surface text-center">
                    <div className="text-2xs text-text-muted">AI đoán</div>
                    <div className="text-xs font-bold font-mono text-danger-dark line-through">
                      {pair.aiLabel}
                    </div>
                  </div>

                  <ArrowRight size={14} className="text-text-muted shrink-0" aria-hidden="true" />

                  <div className="flex-1 p-2 rounded bg-surface text-center">
                    <div className="text-2xs text-primary-dark font-semibold">Thực tế</div>
                    <div className="text-xs font-bold font-mono text-primary-dark">
                      {pair.actualLabel}
                    </div>
                  </div>
                </div>

                <p className="text-2xs text-text-muted mt-2 leading-relaxed">
                  Cách xử lý: {pair.resolution}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Layer 2: Verified Samples Table */}
      <div className="p-4 rounded-lg bg-surface border border-border space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers size={15} className="text-text-muted" aria-hidden="true" />
            <h4 className="text-xs font-bold text-text uppercase tracking-wider">
              Mẫu đã kiểm duyệt
            </h4>
            <Badge tone="success" className="font-mono">
              {readyCount} Sẵn sàng nạp
            </Badge>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="dataset-filter-status" className="text-xs text-text-muted">Lọc trạng thái:</label>
            <select
              id="dataset-filter-status"
              aria-label="Lọc trạng thái mẫu huấn luyện"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="text-xs font-semibold bg-surface border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-info"
            >
              <option value="all">Tất cả ({samples.length})</option>
              <option value="ready">Sẵn sàng (Ready)</option>
              <option value="exported">Đã xuất (Exported)</option>
              <option value="training">Đang train (Training)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/80 text-2xs font-bold text-text-muted uppercase tracking-wider">
                <th className="p-3">Ảnh &amp; khung bao</th>
                <th className="p-3">Nhãn AI</th>
                <th className="p-3">Nhãn chuẩn</th>
                <th className="p-3">CEFR</th>
                <th className="p-3">Tọa độ [ymin, xmin, ymax, xmax]</th>
                <th className="p-3">Người duyệt</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredSamples.map((sample) => (
                <tr key={sample.id} className="hover:bg-surface-subtle/40 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-md overflow-hidden bg-surface-subtle border border-border shrink-0">
                        <img
                          src={sample.imageUrl}
                          alt={sample.verifiedLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="font-mono text-2xs font-bold text-text">
                        {sample.scanRequestId}
                      </div>
                    </div>
                  </td>

                  <td className="p-3 font-mono text-text-muted line-through">
                    {sample.originalLabel}
                  </td>

                  <td className="p-3 font-mono font-bold text-primary-dark">
                    {sample.verifiedLabel}
                  </td>

                  <td className="p-3">
                    <Badge tone="success" className="font-mono">{sample.cefr}</Badge>
                  </td>

                  <td className="p-3 font-mono text-2xs text-text-muted">
                    [{sample.boundingBox.join(', ')}]
                  </td>

                  <td className="p-3 text-2xs text-text">
                    {sample.operator}
                  </td>

                  <td className="p-3 font-mono text-2xs text-text-muted tabular-nums">
                    {new Date(sample.verifiedAt).toLocaleDateString('vi-VN')}
                  </td>

                  <td className="p-3 text-right">
                    <Badge
                      tone={
                        sample.status === 'ready'
                          ? 'success'
                          : sample.status === 'exported'
                          ? 'info'
                          : 'neutral'
                      }
                      className="font-mono uppercase"
                    >
                      {sample.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
