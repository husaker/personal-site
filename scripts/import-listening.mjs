import { readFile, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { createSign } from 'node:crypto';
import { makeSnapshot } from './listening-snapshot.mjs';

const defaultRoot = fileURLToPath(new URL('..', import.meta.url));
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const quote = name => `'${name.replaceAll("'", "''")}'`;

export async function importListeningHistory({ projectRoot = defaultRoot, fetchImpl = fetch, signal } = {}) {
  const root = projectRoot;
  const timeout = milliseconds => signal ? AbortSignal.any([signal, AbortSignal.timeout(milliseconds)]) : AbortSignal.timeout(milliseconds);
  let localEnv = {};
  try { localEnv = parseEnv(await readFile(resolve(root, '.env.local'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const envFile = process.env.SPOTIFY_ENV_FILE || localEnv.SPOTIFY_ENV_FILE;
  const sourceEnv = envFile ? parseEnv(await readFile(envFile, 'utf8')) : {};
  const env = { ...sourceEnv, ...localEnv, ...process.env };
  const sheetId = env.USER_SHEET_ID;
  if (!sheetId) throw new Error('Set USER_SHEET_ID in .env.local explicitly.');
  let account;
  if (env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) {
    try { account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON); }
    catch { throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON. No credentials were printed.'); }
  } else {
    const file = resolve(envFile ? dirname(resolve(envFile)) : root, env.GOOGLE_SERVICE_ACCOUNT_FILE || 'secrets/service_account.json');
    account = JSON.parse(await readFile(file, 'utf8'));
  }
  if (!account.client_email || !account.private_key) throw new Error('Service account credentials are incomplete.');
  const now = Math.floor(Date.now() / 1000);
  const input = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const assertion = `${input}.${createSign('RSA-SHA256').update(input).sign(account.private_key, 'base64url')}`;
  const response = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: timeout(30000) });
  if (!response.ok) throw new Error(`Google authentication failed (${response.status}). The current snapshot was kept.`);
  const { access_token: token } = await response.json();
  if (!token) throw new Error('Google authentication returned no access token. The current snapshot was kept.');
  async function get(path) {
    const res = await fetchImpl(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}${path}`, { headers: { authorization: `Bearer ${token}` }, signal: timeout(60000) });
    if (!res.ok) throw new Error(`Google Sheets read failed (${res.status}). The current snapshot was kept.`);
    return res.json();
  }
  async function sheetNames() { return (await get('?fields=sheets.properties.title')).sheets.map(sheet => sheet.properties.title); }
  const names = await sheetNames();
  const tabs = { log: ['log', 'A1:E'], tracks: ['__cache_tracks', 'A1:I'], artists: ['__cache_artists', 'A1:F'], albums: ['__cache_albums', 'A1:E'] };
  if (Object.values(tabs).some(([name]) => !names.includes(name))) throw new Error('The workbook is missing listening-log or metadata-cache worksheets.');
  const params = new URLSearchParams({ majorDimension: 'ROWS' });
  for (const [name, range] of Object.values(tabs)) params.append('ranges', `${quote(name)}!${range}`);
  if (names.includes('__app_state')) params.append('ranges', "'__app_state'!A2:A");
  const data = await get(`/values:batchGet?${params}`);
  const tables = Object.fromEntries(Object.keys(tabs).map((key, index) => [key, data.valueRanges?.[index]?.values || []]));
  const stateKeys = data.valueRanges?.[4]?.values || [];
  const status = {};
  for (const key of ['last_sync_at', 'reauth_required']) {
    const index = stateKeys.findIndex(row => row[0] === key);
    if (index < 0) continue;
    const value = await get(`/values/${encodeURIComponent(`'__app_state'!B${index + 2}`)}`);
    status[key] = value.values?.[0]?.[0] || '';
  }
  const snapshot = makeSnapshot(tables, status);
  if (!snapshot.plays.length) throw new Error(`No valid listening records found (${snapshot.localSnapshot.rowsRead} source rows, ${snapshot.localSnapshot.invalidRows} invalid). Date samples: ${JSON.stringify(tables.log.slice(1, 3).map(row => row[0]))}. The current snapshot was kept.`);
  const timestamps = snapshot.plays.map(play => play.playedAt).sort();
  const covers = snapshot.plays.filter(play => snapshot.tracks[play.trackId]?.coverUrl || snapshot.albums[snapshot.tracks[play.trackId]?.albumId]?.coverUrl).length;
  const output = resolve(root, 'data/dashboard.json');
  await mkdir(dirname(output), { recursive: true, mode: 0o700 });
  const temporary = `${output}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(snapshot), { mode: 0o600 });
    signal?.throwIfAborted();
    await rename(temporary, output);
  } finally { await rm(temporary, { force: true }); }
  return { snapshot, firstTimestamp: timestamps[0], lastTimestamp: timestamps.at(-1), coverCoverage: Math.round(covers / snapshot.plays.length * 100) };
}

async function main() {
  const { snapshot, firstTimestamp, lastTimestamp, coverCoverage } = await importListeningHistory();
  console.log(`Imported ${snapshot.plays.length.toLocaleString('en-GB')} listening records.`);
  console.log(`History: ${firstTimestamp} — ${lastTimestamp}`);
  console.log(`Metadata: ${Object.keys(snapshot.tracks).length} tracks, ${Object.keys(snapshot.artists).length} artists, ${Object.keys(snapshot.albums).length} albums.`);
  console.log(`Cover coverage: ${coverCoverage}% of recorded plays. Invalid rows skipped: ${snapshot.localSnapshot.invalidRows}.`);
  console.log(`Last collector sync: ${snapshot.lastSyncAt || 'not recorded'}. Saved a local snapshot; Google Sheets was not modified.`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
