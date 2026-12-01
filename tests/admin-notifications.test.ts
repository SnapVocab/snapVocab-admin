import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReadRate,
  formatVnDateTime,
  generateDedupeKey,
  isValidDedupeKey,
} from '../src/domains/admin-notifications/mappers';
import { adminNotificationKeys } from '../src/domains/admin-notifications/queries';

test('N1. generateDedupeKey produces clean slug with date suffix', () => {
  const key = generateDedupeKey('Bảo trì nâng cấp hệ thống 28/11');
  assert.match(key, /^bao-tri-nang-cap-he-thong-28-11-\d{4}-\d{2}-\d{2}$/);
  assert.ok(isValidDedupeKey(key));

  const fallback = generateDedupeKey('   ');
  assert.match(fallback, /^system-notif-\d{4}-\d{2}-\d{2}$/);
  assert.ok(isValidDedupeKey(fallback));
});

test('N2. isValidDedupeKey enforces regex constraints', () => {
  assert.strictEqual(isValidDedupeKey('maintenance-2026-11-28'), true);
  assert.strictEqual(isValidDedupeKey('abc'), true);
  assert.strictEqual(isValidDedupeKey('Maintenance-2026'), false, 'no uppercase allowed');
  assert.strictEqual(isValidDedupeKey('maintenance 2026'), false, 'no spaces allowed');
  assert.strictEqual(isValidDedupeKey('ab'), false, 'min 3 characters');
  assert.strictEqual(isValidDedupeKey('a'.repeat(101)), false, 'max 100 characters');
  assert.strictEqual(isValidDedupeKey('notif_2026'), false, 'no underscores');
});

test('N3. calculateReadRate handles edge cases and roundings', () => {
  assert.strictEqual(calculateReadRate(0, 0), 0);
  assert.strictEqual(calculateReadRate(34, 41), 82.9);
  assert.strictEqual(calculateReadRate(41, 41), 100);
  assert.strictEqual(calculateReadRate(1, 3), 33.3);
});

test('N4. formatVnDateTime formats ISO dates accurately', () => {
  assert.strictEqual(formatVnDateTime(null), '—');
  assert.strictEqual(formatVnDateTime(undefined), '—');
  const formatted = formatVnDateTime('2026-11-27T10:15:00Z');
  assert.ok(formatted.includes('27/11/2026'));
});

test('N5. adminNotificationKeys structure is deterministic', () => {
  assert.deepStrictEqual(adminNotificationKeys.all, ['admin-notifications']);
  assert.deepStrictEqual(adminNotificationKeys.detail(101), ['admin-notifications', 'detail', 101]);
  assert.deepStrictEqual(adminNotificationKeys.audience, ['admin-notifications', 'audience-count']);
  assert.deepStrictEqual(adminNotificationKeys.routes, ['admin-notifications', 'routes']);
  assert.deepStrictEqual(adminNotificationKeys.list({ page: 0, status: 'SENT' }), [
    'admin-notifications',
    'list',
    { page: 0, status: 'SENT' },
  ]);
});
