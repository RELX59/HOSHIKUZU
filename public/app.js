'use strict';

/* ============================================================
   星屑 · 核心、游戏库与编辑表单
   ============================================================ */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));

const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatDate(value) {
  if (!value) return '—';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(value);
  return `${m[1]}.${m[2]}.${m[3]}`;
}

function shortDate(value) {
  if (!value) return '';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}/${m[2]}/${m[3]}` : String(value);
}

function yearOf(value) {
  if (!value) return '';
  const m = String(value).match(/^(\d{4})/);
  return m ? m[1] : '';
}

function fmtScore(n) {
  const num = Number(n) || 0;
  return num.toFixed(1);
}

/* 个人评分统一为 5 分制，保留 1 位小数（0.1 精度）。 */
function roundRating(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function fmtHours(n) {
  const num = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

/* 每日记录 / 自动计时的时长展示，精确到分钟：不足 1 小时显示「N 分」，否则「X 小时 Y 分」。 */
function fmtMinutes(totalMinutes) {
  const total = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (total < 60) return `${total} 分`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
}

/* 小时数 → 「N 分 / X 小时 Y 分」，供每日记录和最近游玩列表使用。 */
function fmtSessionHours(hours) {
  return fmtMinutes(Math.round((Number(hours) || 0) * 60));
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(blob);
  });
}

const STATUS = {
  unplayed: { label: '未开始', color: '#8b93a7', soft: 'rgba(139,147,167,.14)' },
  playing: { label: '进行中', color: '#5eead4', soft: 'rgba(94,234,212,.13)' },
  completed: { label: '已通关', color: '#ffd27a', soft: 'rgba(255,210,122,.13)' },
  replaying: { label: '再次游玩', color: '#7dd3fc', soft: 'rgba(125,211,252,.13)' },
  paused: { label: '搁置', color: '#b79cff', soft: 'rgba(183,156,255,.13)' },
  dropped: { label: '弃坑', color: '#ff6b81', soft: 'rgba(255,107,129,.13)' },
};
const STATUS_ORDER = ['unplayed', 'playing', 'completed', 'replaying', 'paused', 'dropped'];

// 排序：第一项是排序键，第二项是文案，第三项是默认方向（asc 正序 / desc 倒序）
const SORT_OPTIONS = [
  ['title', '游戏名称 A→Z', 'asc'],
  ['added', '添加时间 近→早', 'desc'],
  ['release', '发售日期 近→早', 'desc'],
  ['played', '游玩时间 近→早', 'desc'],
  ['finished', '通关时间 近→早', 'desc'],
  ['hours', '游玩时长 高→低', 'desc'],
  ['clears', '通关次数 高→低', 'desc'],
  ['rating', '我的评分 高→低', 'desc'],
  ['community', '社区评分 高→低', 'desc'],
];
const SORT_DEFAULT_DIR = Object.fromEntries(SORT_OPTIONS.map(([key, , dir]) => [key, dir]));

const CATEGORY_PALETTE = ['#ff8fb1', '#7dd3fc', '#c084fc', '#a3b3c9', '#67e8f9', '#fbbf24', '#34d399', '#fb7185', '#f472b6', '#93c5fd'];

// 分类分三块：游戏分类（题材/类型）、情节分类（剧情/内容要素）、角色分类（萌属性）
const CATEGORY_GROUPS = [
  { key: 'game', label: '游戏分类', hint: '题材与玩法类型' },
  { key: 'plot', label: '情节分类', hint: '剧情与内容要素' },
  { key: 'character', label: '角色分类', hint: '角色的萌属性' },
];
const CATEGORY_GROUP_KEYS = CATEGORY_GROUPS.map((g) => g.key);

// 游戏库的分类筛选默认只显示一行，超出部分折叠；这里只保存在页面内存里
const filterFold = Object.fromEntries(CATEGORY_GROUP_KEYS.map((key) => [key, false]));

// 老数据没有分组时，按名字猜一个合理的位置；猜不到的放进游戏分类
const CHARACTER_HINTS = ['萝莉', '御姐', '妹妹', '姐姐', '傲娇', '三无', '病娇', '兽耳', '女仆', '幼驯染', '青梅', '学妹', '学姐', '大小姐', '辣妹', '正太', '猫娘', '兔耳', '巨乳', '贫乳', '眼镜', '双马尾', '马尾', '黑长直', '短发', '长发', '白毛', '银发', '粉毛', '金发', '地雷系'];
const PLOT_HINTS = ['纯爱', '悬疑', '泣系', '日常', '剧情', '治愈', '致郁', '催泪', '猎奇', '后宫', '拔作', 'ntr'];

function inferCategoryGroup(name) {
  const n = String(name || '').toLowerCase();
  if (CHARACTER_HINTS.some((h) => n.includes(h))) return 'character';
  if (PLOT_HINTS.some((h) => n.includes(h))) return 'plot';
  return 'game';
}

// fromVersion < 3 的旧存档里情节分类曾被合并进游戏分类，这里按名字还原
function normalizeCategoryGroup(group, name, fromVersion = 0) {
  if (fromVersion < 3) {
    const n = String(name || '').toLowerCase();
    if (group === 'game' && PLOT_HINTS.some((h) => n.includes(h))) return 'plot';
  }
  return CATEGORY_GROUP_KEYS.includes(group) ? group : inferCategoryGroup(name);
}

function categoryGroupLabel(group) {
  const meta = CATEGORY_GROUPS.find((g) => g.key === group);
  return meta ? meta.label : '游戏分类';
}

// [{ key, label, hint, items: [category...] }]
function categoryGroups() {
  return CATEGORY_GROUPS.map((group) => ({
    ...group,
    items: state ? state.categories.filter((c) => (c.group || 'game') === group.key) : [],
  }));
}

const DEFAULT_CATEGORIES = [
  { id: 'cat_pure', name: '纯爱', color: '#ff8fb1', group: 'plot' },
  { id: 'cat_school', name: '校园', color: '#7dd3fc', group: 'game' },
  { id: 'cat_fantasy', name: '奇幻', color: '#c084fc', group: 'game' },
  { id: 'cat_mystery', name: '悬疑', color: '#a3b3c9', group: 'plot' },
  { id: 'cat_tear', name: '泣系', color: '#67e8f9', group: 'plot' },
  { id: 'cat_daily', name: '日常', color: '#fbbf24', group: 'plot' },
  { id: 'cat_scifi', name: '科幻', color: '#34d399', group: 'game' },
  { id: 'cat_comedy', name: '恋爱喜剧', color: '#fb7185', group: 'game' },
];

const APP_VERSION = '1.5.0';

/* ---------------- state ---------------- */

let state = null;
let ui = {
  view: 'library',
  search: '',
  catFilters: { game: [], plot: [], character: [] },
  status: 'all',
  brand: 'all',
  brandMenu: false,
  brandQuery: '',
  sort: 'added',
  sortDir: 'desc',
  layout: 'grid',
  detailId: null,
  detailTab: 'overview',
  cgSearch: '',
  cgGame: 'all',
};

let saveTimer = null;
let saveInFlight = false;
let savePending = false;
let dirty = false;
let editor = null;
let lastFocusBeforeModal = null;

function normalizeImage(img) {
  return {
    id: img && img.id ? String(img.id) : uid('img'),
    file: img && img.file ? String(img.file) : '',
    name: img && img.name ? String(img.name) : '',
    caption: img && img.caption ? String(img.caption) : '',
    favorite: Boolean(img && img.favorite),
    addedAt: (img && img.addedAt) || new Date().toISOString(),
  };
}

function normalizeAlbum(album) {
  return {
    id: album && album.id ? String(album.id) : uid('album'),
    name: album && album.name ? String(album.name) : '未命名相册',
    description: album && album.description ? String(album.description) : '',
    images: Array.isArray(album && album.images) ? album.images.map(normalizeImage) : [],
    createdAt: (album && album.createdAt) || new Date().toISOString(),
  };
}

function normalizeGame(game, legacyScale = false) {
  const g = game || {};
  const meta = g.meta && typeof g.meta === 'object' ? { ...g.meta } : {};
  const rawRating = Number(g.rating) || 0;
  let rating = clamp(roundRating(legacyScale ? rawRating / 2 : rawRating), 0, 5);
  // 旧版 TouchGal 导入会把社区评分写进个人 rating；迁移时把它拆到
  // meta.touchgal，个人评分从 0 开始，避免把第三方评分冒充成自己的评分。
  if (legacyScale && meta.source === 'touchgal' && !meta.touchgal && rawRating > 0) {
    meta.touchgal = {
      uniqueId: String(meta.uniqueId || ''),
      url: String(meta.url || ''),
      rating: clamp(roundRating(rawRating), 0, 10),
      count: 0,
    };
    rating = 0;
  }
  const legacyAlt = String(g.originalTitle || '');
  const looksJapanese = /[\u3040-\u30ff]/.test(legacyAlt);
  const sessionList = Array.isArray(g.sessions)
    ? g.sessions
        .filter(Boolean)
        .map((s) => ({
          id: s.id || uid('session'),
          date: String(s.date || todayStr()),
          hours: Math.max(0, Number(s.hours) || 0),
          startTime: String(s.startTime || ''),
          endTime: String(s.endTime || ''),
          note: String(s.note || ''),
          run: String(s.run || ''),
          auto: s.auto === true,
        }))
    : [];
  const runList = Array.isArray(g.runs)
    ? g.runs
        .filter(Boolean)
        .map((r) => ({
          id: r.id ? String(r.id) : uid('run'),
          manual: r.manual === true,
          hours: Math.max(0, Number(r.hours) || 0),
          playSeconds: Math.max(0, Number(r.playSeconds) || 0),
          completed: r.completed === true,
          startedAt: String(r.startedAt || ''),
          finishedAt: String(r.finishedAt || ''),
          launches: Array.isArray(r.launches)
            ? r.launches
                .filter(Boolean)
                .map((o) => ({
                  start: String(o.start || ''),
                  end: String(o.end || ''),
                  seconds: Math.max(0, Number(o.seconds) || 0),
                }))
            : [],
        }))
    : [];
  // 旧存档迁移：没有按次数分组时，把每日记录并成第一次游玩；
  // 旧的「只记总时长」并成一次手动总时长游玩。
  if (!runList.length) {
    const legacyManual = g.manualHours === true || Number(g.manualHoursTotal) > 0;
    if (legacyManual || sessionList.length) {
      runList.push({
        id: uid('run'),
        manual: legacyManual,
        hours: legacyManual ? Math.max(0, Number(g.manualHoursTotal) || 0) : 0,
        startedAt: String(g.startedAt || ''),
        finishedAt: String(g.finishedAt || ''),
      });
    }
  }
  if (sessionList.length) {
    const firstRun = runList.length ? runList[0].id : '';
    for (const s of sessionList) {
      if (!runList.some((r) => r.id === s.run)) s.run = firstRun;
    }
  }
  return {
    id: g.id ? String(g.id) : uid('game'),
    title: String(g.title || '未命名作品'),
    titleJa: String(g.titleJa || (looksJapanese ? legacyAlt : '')),
    titleEn: String(g.titleEn || (looksJapanese ? '' : legacyAlt)),
    originalTitle: legacyAlt,
    brand: String(g.brand || ''),
    releaseDate: String(g.releaseDate || ''),
    cover: String(g.cover || ''),
    categories: Array.isArray(g.categories) ? [...new Set(g.categories.map(String))] : [],
    meta,
    tags: Array.isArray(g.tags) ? g.tags.map(String) : [],
    status: STATUS[g.status] ? g.status : 'unplayed',
    rating,
    notes: String(g.notes || ''),
    links: Array.isArray(g.links)
      ? g.links
          .filter((l) => l && l.url)
          .map((l) => ({
            id: l.id || uid('link'),
            label: String(l.label || '下载链接'),
            url: String(l.url),
            download: Math.max(0, Number(l.download) || 0),
          }))
      : [],
    launchPath: String(g.launchPath || ''),
    // 启动模式：story = 剧情性游玩（记游玩次数），view = 鉴赏性游玩（只累计总时长）
    launchMode: g.launchMode === 'view' ? 'view' : 'story',
    viewSeconds: Math.max(0, Number(g.viewSeconds) || 0),
    startedAt: String(g.startedAt || ''),
    finishedAt: String(g.finishedAt || ''),
    sessions: sessionList,
    // 游玩记录按「第几次游玩」分组；每次游玩可以单独选「只记总时长」
    runs: runList,
    reviews: Array.isArray(g.reviews)
      ? g.reviews
          .filter(Boolean)
          .map((r) => ({
            id: r.id || uid('review'),
            author: String(r.author || '匿名'),
            score: clamp(roundRating(legacyScale ? (Number(r.score) || 0) / 2 : r.score), 0, 5),
            text: String(r.text || ''),
            createdAt: r.createdAt || new Date().toISOString(),
          }))
      : [],
    albums: Array.isArray(g.albums) ? g.albums.map(normalizeAlbum) : [],
    createdAt: g.createdAt || new Date().toISOString(),
    updatedAt: g.updatedAt || new Date().toISOString(),
  };
}

function normalizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const legacyScale = Number(s.version) < 2;
  const categories = Array.isArray(s.categories) && s.categories.length
    ? s.categories
        .filter((c) => c && c.name)
        .map((c, i) => ({
          id: c.id ? String(c.id) : uid('cat'),
          name: String(c.name),
          color: /^#[0-9a-f]{6}$/i.test(String(c.color || '')) ? String(c.color) : CATEGORY_PALETTE[i % CATEGORY_PALETTE.length],
          group: normalizeCategoryGroup(c.group, c.name, Number(s.version) || 0),
        }))
    : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  const brands = [];
  const brandSeen = new Set();
  const pushBrand = (name, id, createdAt) => {
    const n = String(name || '').trim();
    if (!n) return;
    const k = n.toLowerCase();
    if (brandSeen.has(k)) return;
    brandSeen.add(k);
    brands.push({
      id: id ? String(id) : uid('brand'),
      name: n,
      createdAt: createdAt || new Date().toISOString(),
    });
  };
  if (Array.isArray(s.brands)) {
    for (const b of s.brands) {
      if (typeof b === 'string') pushBrand(b);
      else if (b && b.name) pushBrand(b.name, b.id, b.createdAt);
    }
  }
  // 老数据没有 brands 列表：把作品里出现过的会社补进档案，只补一次
  for (const g of Array.isArray(s.games) ? s.games : []) {
    if (g) pushBrand(g.brand);
  }
  return {
    version: 4,
    meta: {
      createdAt: (s.meta && s.meta.createdAt) || new Date().toISOString(),
      owner: (s.meta && s.meta.owner) || '',
      ratingScale: 5,
    },
    categories,
    brands,
    games: Array.isArray(s.games) ? s.games.filter(Boolean).map((game) => normalizeGame(game, legacyScale)) : [],
  };
}

function findGame(id) {
  return state ? state.games.find((g) => g.id === id) : null;
}

function categoryById(id) {
  return state ? state.categories.find((c) => c.id === id) : null;
}

function runSessionHours(game, run) {
  return (game.sessions || [])
    .filter((s) => s.run === run.id)
    .reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
}

// 一次游玩的实际时长：手动填的总时长，或该次每日记录之和 + 自动计时
function runHours(game, run) {
  if (!run) return 0;
  if (run.manual) return Math.max(0, Number(run.hours) || 0);
  return runSessionHours(game, run) + Math.max(0, Number(run.playSeconds) || 0) / 3600;
}

// 累计时长包含「鉴赏性游玩」的时长（只计时间，不产生游玩次数）
function gameHours(game) {
  const plays = (game.runs || []).reduce((sum, run) => sum + runHours(game, run), 0);
  const viewing = Math.max(0, Number(game.viewSeconds) || 0) / 3600;
  return plays + viewing;
}

// 每部作品的平均每次游玩时长（没有游玩次数时为 0）
function gameAvgHours(game) {
  const count = playCount(game);
  return count ? gameHours(game) / count : 0;
}

// 游玩次数 = 记录了几次游玩（每次游玩是一个 run，可单独选只记总时长）
function playCount(game) {
  return (game.runs || []).length;
}

function totalPlayCount() {
  return state ? state.games.reduce((sum, g) => sum + playCount(g), 0) : 0;
}

function latestRun(game) {
  const runs = game && game.runs ? game.runs : [];
  return runs.length ? runs[runs.length - 1] : null;
}

function communityRating(game) {
  const tg = game && game.meta && game.meta.touchgal;
  return tg ? clamp(Number(tg.rating) || 0, 0, 10) : 0;
}

// 我的评分配色：绿 / 黄 / 红 / 蓝紫渐变
function myRatingTone(value) {
  const v = Number(value) || 0;
  if (v <= 0) return 'none';
  if (v < 4.0) return 'green';
  if (v < 4.5) return 'yellow';
  if (v < 4.8) return 'red';
  return 'aurora';
}

function lastPlayed(game) {
  const dates = [];
  (game.sessions || []).forEach((s) => {
    if (s.date) dates.push(s.date);
  });
  (game.runs || []).forEach((run) => {
    if (run.finishedAt) dates.push(run.finishedAt);
  });
  dates.sort();
  return dates.length ? dates[dates.length - 1] : game.startedAt || '';
}

function cgCount(game) {
  return (game.albums || []).reduce((sum, a) => sum + a.images.length, 0);
}

function allCgCount() {
  return state ? state.games.reduce((sum, g) => sum + cgCount(g), 0) : 0;
}

function allReviewCount() {
  return state ? state.games.reduce((sum, g) => sum + (g.reviews || []).length, 0) : 0;
}

function reviewAverage(game) {
  const scored = (game.reviews || []).filter((r) => r.score > 0);
  if (!scored.length) return 0;
  return scored.reduce((sum, r) => sum + r.score, 0) / scored.length;
}

function mediaUrl(ref) {
  const s = String(ref || '').trim();
  if (!s) return '';
  if (/^data:image\//i.test(s)) return s;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return s;
  return `/uploads/${s}`;
}

function safeUrl(url) {
  const s = String(url || '').trim();
  if (/^https?:\/\//i.test(s) || /^magnet:\?/i.test(s)) return s;
  return '';
}

function setSaveStatus(kind, text) {
  const chip = $('#save-chip');
  const label = $('#save-status');
  if (!chip || !label) return;
  chip.classList.remove('saving', 'saved', 'error');
  if (kind) chip.classList.add(kind);
  label.textContent = text;
}

async function api(path, options = {}) {
  const opts = { method: options.method || 'GET', headers: {} };
  if (options.body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(options.body);
  }
  const res = await fetch(path, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error((data && data.error) || `请求失败 (${res.status})`);
  }
  return data;
}

function markDirty() {
  dirty = true;
  setSaveStatus('saving', '正在保存…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 350);
}

async function flushSave() {
  if (!state) return;
  if (saveInFlight) {
    savePending = true;
    return;
  }
  saveInFlight = true;
  try {
    await api('/api/state', { method: 'PUT', body: state });
    dirty = false;
    setSaveStatus('saved', `已保存 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`);
  } catch (err) {
    setSaveStatus('error', '保存失败，请检查服务');
    toast(`保存失败：${err.message}`, 'error');
  } finally {
    saveInFlight = false;
    if (savePending) {
      savePending = false;
      flushSave();
    }
  }
}

/* ---------------- toast / dialogs ---------------- */

function toast(message, type = 'success', duration = 2600) {
  const root = $('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const iconName = type === 'error' ? 'x' : type === 'info' ? 'spark' : 'check';
  el.innerHTML = `${icon(iconName)}<span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 240);
  }, duration);
}

