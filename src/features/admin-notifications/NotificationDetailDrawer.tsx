import React from 'react';
import { AlertTriangle, ExternalLink, Trash2 } from 'lucide-react';
import { Badge, Button, Drawer } from '../../components/ui';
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
    <Drawer
      width="md"
      title={
        <span className="inline-flex items-center gap-2">
          <span>Chi tiết thông báo</span>
          <Badge tone={isRevoked ? 'danger' : 'success'}>
            {isRevoked ? 'Đã thu hồi' : 'Đang hoạt động'}
          </Badge>
        </span>
      }
      subtitle={<span className="font-mono">Mã bản ghi #{item.id}</span>}
      onClose={onClose}
      footer={
        <>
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
        </>
      }
    >
      <div className="space-y-5 text-xs">
        {/* Main Message Preview */}
        <div className="p-4 rounded-lg bg-surface-subtle border border-border space-y-2">
          <h3 className="font-semibold text-sm text-text">{item.title}</h3>
          <p className="text-text-muted whitespace-pre-wrap leading-relaxed text-xs">
            {item.content}
          </p>
          {item.route ? (
            <div className="pt-2">
              <span className="inline-flex items-center gap-1 font-mono text-2xs text-info-dark bg-info-light px-2 py-0.5 rounded border border-info/30">
                <ExternalLink size={11} aria-hidden="true" /> Màn hình điều hướng: {item.route}
              </span>
            </div>
          ) : (
            <div className="pt-1 text-text-muted text-2xs">
              Không điều hướng (đọc trong hộp thư)
            </div>
          )}
        </div>

        {/* Delivery & Read Metrics */}
        <div>
          <h4 className="font-semibold text-text-muted text-2xs uppercase tracking-wider mb-2">
            Thống kê tiếp nhận in-app
          </h4>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-md border border-border bg-surface text-center">
              <div className="text-2xs text-text-muted">Lượt gửi</div>
              <div className="text-lg font-semibold tabular-nums text-text mt-0.5">
                {item.recipientCount}
              </div>
            </div>
            <div className="p-3 rounded-md border border-border bg-surface text-center">
              <div className="text-2xs text-text-muted">Đã đọc</div>
              <div className="text-lg font-semibold tabular-nums text-primary-dark mt-0.5">
                {item.readCount}
              </div>
            </div>
            <div className="p-3 rounded-md border border-border bg-surface text-center">
              <div className="text-2xs text-text-muted">Chưa đọc</div>
              <div className="text-lg font-semibold tabular-nums text-text-muted mt-0.5">
                {item.unreadCount}
              </div>
            </div>
          </div>
          {!isRevoked && (
            <div className="mt-2.5 p-2.5 rounded-md bg-surface-subtle border border-border flex items-center justify-between">
              <span className="text-text-muted">Tỉ lệ đã đọc:</span>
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
              <AlertTriangle size={15} aria-hidden="true" />
              <span>Thông báo đã được thu hồi</span>
            </div>
            <div className="text-text-muted text-2xs">
              Người thực hiện: <strong className="text-text font-medium">{item.revokedBy ?? 'Quản trị viên'}</strong> lúc{' '}
              <span className="tabular-nums font-medium">{formatVnDateTime(item.revokedAt)}</span>
            </div>
            <div className="text-text-muted text-2xs pt-1.5 border-t border-danger/20">
              Lý do: <span className="text-danger-dark font-medium">{item.recallReason ?? 'Không ghi nhận'}</span>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};
