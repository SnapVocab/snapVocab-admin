import React, { useState, useEffect } from 'react';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import type { AdminNotificationItem } from '../../domains/admin-notifications/types';

interface RevokeModalProps {
  item: AdminNotificationItem | null;
  isOpen: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const RevokeModal: React.FC<RevokeModalProps> = ({
  item,
  isOpen,
  busy,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setTouched(false);
    }
  }, [isOpen]);

  if (!item) return null;

  const valid = reason.trim().length >= 3;
  const showError = touched && !valid;

  const handleConfirm = () => {
    setTouched(true);
    if (valid) {
      onConfirm(reason.trim());
    }
  };

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Xác nhận thu hồi thông báo"
      tone="danger"
      confirmLabel="Xác nhận thu hồi"
      busyLabel="Đang thu hồi…"
      busy={busy}
      confirmDisabled={!valid}
      maxWidth="md"
      description={
        <span className="space-y-2 block text-xs leading-relaxed text-text-muted">
          <span>
            Thông báo <strong className="text-text font-semibold">{item.title}</strong> sẽ bị gỡ khỏi hộp thư của tất cả người học.
          </span>
          <span className="block p-2.5 rounded bg-warning-light text-warning-dark border border-warning/30 text-2xs">
            Thao tác này không thể hoàn tác. Thông báo sẽ biến mất khỏi danh sách của cả người đã đọc và chưa đọc.
          </span>
        </span>
      }
    >
      <div className="mt-3 space-y-1.5">
        <label htmlFor="revoke-reason-input" className="block text-xs font-medium text-text">
          Lý do thu hồi (bắt buộc, tối thiểu 3 ký tự) <span className="text-danger-dark">*</span>
        </label>
        <textarea
          id="revoke-reason-input"
          rows={3}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (!touched) setTouched(true);
          }}
          placeholder="VD: Gửi nhầm ngày bảo trì, cần chỉnh lại nội dung..."
          className="w-full p-2.5 rounded-md border border-border bg-surface text-xs text-text focus:outline-none focus:border-danger-solid focus:ring-2 focus:ring-danger-solid"
          maxLength={500}
        />
        {showError && (
          <p role="alert" className="text-danger-dark text-2xs">Nhập lý do ít nhất 3 ký tự.</p>
        )}
      </div>
    </ConfirmModal>
  );
};
