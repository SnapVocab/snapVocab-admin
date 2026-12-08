import './dom-setup';
import assert from 'node:assert/strict';
import test, { after, afterEach } from 'node:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AiProvidersPage } from '../src/features/admin-ai-providers/AiProvidersPage';
import type { AiProviderDTO } from '../src/domains/admin-ai-providers/types';

const endpoint = '/api/admin/ai-providers';
const provider: AiProviderDTO = {
  id: 7,
  name: 'Story Provider',
  providerType: 'OPENAI_COMPATIBLE',
  baseUrl: 'https://models.example.test/v1',
  maskedApiKey: '••••demo',
  hasApiKey: true,
  modelName: 'story-small',
  temperature: 0.7,
  maxTokens: 2048,
  timeoutMs: 20000,
  enabled: true,
  priority: 1,
};

type Request = { method: string; path: string; body: unknown };
let root: Root | undefined;
const originalFetch = globalThis.fetch;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  globalThis.fetch = originalFetch;
});
after(() => GlobalRegistrator.unregister());

async function renderPage(handleWrite: (request: Request) => unknown = () => undefined) {
  const requests: Request[] = [];
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const path = new URL(input, 'http://localhost').pathname;
    const method = init?.method ?? 'GET';
    const request = { path, method, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    requests.push(request);
    const data = method === 'GET' && path === endpoint ? [provider] : handleWrite(request);
    assert.notEqual(data, undefined, `Unexpected ${method} ${path}`);
    return Response.json({ statusCode: 200, error: null, message: 'OK', data });
  }) as typeof fetch;
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root!.render(React.createElement(AiProvidersPage)));
  assert.match(document.body.textContent ?? '', /Story Provider/);
  return requests;
}

async function clickButton(label: string) {
  const button = [...document.querySelectorAll('button')].find(
    item => item.textContent?.trim() === label || item.getAttribute('aria-label') === label,
  );
  assert.ok(button, `Missing button ${label}`);
  await act(async () => button.click());
}

test('AP1 edits a provider using its saved credential to list models and leaves the key unchanged on save', async () => {
  const requests = await renderPage(({ method, path }) => {
    if (method === 'POST' && path === `${endpoint}/models`) {
      return [{ id: 'story-large', displayName: 'story-large' }];
    }
    if (method === 'PUT' && path === `${endpoint}/7`) {
      return { ...provider, modelName: 'story-large' };
    }
  });

  await clickButton('Sửa');
  assert.equal(document.querySelector<HTMLInputElement>('input[type="password"]')?.value, '');
  await clickButton('Tải danh sách model');
  await clickButton('story-large');
  await clickButton('Lưu thay đổi');

  const writes = requests.filter(({ method }) => method !== 'GET');
  assert.deepEqual(writes.map(({ method, path }) => [method, path]), [
    ['POST', `${endpoint}/models`],
    ['PUT', `${endpoint}/7`],
  ]);
  assert.deepEqual(writes[0].body, {
    providerId: 7, providerType: provider.providerType, baseUrl: provider.baseUrl,
  });
  assert.deepEqual(writes[1].body, {
    name: provider.name, providerType: provider.providerType, baseUrl: provider.baseUrl, apiKey: '',
    modelName: 'story-large', temperature: provider.temperature, maxTokens: provider.maxTokens,
    timeoutMs: provider.timeoutMs, enabled: provider.enabled, priority: provider.priority,
  });
  assert.equal(requests.at(-1)?.method, 'GET');
});

test('AP2 reports the provider probe error and replaces it after a successful retry', async () => {
  let attempts = 0;
  const requests = await renderPage(({ method, path }) => {
    if (method === 'POST' && path === `${endpoint}/7/test`) {
      attempts += 1;
      return attempts === 1
        ? { ok: false, latencyMs: 80, error: 'Model unavailable' }
        : { ok: true, latencyMs: 35 };
    }
  });

  await clickButton('Test');
  assert.match(document.querySelector('tbody')?.textContent ?? '', /Model unavailable/);
  await clickButton('Test');
  const row = document.querySelector('tbody')?.textContent ?? '';
  assert.match(row, /OK · 35ms/);
  assert.doesNotMatch(row, /Model unavailable/);
  assert.equal(requests.filter(({ method }) => method === 'POST').length, 2);
});

test('AP3 rejects a blank provider name before submitting the create form', async () => {
  const requests = await renderPage();
  await clickButton('Thêm provider');
  const name = document.querySelector<HTMLInputElement>('input[placeholder="VD: Groq Primary"]');
  assert.ok(name);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, '   ');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await clickButton('Tạo provider');
  assert.match(document.body.textContent ?? '', /Vui lòng điền đầy đủ Tên hiển thị/);
  assert.deepEqual(requests.map(({ method }) => method), ['GET']);
});