function syncBodyLock() {
  const hasModal = Boolean($('#modal-root').children.length);
  const hasPrompt = Boolean($('#prompt-root').children.length);
  const hasLightbox = Boolean($('#lightbox-root').children.length);
  document.body.classList.toggle('locked', hasModal || hasPrompt || hasLightbox);
}

function askText(options = {}) {
  return new Promise((resolve) => {
    const {
      title = '请输入',
      description = '',
      value = '',
      placeholder = '',
      confirmText = '确定',
      required = true,
      maxlength = 40,
    } = options;
    const root = $('#prompt-root');
    root.innerHTML = `
      <div class="prompt-backdrop" id="prompt-backdrop">
        <form class="prompt" id="prompt-form" autocomplete="off">
          <h3>${esc(title)}</h3>
          ${description ? `<p>${esc(description)}</p>` : '<p></p>'}
          <input class="input" id="prompt-input" maxlength="${maxlength}" value="${esc(value)}" placeholder="${esc(placeholder)}">
          <div class="prompt-error" id="prompt-error"></div>
          <div class="prompt-foot">
            <button type="button" class="btn ghost small" id="prompt-cancel">取消</button>
            <button type="submit" class="btn primary small">${esc(confirmText)}</button>
          </div>
        </form>
      </div>`;
    syncBodyLock();
    const close = (result) => {
      root.innerHTML = '';
      syncBodyLock();
      resolve(result);
    };
    const form = $('#prompt-form');
    const input = $('#prompt-input');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (required && !v) {
        $('#prompt-error').textContent = '内容不能为空';
        input.focus();
        return;
      }
      close(v || null);
    });
    $('#prompt-cancel', root).addEventListener('click', () => close(null));
    $('#prompt-backdrop', root).addEventListener('click', (e) => {
      if (e.target.id === 'prompt-backdrop') close(null);
    });
    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  });
}

