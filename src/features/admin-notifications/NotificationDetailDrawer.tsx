import React from 'react';
import { AlertTriangle, Clock, ExternalLink, Eye, RotateCcw, Trash2, X } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import type { AdminNotificationItem } from '../../domains/admin-notifications/types';
import { calculateReadRate, formatVnDateTime } from '../../domains/admin-notifications/mappers';

interface NotificationDetailDrawerProps {
  item: AdminNotificationItem | null;
  onClose: () => void;
  onRevoke: (item: AdminNotificationItem) => void;
}

export const NotificationDetailDrawer: React.FC<NotificationDetailDrawerProps> = ({
  item,
  onClose,
  onRevoke,
}) => {
  if (!item) return null;

  const isRevoked = item.status === 'REVOKED';
  const readRate = calculateReadRate(item.readCount, item.recipientCount);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết thông báo"
    >
      <div className="w-full max-w-lg bg-surface border-l border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-text">Chi tiết thông báo</h2>
              <Badge tone={isRevoked ? 'danger' : 'success'}>
                {isRevoked ? 'Đã thu hồi' : 'Đang hoạt động'}
              </Badge>
            </div>
            <p className="text-xs text-text-muted mt-0.5 font-mono">Mã bản ghi #{item.id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng chi tiết"
            className="p-1.5 text-text-muted hover:text-text rounded-md hover:bg-surface-subtle"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Main Message Preview */}
          <div className="p-4 rounded-lg bg-surface-subtle border border-border space-y-2">
            <h3 className="font-semibold text-sm text-text">{item.title}</h3>
            <p className="text-text-muted whitespace-pre-wrap leading-relaxed text-xs">
              {item.content}
            </p>
            {item.route ? (
              <div className="pt-2">
                <span className="inline-flex items-center gap-1 font-mono text-2xs text-info-dark bg-info-light px-2 py-0.5 rounded border border-info/30">
                  <ExternalLink size={11} /> Màn hình điều hướng: {item.route}
                </span>
              </div>
            ) : (
              <div className="pt-1 text-text-light text-2xs">
                Không liên kết màn hình (mở rộng xem tại chỗ trong hộp thư)
              </div>
            )}
          </div>

          {/* Delivery & Read Metrics */}
          <div>
            <h4 className="font-semibold text-text-light text-[11px] uppercase tracking-wider mb-2">
              Thống kê tiếp nhận in-app
            </h4>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-md border border-border bg-surface text-center">
                <div className="text-[11px] text-text-light">Lượt gửi</div>
                <div className="text-lg font-semibold tabular-nums text-text mt-0.5">
                  {item.recipientCount}
                </div>
              </div>
              <div className="p-3 rounded-md border border-border bg-surface text-center">
                <div className="text-[11px] text-text-light">Đã đọc</div>
                <div className="text-lg font-semibold tabular-nums text-primary-solid mt-0.5">
                  {item.readCount}
                </div>
              </div>
              <div className="p-3 rounded-md border border-border bg-surface text-center">
                <div className="text-[11px] text-text-light">Chưa đọc</div>
                <div className="text-lg font-semibold tabular-nums text-text-muted mt-0.5">
                  {item.unreadCount}
                </div>
              </div>
            </div>
            {!isRevoked && (
              <div className="mt-2.5 p-2.5 rounded-md bg-surface-subtle border border-border flex items-center justify-between">
                <span className="text-text-muted">Tỷ lệ tương tác mở đọc:</span>
                <span className="font-semibold text-info-dark tabular-nums">{readRate}%</span>
              </div>
            )}
          </div>

          {/* Metadata Section */}
          <div className="space-y-2.5 pt-2 border-t border-border">
            <div className="flex justify-between items-center py-1">
              <span className="text-text-muted">Khóa chống trùng (dedupeKey):</span>
              <code className="font-mono text-text bg-surface-subtle px-2 py-0.5 rounded border border-border">
                {item.dedupeKey}
              </code>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-text-muted">Thời điểm phát hành:</span>
              <span className="font-medium text-text tabular-nums">{formatVnDateTime(item.createdAt)}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-text-muted">Phân loại thông báo:</span>
              <span className="font-mono font-medium text-text">{item.type}</span>
            </div>
          </div>

          {/* Revocation Details (if revoked) */}
          {isRevoked && (
            <div className="p-3.5 rounded-lg bg-danger-light/50 border border-danger/30 space-y-1.5">
              <div className="font-semibold text-danger-dark flex items-center gap-1.5">
                <AlertTriangle size={15} />
                <span>Thông báo đã được thu hồi</span>
              </div>
              <div className="text-text-muted text-[11px]">
                Người thực hiện: <strong className="text-text font-medium">{item.revokedBy ?? 'Quản trị viên'}</strong> lúc{' '}
                <span className="tabular-nums font-medium">{formatVnDateTime(item.revokedAt)}</span>
              </div>
              <div className="text-text-muted text-[11px] pt-1.5 border-t border-danger/20">
                Lý do: <span className="text-danger-dark font-medium">{item.recallReason ?? 'Không ghi nhận'}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-border flex items-center justify-between bg-surface">
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          {!isRevoked && (
            <Button
              variant="danger-outline"
              icon={<Trash2 size={14} />}
              onClick={() => onRevoke(item)}
            >
              Thu hồi thông báo
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
