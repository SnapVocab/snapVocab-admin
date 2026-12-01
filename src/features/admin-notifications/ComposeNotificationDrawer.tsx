import React, { useState, useEffect } from 'react';
import { Bell, Clock, ExternalLink, Info, Sparkles, X } from 'lucide-react';
import { Button } from '../../components/ui';
import { generateDedupeKey, isValidDedupeKey } from '../../domains/admin-notifications/mappers';
import { useAudienceCount, useNotificationRoutes } from '../../domains/admin-notifications/queries';
import type { SystemNotificationRequest } from '../../domains/admin-notifications/types';

interface ComposeNotificationDrawerProps {
  isOpen: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (data: SystemNotificationRequest) => void;
  error?: string | null;
}

export const ComposeNotificationDrawer: React.FC<ComposeNotificationDrawerProps> = ({
  isOpen,
  busy,
  onClose,
  onSubmit,
  error,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [route, setRoute] = useState('');
  const [dedupeKey, setDedupeKey] = useState('');
  const [touched, setTouched] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const audience = useAudienceCount();
  const routesQuery = useNotificationRoutes();
  const routes = routesQuery.data ?? [];

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setContent('');
      setRoute('');
      setDedupeKey('');
      setTouched(false);
      setValidationError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGenDedupe = () => {
    const gen = generateDedupeKey(title);
    setDedupeKey(gen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);

    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    let cleanDedupe = dedupeKey.trim();

    if (!cleanTitle) {
      setValidationError('Vui lòng nhập tiêu đề thông báo.');
      return;
    }
    if (!cleanContent) {
      setValidationError('Vui lòng nhập nội dung chi tiết.');
      return;
    }
    if (!cleanDedupe) {
      cleanDedupe = generateDedupeKey(cleanTitle);
      setDedupeKey(cleanDedupe);
    }
    if (!isValidDedupeKey(cleanDedupe)) {
      setValidationError(
        'Khóa chống trùng (dedupeKey) chỉ được chứa chữ thường (a-z), số (0-9) và dấu gạch ngang (-), từ 3 đến 100 ký tự.'
      );
      return;
    }

    setValidationError(null);
    onSubmit({
      title: cleanTitle,
      content: cleanContent,
      route: route ? route : null,
      dedupeKey: cleanDedupe,
    });
  };

  const activatedCount = audience.data?.activatedUserCount ?? 41;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Soạn thông báo hệ thống mới"
    >
      <div className="w-full max-w-3xl bg-surface border-l border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-text">Soạn thông báo hệ thống mới</h2>
            <p className="text-xs text-text-muted mt-0.5">
              Phát hành tin thông báo in-app tới toàn bộ người học đang hoạt động trên hệ sinh thái SnapVocab.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng bảng soạn thảo"
            className="p-1.5 text-text-muted hover:text-text rounded-md hover:bg-surface-subtle"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body: Split View with Live Mobile Simulator */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Form Controls */}
          <div className="space-y-4">
            {/* Title */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-text mb-1.5">
                <label htmlFor="compose-title">
                  Tiêu đề thông báo <span className="text-danger">*</span>
                </label>
                <span className="text-[11px] text-text-light tabular-nums">{title.length}/100</span>
              </div>
              <input
                id="compose-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Bảo trì nâng cấp hệ thống 28/11"
                className="w-full h-9 px-3 rounded-md border border-border bg-surface text-xs text-text focus:outline-none focus:border-border-strong focus:ring-1 focus:ring-info"
                disabled={busy}
                required
              />
            </div>

            {/* Content */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-text mb-1.5">
                <label htmlFor="compose-content">
                  Nội dung chi tiết <span className="text-danger">*</span>
                </label>
                <span className="text-[11px] text-text-light tabular-nums">{content.length}/1000</span>
              </div>
              <textarea
                id="compose-content"
                rows={4}
                maxLength={1000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập nội dung đầy đủ (plain text). Ứng dụng người học sẽ hiển thị nguyên văn…"
                className="w-full p-2.5 rounded-md border border-border bg-surface text-xs text-text focus:outline-none focus:border-border-strong focus:ring-1 focus:ring-info leading-relaxed"
                disabled={busy}
                required
              />
            </div>

            {/* Route Whitelist Selector */}
            <div>
              <label htmlFor="compose-route" className="block text-xs font-medium text-text mb-1.5">
                Màn hình điều hướng (tùy chọn)
              </label>
              <select
                id="compose-route"
                value={route}
                onChange={(e) => setRoute(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-border bg-surface text-xs text-text focus:outline-none focus:border-border-strong focus:ring-1 focus:ring-info"
                disabled={busy}
              >
                <option value="">Không điều hướng (Mở rộng đọc tại chỗ trong hộp thư)</option>
                {routes.map((r) => (
                  <option key={r.route} value={r.route}>
                    {r.route} — {r.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-text-light mt-1">
                Chỉ những route trong whitelist được backend chấp thuận để đảm bảo an toàn trải nghiệm.
              </p>
            </div>

            {/* DedupeKey Input */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-text mb-1.5">
                <label htmlFor="compose-dedupe">
                  Khóa chống trùng (dedupeKey) <span className="text-danger">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleGenDedupe}
                  className="text-[11px] text-primary-solid font-medium hover:underline flex items-center gap-1"
                >
                  <Sparkles size={11} /> Tự tạo mã
                </button>
              </div>
              <input
                id="compose-dedupe"
                type="text"
                value={dedupeKey}
                onChange={(e) => setDedupeKey(e.target.value)}
                placeholder="VD: maintenance-2026-11-28"
                className="w-full h-9 px-3 rounded-md border border-border bg-surface font-mono text-xs text-text focus:outline-none focus:border-border-strong focus:ring-1 focus:ring-info"
                disabled={busy}
                required
              />
              <p className="text-[11px] text-text-light mt-1">
                Định danh duy nhất một lần gửi (3–100 ký tự a-z, 0-9, gạch ngang). Ngăn chặn gửi lặp khi bấm đúp.
              </p>
            </div>

            {/* Audience Banner */}
            <div className="p-3 rounded-lg bg-surface-subtle border border-border text-xs text-text-muted flex items-start gap-2.5">
              <Info size={16} className="text-info shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                Thông báo sẽ được gửi tức thì vào hộp thư in-app của{' '}
                <strong className="text-text font-semibold">{activatedCount} người học kích hoạt</strong>. Bản ghi kiểm toán sẽ lưu vào Nhật ký hoạt động.
              </div>
            </div>

            {/* Error Message */}
            {(validationError || error) && (
              <div className="p-2.5 rounded-md bg-danger-light text-danger-dark border border-danger/30 text-xs">
                {validationError || error}
              </div>
            )}
          </div>

          {/* Right Column: Live Mobile Simulator Preview */}
          <div className="bg-surface-subtle rounded-xl p-4 border border-border flex flex-col items-center justify-center">
            <div className="text-[11px] font-semibold text-text-light uppercase tracking-wider mb-3">
              Mô phỏng hộp thư người học (Mobile)
            </div>

            {/* Mock Phone Shell */}
            <div className="w-72 bg-[#F7F8FA] rounded-[28px] border-4 border-neutral-800 shadow-xl overflow-hidden flex flex-col text-neutral-900 select-none">
              {/* Phone Top Notch */}
              <div className="h-6 bg-neutral-800 flex items-center justify-center">
                <div className="w-16 h-3 bg-black rounded-b-md" />
              </div>

              {/* Mobile Screen Header */}
              <div className="px-4 py-2.5 bg-white border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-nunito font-extrabold text-sm text-neutral-800">
                  <span className="text-neutral-700">←</span>
                  <span>Thông báo</span>
                </div>
                <span className="text-[11px] font-extrabold text-[#1CB0F6]">Đọc tất cả</span>
              </div>

              {/* Mobile Inbox Feed */}
              <div className="p-3 space-y-2 bg-[#F7F8FA] min-h-[290px]">
                <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Hôm nay</div>

                {/* Simulated Real-Time Card */}
                <div className="bg-white rounded-xl p-3 border border-neutral-100 shadow-xs flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Bell size={16} className="text-[#1CB0F6]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-primary-solid shrink-0" />
                      <h4 className="font-bold text-xs text-neutral-900 truncate">
                        {title.trim() || 'Tiêu đề thông báo mẫu'}
                      </h4>
                    </div>
                    <p className="text-[11px] text-neutral-600 line-clamp-2 mt-1 leading-normal">
                      {content.trim() || 'Nội dung thông báo sẽ xuất hiện tại đây khi bạn nhập vào biểu mẫu bên trái…'}
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-neutral-50 text-[10px] text-neutral-400">
                      {route ? (
                        <span className="text-[#0B6E99] font-medium flex items-center gap-0.5">
                          Mở {route} <ExternalLink size={9} />
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="ml-auto">Vừa xong</span>
                    </div>
                  </div>
                </div>

                {/* Secondary Background Item */}
                <div className="bg-white/70 rounded-xl p-3 border border-neutral-100 opacity-60 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                    <Clock size={16} className="text-green-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-normal text-xs text-neutral-700">Đến giờ ôn tập rồi!</h4>
                    <p className="text-[10px] text-neutral-500 mt-0.5">Bạn có 5 từ cần ôn hôm nay…</p>
                    <span className="text-[9px] text-neutral-400 mt-1 block">Hôm qua</span>
                  </div>
                </div>
              </div>

              {/* Phone Bottom Home Indicator */}
              <div className="h-4 bg-white flex items-center justify-center">
                <div className="w-24 h-1 bg-neutral-300 rounded-full" />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="col-span-1 md:col-span-2 px-6 py-3.5 -mx-6 -mb-6 border-t border-border flex items-center justify-end gap-2 bg-surface">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={busy}
              loadingText="Đang gửi…"
              disabled={busy || !title.trim() || !content.trim()}
            >
              Gửi thông báo
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