function askConfirm(options = {}) {
  return new Promise((resolve) => {
    const {
      title = '确认操作',
      message = '',
      confirmText = '删除',
      danger = true,
      cancelText = '取消',
    } = options;
    const root = $('#prompt-root');
    root.innerHTML = `
      <div class="prompt-backdrop" id="prompt-backdrop">
        <div class="prompt" role="alertdialog">
          <h3>${esc(title)}</h3>
          <p>${esc(message)}</p>
          <div class="prompt-foot">
            <button type="button" class="btn ghost small" id="prompt-cancel">${esc(cancelText)}</button>
            <button type="button" class="btn ${danger ? 'danger' : 'primary'} small" id="prompt-confirm">${esc(confirmText)}</button>
          </div>
        </div>
      </div>`;
    syncBodyLock();
    const close = (result) => {
      root.innerHTML = '';
      syncBodyLock();
      resolve(result);
    };
    $('#prompt-cancel', root).addEventListener('click', () => close(false));
    $('#prompt-confirm', root).addEventListener('click', () => close(true));
    $('#prompt-backdrop', root).addEventListener('click', (e) => {
      if (e.target.id === 'prompt-backdrop') close(false);
    });
  });
}

/* ---------------- cover art ---------------- */

function placeholderCover(game) {
  const title = String((game && game.title) || '未命名');
  const h = hashStr(`${(game && game.id) || ''}${title}`) % 360;
  const glyph = Array.from(title.replace(/[《》「」『』\s·]/g, ''))[0] || '未';
  let seed = h + 7;
  let stars = '';
  for (let i = 0; i < 7; i += 1) {
    seed = (seed * 9301 + 49297) % 233280;
    const x = ((seed / 233280) * 100).toFixed(1);
    seed = (seed * 9301 + 49297) % 233280;
    const y = ((seed / 233280) * 62 + 4).toFixed(1);
    seed = (seed * 9301 + 49297) % 233280;
    const op = (0.25 + (seed / 233280) * 0.6).toFixed(2);
    stars += `<span class="ph-star" style="left:${x}%;top:${y}%;opacity:${op}"></span>`;
  }
  return `
    <div class="ph" style="--h:${h}" aria-hidden="true">
      <span class="ph-brand">${esc((game && game.brand) || 'HOSHIKUZU')}</span>
      <span class="ph-moon"></span>
      <span class="ph-glyph">${esc(glyph)}</span>
      ${stars}
    </div>`;
}

function coverMarkup(game) {
  const ref = mediaUrl(game.cover);
  if (ref) {
    return `<img src="${esc(ref)}" alt="${esc(game.title)} 封面" loading="lazy" draggable="false">`;
  }
  return placeholderCover(game);
}

/* ---------------- modal plumbing ---------------- */

function openModal(html) {
  lastFocusBeforeModal = document.activeElement;
  const root = $('#modal-root');
  root.innerHTML = html;
  syncBodyLock();
}

function closeModal() {
  if (editorBrandOpen) setEditorBrandMenu(false);
  const root = $('#modal-root');
  if (!root) return;
  // 从详情页打开的编辑页是叠在详情之上的独立一层：关掉它时回到详情，而不是把详情一起关掉
  const stack = document.getElementById('editor-stack');
  if (stack) {
    stack.remove();
    syncBodyLock();
    return;
  }
  root.innerHTML = '';
  syncBodyLock();
  if (lastFocusBeforeModal && typeof lastFocusBeforeModal.focus === 'function') {
    try { lastFocusBeforeModal.focus({ preventScroll: true }); } catch { /* ignore */ }
  }
}

// 详情页开着时把编辑页叠在最上层，否则按普通弹窗打开
function mountEditor(html) {
  const root = $('#modal-root');
  if (!root) return;
  if (document.querySelector('.detail-modal')) {
    const stack = document.createElement('div');
    stack.id = 'editor-stack';
    stack.innerHTML = html;
    root.appendChild(stack);
    syncBodyLock();
    return;
  }
  openModal(html);
}

/* ---------------- router / shell ---------------- */

function updateNav() {
  $$('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.nav === ui.view);
  });
}

function updateSidebarSummary() {
  if (!state) return;
  const count = state.games.length;
  const cleared = state.games.filter((g) => g.status === 'completed').length;
  const cgs = allCgCount();
  const countEl = $('#side-count');
  const clearedEl = $('#side-cleared');
  const cgEl = $('#side-cg');
  if (countEl) countEl.textContent = count;
  if (clearedEl) clearedEl.textContent = cleared;
  if (cgEl) cgEl.textContent = cgs;
}

function renderView() {
  if (!state) return;
  updateNav();
  updateSidebarSummary();
  const titles = {
    library: '游戏库',
    discover: '搜索下载',
    cg: 'CG 画廊',
    stats: '游玩统计',
    settings: '设置',
  };
  document.title = `${titles[ui.view] || '游戏库'} · 星屑 Galgame 启动器`;
  if (ui.view === 'library') renderLibrary();
  else if (ui.view === 'discover' && typeof renderDiscoverPage === 'function') renderDiscoverPage();
  else if (ui.view === 'cg') renderCGPage();
  else if (ui.view === 'stats') renderStatsPage();
  else if (ui.view === 'settings') renderSettingsPage();
}

function setView(view) {
  if (!['library', 'discover', 'cg', 'stats', 'settings'].includes(view)) return;
  ui.view = view;
  ui.detailId = null;
  closeLightbox();
  closeModal();
  if (view !== 'library') ui.search = '';
  if (view !== 'cg') ui.cgSearch = '';
  $('#view').innerHTML = '<div class="skeleton-grid">' + Array.from({ length: 8 }, () => '<div class="skeleton"></div>').join('') + '</div>';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  requestAnimationFrame(renderView);
}

/* ---------------- library ---------------- */

