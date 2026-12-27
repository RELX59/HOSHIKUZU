'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

let APP_DIR = __dirname;
let PUBLIC_DIR = path.join(APP_DIR, 'public');
let DATA_DIR = path.join(APP_DIR, 'data');
let UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
let STATE_FILE = path.join(DATA_DIR, 'state.json');
let STATE_BACKUP = path.join(DATA_DIR, 'state.backup.json');

const HOST = '127.0.0.1';
const REMOTE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TOUCHGAL_ORIGIN = 'https://www.touchgal.pro';

let touchgalBridge = null;
let touchgalLogin = null;
const coverTasks = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const IMAGE_EXT = {
  png: 'png',
  jpeg: 'jpg',
  jpg: 'jpg',
  webp: 'webp',
  gif: 'gif',
  avif: 'avif',
  bmp: 'bmp',
};

const DEFAULT_CATEGORIES = [
  { id: 'cat_pure', name: '纯爱', color: '#ff8fb1' },
  { id: 'cat_school', name: '校园', color: '#7dd3fc' },
  { id: 'cat_fantasy', name: '奇幻', color: '#c084fc' },
  { id: 'cat_mystery', name: '悬疑', color: '#a3b3c9' },
  { id: 'cat_tear', name: '泣系', color: '#67e8f9' },
  { id: 'cat_daily', name: '日常', color: '#fbbf24' },
  { id: 'cat_scifi', name: '科幻', color: '#34d399' },
  { id: 'cat_comedy', name: '恋爱喜剧', color: '#fb7185' },
];

