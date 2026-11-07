import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDashboard, localDashboard } from '../scripts/local-dashboard.mjs';

test('local API serves timestamp-deduplicated real data without modifying the snapshot', () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  const file = join(dir, 'dashboard.json');
  const raw = { plays: [{ playedAt: '2026-01-01T00:00:00Z', trackId: 'a' }, { playedAt: '2026-01-01T00:00:00Z', trackId: 'a' }, { playedAt: '2026-01-01T00:03:00Z', trackId: 'a' }], tracks: {}, artists: {}, albums: {} };
  try {
    writeFileSync(file, JSON.stringify(raw));
    const data = loadDashboard(file);
    assert.equal(data.plays.length, 2);
    assert.equal(data.deduplication.removed, 1);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), raw);
  } finally { rmSync(dir, { recursive: true }); }
});

test('missing snapshot reports unavailability instead of substituting demo data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'on-repeat-'));
  try {
    let middleware;
    localDashboard(join(dir, 'missing.json')).configureServer({ middlewares: { use(fn) { middleware = fn; } } });
    const response = { headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(body) { this.body = body; } };
    middleware({ url: '/api/dashboard', method: 'GET' }, response, () => assert.fail('API was skipped'));
    assert.equal(response.statusCode, 503);
    assert.match(JSON.parse(response.body).error, /No local listening snapshot/);
    assert.equal(response.headers['Cache-Control'], 'no-store');
    middleware({ url: '/api/dashboard', method: 'POST' }, response, () => assert.fail('API was skipped'));
    assert.equal(response.statusCode, 405);
    let passed = false;
    middleware({ url: '/about', method: 'GET' }, response, () => { passed = true; });
    assert.equal(passed, true);
  } finally { rmSync(dir, { recursive: true }); }
});