function pageHead(eyebrow, title, sub, actions = '') {
  return `
    <header class="page-head">
      <div>
        <div class="eyebrow">${esc(eyebrow)}</div>
        <h1>${title}</h1>
        <p class="page-sub">${sub}</p>
      </div>
      <div class="page-actions">${actions}</div>
    </header>`;
}

function libraryStats() {
  const games = state.games;
  const cleared = games.filter((g) => g.status === 'completed').length;
  const rated = games.filter((g) => g.rating > 0);
  const avg = rated.length ? rated.reduce((a, g) => a + g.rating, 0) / rated.length : 0;
  const hours = games.reduce((sum, g) => sum + gameHours(g), 0);
  const cgs = allCgCount();
  return { count: games.length, cleared, avg, hours, cgs };
}

function renderLibrary() {
  const stats = libraryStats();
  const games = state.games;
  const cats = state.categories;
  const catRows = CATEGORY_GROUPS.map((group) => {
    const items = cats.filter((c) => (c.group || 'game') === group.key);
    if (!items.length) return '';
    const selected = Array.isArray(ui.catFilters[group.key]) ? ui.catFilters[group.key] : [];
    const open = !!filterFold[group.key];
    const chips = items
      .map((c) => {
        const count = games.filter((g) => g.categories.includes(c.id)).length;
        return `<button type="button" class="chip ${selected.includes(c.id) ? 'active' : ''}" data-action="filter-category" data-group="${group.key}" data-cat="${esc(c.id)}">
          <span class="chip-dot" style="--c:${esc(c.color)}"></span>${esc(c.name)}<span class="chip-count">${count}</span>
        </button>`;
      })
      .join('');
    return `<div class="filter-row filter-row-fold" data-group="${group.key}">
      <span class="filter-label">${group.label}</span>
      <div class="filter-chips ${open ? 'expanded' : ''}" data-group="${group.key}">
        <button type="button" class="chip ${selected.length ? '' : 'active'}" data-action="filter-category" data-group="${group.key}" data-cat="all">全部<span class="chip-count">${games.length}</span></button>
        ${chips}
      </div>
      <button type="button" class="filter-more" data-action="toggle-filter-more" data-group="${group.key}" aria-expanded="${open}" hidden>${open ? '收起' : '展开全部'}</button>
    </div>`;
  }).join('');

  const headActions = `
    <button type="button" class="btn ghost" data-action="load-demo" ${games.length ? '' : 'data-primary-cta="1"'}>
      ${icon('spark')} 示例数据
    </button>
    <button type="button" class="btn primary" data-action="add-game">
      ${icon('plus')} 添加游戏
    </button>`;

  const brands = brandGroups();
  // 分类/会社被删除或改名后，残留的筛选值会让库看起来空空如也，这里自动回到「全部」
  CATEGORY_GROUPS.forEach((group) => {
    const list = ui.catFilters[group.key];
    if (!Array.isArray(list)) {
      ui.catFilters[group.key] = [];
      return;
    }
    const kept = list.filter((id) => cats.some((c) => c.id === id));
    if (kept.length !== list.length) ui.catFilters[group.key] = kept;
  });
  if (ui.brand !== 'all' && !brands.some((b) => b.key === ui.brand)) ui.brand = 'all';
  // 离开库页或在别处重绘时，面板保持收起，避免留下悬空的浮层
  if (ui.brandMenu) {
    ui.brandMenu = false;
    ui.brandQuery = '';
  }
  const brandCurrent = brands.find((b) => b.key === ui.brand);

  const statusOptions = [['all', '全部状态'], ...STATUS_ORDER.map((s) => [s, STATUS[s].label])]
    .map(([v, label]) => `<option value="${v}" ${ui.status === v ? 'selected' : ''}>${label}</option>`)
    .join('');
  const sortOptions = SORT_OPTIONS.map(([v, label]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${label}</option>`).join('');
  $('#view').innerHTML = `
    ${pageHead('MY COLLECTION', '游戏库 <em>·</em> 收藏室', '整理每一部作品、每一段心动的轨迹。', headActions)}
    <section class="stat-strip">
      <div class="stat-card" style="--glow:rgba(255,127,168,.26)">
        <div class="stat-label">收藏作品</div>
        <div class="stat-value">${stats.count}<small>部</small></div>
        <div class="stat-foot">${stats.count ? `其中 ${games.filter((g) => g.status === 'playing').length} 部正在游玩` : '等待第一部作品'}</div>
      </div>
      <div class="stat-card" style="--glow:rgba(255,210,122,.24)">
        <div class="stat-label">已通关</div>
        <div class="stat-value">${stats.cleared}<small>部</small></div>
        <div class="stat-foot">${stats.count ? `通关率 ${Math.round((stats.cleared / stats.count) * 100)}%` : '—'}</div>
      </div>
      <div class="stat-card" style="--glow:rgba(126,231,221,.2)">
        <div class="stat-label">游玩时长</div>
        <div class="stat-value">${fmtHours(stats.hours)}<small>小时</small></div>
        <div class="stat-foot">收藏 ${stats.cgs} 张 CG</div>
      </div>
    </section>

    <section class="library-shell">
      <div class="toolbar">
        <div class="search-box">
          ${icon('search')}
          <input class="input" id="lib-search" type="search" placeholder="搜索标题、会社、标签…" value="${esc(ui.search)}" autocomplete="off" spellcheck="false">
          <kbd>Ctrl K</kbd>
        </div>
        <select class="select" id="lib-status" aria-label="按状态筛选">${statusOptions}</select>
        <select class="select" id="lib-sort" aria-label="排序方式">${sortOptions}</select>
        <button type="button" class="sort-dir-btn ${ui.sortDir}" data-action="toggle-sort-dir" title="切换正序 / 倒序" aria-label="切换正序或倒序">
          <span class="sort-dir-arrow">${ui.sortDir === 'asc' ? '↑' : '↓'}</span><span class="sort-dir-label">${ui.sortDir === 'asc' ? '正序' : '倒序'}</span>
        </button>
        <div class="segmented" role="group" aria-label="视图切换">
          <button type="button" class="${ui.layout === 'grid' ? 'active' : ''}" data-action="set-layout" data-layout="grid" title="网格视图">${icon('grid')}</button>
          <button type="button" class="${ui.layout === 'list' ? 'active' : ''}" data-action="set-layout" data-layout="list" title="列表视图">${icon('chart')}</button>
        </div>
      </div>
      ${catRows}
      ${games.length ? `<div class="filter-row">
        <span class="filter-label">会社</span>
        <div class="brand-picker" id="brand-picker">
          <button type="button" class="brand-trigger ${ui.brand !== 'all' ? 'active' : ''}" data-action="toggle-brand-menu" aria-haspopup="listbox" aria-expanded="false">
            ${icon('filter')}
            <span class="brand-trigger-name" id="brand-trigger-name">${esc(brandCurrent ? brandCurrent.name : '全部会社')}</span>
            <span class="brand-trigger-count" id="brand-trigger-count">${brandCurrent ? brandCurrent.count : games.length}</span>
            ${icon('chevron-down', 'brand-trigger-arrow')}
          </button>
          <div class="brand-panel" id="brand-panel" role="listbox" aria-label="按会社筛选" hidden>
            <div class="brand-panel-head">
              ${icon('search', 'brand-panel-search-icon')}
              <input class="brand-search" id="brand-search" type="search" placeholder="搜索会社…" autocomplete="off" spellcheck="false">
            </div>
            <div class="brand-list" id="brand-list">${brandListMarkup()}</div>
            <div class="brand-panel-foot">按首字母排序 · 共 ${brands.length} 家会社</div>
          </div>
        </div>
      </div>` : ''}
      <div class="results-head">
        <span class="results-count" id="results-count">共 <strong>${games.length}</strong> 部作品</span>
        <span class="results-note" id="results-note"></span>
      </div>
      <div id="game-grid" class="game-grid ${ui.layout === 'list' ? 'list' : ''}"></div>
    </section>`;

  applyFilters();
  syncFilterFold(true);
  updateSidebarSummary();
}

// 分类筛选只保留一行：有被折住的内容才出现「展开全部」，选中的分类落到第二行以后时自动展开
function syncFilterFold(initial = false) {
  $$('.filter-row-fold').forEach((row) => {
    const box = $('.filter-chips', row);
    const more = $('.filter-more', row);
    if (!box || !more) return;
    const group = row.dataset.group;
    box.classList.remove('expanded');
    const active = $('.chip.active', box);
    const overflowing = box.scrollHeight > box.clientHeight + 1;
    // 折起来也放得下时没有可展开的内容，按钮不出现，状态也归位
    if (!overflowing) filterFold[group] = false;
    const boxRect = box.getBoundingClientRect();
    const hiddenActive = Boolean(active) && active.getBoundingClientRect().bottom > boxRect.top + box.clientHeight + 1;
    if (initial && overflowing && hiddenActive) filterFold[group] = true;
    const open = Boolean(filterFold[group]);
    box.classList.toggle('expanded', open);
    more.hidden = !overflowing;
    more.textContent = open ? '收起' : '展开全部';
    more.setAttribute('aria-expanded', String(open));
  });
}

function brandKey(game) {
  const raw = String((game && game.brand) || '').trim();
  return raw || '__none__';
}

const brandCollator = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' });

// 首字母排序用的键：去掉「」·《》之类的引导标点，避免符号把会社排到最前面
function brandSortKey(name) {
  return String(name || '').replace(/^[\s\p{P}\p{S}]+/u, '') || String(name || '');
}

function brandGroups() {
  // 筛选列表以「会社档案」为准：刚在设置里添加、还没有作品的会社也要立刻出现
  const rows = brandCatalogue().map((b) => ({ key: b.name, name: b.name, count: b.count }));
  const none = state.games.filter((g) => brandKey(g) === '__none__').length;
  if (none) rows.push({ key: '__none__', name: '未填写会社', count: none });
  return rows.sort((a, b) => {
    if (a.key === '__none__') return 1;
    if (b.key === '__none__') return -1;
    return brandCollator.compare(brandSortKey(b.name), brandSortKey(a.name));
  });
}

// 设置页的会社档案：所有已建档的会社（含暂时没有作品的），带作品数
function brandCatalogue() {
  const counts = new Map();
  for (const g of state.games) {
    const key = brandKey(g);
    if (key === '__none__') continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const seen = new Set();
  const rows = [];
  for (const b of state.brands || []) {
    const name = String((b && b.name) || '').trim();
    if (!name) continue;
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    rows.push({ id: (b && b.id) || '', name, count: counts.get(name) || 0 });
  }
  for (const [name, count] of counts) {
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    rows.push({ id: '', name, count });
  }
  return rows.sort((a, b) => brandCollator.compare(brandSortKey(a.name), brandSortKey(b.name)));
}

function brandByName(name) {
  const k = String(name || '').trim().toLowerCase();
  return (state.brands || []).find((b) => String(b.name).toLowerCase() === k) || null;
}

// 会社选择面板的列表：全部 + 各家会社（按首字母排序，可搜索）
function brandListMarkup() {
  const brands = brandGroups();
  const q = String(ui.brandQuery || '').trim().toLowerCase();
  const hit = brands.filter((b) => !q || b.name.toLowerCase().includes(q));
  const rows = [
    `<button type="button" class="brand-item ${ui.brand === 'all' ? 'on' : ''}" data-action="filter-brand" data-brand="all" role="option" aria-selected="${ui.brand === 'all'}">
      <span class="brand-item-name">全部会社</span>
      <span class="brand-item-count">${state.games.length}</span>
      ${ui.brand === 'all' ? icon('check', 'brand-item-check') : ''}
    </button>`,
    ...hit.map(
      (b) => `<button type="button" class="brand-item ${ui.brand === b.key ? 'on' : ''}" data-action="filter-brand" data-brand="${esc(b.key)}" role="option" aria-selected="${ui.brand === b.key}" title="${esc(b.name)}">
      <span class="brand-item-name">${esc(b.name)}</span>
      <span class="brand-item-count">${b.count}</span>
      ${ui.brand === b.key ? icon('check', 'brand-item-check') : ''}
    </button>`,
    ),
  ];
  return `${rows.join('')}${hit.length ? '' : '<div class="brand-empty">没有匹配的会社</div>'}`;
}

function syncBrandTrigger() {
  const brands = brandGroups();
  const cur = brands.find((b) => b.key === ui.brand);
  const trigger = $('#brand-trigger-name');
  const count = $('#brand-trigger-count');
  const btn = $('[data-action="toggle-brand-menu"]');
  if (trigger) trigger.textContent = cur ? cur.name : '全部会社';
  if (count) count.textContent = String(cur ? cur.count : state.games.length);
  if (btn) {
    btn.classList.toggle('active', ui.brand !== 'all');
    btn.setAttribute('aria-expanded', ui.brandMenu ? 'true' : 'false');
  }
}

function setBrandMenu(open) {
  ui.brandMenu = !!open;
  if (!open) ui.brandQuery = '';
  const panel = $('#brand-panel');
  const btn = $('[data-action="toggle-brand-menu"]');
  if (panel) panel.hidden = !open;
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  const list = $('#brand-list');
  if (list) list.innerHTML = brandListMarkup();
  const q = $('#brand-search');
  if (q) {
    q.value = ui.brandQuery;
    if (open) setTimeout(() => q.focus(), 30);
  }
  if (open) positionLibraryBrandPanel();
}

// 筛选行变多后，会社浮层向下打开可能超出视口：空间不够就向上翻，必要时压缩列表高度
function positionLibraryBrandPanel() {
  const panel = $('#brand-panel');
  if (!panel || panel.hidden) return;
  panel.classList.remove('drop-up');
  const list = $('#brand-list');
  if (list) list.style.maxHeight = '';
  let rect = panel.getBoundingClientRect();
  if (rect.bottom <= window.innerHeight - 8) return;
  panel.classList.add('drop-up');
  rect = panel.getBoundingClientRect();
  if (rect.top < 8 && list) {
    const listRect = list.getBoundingClientRect();
    list.style.maxHeight = `${Math.max(96, listRect.height - (8 - rect.top))}px`;
  }
}

/* ---- 编辑弹窗的会社选择器：从已有会社里选，也能就地新建 ---- */
let editorBrandOpen = false;
let editorBrandQuery = '';

function editorBrandCurrent() {
  const h = $('#ed-brand');
  return h ? String(h.value || '') : '';
}

function editorBrandRowsMarkup() {
  const brands = brandCatalogue();
  const q = String(editorBrandQuery || '').trim();
  const ql = q.toLowerCase();
  const cur = editorBrandCurrent();
  const hit = brands.filter((b) => !ql || b.name.toLowerCase().includes(ql));
  const rows = [];
  if (cur && !brands.some((b) => b.name === cur)) {
    rows.push(
      `<button type="button" class="brand-item on" data-action="pick-editor-brand" data-brand="${esc(cur)}" data-label="${esc(cur)}" role="option" aria-selected="true">
        <span class="brand-item-name">${esc(cur)}</span>${icon('check', 'brand-item-check')}
      </button>`,
    );
  }
  rows.push(
    `<button type="button" class="brand-item ${cur ? '' : 'on'}" data-action="pick-editor-brand" data-brand="" data-label="未填写会社" role="option" aria-selected="${cur ? 'false' : 'true'}">
      <span class="brand-item-name brand-item-na">未填写会社</span>${cur ? '' : icon('check', 'brand-item-check')}
    </button>`,
  );
  for (const b of hit) {
    const on = cur === b.name;
    rows.push(
      `<button type="button" class="brand-item ${on ? 'on' : ''}" data-action="pick-editor-brand" data-brand="${esc(b.name)}" data-label="${esc(b.name)}" role="option" aria-selected="${on}" title="${esc(b.name)}">
        <span class="brand-item-name">${esc(b.name)}</span><span class="brand-item-count">${b.count}</span>${on ? icon('check', 'brand-item-check') : ''}
      </button>`,
    );
  }
  if (!hit.length) {
    rows.push(`<div class="brand-empty">${q ? '没有匹配的会社' : '还没有会社，请到「设置 → 会社管理」添加'}</div>`);
  }
  return rows.join('');
}

function renderEditorBrandList() {
  const list = $('#ed-brand-list');
  if (list) list.innerHTML = editorBrandRowsMarkup();
}

function ensureEditorBrandPanel() {
  let panel = $('#ed-brand-panel');
  if (panel) return panel;
  panel = document.createElement('div');
  panel.id = 'ed-brand-panel';
  panel.className = 'brand-panel brand-combo-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'listbox');
  panel.innerHTML = `
    <div class="brand-panel-head">
      ${icon('search', 'brand-panel-search-icon')}
      <input class="brand-search" id="ed-brand-search" type="text" placeholder="搜索会社…" autocomplete="off" spellcheck="false">
    </div>
    <div class="brand-list" id="ed-brand-list"></div>
    <div class="brand-panel-foot">点一家会社直接选中；要新增或删除会社，请到「设置 → 会社管理」</div>`;
  document.body.appendChild(panel);
  return panel;
}

function positionEditorBrandPanel() {
  const panel = $('#ed-brand-panel');
  const btn = $('#ed-brand-btn');
  if (!panel || !btn || panel.hidden) return;
  const r = btn.getBoundingClientRect();
  const width = Math.max(Math.round(r.width), 272);
  panel.style.width = `${width}px`;
  panel.style.left = `${Math.min(Math.max(12, Math.round(r.left)), Math.max(12, window.innerWidth - width - 12))}px`;
  const list = $('#ed-brand-list');
  const below = window.innerHeight - r.bottom - 14;
  const above = r.top - 14;
  const openBelow = below >= 200 || below >= above;
  const chrome = panel.offsetHeight - (list ? list.offsetHeight : 0);
  const room = Math.max(110, (openBelow ? below : above) - chrome - 8);
  if (list) list.style.maxHeight = `${Math.min(312, Math.round(room))}px`;
  const h = panel.offsetHeight || 300;
  let top = openBelow ? r.bottom + 8 : Math.max(12, r.top - h - 8);
  top = Math.min(top, Math.max(12, window.innerHeight - h - 12));
  panel.style.top = `${Math.round(Math.max(12, top))}px`;
}

function setEditorBrandMenu(open) {
  editorBrandOpen = !!open;
  if (!open) editorBrandQuery = '';
  const btn = $('#ed-brand-btn');
  if (btn) btn.setAttribute('aria-expanded', open && editorBrandOpen ? 'true' : 'false');
  if (!open) {
    const panel = $('#ed-brand-panel');
    if (panel) panel.hidden = true;
    return;
  }
  const panel = ensureEditorBrandPanel();
  panel.hidden = false;
  renderEditorBrandList();
  const search = $('#ed-brand-search');
  if (search) search.value = '';
  const trigger = $('#ed-brand-btn');
  if (trigger) {
    try { trigger.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* ignore */ }
  }
  positionEditorBrandPanel();
  if (search) setTimeout(() => search.focus(), 30);
}

function setEditorBrandValue(value, label) {
  const v = String(value || '').trim();
  const hidden = $('#ed-brand');
  const shown = $('#ed-brand-value');
  if (hidden) hidden.value = v;
  if (shown) {
    shown.textContent = v ? label || v : '未填写会社';
    shown.classList.toggle('empty', !v);
  }
}

window.addEventListener('resize', () => {
  if (editorBrandOpen) setEditorBrandMenu(false);
  syncFilterFold();
});

document.addEventListener(
  'scroll',
  (e) => {
    if (!editorBrandOpen) return;
    const panel = $('#ed-brand-panel');
    if (panel && e.target instanceof Node && panel.contains(e.target)) return;
    setEditorBrandMenu(false);
  },
  true,
);

function filteredGames() {
  const q = ui.search.trim().toLowerCase();
  let games = state.games.filter((g) => {
    for (const group of CATEGORY_GROUP_KEYS) {
      const selected = Array.isArray(ui.catFilters[group]) ? ui.catFilters[group] : [];
      if (selected.length && !selected.some((id) => g.categories.includes(id))) return false;
    }
    if (ui.status !== 'all' && g.status !== ui.status) return false;
    if (ui.brand !== 'all' && brandKey(g) !== ui.brand) return false;
    if (!q) return true;
    const catNames = g.categories.map((id) => (categoryById(id) || {}).name || '').join(' ');
    const haystack = [g.title, g.titleJa, g.titleEn, g.originalTitle, g.brand, g.tags.join(' '), catNames, g.notes].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  const values = {
    title: (g) => g.title,
    added: (g) => g.createdAt,
    release: (g) => g.releaseDate,
    played: (g) => lastPlayed(g),
    finished: (g) => g.finishedAt,
    hours: (g) => gameHours(g),
    clears: (g) => playCount(g),
    rating: (g) => Number(g.rating) || 0,
    community: (g) => communityRating(g),
  };
  const pick = values[ui.sort] ? values[ui.sort] : values.added;
  const dir = ui.sortDir === 'asc' ? 1 : -1;
  games = games.slice().sort((a, b) => {
    const av = pick(a);
    const bv = pick(b);
    const aEmpty = av === '' || av === null || av === undefined;
    const bEmpty = bv === '' || bv === null || bv === undefined;
    // 没有日期的作品永远排在最后，正序倒序都不往前跑
    if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
    if (aEmpty && bEmpty) return 0;
    let result;
    if (typeof av === 'number' && typeof bv === 'number') result = av - bv;
    else result = String(av).localeCompare(String(bv), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' });
    if (!result) result = a.title.localeCompare(b.title, 'zh-Hans-CN');
    return result * dir;
  });
  return games;
}

function playLabel(game) {
  if (game.finishedAt) return `通关 ${formatDate(game.finishedAt)}`;
  const last = lastPlayed(game);
  if (last) return `游玩 ${formatDate(last)}`;
  if (game.startedAt) return `开始 ${formatDate(game.startedAt)}`;
  return '尚未开始';
}

function gameCard(game) {
  const st = STATUS[game.status];
  const rel = yearOf(game.releaseDate);
  const cats = game.categories
    .slice(0, 3)
    .map((id) => {
      const cat = categoryById(id);
      if (!cat) return '';
      return `<span class="mini-tag"><span class="dot" style="--c:${esc(cat.color)}"></span>${esc(cat.name)}</span>`;
    })
    .join('');
  const hours = gameHours(game);
  return `
    <article class="game-card" role="button" tabindex="0" data-action="open-game" data-id="${esc(game.id)}" aria-label="查看 ${esc(game.title)} 详情">
      <div class="card-cover">
        ${coverMarkup(game)}
        <span class="status-badge" style="--c:${st.color}"><span class="dot"></span>${st.label}</span>
        ${game.rating > 0
          ? `<span class="score-badge tone-${myRatingTone(game.rating)}">${fmtScore(game.rating)}<small>/5</small></span>`
          : '<span class="score-badge empty">—</span>'}
        <span class="card-hover">查看详情</span>
      </div>
      <div class="card-info">
        <h3 class="card-title">${esc(game.title)}</h3>
        <p class="card-sub">${esc([game.brand, rel].filter(Boolean).join(' · ') || '未知会社')}</p>
        <div class="card-tags">${cats}</div>
        <div class="card-foot">
          <span>${playLabel(game)}</span>
          <span>${hours ? `${fmtHours(hours)} h` : ''}</span>
        </div>
      </div>
    </article>`;
}

function syncSortDirButton() {
  const btn = $('[data-action="toggle-sort-dir"]');
  if (!btn) return;
  btn.classList.toggle('asc', ui.sortDir === 'asc');
  btn.classList.toggle('desc', ui.sortDir === 'desc');
  const arrow = btn.querySelector('.sort-dir-arrow');
  const label = btn.querySelector('.sort-dir-label');
  if (arrow) arrow.textContent = ui.sortDir === 'asc' ? '↑' : '↓';
  if (label) label.textContent = ui.sortDir === 'asc' ? '正序' : '倒序';
}

function applyFilters() {  const grid = $('#game-grid');
  if (!grid) return;
  const games = filteredGames();
  const countEl = $('#results-count');
  const noteEl = $('#results-note');
  if (countEl) countEl.innerHTML = `共 <strong>${games.length}</strong> 部作品`;
  if (noteEl) {
    const total = state.games.length;
    noteEl.textContent = games.length === total ? `收藏室中共 ${total} 部` : `已从 ${total} 部中筛选`;
  }
  if (!state.games.length) {
    grid.classList.remove('list');
    grid.style.display = 'block';
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-art"><svg viewBox="0 0 48 48"><path d="M24 4l4.8 14.2L43 23l-14.2 4.8L24 42l-4.8-14.2L5 23l14.2-4.8z"/></svg></div>
        <h2>收藏架还空着</h2>
        <p>把玩过的 Galgame 收进来，记录评分、游玩日期，整理每一张喜欢的 CG。</p>
        <div class="empty-actions">
          <button type="button" class="btn primary" data-action="add-game">${icon('plus')} 添加第一款作品</button>
          <button type="button" class="btn ghost" data-action="load-demo">${icon('spark')} 载入示例数据</button>
        </div>
        <p class="empty-tip">示例数据随时可以在「设置」中清空，不会影响你自己的收藏。</p>
      </div>`;
    return;
  }
  if (!games.length) {
    grid.classList.remove('list');
    grid.style.display = 'block';
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-art">${icon('search')}</div>
        <h2>没有找到相符的作品</h2>
        <p>试试更短的关键词，或者清除状态与分类筛选。</p>
        <div class="empty-actions"><button type="button" class="btn ghost" data-action="clear-filters">清除筛选</button></div>
      </div>`;
    return;
  }
  grid.style.display = '';
  grid.classList.toggle('list', ui.layout === 'list');
  grid.innerHTML = games.map(gameCard).join('');
}

/* ---------------- editor ---------------- */

function statusOptionsHtml(selected) {
  return STATUS_ORDER.map(
    (s) => `<option value="${s}" ${selected === s ? 'selected' : ''}>${STATUS[s].label}</option>`,
  ).join('');
}

function openEditor(id = null) {
  const game = id ? findGame(id) : null;
  if (id && !game) return;
  editor = {
    id: game ? game.id : null,
    cover: game ? game.cover : '',
    categories: game ? [...game.categories] : [],
    coverPromise: null,
  };
  closeLightbox();
  const cats = categoryGroups()
    .map((group) => {
      if (!group.items.length) return '';
      const buttons = group.items
        .map(
          (c) => `<button type="button" class="tag-toggle ${editor.categories.includes(c.id) ? 'on' : ''}" data-action="toggle-draft-cat" data-cat="${esc(c.id)}" style="--c:${esc(c.color)}">
            <span class="dot"></span>${esc(c.name)}
          </button>`,
        )
        .join('');
      return `<div class="cat-group-block">
        <div class="cat-group-title">${group.label}<span>${group.hint}</span></div>
        <div class="tag-editor">${buttons}</div>
      </div>`;
    })
    .join('');

  const editorHtml = `
    <div class="modal-backdrop editor-backdrop" id="editor-layer">
      <form class="modal" id="game-form" autocomplete="off">
        <div class="modal-head">
          <div>
            <div class="eyebrow">${game ? 'EDIT ENTRY' : 'NEW ENTRY'}</div>
            <div class="modal-title">${game ? '编辑作品' : '添加 Galgame'}</div>
            <div class="modal-sub">先记录基础信息，之后可以继续补充游玩日期、评论与 CG。</div>
          </div>
          <button type="button" class="icon-btn solid" data-action="close-modal" aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <div class="editor-layout">
            <div class="cover-editor">
              <div class="cover-frame" id="cover-preview">${editor.cover ? `<img src="${esc(mediaUrl(editor.cover))}" alt="封面预览">` : placeholderCover({ id: 'cover', title: '封面', brand: 'COVER' })}</div>
              <div class="cover-editor-actions">
                <button type="button" class="btn ghost small" data-action="pick-cover">${icon('upload')} 上传封面</button>
                <button type="button" class="btn ghost small" data-action="clear-cover">移除</button>
              </div>
              <p class="field-hint">建议 3:4 竖图<br>支持拖入图片</p>
              <input type="file" id="cover-input" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>
            </div>
            <div class="form-grid">
              <div class="field span-2">
                <label for="ed-title">中文名 *</label>
                <input class="input" id="ed-title" name="title" required maxlength="120" placeholder="例如：千恋＊万花" value="${esc(game ? game.title : '')}">
              </div>
              <div class="field">
                <label for="ed-title-ja">日文名 <span class="field-hint-inline">可选</span></label>
                <input class="input" id="ed-title-ja" name="titleJa" maxlength="120" placeholder="例如：千恋＊万花" value="${esc(game ? game.titleJa || '' : '')}">
              </div>
              <div class="field">
                <label for="ed-title-en">英文名 / 别名 <span class="field-hint-inline">可选</span></label>
                <input class="input" id="ed-title-en" name="titleEn" maxlength="120" placeholder="例如：Senren * Banka" value="${esc(game ? game.titleEn || '' : '')}">
              </div>
              <div class="field">
                <label for="ed-brand-btn">会社</label>
                <div class="brand-combo" id="ed-brand-field">
                  <button type="button" class="input brand-combo-btn" id="ed-brand-btn" data-action="toggle-editor-brand" aria-haspopup="listbox" aria-expanded="false">
                    <span class="brand-combo-value${game && game.brand ? '' : ' empty'}" id="ed-brand-value">${esc(game && game.brand ? game.brand : '未填写会社')}</span>
                    ${icon('chevron-down', 'brand-combo-arrow')}
                  </button>
                  <input type="hidden" name="brand" id="ed-brand" value="${esc(game ? game.brand : '')}">
                </div>
              </div>
              <div class="field">
                <label for="ed-release">发售日期</label>
                <input class="input" id="ed-release" type="date" name="releaseDate" value="${esc(game ? game.releaseDate : '')}">
              </div>
              <div class="field">
                <label for="ed-status">游玩状态</label>
                <select class="select" id="ed-status" name="status">${statusOptionsHtml(game ? game.status : 'unplayed')}</select>
              </div>
              <div class="field">
                <label for="ed-rating">我的评分（0–5，精确到 0.1）</label>
                <input class="input" id="ed-rating" type="number" name="rating" min="0" max="5" step="0.1" placeholder="0 表示未评分" value="${esc(game && game.rating ? game.rating : '')}">
              </div>
              <div class="field">
                <label for="ed-tags">标签</label>
                <input class="input" id="ed-tags" name="tags" maxlength="160" placeholder="用逗号分隔，如：全年龄, 短篇, 神作" value="${esc(game ? game.tags.join(', ') : '')}">
              </div>
              <div class="field span-2">
                <label>分类</label>
                <div class="cat-groups" id="ed-categories">${cats || '<span class="field-hint">还没有分类，可在设置中添加。</span>'}</div>
              </div>
              <div class="field span-2">
                <label for="ed-notes">简介 / 备注</label>
                <textarea class="textarea slim" id="ed-notes" name="notes" maxlength="2000" placeholder="关于这部作品的第一印象…">${esc(game ? game.notes : '')}</textarea>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="left">${game ? `添加于 ${formatDate(game.createdAt)}` : '保存后可继续添加下载链接与 CG'}</span>
          <button type="button" class="btn ghost" data-action="close-modal">取消</button>
          <button type="submit" class="btn primary">${game ? '保存修改' : '加入收藏'}</button>
        </div>
      </form>
    </div>`;
  mountEditor(editorHtml);

  const coverFrame = $('#cover-preview');
  if (coverFrame) {
    coverFrame.addEventListener('dragover', (e) => {
      e.preventDefault();
      coverFrame.classList.add('dragging');
    });
    coverFrame.addEventListener('dragleave', () => coverFrame.classList.remove('dragging'));
    coverFrame.addEventListener('drop', (e) => {
      e.preventDefault();
      coverFrame.classList.remove('dragging');
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleCoverFile(file);
    });
  }
  setTimeout(() => { const t = $('#ed-title'); if (t) t.focus(); }, 60);
  setEditorBrandMenu(false);
}

async function handleCoverFile(file) {
  if (!editor) return;
  if (!file.type.startsWith('image/')) {
    toast('请选择图片文件', 'error');
    return;
  }
  if (file.size > 32 * 1024 * 1024) {
    toast('封面不能超过 32MB', 'error');
    return;
  }
  try {
    const preview = await fileToDataUrl(file);
    editor.cover = preview;
    updateCoverPreview();
    editor.coverPromise = (async () => {
      const res = await api('/api/upload', { method: 'POST', body: { name: file.name, dataUrl: preview } });
      editor.cover = res.file;
      updateCoverPreview();
      toast('封面已上传');
    })();
    await editor.coverPromise;
  } catch (err) {
    toast(`封面上传失败：${err.message}`, 'error');
  }
}

function updateCoverPreview() {
  const box = $('#cover-preview');
  if (!box || !editor) return;
  box.innerHTML = editor.cover
    ? `<img src="${esc(mediaUrl(editor.cover))}" alt="封面预览">`
    : placeholderCover({ id: 'cover', title: '封面', brand: 'COVER' });
}

async function submitGameForm(form) {
  const fd = new FormData(form);
  const title = String(fd.get('title') || '').trim();
  if (!title) {
    toast('请填写游戏标题', 'error');
    const input = $('#ed-title');
    if (input) input.focus();
    return;
  }
  if (editor.coverPromise) {
    try { await editor.coverPromise; } catch { /* handled */ }
  }
  const tags = String(fd.get('tags') || '')
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean);
  const fields = {
    title,
    titleJa: String(fd.get('titleJa') || '').trim(),
    titleEn: String(fd.get('titleEn') || '').trim(),
    originalTitle: String(fd.get('titleEn') || fd.get('titleJa') || '').trim(),
    brand: String(fd.get('brand') || '').trim(),
    releaseDate: String(fd.get('releaseDate') || ''),
    status: STATUS[String(fd.get('status'))] ? String(fd.get('status')) : 'unplayed',
    rating: clamp(roundRating(fd.get('rating')), 0, 5),
    tags,
    categories: [...editor.categories],
    notes: String(fd.get('notes') || '').trim(),
    cover: editor.cover || '',
    updatedAt: new Date().toISOString(),
  };
  let target;
  if (editor.id) {
    target = findGame(editor.id);
    if (!target) return;
    Object.assign(target, fields);
    if (target.status === 'completed' && !target.finishedAt) target.finishedAt = todayStr();
    if ((target.status === 'playing' || target.status === 'completed') && !target.startedAt) target.startedAt = todayStr();
  } else {
    target = normalizeGame({
      id: uid('game'),
      ...fields,
      createdAt: new Date().toISOString(),
      startedAt: '',
      finishedAt: '',
    });
    state.games.unshift(target);
  }
  markDirty();
  const wasNew = !editor.id;
  editor = null;
  closeModal();
  renderView();
  toast(wasNew ? '已加入收藏' : '修改已保存');
  openDetail(target.id);
}

/* ---------------- core action dispatch ---------------- */

async function handleCoreAction(action, el, e) {
  switch (action) {
    case 'add-game':
      openEditor();
      return true;
    case 'edit-game':
      openEditor(el.dataset.id);
      return true;
    case 'close-modal':
      closeModal();
      return true;
    case 'open-game':
      openDetail(el.dataset.id);
      return true;
    case 'filter-category': {
      const group = el.dataset.group || 'game';
      const cat = el.dataset.cat || 'all';
      const list = Array.isArray(ui.catFilters[group]) ? ui.catFilters[group].slice() : [];
      if (cat === 'all') {
        ui.catFilters[group] = [];
      } else if (list.includes(cat)) {
        ui.catFilters[group] = list.filter((id) => id !== cat);
      } else {
        ui.catFilters[group] = list.concat(cat);
      }
      $$('[data-action="filter-category"]').forEach((chip) => {
        if ((chip.dataset.group || 'game') !== group) return;
        const id = chip.dataset.cat || 'all';
        const selected = ui.catFilters[group];
        chip.classList.toggle('active', id === 'all' ? selected.length === 0 : selected.includes(id));
      });
      applyFilters();
      return true;
    }
    case 'toggle-filter-more': {
      const group = el.dataset.group || 'game';
      filterFold[group] = !filterFold[group];
      syncFilterFold();
      return true;
    }
    case 'toggle-brand-menu':
      setBrandMenu(!ui.brandMenu);
      return true;
    case 'filter-brand':
      ui.brand = el.dataset.brand || 'all';
      setBrandMenu(false);
      $$('[data-action="filter-brand"]').forEach((item) => {
        const on = item.dataset.brand === ui.brand;
        item.classList.toggle('on', on);
        item.setAttribute('aria-selected', String(on));
      });
      syncBrandTrigger();
      applyFilters();
      return true;
    case 'toggle-editor-brand':
      setEditorBrandMenu(!editorBrandOpen);
      return true;
    case 'pick-editor-brand':
      setEditorBrandValue(el.dataset.brand || '', el.dataset.label || '');
      setEditorBrandMenu(false);
      return true;
    case 'toggle-sort-dir': {
      ui.sortDir = ui.sortDir === 'asc' ? 'desc' : 'asc';
      syncSortDirButton();
      applyFilters();
      return true;
    }
    case 'set-layout':
      ui.layout = el.dataset.layout;
      $$('[data-action="set-layout"]').forEach((btn) => btn.classList.toggle('active', btn.dataset.layout === ui.layout));
      if (ui.view === 'library') applyFilters();
      return true;
    case 'clear-filters':
      ui.search = '';
      ui.catFilters = { game: [], plot: [], character: [] };
      ui.status = 'all';
      ui.brand = 'all';
      renderLibrary();
      return true;
    case 'pick-cover': {
      const input = $('#cover-input');
      if (input) input.click();
      return true;
    }
    case 'clear-cover':
      if (editor) {
        editor.cover = '';
        editor.coverPromise = null;
        updateCoverPreview();
      }
      return true;
    case 'toggle-draft-cat': {
      if (!editor) return true;
      const id = el.dataset.cat;
      if (editor.categories.includes(id)) editor.categories = editor.categories.filter((c) => c !== id);
      else editor.categories.push(id);
      el.classList.toggle('on', editor.categories.includes(id));
      return true;
    }
    default:
      return false;
  }
}

/* ---------------- document events ---------------- */

async function handleAction(action, el, e) {
  if (await handleCoreAction(action, el, e)) return;
  if (typeof handleDetailAction === 'function' && (await handleDetailAction(action, el, e))) return;
  if (typeof handlePageAction === 'function' && (await handlePageAction(action, el, e))) return;
  console.warn('[星屑] 未处理的操作:', action);
}

// 只有「在遮罩上按下、也在遮罩上松开」才算点空白关闭；
// 在详情页里按住鼠标拖到外面再松开不能误触关闭（拖动选字、拖滚动条都会触发 click）。
let modalPressOnBackdrop = false;
document.addEventListener('pointerdown', (e) => {
  modalPressOnBackdrop = Boolean(e.target.classList && e.target.classList.contains('modal-backdrop'));
}, true);

document.addEventListener('click', async (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    e.preventDefault();
    setView(nav.dataset.nav);
    return;
  }
  // 会社面板是浮层，点到外面就收起来
  if (ui.brandMenu && !e.target.closest('#brand-picker')) setBrandMenu(false);
  if (editorBrandOpen && !e.target.closest('#ed-brand-field') && !e.target.closest('#ed-brand-panel')) setEditorBrandMenu(false);
  if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
    const wasPress = modalPressOnBackdrop;
    modalPressOnBackdrop = false;
    if (wasPress) {
      closeModal();
      return;
    }
  }
  modalPressOnBackdrop = false;
  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    if (actionEl.tagName === 'A' && actionEl.dataset.action === 'noop') return;
    e.preventDefault();
    try {
      await handleAction(actionEl.dataset.action, actionEl, e);
    } catch (err) {
      console.error(err);
      toast(err.message || '操作失败', 'error');
    }
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'lib-search') {
    ui.search = e.target.value;
    applyFilters();
  } else if (e.target.id === 'brand-search') {
    ui.brandQuery = e.target.value;
    const list = $('#brand-list');
    if (list) list.innerHTML = brandListMarkup();
  } else if (e.target.id === 'ed-brand-search') {
    editorBrandQuery = e.target.value;
    renderEditorBrandList();
    positionEditorBrandPanel();
  } else if (e.target.id === 'cg-search') {
    ui.cgSearch = e.target.value;
    if (typeof renderCgResults === 'function') renderCgResults();
  } else if (e.target.id === 'rating-range') {
    const game = ui.detailId ? findGame(ui.detailId) : null;
    if (game) {
      game.rating = clamp(roundRating(e.target.value), 0, 5);
      game.updatedAt = new Date().toISOString();
      if (typeof syncRatingControls === 'function') syncRatingControls(game);
      markDirty();
    }
  }
});

function updateGameField(field, value) {
  const game = ui.detailId ? findGame(ui.detailId) : null;
  if (!game) return;
  if (field === 'tags') {
    game.tags = String(value)
      .split(/[,，、]/)
      .map((t) => t.trim())
      .filter(Boolean);
  } else if (field === 'rating') {
    game.rating = clamp(roundRating(value), 0, 5);
  } else if (field === 'startedAt' || field === 'finishedAt') {
    game[field] = value;
    // 右栏日期对应当前这次游玩，同时让作品的首末日期跟着更新
    const last = latestRun(game);
    if (last) last[field] = value;
    if (field === 'startedAt' && game.runs.length) game.runs[0].startedAt = value;
    if (field === 'finishedAt' && game.runs.length) game.runs[game.runs.length - 1].finishedAt = value;
  } else {
    game[field] = value;
  }
  game.updatedAt = new Date().toISOString();
  markDirty();
  if (['rating', 'startedAt', 'finishedAt'].includes(field) && typeof refreshLibraryBehind === 'function') {
    refreshLibraryBehind();
  }
}

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'cover-input') {
    const file = el.files && el.files[0];
    if (file) await handleCoverFile(file);
    el.value = '';
    return;
  }
  if (el.id === 'cg-file-input') {
    const files = Array.from(el.files || []);
    el.value = '';
    if (files.length && typeof handleCgFiles === 'function') await handleCgFiles(files);
    return;
  }
  if (el.id === 'import-file') {
    const file = el.files && el.files[0];
    el.value = '';
    if (file && typeof handleImportFile === 'function') await handleImportFile(file);
    return;
  }
  if (el.id === 'lib-status') {
    ui.status = el.value;
    applyFilters();
    return;
  }
  if (el.id === 'lib-sort') {
    ui.sort = el.value;
    ui.sortDir = SORT_DEFAULT_DIR[ui.sort] || 'desc';
    syncSortDirButton();
    applyFilters();
    return;
  }
  if (typeof handlePageChange === 'function' && handlePageChange(el)) return;
  if (typeof handleDetailChange === 'function' && (await handleDetailChange(el))) return;
  if (el.dataset.field && el.closest('.detail-modal')) {
    updateGameField(el.dataset.field, el.value);
    if (el.dataset.field === 'launchPath' && typeof refreshLaunchStatus === 'function') refreshLaunchStatus();
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target;
  // Every form in this app is handled by JS; stop the browser's native
  // submit before any await so a slow handler cannot navigate the page.
  e.preventDefault();
  if (form.id === 'game-form') {
    await submitGameForm(form);
    return;
  }
  if (typeof handleDetailSubmit === 'function' && (await handleDetailSubmit(form, e))) return;
  if (typeof handlePageSubmit === 'function' && (await handlePageSubmit(form, e))) return;
});

document.addEventListener('keydown', (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || document.activeElement.isContentEditable;
  if (e.target && e.target.id === 'ed-brand-search') {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = String(e.target.value || '').trim();
      const exact = q ? brandCatalogue().find((b) => b.name.toLowerCase() === q.toLowerCase()) : null;
      if (exact) {
        setEditorBrandValue(exact.name, exact.name);
        setEditorBrandMenu(false);
      } else if (q) {
        toast('库里没有这家会社，请先到「设置 → 会社管理」添加', 'error');
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setEditorBrandMenu(false);
      return;
    }
  }
  if (e.key === 'Escape' && editorBrandOpen) {
    setEditorBrandMenu(false);
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && ui.brandMenu) {
    setBrandMenu(false);
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape') {
    if ($('#prompt-root').children.length) return;
    if ($('#lightbox-root').children.length) {
      closeLightbox();
      e.preventDefault();
      return;
    }
    if ($('#modal-root').children.length) {
      closeModal();
      e.preventDefault();
      return;
    }
  }
  if (ui.view === 'library' && e.key === 'Enter' && document.activeElement.classList.contains('game-card')) {
    openDetail(document.activeElement.dataset.id);
    return;
  }
  if (typing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const input = ui.view === 'cg' ? $('#cg-search') : ui.view === 'discover' ? $('#discover-input') : $('#lib-search');
    if (input) input.focus();
    return;
  }
  if (e.key === '/') {
    const input = ui.view === 'cg' ? $('#cg-search') : ui.view === 'discover' ? $('#discover-input') : $('#lib-search');
    if (input) {
      e.preventDefault();
      input.focus();
    }
    return;
  }
  if (['1', '2', '3', '4', '5'].includes(e.key)) {
    const views = ['library', 'discover', 'cg', 'stats', 'settings'];
    setView(views[Number(e.key) - 1]);
  }
});

window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