function defaultState() {
  return {
    version: 4,
    meta: {
      createdAt: new Date().toISOString(),
      owner: '',
      ratingScale: 5,
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    games: [],
  };
}

async function ensureDirs() {
  await fsp.mkdir(UPLOAD_DIR, { recursive: true });
}

let writeChain = Promise.resolve();

async function writeStateFile(state) {
  await ensureDirs();
  let previous = null;
  try {
    previous = await fsp.readFile(STATE_FILE);
  } catch {
    /* first run */
  }
  if (previous) {
    await fsp.writeFile(STATE_BACKUP, previous);
  }
  const tmp = STATE_FILE + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8');
  await fsp.rename(tmp, STATE_FILE);
}

function persist(state) {
  writeChain = writeChain.then(() => writeStateFile(state));
  return writeChain;
}

/* ---------------- 启动游戏的计时记录 ---------------- */
// 启动器只负责「什么时候开始、什么时候结束」，时长由这里算出后交给前端
// 记进 state；文件放在数据目录，避免重启后丢掉还没确认的记录。

let playLog = { active: [], completed: [] };
let playLogPath = '';
let playLogLoaded = false;

// 游戏进程监控：有些游戏（例如 Steam 版）被拉起后会自己退出、再由 Steam 重新启动真正的游戏进程，
// 只看启动时那个子进程的 exit 会几秒就停表。这里持续查看系统进程，直到相关进程全部消失才算结束。
const PLAY_WATCH_START_GRACE_MS = 30000;
const PLAY_WATCH_END_GRACE_MS = 3000;
const PLAY_WATCH_RESPAWN_DELAY_MS = 1500;
const PLAY_WATCH_SCRIPT = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$ErrorActionPreference = "SilentlyContinue"
while ($true) {
  $items = @()
  foreach ($p in [System.Diagnostics.Process]::GetProcesses()) {
    $fp = ""
    try { $fp = $p.MainModule.FileName } catch { }
    $items += [pscustomobject]@{ Id = $p.Id; Name = $p.ProcessName; Path = $fp }
  }
  ConvertTo-Json -InputObject $items -Compress
  Start-Sleep -Milliseconds 1000
}
`;
let playWatcher = null;
let playWatcherBuf = '';
let playWatcherTimer = null;
let playMissSince = new Map();
let playPersistAt = 0;
let playIdleHook = null;

function playLogFile() {
  return path.join(DATA_DIR, 'play-log.json');
}

function loadPlayLog() {
  const file = playLogFile();
  if (playLogLoaded && playLogPath === file) return;
  playLogPath = file;
  playLogLoaded = true;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed && Array.isArray(parsed.active) && Array.isArray(parsed.completed)) {
      playLog = { active: parsed.active, completed: parsed.completed };
    }
  } catch {
    /* first run */
  }
}

function savePlayLog() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(playLogFile(), JSON.stringify(playLog, null, 2), 'utf8');
  } catch {
    /* 计时记录写不进去不影响游戏启动 */
  }
}

function finalizePlaySession(sessionId, reason, endedAtOverride) {
  loadPlayLog();
  const index = playLog.active.findIndex((s) => s.id === sessionId);
  if (index < 0) return null;
  const session = playLog.active[index];
  playLog.active.splice(index, 1);
  playMissSince.delete(sessionId);
  let endedAt = new Date().toISOString();
  if (endedAtOverride) {
    const parsedEnd = Date.parse(endedAtOverride);
    const started = Date.parse(session.startedAt) || 0;
    if (Number.isFinite(parsedEnd)) endedAt = new Date(Math.max(parsedEnd, started)).toISOString();
  }
  const seconds = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(session.startedAt)) / 1000));
  const entry = {
    id: session.id,
    gameId: session.gameId,
    runId: session.runId || '',
    mode: session.mode === 'view' ? 'view' : 'story',
    startedAt: session.startedAt,
    endedAt,
    seconds,
    reason: reason || 'exit',
  };
  if (entry.seconds >= 1) {
    playLog.completed.unshift(entry);
    if (playLog.completed.length > 200) playLog.completed.length = 200;
  }
  savePlayLog();
  if (!playLog.active.length && typeof playIdleHook === 'function') {
    setTimeout(() => {
      if (playLog.active.length || typeof playIdleHook !== 'function') return;
      try { playIdleHook(); } catch { /* ignore */ }
    }, 0).unref?.();
  }
  return entry;
}

function playNormPath(value) {
  return String(value || '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
}

function playDirMatchable(dir) {
  const segs = dir.split('\\').filter(Boolean);
  if (segs.length < 3) return false;
  const last = segs[segs.length - 1];
  return !['desktop', 'downloads', 'documents', 'appdata', 'temp', 'windows', 'users', 'programdata', 'program files', 'program files (x86)'].includes(last);
}

// 这个快照里有没有属于该次游玩的进程：启动时的进程本身、同名 exe、同一目录里的 exe（启动器交接给真正的游戏）
function playSessionAlive(session, items) {
  if (!session) return false;
  const exe = String(session.exePath || '').trim();
  const ref = exe || String(session.path || '').trim();
  if (!ref) return false;
  const ext = path.extname(ref).toLowerCase();
  const isExe = ext === '.exe' || ext === '.com';
  const exeName = isExe ? path.basename(ref, path.extname(ref)).toLowerCase() : '';
  const dir = playNormPath(path.dirname(ref));
  const dirOk = playDirMatchable(dir);
  const pid = Number(session.pid) || 0;
  for (const item of items) {
    if (!item) continue;
    if (pid && Number(item.Id) === pid) return true;
    const name = String(item.Name || '').toLowerCase();
    const itemPath = playNormPath(item.Path);
    if (isExe && exeName && name === exeName) return true;
    if (itemPath && (itemPath === dir || itemPath.startsWith(dir + '\\'))) {
      if (isExe && exeName && name === exeName) return true;
      if (dirOk) return true;
    }
  }
  return false;
}

function stopPlayWatcher() {
  if (playWatcherTimer) {
    clearTimeout(playWatcherTimer);
    playWatcherTimer = null;
  }
  const child = playWatcher;
  playWatcher = null;
  playWatcherBuf = '';
  if (child) {
    try { child.kill(); } catch { /* ignore */ }
  }
}

function schedulePlayWatcher() {
  loadPlayLog();
  if (!playLog.active.length || playWatcher || playWatcherTimer) return;
  playWatcherTimer = setTimeout(() => {
    playWatcherTimer = null;
    loadPlayLog();
    if (playLog.active.length && !playWatcher) startPlayWatcher();
  }, PLAY_WATCH_RESPAWN_DELAY_MS);
  playWatcherTimer.unref?.();
}

function startPlayWatcher() {
  if (playWatcher) return;
  playWatcherBuf = '';
  let child;
  try {
    const encoded = Buffer.from(PLAY_WATCH_SCRIPT, 'utf16le').toString('base64');
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    schedulePlayWatcher();
    return;
  }
  playWatcher = child;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    if (playWatcher !== child) return;
    playWatcherBuf += chunk;
    let nl;
    while ((nl = playWatcherBuf.indexOf('\n')) >= 0) {
      const line = playWatcherBuf.slice(0, nl).trim();
      playWatcherBuf = playWatcherBuf.slice(nl + 1);
      if (line) handlePlaySnapshot(line);
    }
  });
  child.on('error', () => { /* exit 里会重新排程 */ });
  child.on('exit', () => {
    if (playWatcher === child) {
      playWatcher = null;
      playWatcherBuf = '';
    }
    schedulePlayWatcher();
  });
}

function ensurePlayWatcher() {
  if (process.platform !== 'win32') return;
  loadPlayLog();
  if (!playLog.active.length) {
    stopPlayWatcher();
    return;
  }
  if (playWatcher || playWatcherTimer) return;
  startPlayWatcher();
}

function handlePlaySnapshot(line) {
  let parsed;
  try { parsed = JSON.parse(line); } catch { return; }
  const items = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
  loadPlayLog();
  if (!playLog.active.length) {
    stopPlayWatcher();
    return;
  }
  const now = Date.now();
  let changed = false;
  for (const session of [...playLog.active]) {
    if (session.resumed) {
      if (playSessionAlive(session, items)) {
        session.resumed = false;
      } else if (session.sawAlive && session.lastSeenAt) {
        // 上次退出前已经看到过游戏进程：这次启动时它已经不在，就按最后看到它的时刻收尾
        finalizePlaySession(session.id, 'exit', session.lastSeenAt);
        continue;
      } else {
        session.resumed = false;
      }
    }
    if (playSessionAlive(session, items)) {
      if (!session.sawAlive) {
        session.sawAlive = true;
        changed = true;
      }
      if (playMissSince.has(session.id)) {
        playMissSince.delete(session.id);
        changed = true;
      }
      const iso = new Date(now).toISOString();
      if (session.lastSeenAt !== iso) {
        session.lastSeenAt = iso;
        changed = true;
      }
      continue;
    }
    if (!session.sawAlive) {
      // 刚启动：可能还在交接给平台/启动器（例如 Steam 重新拉起游戏）
      const began = Date.parse(session.startedAt || '') || now;
      if (now - began > PLAY_WATCH_START_GRACE_MS) {
        finalizePlaySession(session.id, 'not-started', session.startedAt || new Date(now).toISOString());
      }
      continue;
    }
    if (!playMissSince.has(session.id)) {
      playMissSince.set(session.id, now);
      continue;
    }
    if (now - playMissSince.get(session.id) >= PLAY_WATCH_END_GRACE_MS) {
      finalizePlaySession(session.id, 'exit', new Date(playMissSince.get(session.id)).toISOString());
    }
  }
  if (changed && playLog.active.length && now - playPersistAt > 2000) {
    playPersistAt = now;
    savePlayLog();
  }
  if (!playLog.active.length) stopPlayWatcher();
}

async function readStateFile(file) {
  try {
    const raw = await fsp.readFile(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.games) && Array.isArray(parsed.categories)) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

let bootState = null;
async function loadState() {
  if (bootState) return bootState;
  await ensureDirs();
  bootState = (await readStateFile(STATE_FILE)) || (await readStateFile(STATE_BACKUP));
  if (!bootState) {
    bootState = defaultState();
    await persist(bootState);
  }
  return bootState;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendText(res, status, text, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    ...headers,
  });
  res.end(text);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const err = new Error('请求体过大，请压缩图片后再上传');
        err.status = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req, limit = 12 * 1024 * 1024) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    const err = new Error('JSON 格式不正确');
    err.status = 400;
    throw err;
  }
}

function safeJoin(base, target) {
  const cleaned = target.replace(/^[/\\]+/, '');
  const resolved = path.resolve(base, cleaned);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

function looksLikeImage(buf, ext) {
  if (!buf || buf.length < 12) return false;
  if (ext === 'png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === 'jpg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === 'gif') return buf.slice(0, 3).toString('ascii') === 'GIF';
  if (ext === 'webp') return buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  if (ext === 'bmp') return buf.slice(0, 2).toString('ascii') === 'BM';
  if (ext === 'avif') {
    const brand = buf.slice(8, 12).toString('ascii');
    return buf.slice(4, 8).toString('ascii') === 'ftyp' && ['avif', 'avis', 'mif1', 'msf1'].includes(brand);
  }
  return false;
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function sniffImageExt(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return '';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 3).toString('ascii') === 'GIF') return 'gif';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  if (buf.slice(0, 2).toString('ascii') === 'BM') return 'bmp';
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.slice(8, 12).toString('ascii');
    if (['avif', 'avis', 'mif1', 'msf1'].includes(brand)) return 'avif';
  }
  return '';
}

function imageExtFromUrl(raw) {
  try {
    const ext = path.extname(new URL(raw).pathname).toLowerCase().replace('.', '');
    return ({ jpeg: 'jpg', jpg: 'jpg', png: 'png', webp: 'webp', gif: 'gif', avif: 'avif', bmp: 'bmp' })[ext] || '';
  } catch {
    return '';
  }
}

async function downloadRemoteImage(url, prefix) {
  if (!/^https?:\/\//i.test(String(url || ''))) throw new Error('图片地址不是 http(s)');
  const res = await fetch(url, {
    headers: { 'user-agent': REMOTE_UA, referer: TOUCHGAL_ORIGIN + '/' },
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`图片下载失败 HTTP ${res.status}`);
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared > 16 * 1024 * 1024) throw new Error('图片超过 16MB');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 16 * 1024 * 1024) throw new Error('图片超过 16MB');
  const ext = sniffImageExt(buf) || imageExtFromUrl(url);
  if (!ext || !looksLikeImage(buf, ext)) throw new Error('图片格式不支持');
  await ensureDirs();
  const name = `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  await fsp.writeFile(path.join(UPLOAD_DIR, name), buf);
  let original = name;
  try {
    original = decodeURIComponent(path.basename(new URL(url).pathname)) || name;
  } catch {
    /* keep generated name */
  }
  return { file: name, url: `/uploads/${name}`, name: original };
}

