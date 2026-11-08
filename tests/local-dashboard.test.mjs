import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { loadDashboard, localDashboard } from '../scripts/local-dashboard.mjs';

const fixture = () => ({ plays: [{ playedAt: '2026-01-01T00:00:00Z', trackId: 'a' }, { playedAt: '2026-01-01T00:00:00Z', trackId: 'a' }, { playedAt: '2026-01-01T00:03:00Z', trackId: 'a' }], tracks: {}, artists: {}, albums: {} });
function response() {
  return { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(body) { this.body = body; } };
}
function setup(file, refresh, preview = false) {
  let middleware;
  const server = { httpServer: new EventEmitter(), middlewares: { use(fn) { middleware = fn; } } };
  const plugin = localDashboard(file, { refresh });
  plugin[preview ? 'configurePreviewServer' : 'configureServer'](server);
  return { server, request: (res = response(), method = 'GET', url = '/api/dashboard', next = () => assert.fail('API skipped')) => middleware({ url, method }, res, next).then(() => res) };
}

test('serving a snapshot deduplicates timestamps without changing its source rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  const file = join(dir, 'dashboard.json');
  const raw = fixture();
  try {
    writeFileSync(file, JSON.stringify(raw));
    const data = loadDashboard(file);
    assert.equal(data.plays.length, 2);
    assert.equal(data.deduplication.removed, 1);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), raw);
  } finally { rmSync(dir, { recursive: true }); }
});

test('refresh runs on each page request, including preview, and never on server startup', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  try {
    for (const preview of [false, true]) {
      const file = join(dir, `snapshot-${preview}.json`);
      let calls = 0;
      const app = setup(file, async () => { calls++; writeFileSync(file, JSON.stringify(fixture())); }, preview);
      await Promise.resolve();
      assert.equal(calls, 0);
      for (let i = 1; i <= 2; i++) {
        const res = await app.request();
        assert.equal(res.statusCode, 200);
        assert.equal(JSON.parse(res.body).plays.length, 2);
        assert.equal(JSON.parse(res.body).stale, false);
        assert.equal(res.headers['Cache-Control'], 'no-store');
        assert.equal(calls, i);
      }
      app.server.httpServer.emit('close');
    }
  } finally { rmSync(dir, { recursive: true }); }
});

test('concurrent page loads share one pending import', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  try {
    const file = join(dir, 'dashboard.json');
    let release;
    const waiting = new Promise(resolve => { release = resolve; });
    let calls = 0;
    const app = setup(file, async () => { calls++; await waiting; writeFileSync(file, JSON.stringify(fixture())); });
    const first = app.request(), second = app.request();
    await Promise.resolve();
    assert.equal(calls, 1);
    release();
    for (const res of await Promise.all([first, second])) assert.equal(res.statusCode, 200);
    app.server.httpServer.emit('close');
  } finally { rmSync(dir, { recursive: true }); }
});

test('a failed refresh serves the last snapshot; a later page request recovers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  try {
    const file = join(dir, 'dashboard.json');
    const raw = JSON.stringify(fixture());
    writeFileSync(file, raw);
    let fail = true;
    const app = setup(file, async () => { if (fail) throw new Error('Google unavailable'); });
    assert.equal(JSON.parse((await app.request()).body).stale, true);
    assert.equal(readFileSync(file, 'utf8'), raw);
    fail = false;
    assert.equal(JSON.parse((await app.request()).body).stale, false);
    app.server.httpServer.emit('close');
  } finally { rmSync(dir, { recursive: true }); }
});

test('without Google or a snapshot the API reports 503; other routes and methods never import', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  try {
    let calls = 0;
    const app = setup(join(dir, 'missing.json'), async () => { calls++; throw new Error('Google unavailable'); });
    const res = await app.request();
    assert.equal(res.statusCode, 503);
    assert.match(JSON.parse(res.body).error, /no saved copy/);
    assert.equal(calls, 1);
    assert.equal((await app.request(response(), 'POST')).statusCode, 405);
    let passed = false;
    await app.request(response(), 'GET', '/about', () => { passed = true; });
    assert.equal(passed, true);
    assert.equal(calls, 1);
    app.server.httpServer.emit('close');
  } finally { rmSync(dir, { recursive: true }); }
});
