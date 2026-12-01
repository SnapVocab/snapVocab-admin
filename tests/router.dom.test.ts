import './dom-setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { navigate, usePathname } from '../src/lib/router';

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
