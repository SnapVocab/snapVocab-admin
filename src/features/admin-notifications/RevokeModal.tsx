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
            Thông báo <strong className="text-text font-semibold">{item.title}</strong> sẽ bị gỡ bỏ ngay lập tức khỏi hộp thư in-app của tất cả người học.
          </span>
          <span className="block p-2.5 rounded bg-warning-light text-warning-dark border border-warning/30 text-[11px]">
            <strong>Cảnh báo:</strong> Thao tác này <strong>không thể hoàn tác</strong>. Mọi người học chưa đọc hoặc đã đọc sẽ không còn nhìn thấy thông báo này trong danh sách.
          </span>
        </span>
      }
    >
      <div className="mt-3 space-y-1.5">
        <label htmlFor="revoke-reason-input" className="block text-xs font-medium text-text">
          Lý do thu hồi (bắt buộc, tối thiểu 3 ký tự) <span className="text-danger">*</span>
        </label>
        <textarea
          id="revoke-reason-input"
          rows={3}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (!touched) setTouched(true);
          }}
          placeholder="VD: Gửi nhầm ngày bảo trì, nội dung cần điều chỉnh lại theo yêu cầu PO…"
          className="w-full p-2.5 rounded-md border border-border bg-surface text-xs text-text focus:outline-none focus:border-danger focus:ring-1 focus:ring-danger"
          maxLength={500}
        />
        {showError && (
          <p className="text-danger text-[11px]">Vui lòng nhập lý do tối thiểu 3 ký tự để lưu vết kiểm toán.</p>
        )}
      </div>
    </ConfirmModal>
  );
};
