import './dom-setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PerformanceBody } from '../src/features/shop/shop-editor/ShopItemPerformance';
import type { AdminShopItemDTO } from '../src/domains/shop/types';

const now = new Date('2026-11-29T05:00:00Z');
const item: AdminShopItemDTO = {
  id: 20, version: 1, code: 'CARD_FRAME_RAINY_WINDOW', type: 'CARD_FRAME', behavior: 'EQUIP', name: 'Khung thẻ Rainy Window',
  description: null, iconKey: null, iconUrl: null, status: 'PUBLISHED', purchasable: true, price: 500, availableFrom: null,
  availableUntil: null, sortOrder: 0, frameAssetKey: null, frameAssetUrl: null, boostDurationMinutes: null, maxQuantity: null,
  multiplier: null, publishedAt: '2026-11-03T00:00:00Z', createdAt: '2026-11-03T00:00:00Z', updatedAt: '2026-11-13T00:00:00Z',
};

function render(el: React.ReactElement) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(el));
  const text = host.textContent ?? '';
  act(() => root.unmount());
  host.remove();
  return text;
}

test('P1. purchases, Coin, share of all shop Coin and the trend against the previous window', () => {
  const sales = [{ code: item.code, purchases: 3, coin: 1500, prevPurchases: 1 }, { code: 'XP_BOOSTER_X2_15M', purchases: 5, coin: 500, prevPurchases: 5 }];
  const text = render(React.createElement(PerformanceBody, { item, sales, days: 30, now }));
  // Under 20 purchases before (PO 2026-11-29): the two counts, no direction.
  assert.match(text, /3Lượt muakỳ trước 11\.500Coin tiêu/); // "kỳ trước 1", then the next cell's "1.500"
  const more = render(React.createElement(PerformanceBody, { item, sales: [{ ...sales[0], purchases: 30, prevPurchases: 20 }, sales[1]], days: 30, now }));
  assert.match(more, /30Lượt muakỳ trước 20 · tăng/);
  assert.match(text, /1\.500Coin tiêu/);
  assert.match(text, /75%Tỉ trọng/);
  assert.doesNotMatch(text, /chưa ai mua/);
});

test('P2. on sale with no purchase says so; the share is a dash, not 0%', () => {
  const text = render(React.createElement(PerformanceBody, { item, sales: [], days: 7, now }));
  assert.match(text, /Đang bán, chưa ai mua trong 7 ngày\./);
  assert.match(text, /—Tỉ trọng/);
});

test('P3. a reward-only item (no price, not purchasable) is not measured as a sale', () => {
  const reward = { ...item, code: 'BADGE_FRAME_WORDS_500', purchasable: false, price: null };
  const text = render(React.createElement(PerformanceBody, { item: reward, sales: [], days: 30, now }));
  assert.match(text, /Vật phẩm thưởng, không bán trong Cửa hàng/);
});
