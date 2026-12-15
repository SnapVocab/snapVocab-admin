import React, { useState, useEffect } from 'react';
import { Bell, Eye, Plus, RotateCw, Search, Trash2, Users } from 'lucide-react';
import { Badge, Button, PageHeader, StripCell, StatCell, SummaryStrip, useToast } from '../../components/ui';
import {
  useAdminNotifications,
  useAudienceCount,
  useCreateNotification,
  useRevokeNotification,
} from '../../domains/admin-notifications/queries';
import type {
  AdminNotificationItem,
  AdminNotificationParams,
  SystemNotificationRequest,
} from '../../domains/admin-notifications/types';
import { calculateReadRate, formatVnDateTime } from '../../domains/admin-notifications/mappers';
import { ComposeNotificationDrawer } from './ComposeNotificationDrawer';
import { NotificationDetailDrawer } from './NotificationDetailDrawer';
import { RevokeModal } from './RevokeModal';
import { cn } from '../../lib/utils';

interface NotificationsPageProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export function NotificationsPage({ onDirtyChange }: NotificationsPageProps) {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<'ALL' | 'SENT' | 'REVOKED'>('ALL');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');

  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<AdminNotificationItem | null>(null);
  const [revokingItem, setRevokingItem] = useState<AdminNotificationItem | null>(null);

