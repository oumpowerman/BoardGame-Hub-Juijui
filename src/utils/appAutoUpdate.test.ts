import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchLatestRemoteVersion,
  shouldReloadForRemoteVersion,
} from './appAutoUpdate.ts';

test('shouldReloadForRemoteVersion detects new deployments without looping', () => {
  assert.equal(shouldReloadForRemoteVersion('abc-1', 'abc-1', null), false);
  assert.equal(shouldReloadForRemoteVersion('abc-1', 'abc-2', null), true);
  assert.equal(shouldReloadForRemoteVersion('abc-1', 'abc-2', 'abc-2'), false);
  assert.equal(shouldReloadForRemoteVersion('abc-1', 'abc-3', 'abc-2'), true);
  assert.equal(shouldReloadForRemoteVersion('abc-1', '', null), false);
  assert.equal(shouldReloadForRemoteVersion('', 'abc-2', null), false);
});

test('fetchLatestRemoteVersion parses version.json and handles failures safely', async () => {
  const okFetch = (async () =>
    new Response(JSON.stringify({ version: 'deadbeef-123', builtAt: '2026-01-01T00:00:00Z' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as unknown as typeof fetch;

  assert.equal(await fetchLatestRemoteVersion(okFetch), 'deadbeef-123');

  const notFoundFetch = (async () =>
    new Response('Not found', { status: 404 })) as unknown as typeof fetch;
  assert.equal(await fetchLatestRemoteVersion(notFoundFetch), null);

  const errorFetch = (async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  assert.equal(await fetchLatestRemoteVersion(errorFetch), null);
});
