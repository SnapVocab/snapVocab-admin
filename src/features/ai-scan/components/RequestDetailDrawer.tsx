import React, { useState } from 'react';
import { AIScanRequest } from '../../../domains/ai-scan/types';
import { getConfidenceBadge } from '../../../domains/ai-scan/selectors';
import { Button, Drawer } from '../../../components/ui';
import {
  Code2,
  AlertOctagon,
  Copy,
  Check,
  Clock,
  User,
  HardDrive,
} from 'lucide-react';

interface RequestDetailDrawerProps {
  request: AIScanRequest | null;
  isOpen: boolean;
  onClose: () => void;
}

export const RequestDetailDrawer: React.FC<RequestDetailDrawerProps> = ({
  request,
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'json' | 'error'>('overview');

  if (!isOpen || !request) return null;

  const conf = getConfidenceBadge(request.confidence);

  const rawJsonPayload = {
    requestId: request.id,
    learner: {
      id: request.learnerId,
      name: request.learnerName,
    },
    status: request.status,
    storage: {
      r2Key: request.r2StorageKey,
      imageUrl: request.imageUrl,
      cropUrl: request.cropUrl,
    },
    inference: {
      model: 'Florence-2-large (zero-shot) + SAM (ViT-H) + CLIP (ViT-B/32)',
      detectionSource: request.detectionSource,
      predictedLabel: request.predictedLabel,
      confidence: request.confidence,
      clipScore: request.clipScore,
      clipFloor: 0.23,
      boundingBox: request.boundingBox,
    },
    performance: {
      queueWaitTimeMs: request.queueWaitTimeMs,
      processingTimeMs: request.processingTimeMs,
      totalDurationMs: request.queueWaitTimeMs + request.processingTimeMs,
    },
    error: request.errorReason || null,
    createdAt: request.createdAt,
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(rawJsonPayload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Drawer
      width="md"
      title={
        <span>
          Chi tiết lượt quét{' '}
          <span className="ml-1 font-mono text-xs text-text-muted">{request.id}</span>
        </span>
      }
      subtitle={`Tạo lúc ${new Date(request.createdAt).toLocaleString('vi-VN')}`}
      onClose={onClose}
      footer={<Button onClick={onClose}>Đóng</Button>}
    >
      <div className="space-y-4">
        {/* Sub-tab Navigation */}
        <div
          role="tablist"
          aria-label="Thông tin lượt quét"
          className="flex items-center gap-4 border-b border-border text-xs font-semibold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'overview'}
            onClick={() => setActiveSubTab('overview')}
            className={`pb-2 border-b-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info rounded-t ${
              activeSubTab === 'overview'
                ? 'border-text text-text font-bold'
                : 'border-transparent text-text-muted hover:text-text'
            }`}
          >
            Tổng quan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'json'}
            onClick={() => setActiveSubTab('json')}
            className={`pb-2 border-b-2 flex items-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info rounded-t ${
              activeSubTab === 'json'
                ? 'border-text text-text font-bold'
                : 'border-transparent text-text-muted hover:text-text'
            }`}
          >
            <Code2 size={12} aria-hidden="true" />
            <span>Raw JSON Payload</span>
          </button>
          {request.errorReason && (
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'error'}
              onClick={() => setActiveSubTab('error')}
              className={`pb-2 border-b-2 flex items-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info rounded-t ${
                activeSubTab === 'error'
                  ? 'border-danger-solid text-danger-dark font-bold'
                  : 'border-transparent text-danger-dark/80 hover:text-danger-dark'
              }`}
            >
              <AlertOctagon size={12} aria-hidden="true" />
              <span>Error Trace</span>
            </button>
          )}
        </div>

        {/* Drawer Body */}
        {activeSubTab === 'overview' && (
          <div className="space-y-4">
            {/* Photo & Thumbnail Preview */}
            <div className="flex gap-3">
              <div className="w-28 h-28 rounded-lg overflow-hidden bg-surface-subtle border border-border shrink-0">
                <img
                  src={request.imageUrl}
                  alt={request.predictedLabel}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 space-y-2">
                <div>
                  <div className="text-2xs text-text-muted">Nhãn dự đoán</div>
                  <div className="text-base font-bold font-mono text-text">
                    {request.predictedLabel}
                  </div>
                  {request.correctedLabel && (
                    <div className="text-xs text-primary-dark font-semibold font-mono">
                      Đã sửa: {request.correctedLabel}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-2xs font-mono font-bold px-2 py-0.5 rounded-full border ${conf.badgeClass}`}
                  >
                    {conf.text}
                  </span>
                  <span className="text-2xs font-mono font-semibold text-warning-dark">
                    CLIP: {request.clipScore}
                  </span>
                </div>

                <div className="text-2xs text-text-muted">
                  Nguồn: <span className="font-mono font-bold text-text">{request.detectionSource}</span>
                </div>
              </div>
            </div>

            {/* Status and Error Alert */}
            {request.errorReason && (
              <div className="p-3 rounded-lg bg-danger-light border border-danger/30 text-danger-dark text-xs leading-relaxed space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertOctagon size={13} aria-hidden="true" />
                  <span>Lỗi ({request.status})</span>
                </div>
                <p className="font-mono text-2xs break-all">{request.errorReason}</p>
              </div>
            )}

            {/* Learner Info */}
            <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-2 text-xs">
              <div className="font-bold text-text flex items-center gap-1.5">
                <User size={13} className="text-primary-dark" aria-hidden="true" />
                <span>Thông tin người học</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-2xs font-mono">
                <div>
                  <span className="text-text-muted">Họ tên:</span>{' '}
                  <span className="font-semibold text-text">{request.learnerName}</span>
                </div>
                <div>
                  <span className="text-text-muted">User ID:</span>{' '}
                  <span className="text-text">{request.learnerId}</span>
                </div>
              </div>
            </div>

            {/* Storage & Latency Specs */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-lg bg-surface border border-border">
                <div className="text-2xs text-text-muted flex items-center gap-1">
                  <Clock size={11} aria-hidden="true" />
                  <span>Thời gian chờ và xử lý</span>
                </div>
                <div className="text-sm font-bold font-mono text-text tabular-nums mt-1">
                  {(request.processingTimeMs / 1000).toFixed(2)}s
                </div>
                <div className="text-2xs text-text-muted font-mono tabular-nums mt-0.5">
                  Chờ hàng đợi: {request.queueWaitTimeMs}ms
                </div>
              </div>

              <div className="p-3 rounded-lg bg-surface border border-border">
                <div className="text-2xs text-text-muted flex items-center gap-1">
                  <HardDrive size={11} aria-hidden="true" />
                  <span>R2 Storage Key</span>
                </div>
                <div className="text-xs font-mono text-text mt-1 truncate" title={request.r2StorageKey}>
                  {request.r2StorageKey.split('/').pop()}
                </div>
                <div className="text-2xs text-text-muted mt-0.5">Bucket: snap-scans-private</div>
              </div>
            </div>

            {/* Bounding Box Info */}
            <div className="p-3 rounded-lg bg-surface-subtle border border-border text-xs font-mono">
              <div className="text-2xs text-text-muted mb-1">Tọa độ Bounding Box [ymin, xmin, ymax, xmax]:</div>
              <div className="font-bold text-text tabular-nums">
                [{request.boundingBox.join(', ')}]
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'json' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text">Internal API Response Dump:</span>
              <Button
                size="sm"
                icon={copied ? <Check className="text-primary-dark" /> : <Copy />}
                onClick={handleCopyJson}
              >
                {copied ? 'Đã copy' : 'Copy JSON'}
              </Button>
            </div>
            <pre className="p-3 rounded-lg bg-neutral-900 text-primary font-mono text-2xs overflow-x-auto max-h-96 leading-relaxed">
              {JSON.stringify(rawJsonPayload, null, 2)}
            </pre>
          </div>
        )}

        {activeSubTab === 'error' && request.errorReason && (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-danger-light border border-danger/30 text-xs space-y-2">
              <div className="font-bold text-danger-dark">Chi tiết lỗi:</div>
              <div className="font-mono text-danger-dark break-all bg-surface p-2 rounded border border-danger/30">
                {request.errorReason}
              </div>
            </div>

            <div className="text-xs text-text-muted space-y-1">
              <div className="font-semibold text-text">Khuyến nghị xử lý:</div>
              <ul className="list-disc pl-4 space-y-1 text-2xs">
                <li><code>AI_TIMEOUT</code>: kiểm tra tải GPU, cân nhắc bật Fast Mode.</li>
                <li><code>QUOTA_EXCEEDED</code>: đã hết 20 lượt quét trong ngày, hạn mức đặt lại lúc 00:00 UTC.</li>
                <li><code>NO_OBJECT_DETECTED</code>: ảnh mờ hoặc không có vật thể rõ nét.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};
