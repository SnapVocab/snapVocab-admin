import './dom-setup';
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NotificationDetailDrawer } from '../src/features/admin-notifications/NotificationDetailDrawer';
import { RevokeModal } from '../src/features/admin-notifications/RevokeModal';
import { ComposeNotificationDrawer } from '../src/features/admin-notifications/ComposeNotificationDrawer';
import type { AdminNotificationItem } from '../src/domains/admin-notifications/types';

let root: Root | undefined;
let client: QueryClient | undefined;

afterEach(() => {
  act(() => root?.unmount());
  client?.clear();
  root = undefined;
  document.body.innerHTML = '';
});
after(() => GlobalRegistrator.unregister());

const sampleItem: AdminNotificationItem = {
  id: 105,
  title: 'Bảo trì nâng cấp hệ thống 28/11',
  content: 'SnapVocab sẽ tiến hành bảo trì định kỳ từ 23:00 đến 23:30.',
  type: 'SYSTEM',
  route: '/settings',
  dedupeKey: 'maintenance-2026-11-28',
  createdAt: '2026-11-27T10:15:00Z',
  status: 'SENT',
  recipientCount: 41,
  readCount: 34,
  unreadCount: 7,
  revokedAt: null,
  revokedBy: null,
  recallReason: null,
};

async function renderWithClient(el: React.ReactElement): Promise<HTMLDivElement> {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(QueryClientProvider, { client: client! }, el));
  });
  return host;
}

test('ND1. NotificationDetailDrawer renders details and metrics', async () => {
  let revokedItem: AdminNotificationItem | null = null;
  const container = await renderWithClient(
    React.createElement(NotificationDetailDrawer, {
      item: sampleItem,
      onClose: () => {},
      onRevoke: (it) => {
        revokedItem = it;
      },
    })
  );

  const text = container.textContent || '';
  assert.ok(text.includes('Chi tiết thông báo'));
  assert.ok(text.includes('Bảo trì nâng cấp hệ thống 28/11'));
  assert.ok(text.includes('Đang hoạt động'));
  assert.ok(text.includes('41')); // recipients
  assert.ok(text.includes('34')); // read
  assert.ok(text.includes('/settings'));
  assert.ok(text.includes('Thu hồi thông báo'));
});

test('ND2. RevokeModal validates minimum reason length', async () => {
  let submittedReason: string | null = null;
  await renderWithClient(
    React.createElement(RevokeModal, {
      item: sampleItem,
      isOpen: true,
      busy: false,
      onClose: () => {},
      onConfirm: (r) => {
        submittedReason = r;
      },
    })
  );

  const confirmBtn = [...document.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Xác nhận thu hồi')
  );
  const textarea = document.querySelector('#revoke-reason-input') as HTMLTextAreaElement | null;

  assert.ok(confirmBtn, 'confirm button exists');
  assert.ok(confirmBtn.disabled, 'confirm button initially disabled when empty');

  if (textarea) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(textarea), 'value')!.set!.call(
        textarea,
        'Hủy do phát hiện nhầm lẫn nội dung'
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  assert.equal(confirmBtn.disabled, false, 'confirm button becomes enabled after typing reason >= 3 chars');
});

test('ND3. ComposeNotificationDrawer live simulator renders preview text', async () => {
  const container = await renderWithClient(
    React.createElement(ComposeNotificationDrawer, {
      isOpen: true,
      busy: false,
      onClose: () => {},
      onSubmit: () => {},
    })
  );

  const text = container.textContent || '';
  assert.ok(text.includes('Soạn thông báo hệ thống mới'));
  assert.ok(text.includes('Mô phỏng hộp thư người học (Mobile)'));
  assert.ok(text.includes('Đọc tất cả'));
  assert.ok(text.includes('Khóa chống trùng (dedupeKey)'));
});