function parseSseJson(text) {
  const out = [];
  let buffer = '';
  for (const raw of String(text || '').split(/\r?\n/)) {
    let line = raw.replace(/^data:\s?/, '').trim();
    if (!line) continue;
    buffer += (buffer ? '\n' : '') + line;
    try {
      out.push(JSON.parse(buffer));
      buffer = '';
    } catch {
      /* wait for the rest of the JSON value */
    }
  }
  if (buffer.trim()) {
    try { out.push(JSON.parse(buffer)); } catch { /* ignore truncated tail */ }
  }
  return out;
}

async function fetchSearchGal(query) {
  let res;
  try {
    const form = new FormData();
    form.append('game', query);
    res = await fetch('https://cf.api.searchgal.top/gal', {
      method: 'POST',
      headers: {
        'user-agent': REMOTE_UA,
        origin: 'https://www.searchgal.top',
        referer: 'https://www.searchgal.top/',
      },
      body: form,
      signal: AbortSignal.timeout(45000),
    });
  } catch (err) {
    throw httpError(502, `SearchGal 请求失败：${err.message}`);
  }
  if (!res.ok) throw httpError(502, `SearchGal 返回 HTTP ${res.status}`);
  const text = await res.text();
  const events = parseSseJson(text);
  let total = 0;
  const platforms = [];
  for (const event of events) {
    if (event && Number.isFinite(Number(event.total))) total = Number(event.total);
    if (!event || !event.result) continue;
    const result = event.result;
    const items = Array.isArray(result.items)
      ? result.items
          .filter((item) => item && item.url)
          .map((item) => ({ name: String(item.name || ''), url: String(item.url) }))
      : [];
    if (!items.length && !result.name) continue;
    platforms.push({
      name: String(result.name || '未命名平台'),
      color: String(result.color || ''),
      tags: Array.isArray(result.tags) ? result.tags.map(String) : [],
      items,
      error: String(result.error || ''),
    });
  }
  return { ok: true, query, total: total || platforms.length, platforms };
}

async function bridgeJson(pathname, options = {}) {
  if (!touchgalBridge) {
    throw httpError(501, 'TouchGal 搜索/导入仅桌面版支持，请用 HOSHIKUZU.exe 启动');
  }
  if (!/^\/api\/[a-z0-9/_-]+(?:\?[^\s]*)?$/i.test(pathname)) {
    throw httpError(400, '非法的 TouchGal 接口路径');
  }
  let result;
  try {
    result = await touchgalBridge(pathname, options);
  } catch (err) {
    throw httpError(502, `TouchGal 浏览器桥失败：${err.message}`);
  }
  if (!result || typeof result.status !== 'number') {
    throw httpError(502, 'TouchGal 浏览器桥没有返回响应');
  }
  if (result.status !== 200) {
    const hint = result.status === 403 ? '（Cloudflare 拒绝了请求）' : '';
    throw httpError(502, `TouchGal 返回 HTTP ${result.status}${hint}`);
  }
  try {
    return JSON.parse(result.body);
  } catch {
    throw httpError(502, 'TouchGal 返回的不是 JSON，可能被 Cloudflare 拦截');
  }
}

// TouchGal 接口结果缓存：短时间内重复搜索、切换标签不再重复跨境请求。
const BRIDGE_CACHE_LIMIT = 300;
const bridgeCache = new Map();
const bridgeInflight = new Map();

async function bridgeJsonCached(pathname, options = {}, ttlMs = 5 * 60 * 1000) {
  const key = `${options.method || 'GET'} ${pathname} ${options.body || ''}`;
  const now = Date.now();
  const hit = bridgeCache.get(key);
  if (hit && hit.expires > now) return hit.data;
  const running = bridgeInflight.get(key);
  if (running) return running;
  const task = bridgeJson(pathname, options)
    .then((data) => {
      bridgeCache.set(key, { data, expires: Date.now() + ttlMs });
      if (bridgeCache.size > BRIDGE_CACHE_LIMIT) {
        const oldest = bridgeCache.keys().next().value;
        if (oldest !== undefined) bridgeCache.delete(oldest);
      }
      return data;
    })
    .finally(() => bridgeInflight.delete(key));
  bridgeInflight.set(key, task);
  return task;
}

