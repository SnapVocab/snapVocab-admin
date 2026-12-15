import './dom-setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { navigate, usePathname } from '../src/lib/router';
import { matchRoute, NAV } from '../src/components/layout/nav';

test('R1. a query string stays in the URL for the page; the route matches the path only', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const Path = () => React.createElement('span', null, usePathname());
  await act(async () => root.render(React.createElement(Path)));

  act(() => navigate('/learners?filter=NEVER'));
  assert.equal(host.textContent, '/learners');
  assert.equal(window.location.search, '?filter=NEVER');

  // Same path, no query: still a navigation (the filter is dropped), not a no-op.
  act(() => navigate('/learners'));
  assert.equal(window.location.search, '');
  assert.equal(host.textContent, '/learners');

  act(() => root.unmount());
  host.remove();
});

test('R2. Dashboard and Phân tích are one page: /dashboard/:tab and the old /analytics/:tab both open it on that tab', () => {
  assert.ok(!NAV.some((i) => i.id === 'analytics'), 'no separate Phân tích item in the sidebar');
  for (const [path, rest] of [['/', []], ['/dashboard/scan', ['scan']], ['/analytics', []], ['/analytics/economy', ['economy']]] as const) {
    const r = matchRoute(path);
    assert.equal(r.item.id, 'dashboard', path);
    assert.deepEqual(r.rest, rest, path);
  }
  // Unknown paths still land on the Dashboard without a tab.
  assert.deepEqual(matchRoute('/nope/x').rest, []);
});