  const { show: showToast, node: toastNode } = useToast();

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(search);
      setPage(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    onDirtyChange?.(isComposeOpen);
  }, [isComposeOpen, onDirtyChange]);

  // Admin messages only: SRS/streak reminders are one row per learner per day and would bury them.
  const params: AdminNotificationParams = {
    type: 'SYSTEM',
    page,
    size: 20,
    status: status === 'ALL' ? undefined : status,
    q: q || undefined,
  };

  const query = useAdminNotifications(params);
  const audienceQuery = useAudienceCount();
  const createMutation = useCreateNotification();
  const revokeMutation = useRevokeNotification();

  const data = query.data;
  const items = data?.items ?? [];
  const summary = data?.summary ?? {
    totalSent: 0,
    activeCount: 0,
    revokedCount: 0,
    totalRecipients: 0,
    totalRead: 0,
    readRate: 0,
  };

  const handleCreate = async (payload: SystemNotificationRequest) => {
    try {
      const res = await createMutation.mutateAsync(payload);
      setIsComposeOpen(false);
      showToast(`Đã gửi thông báo tới ${res.recipientCount} người học.`, false);
      query.refetch();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi khi gửi thông báo';
      showToast(message, true);
    }
  };

  const handleRevoke = async (reason: string) => {
    if (!revokingItem) return;
    try {
      await revokeMutation.mutateAsync({ id: revokingItem.id, data: { reason } });
      setRevokingItem(null);
      if (viewingItem?.id === revokingItem.id) {
        setViewingItem(null);
      }
      showToast('Đã thu hồi thông báo và gỡ khỏi hộp thư người học.', false);
      query.refetch();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi khi thu hồi thông báo';
      showToast(message, true);
    }
  };

  return (
    <div className="h-full min-w-0 space-y-4 overflow-y-auto bg-background p-4 text-text sm:p-6">
      {/* Page Header */}
      <PageHeader
        title="Thông báo hệ thống"
        description="Gửi thông báo trong ứng dụng, theo dõi lượt đọc và thu hồi khi cần."
        actions={
          <>
            <Button
              icon={<RotateCw size={14} />}
              label="Làm mới"
              loading={query.isFetching && !query.isPending}
              onClick={() => {
                query.refetch();
                audienceQuery.refetch();
              }}
            />
            <Button
              icon={<Plus size={14} />}
              variant="primary"
              onClick={() => setIsComposeOpen(true)}
            >
              Soạn thông báo
            </Button>
          </>
        }
      />

      {/* Summary Strip */}
      <SummaryStrip>
        <StripCell
          label="Tổng thông báo"
          value={summary.totalSent}
          active={status === 'ALL'}
          onClick={() => {
            setStatus('ALL');
            setPage(0);
          }}
        />
        <StripCell
          label="Đang hoạt động"
          value={summary.activeCount}
          active={status === 'SENT'}
          onClick={() => {
            setStatus('SENT');
            setPage(0);
          }}
        />
        <StripCell
          label="Đã thu hồi"
          value={summary.revokedCount}
          active={status === 'REVOKED'}
          onClick={() => {
            setStatus('REVOKED');
            setPage(0);
          }}
        />
        <StatCell
          label="Lượt tiếp nhận"
          value={summary.totalRecipients.toLocaleString('vi-VN')}
          hint="Của các tin đang hoạt động"
        />
        <StatCell
          label="Tỷ lệ đã đọc"
          value={`${summary.readRate}%`}
          hint={`${summary.totalRead.toLocaleString('vi-VN')} lượt đã mở`}
        />
      </SummaryStrip>

      {/* Toolbar: Search, Status Pills, Audience Badge */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              type="text"
              aria-label="Tìm theo tiêu đề, nội dung hoặc dedupe key"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tiêu đề, nội dung, dedupe key…"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-border bg-surface text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-border-strong focus:ring-2 focus:ring-info"
            />
          </div>

          {/* Status Tabs */}
          <div role="radiogroup" aria-label="Lọc trạng thái" className="inline-flex rounded-md border border-border bg-surface p-0.5 text-xs">
            <button
              type="button"
              role="radio"
              aria-checked={status === 'ALL'}
              onClick={() => {
                setStatus('ALL');
                setPage(0);
              }}
              className={cn(
                'h-7 rounded px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info',
                status === 'ALL' ? 'bg-surface-subtle font-semibold text-text ring-1 ring-inset ring-border-strong' : 'text-text-muted hover:text-text'
              )}
            >
              Tất cả ({summary.totalSent})
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={status === 'SENT'}
              onClick={() => {
                setStatus('SENT');
                setPage(0);
              }}
              className={cn(
                'h-7 rounded px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info',
                status === 'SENT' ? 'bg-surface-subtle font-semibold text-text ring-1 ring-inset ring-border-strong' : 'text-text-muted hover:text-text'
              )}
            >
              Hoạt động ({summary.activeCount})
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={status === 'REVOKED'}
              onClick={() => {
                setStatus('REVOKED');
                setPage(0);
              }}
              className={cn(
                'h-7 rounded px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info',
                status === 'REVOKED' ? 'bg-surface-subtle font-semibold text-text ring-1 ring-inset ring-border-strong' : 'text-text-muted hover:text-text'
              )}
            >
              Đã thu hồi ({summary.revokedCount})
            </button>
          </div>
        </div>

        {/* Audience Count Tag */}
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-info-light text-info-dark font-medium border border-info/30">
            <Users size={12} aria-hidden="true" className="text-info-dark" />
            <span>{audienceQuery.data?.activatedUserCount?.toLocaleString('vi-VN') ?? '–'} người học kích hoạt</span>
          </span>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden shadow-card flex flex-col">
        <div className="overflow-x-auto min-h-0 flex-1">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/50 text-text-muted font-medium">
                <th className="py-2.5 px-4 w-40">Thời gian gửi</th>
                <th className="py-2.5 px-4 min-w-[240px]">Tiêu đề & Nội dung</th>
                <th className="py-2.5 px-4 w-36">Dedupe Key</th>
                <th className="py-2.5 px-4 w-44">Đối tượng & Đã đọc</th>
                <th className="py-2.5 px-4 w-32">Trạng thái</th>
                <th className="py-2.5 px-4 w-28 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    <Bell size={28} aria-hidden="true" className="mx-auto text-text-muted mb-2 opacity-60" />
                    <p className="font-medium">Chưa có thông báo nào phù hợp</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc khác.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isRevoked = item.status === 'REVOKED';
                  const rate = calculateReadRate(item.readCount, item.recipientCount);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setViewingItem(item)}
                      className="hover:bg-surface-subtle/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 text-text-muted tabular-nums whitespace-nowrap">
                        {formatVnDateTime(item.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingItem(item);
                          }}
                          className="font-medium text-text leading-snug line-clamp-1 text-left hover:text-primary-dark hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-info rounded"
                        >
                          {item.title}
                        </button>
                        <div className="text-text-muted text-2xs line-clamp-1 mt-0.5">
                          {item.content}
                        </div>
                        {item.route && (
                          <span className="inline-block mt-1 font-mono text-2xs text-info-dark bg-info-light px-1.5 py-0.5 rounded border border-info/30">
                            {item.route}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <code className="font-mono text-2xs text-text-muted bg-surface-subtle px-1.5 py-0.5 rounded border border-border">
                          {item.dedupeKey}
                        </code>
                      </td>
                      <td className="py-3 px-4">
                        {isRevoked ? (
                          <div className="text-text-muted text-2xs">
                            Đã gỡ (trước: {item.recipientCount} người)
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums font-medium text-text">
                                {item.readCount}/{item.recipientCount} đã đọc
                              </span>
                              <span className="text-2xs text-text-muted font-mono tabular-nums">
                                ({rate}%)
                              </span>
                            </div>
                            <div className="w-24 h-1.5 rounded-full bg-surface-subtle mt-1 overflow-hidden border border-border/50">
                              <div
                                className="h-full bg-primary-solid rounded-full"
                                style={{ width: `${Math.min(100, rate)}%` }}
                              />
                            </div>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={isRevoked ? 'danger' : 'success'}>
                          {isRevoked ? 'Đã thu hồi' : 'Hoạt động'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewingItem(item);
                            }}
                            aria-label={`Xem chi tiết thông báo ${item.title}`}
                            title="Xem chi tiết"
                            className="p-1 text-text-muted hover:text-text rounded hover:bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-info"
                          >
                            <Eye size={15} aria-hidden="true" />
                          </button>
                          {!isRevoked && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRevokingItem(item);
                              }}
                              aria-label={`Thu hồi thông báo ${item.title}`}
                              title="Thu hồi thông báo"
                              className="p-1 text-danger-dark rounded hover:bg-danger-light focus:outline-none focus-visible:ring-2 focus-visible:ring-info"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="border-t border-border px-4 py-2.5 flex items-center justify-between text-xs text-text-muted bg-surface">
          <div>
            Hiển thị {items.length} trên tổng số {data?.totalElements ?? items.length} thông báo
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className={cn(
                'h-7 px-2 rounded border border-border bg-surface text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info',
                page <= 0
                  ? 'text-text-muted opacity-50 cursor-not-allowed'
                  : 'text-text hover:bg-surface-subtle'
              )}
            >
              Trang trước
            </button>
            <span className="px-2 font-medium text-text tabular-nums">{page + 1}</span>
            <button
              type="button"
              disabled={!data || page >= data.totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className={cn(
                'h-7 px-2 rounded border border-border bg-surface text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info',
                !data || page >= data.totalPages - 1
                  ? 'text-text-muted opacity-50 cursor-not-allowed'
                  : 'text-text hover:bg-surface-subtle'
              )}
            >
              Trang sau
            </button>
          </div>
        </div>
      </div>

      {/* Drawers and Modals */}
      <ComposeNotificationDrawer
        isOpen={isComposeOpen}
        busy={createMutation.isPending}
        onClose={() => setIsComposeOpen(false)}
        onSubmit={handleCreate}
        error={createMutation.error?.message}
      />

      <NotificationDetailDrawer
        item={viewingItem}
        onClose={() => setViewingItem(null)}
        onRevoke={(item) => setRevokingItem(item)}
      />

      <RevokeModal
        item={revokingItem}
        isOpen={revokingItem !== null}
        busy={revokeMutation.isPending}
        onClose={() => setRevokingItem(null)}
        onConfirm={handleRevoke}
      />

      {toastNode}
    </div>
  );
}