function extractIntroImages(markdown) {
  const text = String(markdown || '');
  const found = [];
  const seen = new Set();
  const add = (raw) => {
    let url = String(raw || '').replace(/&amp;/gi, '&').trim();
    if (!/^https?:\/\//i.test(url) && !url.startsWith('//')) return;
    if (url.startsWith('//')) url = 'https:' + url;
    try { url = new URL(url, TOUCHGAL_ORIGIN + '/').href; } catch { return; }
    if (!seen.has(url)) {
      seen.add(url);
      found.push(url);
    }
  };
  const md = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/gi;
  let match;
  while ((match = md.exec(text))) add(match[1]);
  const html = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;
  while ((match = html.exec(text))) add(match[1]);
  return found;
}

function plainIntro(markdown) {
  return String(markdown || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/^::[\w-]+\{[^}]*\}\s*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

// 只取“游戏介绍”那一段：TouchGal 的 introduction 里还混着截图、PV、支持正版等小节。
function introOnlyText(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const heading = /^(#{1,6})\s*(.+?)\s*$/;
  const wanted = /(游戏介绍|游戏简介|故事介绍|故事简介|剧情介绍|剧情简介|作品介绍|作品简介|简介)/;
  let start = -1;
  let level = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const m = heading.exec(lines[i].trim());
    if (!m) continue;
    const title = m[2].replace(/[：:\s]+$/, '');
    if (wanted.test(title)) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  const picked = [];
  if (start >= 0) {
    for (let i = start; i < lines.length; i += 1) {
      const m = heading.exec(lines[i].trim());
      if (m && m[1].length <= level) break;
      picked.push(lines[i]);
    }
  } else {
    for (const line of lines) {
      if (heading.test(line.trim())) break;
      picked.push(line);
    }
  }
  return plainIntro(picked.join('\n'));
}

function plainComment(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

const STORAGE_NAMES = {
  user: '用户网盘',
  baidu: '百度网盘',
  aliyun: '阿里云盘',
  quark: '夸克网盘',
  '123pan': '123 云盘',
  lanzou: '蓝奏云',
  onedrive: 'OneDrive',
  googledrive: 'Google Drive',
  mega: 'MEGA',
  uc: 'UC 网盘',
  xunlei: '迅雷',
  tianyi: '天翼云盘',
  mobile: '移动云盘',
  '115': '115 网盘',
  pikpak: 'PikPak',
  terabox: 'TeraBox',
};

function buildTouchgalLinks(resources) {
  const links = [];
  const seen = new Set();
  for (const resource of Array.isArray(resources) ? resources : []) {
    for (const link of Array.isArray(resource && resource.links) ? resource.links : []) {
      const raw = String((link && link.content) || '');
      const urls = String(raw).match(/(?:https?:\/\/|magnet:\?)[^\s"'<>]+/gi) || [];
      for (let url of urls) {
        url = url.replace(/[)\]}>.,，。]+$/g, '');
        if (!/^(https?:\/\/|magnet:\?)/i.test(url) || seen.has(url)) continue;
        const parts = [];
        let hostLabel = '';
        try {
          const host = new URL(url).hostname.toLowerCase();
          if (host.includes('baidu.com')) hostLabel = '百度网盘';
          else if (host.includes('quark.cn')) hostLabel = '夸克网盘';
          else if (host.includes('aliyundrive.com') || host.includes('alipan.com')) hostLabel = '阿里云盘';
          else if (host.includes('139.com')) hostLabel = '139 云盘';
          else if (host.includes('xunlei.com')) hostLabel = '迅雷云盘';
          else if (host.includes('lanzou')) hostLabel = '蓝奏云';
          else if (host.includes('123pan.com') || host.includes('123684.com')) hostLabel = '123 云盘';
          else if (host.includes('uc.cn')) hostLabel = 'UC 网盘';
          else if (host.includes('mega.nz')) hostLabel = 'MEGA';
          else if (host.includes('pikpak')) hostLabel = 'PikPak';
          else if (host.includes('terabox')) hostLabel = 'TeraBox';
        } catch {
          /* ignore */
        }
        const storage = hostLabel || STORAGE_NAMES[link.storage] || (link.storage ? String(link.storage) : '下载链接');
        parts.push(storage);
        if (link.size) parts.push(String(link.size));
        if (link.code) parts.push(`提取码 ${link.code}`);
        if (link.password) parts.push(`解压 ${link.password}`);
        links.push({ id: `link_${crypto.randomBytes(4).toString('hex')}`, label: parts.join(' · '), url, download: Math.max(0, Number(link.download) || 0) });
        seen.add(url);
        break;
      }
    }
  }
  return links.slice(0, 100);
}

function buildTouchgalLinkDetails(resources) {
  const links = [];
  const seen = new Set();
  for (const resource of Array.isArray(resources) ? resources : []) {
    const resourceName = String((resource && (resource.name || resource.title)) || '').slice(0, 80);
    const resourceNote = plainComment((resource && (resource.note || resource.description)) || '').slice(0, 400);
    for (const link of Array.isArray(resource && resource.links) ? resource.links : []) {
      const raw = String((link && link.content) || '');
      const urls = String(raw).match(/(?:https?:\/\/|magnet:\?)[^\s"'<>]+/gi) || [];
      for (let url of urls) {
        url = url.replace(/[)\]}>.,，。]+$/g, '');
        if (!/^(https?:\/\/|magnet:\?)/i.test(url) || seen.has(url)) continue;
        const parts = [];
        let hostLabel = '';
        let host = '';
        try {
          host = new URL(url).hostname.toLowerCase();
          if (host.includes('baidu.com')) hostLabel = '百度网盘';
          else if (host.includes('quark.cn')) hostLabel = '夸克网盘';
          else if (host.includes('aliyundrive.com') || host.includes('alipan.com')) hostLabel = '阿里云盘';
          else if (host.includes('139.com')) hostLabel = '139 云盘';
          else if (host.includes('xunlei.com')) hostLabel = '迅雷云盘';
          else if (host.includes('lanzou')) hostLabel = '蓝奏云';
          else if (host.includes('123pan.com') || host.includes('123684.com')) hostLabel = '123 云盘';
          else if (host.includes('uc.cn')) hostLabel = 'UC 网盘';
          else if (host.includes('mega.nz')) hostLabel = 'MEGA';
          else if (host.includes('pikpak')) hostLabel = 'PikPak';
          else if (host.includes('terabox')) hostLabel = 'TeraBox';
          else if (host.includes('touchgal')) hostLabel = 'touchgal';
        } catch {
          /* ignore */
        }
        const storageRaw = String((link && link.storage) || '');
        const storage = hostLabel || STORAGE_NAMES[storageRaw] || storageRaw || '下载链接';
        const official = storageRaw === 'touchgal' || host.endsWith('touchgal.net') || host.endsWith('touchgal.ink') || host.endsWith('touchgal.pro');
        parts.push(storage);
        if (link.size) parts.push(String(link.size));
        if (link.code) parts.push(`提取码 ${link.code}`);
        if (link.password) parts.push(`解压 ${link.password}`);
        links.push({
          id: `link_${crypto.randomBytes(4).toString('hex')}`,
          url,
          label: parts.join(' · '),
          storage,
          size: String((link && link.size) || ''),
          code: String((link && link.code) || ''),
          password: String((link && link.password) || ''),
          download: Math.max(0, Number(link && link.download) || 0),
          description: resourceNote,
          resourceName,
          official,
        });
        seen.add(url);
        break;
      }
    }
  }
  links.sort((a, b) => Number(b.official) - Number(a.official) || b.download - a.download);
  return links.slice(0, 100);
}

async function importTouchgalGame(uniqueId) {
  // TouchGal 站点改版后旧接口 /api/patch* 全部 404：详情改用 /api/game，资源/评论/评价改用 /api/game/*。
  const patch = await bridgeJsonCached(`/api/game?uniqueId=${encodeURIComponent(uniqueId)}`, {}, 10 * 60 * 1000);
  if (!patch || !patch.id || !patch.name) throw httpError(502, 'TouchGal 详情数据不完整');

  const warnings = [];
  // 封面先直接用 TouchGal 的在线地址，等作品入库后再由前端调用 /api/touchgal/cover
  // 在后台缓存成本地文件，避免导入时卡在跨境大图下载上。
  const coverRemote = String(patch.banner || patch.image || '');
  const cover = coverRemote;

  // 简介图与网盘链接改为在线读取（/api/touchgal/extras），不再下载到启动器文件夹。
  const tags = Array.isArray(patch.tags)
    ? patch.tags.map((tag) => (typeof tag === 'string' ? tag : (tag && (tag.name || tag.tag)) || '')).filter(Boolean).slice(0, 12)
    : [];
  const touchgalRating = Number((patch.ratingSummary && (patch.ratingSummary.average ?? patch.ratingSummary.avg_overall)) || patch.averageRating || 0);
  const touchgalRatingCount = Math.max(0, Number((patch.ratingSummary && patch.ratingSummary.count) || 0));
  const touchgalHistogram = Array.isArray(patch.ratingSummary && patch.ratingSummary.histogram) ? patch.ratingSummary.histogram : [];
  const touchgalCommentCount = Math.max(0, Number((patch._count && patch._count.comment) || 0));
  const now = new Date().toISOString();
  const intro = introOnlyText(patch.introduction);
  const noteLines = [];
  if (intro) noteLines.push(intro);
  if (warnings.length) noteLines.push('', `导入提示：${warnings.join('；')}`);

  return {
    id: `tg_${uniqueId}`,
    title: String(patch.name),
    titleJa: '',
    titleEn: Array.isArray(patch.alias) ? String(patch.alias[0] || '') : '',
    originalTitle: Array.isArray(patch.alias) ? String(patch.alias[0] || '') : '',
    brand: String(patch.developer || patch.company || ''),
    releaseDate: '',
    cover,
    categories: [],
    tags,
    status: 'unplayed',
    rating: 0,
    notes: noteLines.join('\n').slice(0, 2600),
    links: [],
    launchPath: '',
    startedAt: '',
    finishedAt: '',
    sessions: [],
    reviews: [],
    albums: [],
    createdAt: now,
    updatedAt: now,
    meta: {
      source: 'touchgal',
      uniqueId,
      url: `https://www.touchgal.pro/${uniqueId}`,
      importedAt: now,
      warnings,
      coverRemote: /^https?:\/\//i.test(coverRemote) ? coverRemote : '',
      coverCached: false,
      touchgal: {
        uniqueId,
        url: `https://www.touchgal.pro/${uniqueId}`,
        rating: Number.isFinite(touchgalRating) ? Math.max(0, Math.min(10, Math.round(touchgalRating * 10) / 10)) : 0,
        count: touchgalRatingCount,
        ratingCount: touchgalRatingCount,
        histogram: touchgalHistogram,
        commentCount: touchgalCommentCount,
      },
    },
  };
}

function openUrl(url) {
  try {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
  } catch {
    /* ignore */
  }
}

function resolveShortcutTarget(shortcutPath, callback) {
  try {
    const escaped = String(shortcutPath).replace(/'/g, "''");
    const script = `$ErrorActionPreference = "SilentlyContinue"; $target = ''; try { $target = (New-Object -ComObject WScript.Shell).CreateShortcut('${escaped}').TargetPath } catch {}; [Console]::Out.Write([string]$target)`;
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.on('error', () => {});
    child.on('exit', () => {
      const target = out.trim();
      if (!target) return;
      try { callback(target); } catch { /* ignore */ }
    });
    const timer = setTimeout(() => { try { child.kill(); } catch { /* ignore */ } }, 8000);
    timer.unref?.();
  } catch {
    /* ignore */
  }
}

// 返回 { message, tracked, pid }。结束计时由进程监控负责，不再听启动子进程的 exit。
function launchTarget(target, onSpawnError) {
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    spawn('explorer.exe', [target], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    return { message: '已打开文件夹', tracked: false, pid: 0 };
  }
  const ext = path.extname(target).toLowerCase();
  const finish = () => {
    if (typeof onSpawnError === 'function') onSpawnError();
  };
  if (ext === '.exe' || ext === '.com') {
    const child = spawn(target, [], {
      cwd: path.dirname(target),
      stdio: 'ignore',
      windowsHide: false,
    });
    child.once('error', finish);
    return { message: '游戏已启动', tracked: true, pid: child.pid || 0 };
  }
  if (['.bat', '.cmd'].includes(ext)) {
    const child = spawn('cmd.exe', ['/c', target], {
      cwd: path.dirname(target),
      stdio: 'ignore',
      windowsHide: true,
    });
    child.once('error', finish);
    return { message: '游戏已启动', tracked: true, pid: child.pid || 0 };
  }
  if (['.lnk', '.url'].includes(ext)) {
    const escaped = target.replace(/'/g, "''");
    const cwd = path.dirname(target).replace(/'/g, "''");
    // -Wait 让 PowerShell 一直等到游戏结束，这样才知道这次玩了多久
    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', `Start-Process -FilePath '${escaped}' -WorkingDirectory '${cwd}' -Wait`], {
      cwd: path.dirname(target),
      stdio: 'ignore',
      windowsHide: true,
    });
    child.once('error', finish);
    return { message: '游戏已启动', tracked: true, pid: child.pid || 0 };
  }
  const err = new Error('仅支持 .exe / .bat / .lnk / .url 或文件夹');
  err.status = 400;
  throw err;
}

function revealPath(target, selectFile) {
  if (selectFile && fs.existsSync(target) && fs.statSync(target).isFile()) {
    spawn('explorer.exe', [`/select,${target}`], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('explorer.exe', [target], { detached: true, stdio: 'ignore' }).unref();
  }
}

async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, 'Method Not Allowed');
    return;
  }
  let relative = pathname === '/' ? '/index.html' : pathname;
  if (relative.endsWith('/')) relative += 'index.html';
  const filePath = safeJoin(PUBLIC_DIR, relative);
  if (!filePath) {
    sendText(res, 403, 'Forbidden');
    return;
  }
  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    sendText(res, 404, 'Not Found');
    return;
  }
  if (!stat.isFile()) {
    sendText(res, 404, 'Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': ['.html', '.js', '.css'].includes(ext)
      ? 'no-cache, no-store, must-revalidate'
      : 'public, max-age=3600',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res, pathname, url) {
  if (pathname === '/api/health') {
    sendJson(res, 200, { ok: true, app: 'hoshikuzu', now: new Date().toISOString() });
    return;
  }

  if (pathname === '/api/state') {
    if (req.method === 'GET') {
      const state = await loadState();
      sendJson(res, 200, state);
      return;
    }
    if (req.method === 'PUT') {
      const next = await readJson(req, 16 * 1024 * 1024);
      if (!next || typeof next !== 'object' || !Array.isArray(next.games) || !Array.isArray(next.categories)) {
        sendJson(res, 400, { error: '数据格式不正确' });
        return;
      }
      next.version = 4;
      if (!next.meta || typeof next.meta !== 'object') next.meta = {};
      next.meta.ratingScale = 5;
      next.updatedAt = new Date().toISOString();
      await persist(next);
      bootState = next;
      sendJson(res, 200, { ok: true, savedAt: next.updatedAt });
      return;
    }
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (pathname === '/api/searchgal' && req.method === 'GET') {
    const query = String(url.searchParams.get('q') || '').trim().slice(0, 80);
    if (!query) {
      sendJson(res, 400, { error: '请输入要搜索的作品名' });
      return;
    }
    const payload = await fetchSearchGal(query);
    sendJson(res, 200, payload);
    return;
  }

  if (pathname === '/api/touchgal/search' && req.method === 'POST') {
    const body = await readJson(req, 2 * 1024 * 1024);
    const query = String(body.q || '').trim().slice(0, 80);
    if (!query) {
      sendJson(res, 400, { error: '请输入要搜索的作品名' });
      return;
    }
    const limit = Math.max(1, Math.min(24, Number(body.limit) || 12));
    const payload = {
      queryString: JSON.stringify([{ type: 'keyword', mode: 'include', name: query }]),
      limit,
      searchOption: { searchInIntroduction: false, searchInAlias: true, searchInTag: false },
      page: 1,
      selectedType: 'all',
      selectedLanguage: 'all',
      selectedPlatform: 'all',
      sortField: 'resource_update_time',
      sortOrder: 'desc',
      selectedYears: ['all'],
      selectedMonths: ['all'],
      minRatingCount: 0,
    };
    const data = await bridgeJsonCached('/api/search', {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8', 'x-requested-with': 'kun-fetch' },
      body: JSON.stringify(payload),
    });
    const games = Array.isArray(data.galgames)
      ? data.galgames.map((game) => ({
          id: game.id,
          uniqueId: String(game.uniqueId || ''),
          name: String(game.name || ''),
          banner: String(game.banner || ''),
          view: Number(game.view) || 0,
          download: Number(game.download) || 0,
          type: Array.isArray(game.type) ? game.type : [],
          language: Array.isArray(game.language) ? game.language : [],
          platform: Array.isArray(game.platform) ? game.platform : [],
          averageRating: Number(game.averageRating) || 0,
          resourceCount: Number(game._count && game._count.resource) || 0,
          commentCount: Number(game._count && game._count.comment) || 0,
          url: game.uniqueId ? `https://www.touchgal.pro/${game.uniqueId}` : '',
        }))
      : [];
    sendJson(res, 200, { ok: true, query, total: Number(data.total) || games.length, games });
    return;
  }

  if (pathname === '/api/touchgal/comments' && req.method === 'GET') {
    const uniqueId = String(url.searchParams.get('uniqueId') || '').trim();
    const page = Math.max(1, Math.min(50, Number(url.searchParams.get('page')) || 1));
    const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit')) || 20));
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(uniqueId)) {
      sendJson(res, 400, { error: 'TouchGal 作品标识不合法' });
      return;
    }
    try {
      const patch = await bridgeJsonCached(`/api/game?uniqueId=${encodeURIComponent(uniqueId)}`, {}, 10 * 60 * 1000);
      if (!patch || !patch.id) {
        sendJson(res, 200, { ok: false, error: 'TouchGal 没有返回作品信息' });
        return;
      }
      const data = await bridgeJsonCached(`/api/game/comment?gameId=${encodeURIComponent(patch.id)}&page=${page}&limit=${limit}`, {}, 30 * 1000);
      if (typeof data === 'string') {
        sendJson(res, 200, { ok: false, needLogin: /登录/.test(data), error: data || '需要登录 TouchGal' });
        return;
      }
      if (!data || !Array.isArray(data.comments)) {
        sendJson(res, 200, { ok: false, needLogin: true, error: '需要登录 TouchGal 后才能查看评论' });
        return;
      }
      const comments = data.comments.map((item) => ({
        id: String(item.id || ''),
        content: plainComment(item.content || item.contentPreview || ''),
        author: String((item.user && item.user.name) || '匿名'),
        avatar: String((item.user && item.user.avatar) || ''),
        createdAt: String(item.created || ''),
        likeCount: Math.max(0, Number(item.likeCount) || 0),
        isSpoiler: Boolean(item.isSpoiler),
        replies: Array.isArray(item.reply)
          ? item.reply.map((reply) => ({
              id: String(reply.id || ''),
              content: plainComment(reply.content || ''),
              author: String((reply.user && reply.user.name) || '匿名'),
            }))
          : [],
      }));
      sendJson(res, 200, {
        ok: true,
        total: Math.max(0, Number(data.total) || comments.length),
        page: Math.max(1, Number(data.currentPage) || page),
        comments,
      });
    } catch (err) {
      const message = err && err.message ? err.message : '读取 TouchGal 评论失败';
      sendJson(res, 200, { ok: false, needLogin: /登录|401|403/.test(message), error: message });
    }
    return;
  }

  if (pathname === '/api/touchgal/ratings' && req.method === 'GET') {
    const uniqueId = String(url.searchParams.get('uniqueId') || '').trim();
    const page = Math.max(1, Math.min(50, Number(url.searchParams.get('page')) || 1));
    const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit')) || 20));
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(uniqueId)) {
      sendJson(res, 400, { error: 'TouchGal 作品标识不合法' });
      return;
    }
    try {
      const patch = await bridgeJsonCached(`/api/game?uniqueId=${encodeURIComponent(uniqueId)}`, {}, 10 * 60 * 1000);
      if (!patch || !patch.id) {
        sendJson(res, 200, { ok: false, error: 'TouchGal 没有返回作品信息' });
        return;
      }
      const data = await bridgeJsonCached(`/api/game/rating?gameId=${encodeURIComponent(patch.id)}&page=${page}&limit=${limit}`, {}, 5 * 60 * 1000);
      if (typeof data === 'string') {
        sendJson(res, 200, { ok: false, needLogin: /登录/.test(data), error: data || '需要登录 TouchGal' });
        return;
      }
      if (!data || !Array.isArray(data.ratings)) {
        sendJson(res, 200, { ok: false, needLogin: true, error: '需要登录 TouchGal 后才能查看游戏评价' });
        return;
      }
      const ratings = data.ratings.map((item) => ({
        id: String(item.id || ''),
        author: String((item.user && item.user.name) || '匿名'),
        avatar: String((item.user && item.user.avatar) || ''),
        recommend: item.recommend === true || item.recommend === 1,
        overall: Math.max(0, Math.min(10, Number(item.overall) || 0)),
        playStatus: String(item.playStatus || ''),
        summary: plainComment(item.shortSummary || ''),
        spoilerLevel: Number(item.spoilerLevel) || 0,
        likeCount: Math.max(0, Number(item.likeCount) || 0),
        createdAt: String(item.created || ''),
      }));
      sendJson(res, 200, {
        ok: true,
        total: Math.max(0, Number(data.total) || ratings.length),
        page,
        limit,
        ratings,
      });
    } catch (err) {
      const message = err && err.message ? err.message : '读取 TouchGal 游戏评价失败';
      sendJson(res, 200, { ok: false, needLogin: /登录|401|403/.test(message), error: message });
    }
    return;
  }

  if (pathname === '/api/touchgal/extras' && req.method === 'GET') {
    const uniqueId = String(url.searchParams.get('uniqueId') || '').trim();
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(uniqueId)) {
      sendJson(res, 400, { error: 'TouchGal 作品标识不合法' });
      return;
    }
    try {
      const patch = await bridgeJsonCached(`/api/game?uniqueId=${encodeURIComponent(uniqueId)}`, {}, 10 * 60 * 1000);
      if (!patch || !patch.id) {
        sendJson(res, 200, { ok: false, error: 'TouchGal 没有返回作品信息' });
        return;
      }
      let resources = [];
      try {
        resources = await bridgeJsonCached(`/api/game/resource?gameId=${encodeURIComponent(patch.id)}`, {}, 5 * 60 * 1000);
      } catch {
        resources = [];
      }
      const links = buildTouchgalLinkDetails(resources);
      const introImages = extractIntroImages(patch.introduction)
        .slice(0, 16)
        .map((raw) => {
          try {
            return new URL(raw, TOUCHGAL_ORIGIN + '/').href;
          } catch {
            return raw;
          }
        });
      sendJson(res, 200, { ok: true, links, introImages, intro: introOnlyText(patch.introduction), updatedAt: new Date().toISOString() });
    } catch (err) {
      const message = err && err.message ? err.message : '读取 TouchGal 在线资料失败';
      sendJson(res, 200, { ok: false, needLogin: /登录|401|403/.test(message), error: message });
    }
    return;
  }

  if (pathname === '/api/touchgal/cover' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    const raw = String(body.url || '').trim();
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      sendJson(res, 400, { error: '封面地址不合法' });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const isTouchgalImage = host === 'touchgaloss.com' || host.endsWith('.touchgaloss.com')
      || host.endsWith('.touchgal.pro') || host.endsWith('.touchgal.ink') || host.endsWith('.touchgal.net')
      || host === 'touchgal.pro' || host === 'touchgal.ink' || host === 'touchgal.net';
    if (!/^https?:$/.test(parsed.protocol) || !isTouchgalImage) {
      sendJson(res, 400, { error: '只缓存 TouchGal 的封面图' });
      return;
    }
    if (!coverTasks.has(raw)) {
      coverTasks.set(raw, downloadRemoteImage(raw, 'tgcover').finally(() => coverTasks.delete(raw)));
    }
    try {
      const saved = await coverTasks.get(raw);
      sendJson(res, 200, { ok: true, url: saved.url, name: saved.name });
    } catch (err) {
      sendJson(res, 200, { ok: false, error: (err && err.message) || '封面缓存失败' });
    }
    return;
  }

  if (pathname === '/api/touchgal/login' && req.method === 'POST') {
    if (!touchgalLogin) {
      sendJson(res, 501, { error: 'TouchGal 登录仅桌面版支持' });
      return;
    }
    try {
      await touchgalLogin();
      sendJson(res, 200, { ok: true });
    } catch (err) {
      sendJson(res, 502, { error: (err && err.message) || '打开 TouchGal 登录窗口失败' });
    }
    return;
  }

  if (pathname === '/api/touchgal/import' && req.method === 'POST') {
    const body = await readJson(req, 2 * 1024 * 1024);
    const uniqueId = String(body.uniqueId || '').trim();
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(uniqueId)) {
      sendJson(res, 400, { error: 'TouchGal 作品标识不合法' });
      return;
    }
    const state = await loadState();
    const existing = state.games.find((game) => game && game.meta && game.meta.source === 'touchgal' && game.meta.uniqueId === uniqueId);
    if (existing) {
      sendJson(res, 409, { error: '这部作品已经导入过了', gameId: existing.id });
      return;
    }
    const game = await importTouchgalGame(uniqueId);
    sendJson(res, 200, { ok: true, game });
    return;
  }

  if (pathname === '/api/upload' && req.method === 'POST') {
    const body = await readJson(req, 64 * 1024 * 1024);
    const match = /^data:image\/([a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(body.dataUrl || ''));
    if (!match) {
      sendJson(res, 400, { error: '仅支持底座为 base64 的图片' });
      return;
    }
    const ext = IMAGE_EXT[match[1].toLowerCase()];
    if (!ext) {
      sendJson(res, 415, { error: '支持 PNG / JPG / WEBP / GIF / AVIF / BMP 图片' });
      return;
    }
    const buf = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
    if (buf.length > 32 * 1024 * 1024) {
      sendJson(res, 413, { error: '单张图片不能超过 32MB' });
      return;
    }
    if (!looksLikeImage(buf, ext)) {
      sendJson(res, 415, { error: '图片内容与格式不符' });
      return;
    }
    await ensureDirs();
    const name = `img_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    await fsp.writeFile(path.join(UPLOAD_DIR, name), buf);
    sendJson(res, 201, { file: name, url: `/uploads/${name}`, size: buf.length });
    return;
  }

  if (pathname === '/api/delete-image' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    const name = String(body.file || '');
    if (!name || name !== path.basename(name) || name.includes('..')) {
      sendJson(res, 400, { error: '文件名不合法' });
      return;
    }
    const target = path.join(UPLOAD_DIR, name);
    try {
      await fsp.unlink(target);
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 404, { error: '文件不存在' });
    }
    return;
  }

  if (pathname === '/api/path-info' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    const target = String(body.path || '').trim();
    if (!target) {
      sendJson(res, 200, { exists: false });
      return;
    }
    try {
      const stat = await fsp.stat(target);
      sendJson(res, 200, {
        exists: true,
        isDirectory: stat.isDirectory(),
        name: path.basename(target),
      });
    } catch {
      sendJson(res, 200, { exists: false });
    }
    return;
  }

  if (pathname === '/api/download-image' && req.method === 'GET') {
    const query = new URL(req.url, 'http://127.0.0.1');
    const target = String(query.searchParams.get('url') || '');
    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      sendJson(res, 400, { error: '图片地址无效' });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'touchgaloss.com' ||
      host.endsWith('.touchgaloss.com') ||
      host === 'touchgal.pro' ||
      host.endsWith('.touchgal.pro') ||
      host === 'touchgal.ink' ||
      host.endsWith('.touchgal.ink') ||
      host === 'touchgal.net' ||
      host.endsWith('.touchgal.net');
    if (parsed.protocol !== 'https:' || !allowed) {
      sendJson(res, 400, { error: '只支持下载 TouchGal 的在线图片' });
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        headers: { 'user-agent': REMOTE_UA, referer: TOUCHGAL_ORIGIN + '/' },
        redirect: 'follow',
        signal: AbortSignal.timeout(45000),
      });
      if (!upstream.ok) throw new Error(`图片下载失败 HTTP ${upstream.status}`);
      const declared = Number(upstream.headers.get('content-length') || 0);
      if (declared > 16 * 1024 * 1024) throw new Error('图片超过 16MB');
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 16 * 1024 * 1024) throw new Error('图片超过 16MB');
      const ext = sniffImageExt(buf) || imageExtFromUrl(parsed.toString()) || 'jpg';
      let name = `touchgal-${Date.now().toString(36)}.${ext}`;
      try {
        const base = decodeURIComponent(path.basename(parsed.pathname)).replace(/[^\w.-]+/g, '_');
        if (base && /\.[a-z0-9]+$/i.test(base)) name = base.slice(-100);
      } catch {
        /* keep generated name */
      }
      const ascii = name.replace(/[^\x20-\x7e]+/g, '_');
      res.writeHead(200, {
        'Content-Type': MIME[`.${ext}`] || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(buf);
    } catch (err) {
      sendJson(res, 502, { error: err.message || '图片下载失败' });
    }
    return;
  }

  if (pathname === '/api/launch' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    const target = String(body.path || '').trim();
    if (!target || !fs.existsSync(target)) {
      sendJson(res, 404, { error: '路径不存在，请检查启动路径' });
      return;
    }
    loadPlayLog();
    const gameId = String(body.gameId || '').trim();
    const mode = body.mode === 'view' ? 'view' : 'story';
    const runId = String(body.runId || '').trim();
    // 同一部作品重复启动时，先把上一次的计时收尾
    if (gameId) {
      for (const stale of playLog.active.filter((s) => s.gameId === gameId)) {
        finalizePlaySession(stale.id, 'restart');
      }
    }
    const session = gameId
      ? {
          id: `play_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          gameId,
          runId,
          mode,
          path: target,
          startedAt: new Date().toISOString(),
          pid: 0,
          exePath: '',
          sawAlive: false,
          lastSeenAt: '',
        }
      : null;
    let launched;
    try {
      launched = launchTarget(target, session ? () => finalizePlaySession(session.id, 'spawn-failed', session.startedAt) : null);
    } catch (err) {
      sendJson(res, err.status || 500, { error: err.message || '启动失败' });
      return;
    }
    if (session) {
      session.pid = launched.pid || 0;
      const ext = path.extname(target).toLowerCase();
      if (ext === '.exe' || ext === '.com') session.exePath = target;
      playLog.active.push(session);
      savePlayLog();
      if (ext === '.lnk') {
        // 快捷方式解析出目标 exe，按目标进程名/目录跟踪真正被拉起的游戏
        resolveShortcutTarget(target, (resolved) => {
          if (!/\.(exe|com)$/i.test(resolved)) return;
          loadPlayLog();
          const active = playLog.active.find((s) => s.id === session.id);
          if (!active) return;
          active.exePath = resolved;
          savePlayLog();
        });
      }
      ensurePlayWatcher();
    }
    sendJson(res, 200, { ok: true, message: launched.message, session, tracked: launched.tracked });
    return;
  }

  if (pathname === '/api/play/stop' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    loadPlayLog();
    const sessionId = String(body.sessionId || '').trim();
    const gameId = String(body.gameId || '').trim();
    let entry = sessionId ? finalizePlaySession(sessionId, 'manual') : null;
    if (!entry && gameId) {
      for (const stale of playLog.active.filter((s) => s.gameId === gameId)) {
        entry = finalizePlaySession(stale.id, 'manual') || entry;
      }
    }
    sendJson(res, 200, { ok: true, entry });
    return;
  }

  if (pathname === '/api/play-log' && req.method === 'GET') {
    loadPlayLog();
    sendJson(res, 200, { ok: true, active: playLog.active, completed: playLog.completed });
    return;
  }

  if (pathname === '/api/play/ack' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    loadPlayLog();
    const ids = new Set((Array.isArray(body.ids) ? body.ids : []).map(String));
    if (ids.size) playLog.completed = playLog.completed.filter((e) => !ids.has(e.id));
    savePlayLog();
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/open-folder' && req.method === 'POST') {
    const body = await readJson(req, 1024 * 1024);
    const target = String(body.path || '').trim();
    if (!target || !fs.existsSync(target)) {
      sendJson(res, 404, { error: '路径不存在' });
      return;
    }
    revealPath(target, Boolean(body.selectFile));
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/restore-backup' && req.method === 'POST') {
    const body = await readJson(req, 300 * 1024 * 1024);
    const images = body && body.images && typeof body.images === 'object' ? body.images : {};
    const entries = Object.entries(images);
    if (entries.length > 2000) {
      sendJson(res, 400, { error: '备份里的图片太多，最多 2000 张' });
      return;
    }
    await ensureDirs();
    let written = 0;
    let skipped = 0;
    for (const [name, value] of entries) {
      if (!/^[A-Za-z0-9._-]{1,120}\.(avif|jpe?g|png|webp|gif)$/i.test(name) || name.includes('..')) {
        skipped += 1;
        continue;
      }
      const raw = String(value || '');
      const comma = raw.indexOf(',');
      const data = raw.startsWith('data:') && comma >= 0 ? raw.slice(comma + 1) : raw;
      let buf;
      try {
        buf = Buffer.from(data, 'base64');
      } catch {
        skipped += 1;
        continue;
      }
      if (!buf.length || buf.length > 40 * 1024 * 1024) {
        skipped += 1;
        continue;
      }
      const target = path.join(UPLOAD_DIR, name);
      const tmp = `${target}.part`;
      try {
        await fsp.writeFile(tmp, buf);
        await fsp.rename(tmp, target);
        written += 1;
      } catch {
        skipped += 1;
        try {
          await fsp.unlink(tmp);
        } catch {
          // 忽略清理失败
        }
      }
    }
    sendJson(res, 200, { ok: true, written, skipped });
    return;
  }

  if (pathname === '/api/reveal-data' && req.method === 'POST') {
    await ensureDirs();
    revealPath(DATA_DIR, false);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: '接口不存在' });
}

async function handleRequest(req, res) {
  let pathname = '/';
  try {
    const url = new URL(req.url, `http://${req.headers.host || HOST}`);
    pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname, url);
    } else if (pathname.startsWith('/uploads/')) {
      const name = path.basename(pathname.slice('/uploads/'.length));
      const filePath = path.join(UPLOAD_DIR, name);
      if (!name || name !== pathname.slice('/uploads/'.length)) {
        sendText(res, 403, 'Forbidden');
        return;
      }
      try {
        const stat = await fsp.stat(filePath);
        if (!stat.isFile()) throw new Error('not file');
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Content-Length': stat.size,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        sendText(res, 404, 'Not Found');
      }
    } else {
      await serveStatic(req, res, pathname);
    }
  } catch (err) {
    const status = err.status || 500;
    if (res.headersSent) {
      res.end();
      return;
    }
    if (status >= 500) console.error('[error]', err);
    sendJson(res, status, { error: err.message || '服务器内部错误' });
  }
}

function configurePaths(options = {}) {
  if (options.appDir) APP_DIR = path.resolve(options.appDir);
  PUBLIC_DIR = path.resolve(options.publicDir || path.join(APP_DIR, 'public'));
  DATA_DIR = path.resolve(options.dataDir || path.join(APP_DIR, 'data'));
  UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
  STATE_FILE = path.join(DATA_DIR, 'state.json');
  STATE_BACKUP = path.join(DATA_DIR, 'state.backup.json');
  bootState = null;
  writeChain = Promise.resolve();
  // 数据目录变了（测试里会在同一进程里反复启动）：下次 loadPlayLog 必须重新读文件
  playLogLoaded = false;
  playLogPath = '';
  playLog = { active: [], completed: [] };
  playMissSince.clear();
}

function listen(port, attempt = 0) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handleRequest);
    let settled = false;

    server.on('error', (err) => {
      if (!settled && err.code === 'EADDRINUSE' && port !== 0 && attempt < 20) {
        settled = true;
        server.close();
        listen(port + 1, attempt + 1).then(resolve, reject);
        return;
      }
      if (!settled) {
        settled = true;
        reject(err);
        return;
      }
      console.error('[server]', err.message);
    });

    server.listen(port, HOST, async () => {
      if (settled) return;
      settled = true;
      try {
        await ensureDirs();
        await loadState();
      } catch (err) {
        server.close();
        reject(err);
        return;
      }
      const actualPort = server.address().port;
      resolve({ server, port: actualPort, url: `http://${HOST}:${actualPort}` });
    });
  });
}

async function startServer(options = {}) {
  touchgalBridge = typeof options.touchgalBridge === 'function' ? options.touchgalBridge : null;
  touchgalLogin = typeof options.touchgalLogin === 'function' ? options.touchgalLogin : null;
  playIdleHook = typeof options.onPlayIdle === 'function' ? options.onPlayIdle : null;
  configurePaths(options);
  const requestedPort = Number(options.port);
  const port = Number.isFinite(requestedPort) && requestedPort >= 0 ? requestedPort : 4173;
  const result = await listen(port);

  if (!options.quiet) {
    console.log('');
    console.log('  ✦  星屑 Galgame 启动器  HOSHIKUZU');
    console.log(`     地址: ${result.url}`);
    console.log(`     数据: ${DATA_DIR}`);
    console.log(options.openBrowser ? '     关闭此窗口即可停止服务' : '');
    console.log('');
  }
  if (options.openBrowser) {
    setTimeout(() => openUrl(result.url), 350);
  }

  // 上次退出时还有未结束的游玩计时（例如关掉启动器时游戏还在跑）：继续看进程直到游戏关闭
  loadPlayLog();
  if (playLog.active.length) {
    for (const session of playLog.active) session.resumed = true;
    ensurePlayWatcher();
  }

  return {
    server: result.server,
    port: result.port,
    url: result.url,
    dataDir: DATA_DIR,
    hasActivePlaySessions() {
      loadPlayLog();
      return playLog.active.length > 0;
    },
    close() {
      stopPlayWatcher();
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, 1500);
        timer.unref();
        result.server.close(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}

function parseCli() {
  const argPort = process.argv.find((a) => a.startsWith('--port='));
  const parsed = Number(argPort ? argPort.split('=')[1] : process.env.PORT || 4173);
  return {
    port: Number.isFinite(parsed) ? parsed : 4173,
    openBrowser: !process.argv.includes('--no-open'),
  };
}

if (require.main === module) {
  const options = parseCli();
  startServer(options)
    .then((instance) => {
      const shutdown = () => {
        instance.close().then(() => process.exit(0));
        setTimeout(() => process.exit(0), 2000).unref();
      };
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('启动失败:', err.message);
      process.exitCode = 1;
    });
}

module.exports = { startServer, configurePaths, defaultState, introOnlyText };
