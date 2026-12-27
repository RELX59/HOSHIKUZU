'use strict';

/* ============================================================
   详情页：概览 / 评论 / CG 画廊 / 灯箱
   ============================================================ */

let pendingCgUpload = null;
let lightbox = null;
let detailLinksExpanded = false;
let detailRunId = '';
// 正在编辑的每日记录 id；空字符串表示新增
let sessionEditId = '';
// 分类与标签的折叠状态：关掉详情窗口前保持不变
const detailFoldState = {};
let linkIntroOpen = new Set();
let reviewsMode = 'local';
let onlineReviewsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
let onlineCommentsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
let tgExtras = { uniqueId: '', loading: false, error: '', links: [], introImages: [], intro: '', fromCache: false, attempted: false, savedAt: 0 };

const TG_EXTRAS_CACHE = 'hoshikuzu:tg:extras:v1:';
const TG_COMMENTS_CACHE = 'hoshikuzu:tg:comments:v1:';

/* TouchGal 的社区评分与页面地址；个人评分单独保存在 game.rating。 */
function touchgalInfo(game) {
  const meta = game.meta || {};
  const raw = meta.touchgal && typeof meta.touchgal === 'object' ? meta.touchgal : {};
  const uniqueId = String(raw.uniqueId || meta.uniqueId || '');
  const url = safeUrl(raw.url || meta.url || (uniqueId ? `https://www.touchgal.pro/${uniqueId}` : ''));
  return {
    uniqueId,
    url,
    rating: clamp(roundRating(raw.rating), 0, 10),
    count: Math.max(0, Number(raw.count) || 0),
    ratingCount: Math.max(0, Number(raw.ratingCount || raw.count) || 0),
    commentCount: Math.max(0, Number(raw.commentCount) || 0),
  };
}

function touchgalTabUrl(url, tab) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('tab', tab);
    return parsed.toString();
  } catch {
    return `${url}${url.includes('?') ? '&' : '?'}tab=${tab}`;
  }
}

function touchgalSection(game) {
  const tg = touchgalInfo(game);
  if (!tg.url && !tg.rating) return '';
  const metaBits = [];
  if (tg.count > 0) metaBits.push(`${tg.count} 人评分`);
  if (tg.commentCount > 0) metaBits.push(`${tg.commentCount} 条评论`);
  return `
    <section class="panel">
      <div class="panel-head"><div class="panel-title">${icon('external')} TouchGal 社区</div><span class="field-hint">第三方内容</span></div>
      <div class="panel-body">
        <div class="touchgal-community">
          <div class="tg-score">${tg.rating > 0 ? fmtScore(tg.rating) : '—'}<small>/ 10</small></div>
          <div class="tg-meta">${metaBits.join(' · ') || '前往 TouchGal 查看评分与讨论'}</div>
          <div class="tg-actions">
            <a class="btn ghost small" href="${esc(touchgalTabUrl(tg.url, 'comments'))}" target="_blank" rel="noopener noreferrer">${icon('external')} 讨论版</a>
            <a class="btn ghost small" href="${esc(touchgalTabUrl(tg.url, 'rating'))}" target="_blank" rel="noopener noreferrer">${icon('star')} 游戏评价</a>
            <a class="btn ghost small" href="${esc(tg.url)}" target="_blank" rel="noopener noreferrer">${icon('link')} 打开作品页</a>
          </div>
          <p class="rating-note">TouchGal 评分与评论由社区提供；本机不会向 TouchGal 发布评分或评论。</p>
        </div>
      </div>
    </section>`;
}

/* ---------------- TouchGal 在线资料（链接 / 简介图） ---------------- */

function readJsonCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function writeJsonCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* localStorage 满了就当没有缓存，不影响在线浏览 */
  }
}

function tgExtrasFor(game) {
  const tg = touchgalInfo(game);
  const matched = tg.uniqueId && tgExtras.uniqueId === tg.uniqueId;
  return {
    active: Boolean(matched),
    loading: matched ? tgExtras.loading : false,
    error: matched ? tgExtras.error : '',
    fromCache: matched ? tgExtras.fromCache : false,
    links: matched ? tgExtras.links : [],
    introImages: matched ? tgExtras.introImages : [],
    intro: matched ? tgExtras.intro : '',
  };
}

// 在线资料只放内存与 localStorage：不写 state.json，也不落进 uploads
function ensureTgExtras(game) {
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) return;
  if (tgExtras.uniqueId !== tg.uniqueId) {
    const cache = readJsonCache(TG_EXTRAS_CACHE + tg.uniqueId);
    tgExtras = {
      uniqueId: tg.uniqueId,
      loading: false,
      error: '',
      attempted: false,
      fromCache: Boolean(cache && Array.isArray(cache.links)),
      savedAt: cache && cache.savedAt ? cache.savedAt : 0,
      links: cache && Array.isArray(cache.links) ? cache.links : [],
      introImages: cache && Array.isArray(cache.introImages) ? cache.introImages : [],
      intro: cache && typeof cache.intro === 'string' ? cache.intro : '',
    };
  }
  if (tgExtras.attempted) return;
  tgExtras.attempted = true;
  tgExtras.loading = true;
  if (document.querySelector('.detail-scroll')) refreshDetailPanels();
  api(`/api/touchgal/extras?uniqueId=${encodeURIComponent(tg.uniqueId)}`)
    .then((data) => {
      if (!data || !data.ok) throw new Error((data && data.error) || 'TouchGal 资料读取失败');
      tgExtras.links = Array.isArray(data.links) ? data.links : [];
      tgExtras.introImages = Array.isArray(data.introImages) ? data.introImages : [];
      tgExtras.intro = typeof data.intro === 'string' ? data.intro : '';
      tgExtras.fromCache = false;
      tgExtras.savedAt = Date.now();
      writeJsonCache(TG_EXTRAS_CACHE + tg.uniqueId, {
        links: tgExtras.links,
        introImages: tgExtras.introImages,
        intro: tgExtras.intro,
        savedAt: tgExtras.savedAt,
      });
    })
    .catch((err) => {
      tgExtras.error = err.message || '读取 TouchGal 资料失败';
    })
    .finally(() => {
      tgExtras.loading = false;
      if (ui.detailId === game.id) refreshDetailPanels();
    });
}

// 官方网盘优先，其次按下载次数
function onlineLinkSort(links) {
  return [...links].sort((a, b) => {
    const official = Number(Boolean(b.official)) - Number(Boolean(a.official));
    if (official) return official;
    const byDownload = (Number(b.download) || 0) - (Number(a.download) || 0);
    if (byDownload) return byDownload;
    return String(a.label || '').localeCompare(String(b.label || ''), 'zh-Hans-CN');
  });
}

function onlineLinkRow(link) {
  const url = safeUrl(link.url);
  const open = linkIntroOpen.has(link.url);
  const bits = [];
  if (link.storage) bits.push(`<span class="link-chip">${esc(link.storage)}</span>`);
  if (link.size) bits.push(`<span class="link-chip">${esc(link.size)}</span>`);
  if (link.code) bits.push(`<span class="link-chip">提取码 ${esc(link.code)}</span>`);
  if (link.password) bits.push(`<span class="link-chip">解压 ${esc(link.password)}</span>`);
  const intro = link.description || link.resourceName || '这条链接没有附加简介。';
  return `<div class="link-row online ${open ? 'open' : ''}">
    <span class="link-icon">${icon('link')}</span>
    <div class="link-main">
      <button type="button" class="link-toggle" data-action="toggle-link-intro" data-url="${esc(link.url)}" aria-expanded="${open}">
        <span class="link-name">${link.official ? '<span class="link-official">官方网盘</span>' : ''}${esc(link.label || '下载链接')}${link.download > 0 ? `<span class="link-download">↓ ${Number(link.download).toLocaleString('zh-CN')}</span>` : ''}</span>
        <span class="link-url" title="${esc(link.url)}">${esc(link.url)}</span>
        <span class="link-chevron">${icon('chevron-down')}</span>
      </button>
      ${open
        ? `<div class="link-intro">
            ${link.resourceName ? `<div class="link-intro-head">${icon('folder')} ${esc(link.resourceName)}</div>` : ''}
            <p>${esc(intro)}</p>
            ${bits.length ? `<div class="link-chips">${bits.join('')}</div>` : ''}
            <div class="link-intro-url">${esc(link.url)}</div>
          </div>`
        : ''}
    </div>
    <div class="link-actions">
      ${url ? `<a class="icon-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="打开链接">${icon('external')}</a>` : ''}
      <button type="button" class="icon-btn" data-action="copy-link" data-url="${esc(link.url)}" title="复制链接">${icon('copy')}</button>
    </div>
  </div>`;
}

function openDetail(id, tab = 'overview') {
  const game = findGame(id);
  if (!game) return;
  ui.detailId = id;
  ui.detailTab = tab;
  detailLinksExpanded = false;
  detailRunId = '';
  sessionEditId = '';
  for (const key of Object.keys(detailFoldState)) delete detailFoldState[key];
  linkIntroOpen = new Set();
  reviewsMode = 'local';
  onlineReviewsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
  onlineCommentsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
  tgExtras = { uniqueId: '', loading: false, error: '', links: [], introImages: [], intro: '', fromCache: false, attempted: false, savedAt: 0 };
  ensureTgExtras(game);
  openModal(detailMarkup(game));
  refreshLaunchStatus();
  updatePlayTimer();
  updateDetailHoursMeta();
  if (tab === 'cg') ensureTgExtras(game);
}

/* 详情页里的修改会即时影响背后的游戏库卡片，避免必须关闭详情才更新。 */
function refreshLibraryBehind() {
  if (ui.view !== 'library' || typeof renderLibrary !== 'function') return;
  const top = window.scrollY;
  renderLibrary();
  window.scrollTo(0, top);
}

function clockMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function sessionHours(start, end) {
  const a = clockMinutes(start);
  const b = clockMinutes(end);
  if (a === null || b === null) return null;
  const diff = b >= a ? b - a : b + 24 * 60 - a;
  // 保留到分钟级（4 位小数），避免 1 分钟被舍成 0
  return Math.round((diff / 60) * 10000) / 10000;
}

function paintDetail() {
  const game = findGame(ui.detailId);
  if (!game) {
    closeModal();
    return;
  }
  const root = $('#modal-root');
  const repaint = Boolean(root.querySelector('.modal'));
  root.innerHTML = detailMarkup(game);
  // 重绘时不再重播弹窗入场动画，否则看起来像详情页关掉又重开
  if (repaint) {
    const modal = root.querySelector('.modal');
    if (modal) modal.style.animation = 'none';
  }
  syncBodyLock();
  refreshLaunchStatus();
  updatePlayTimer();
  updateDetailHoursMeta();
  // 立即量一次，保证「展开全部」按钮第一帧就在；rAF 只是兜底
  syncDetailFolds();
  scheduleDetailFolds();
}

function rerenderDetail(options = {}) {
  const { keepScroll = true, resetScroll = false } = options;
  const scrollEl = $('.detail-scroll');
  const top = scrollEl ? scrollEl.scrollTop : 0;
  paintDetail();
  const next = $('.detail-scroll');
  if (next) next.scrollTop = resetScroll ? 0 : keepScroll ? top : 0;
}

// 刷新详情页里会随数据变化的几个面板（在线资料、下载链接、游玩记录、启动区），
// 不重绘整个弹窗，避免闪屏。
function updateDetailHoursMeta() {
  const game = findGame(ui.detailId);
  const el = document.getElementById('detail-hours-meta');
  if (!game || !el) return;
  const hours = gameHours(game);
  el.innerHTML = `${icon('clock')}${hours ? `${fmtHours(hours)} 小时` : '未记录时长'}`;
}

// 在线资料回来时只换「下载链接」和「CG 画廊」两块，不整页重绘，避免闪一下。
function refreshDetailPanels() {
  const game = findGame(ui.detailId);
  if (!game) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = detailMarkup(game);
  for (const id of ['detail-intro-panel', 'detail-links-panel', 'detail-cg-panel', 'detail-play-panel', 'detail-launch-panel', 'detail-status-panel', 'detail-cat-panel']) {
    const fresh = tmp.querySelector(`#${id}`);
    const old = document.getElementById(id);
    if (fresh && old) old.replaceWith(fresh);
  }
  updateDetailStatusPill();
  refreshLaunchStatus();
  updatePlayTimer();
  updateDetailHoursMeta();
  syncDetailFolds();
  scheduleDetailFolds();
}

// 只替换详情页正文（概览 / 评论版 / CG 画廊），弹窗与顶部信息保持不动，
// 切换标签页时就不会闪一下。
function refreshDetailBody(resetScroll = false) {
  const game = findGame(ui.detailId);
  const body = document.querySelector('.detail-body');
  if (!game || !body) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = detailMarkup(game);
  const fresh = tmp.querySelector('.detail-body');
  if (fresh) body.replaceWith(fresh);
  document.querySelectorAll('.detail-tabs .tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === ui.detailTab);
  });
  const cgMeta = document.getElementById('detail-cg-meta');
  if (cgMeta) cgMeta.innerHTML = `${icon('image')}${cgCount(game)} 张 CG`;
  updateDetailHoursMeta();
  syncDetailFolds();
  scheduleDetailFolds();
  if (resetScroll) {
    const scrollEl = document.querySelector('.detail-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
  }
}

function updateDetailStatusPill() {
  const game = findGame(ui.detailId);
  if (!game) return;
  const st = STATUS[game.status];
  const pill = document.querySelector('.detail-kicker .status-pill');
  if (!st || !pill) return;
  pill.style.setProperty('--c', st.color);
  pill.innerHTML = `<span class="dot"></span>${st.label}`;
}

// 详情页「分类与标签」里的分类芯片：默认只显示一行，可展开。
let foldsRaf = 0;
function scheduleDetailFolds() {
  if (foldsRaf) cancelAnimationFrame(foldsRaf);
  foldsRaf = requestAnimationFrame(() => {
    foldsRaf = 0;
    syncDetailFolds();
  });
}

function syncDetailFolds() {
  const rows = document.querySelectorAll('#detail-cat-panel .fold-row');
  rows.forEach((row) => {
    const box = row.querySelector('.fold-chips');
    const btn = row.querySelector('.fold-btn');
    if (!box || !btn) return;
    const expanded = row.classList.contains('expanded');
    const overflow = box.scrollHeight > 32;
    if (!overflow && !expanded) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    btn.textContent = expanded ? '收起' : '展开全部';
  });
}

function detailMarkup(game) {
  const st = STATUS[game.status];
  const tg = touchgalInfo(game);
  const reviewCount = game.reviews.length;
  const cgTotal = cgCount(game);
  const hours = gameHours(game);
  const cats = game.categories
    .map((id) => {
      const cat = categoryById(id);
      if (!cat) return '';
      return `<span class="mini-tag"><span class="dot" style="--c:${esc(cat.color)}"></span>${esc(cat.name)}</span>`;
    })
    .join('');

  return `
    <div class="modal-backdrop">
      <div class="modal detail-modal" role="dialog" aria-modal="true">
        <button type="button" class="icon-btn solid detail-close" data-action="close-modal" aria-label="关闭详情">${icon('x')}</button>
        <div class="detail-scroll">
          <div class="detail-hero">
            <div class="detail-cover">${coverMarkup(game)}</div>
            <div class="detail-intro">
              <div class="detail-kicker">
                <span class="eyebrow" style="margin:0">GALGAME ARCHIVE</span>
                <span class="status-pill" style="--c:${st.color}"><span class="dot"></span>${st.label}</span>
                ${game.rating > 0 ? `<span class="detail-score" id="detail-hero-score">我的 ${fmtScore(game.rating)}<small>/5</small></span>` : ''}
                ${tg.rating > 0 ? `<span class="detail-score touchgal">TouchGal ${fmtScore(tg.rating)}<small>/10</small></span>` : ''}
              </div>
              <h2 class="detail-title">${esc(game.title)}</h2>
              ${(game.titleJa || game.titleEn || game.originalTitle) ? `<p class="detail-original">${[game.titleJa, game.titleEn || game.originalTitle].filter(Boolean).map((name) => esc(name)).join(' · ')}</p>` : ''}
              <div class="detail-meta">
                ${game.brand ? `<span class="meta-item">${icon('spark')}${esc(game.brand)}</span>` : ''}
                ${game.releaseDate ? `<span class="meta-item">${icon('calendar')}${formatDate(game.releaseDate)}</span>` : ''}
                <span class="meta-item" id="detail-hours-meta">${icon('clock')}${hours ? `${fmtHours(hours)} 小时` : '未记录时长'}</span>
                <span class="meta-item" id="detail-cg-meta">${icon('image')}${cgTotal} 张 CG</span>
              </div>
              <div class="detail-tagrow">
                ${cats || '<span class="mini-tag">未分类</span>'}
                ${game.tags.slice(0, 6).map((t) => `<span class="mini-tag"># ${esc(t)}</span>`).join('')}
              </div>
              <div class="detail-actions">
                ${game.launchPath ? `<button type="button" class="btn primary small" data-action="launch-game">${icon('play')} 启动游戏</button>` : ''}
                <button type="button" class="btn ghost small" data-action="edit-game" data-id="${esc(game.id)}">${icon('edit')} 编辑资料</button>
                <button type="button" class="btn ghost small" data-action="delete-game" data-id="${esc(game.id)}">${icon('trash')} 删除</button>
              </div>
            </div>
          </div>

          <div class="detail-tabs">
            <button type="button" class="tab-btn ${ui.detailTab === 'overview' ? 'active' : ''}" data-action="detail-tab" data-tab="overview">概览</button>
            <button type="button" class="tab-btn ${ui.detailTab === 'reviews' ? 'active' : ''}" data-action="detail-tab" data-tab="reviews">评论版 <span class="count">${reviewCount}</span></button>
            <button type="button" class="tab-btn ${ui.detailTab === 'cg' ? 'active' : ''}" data-action="detail-tab" data-tab="cg">CG 画廊 <span class="count">${cgTotal}</span></button>
          </div>
          <div class="detail-body">
            ${ui.detailTab === 'reviews' ? reviewsTab(game) : ui.detailTab === 'cg' ? cgTab(game) : overviewTab(game)}
          </div>
        </div>
      </div>
    </div>`;
}

/* ---------------- 按次数记录的游玩 ---------------- */

function selectedRun(game) {
  if (!game) return null;
  const runs = game.runs || [];
  return runs.find((r) => r.id === detailRunId) || (runs.length ? runs[runs.length - 1] : null);
}

// 第一次添加记录时自动创建第一次游玩
function ensureRun(game) {
  if (!game.runs.length) {
    game.runs.push({
      id: uid('run'),
      manual: false,
      hours: 0,
      startedAt: todayStr(),
      finishedAt: '',
    });
  }
  const run = selectedRun(game);
  detailRunId = run.id;
  game.updatedAt = new Date().toISOString();
  markDirty();
  return run;
}

function runNumber(game, run) {
  return (game.runs || []).findIndex((r) => r.id === run.id) + 1;
}

/* ---------------- 启动计时与自动记录 ---------------- */

let playLog = { active: [], completed: [] };
let playPollBusy = false;

function playSessionFor(gameId) {
  return (playLog.active || []).find((s) => s.gameId === gameId) || null;
}

function fmtDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total} 秒`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} 分 ${total % 60} 秒`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

// 时长按小时展示；不到 1 小时（尤其是几十秒的自动计时）折算成分秒，避免显示成「0 小时」
function fmtPlayTime(hours) {
  const h = Math.max(0, Number(hours) || 0);
  const total = Math.round(h * 3600);
  if (total < 60) return `${total} 秒`;
  if (total < 3600) {
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return seconds ? `${minutes} 分 ${seconds} 秒` : `${minutes} 分`;
  }
  return `${fmtHours(h)} 小时`;
}

function createRun(game) {
  const run = {
    id: uid('run'),
    manual: false,
    hours: 0,
    playSeconds: 0,
    completed: false,
    startedAt: '',
    finishedAt: '',
    launches: [],
  };
  game.runs.push(run);
  return run;
}

// 自动计时需要一个能累加秒数的 run；原来只填了总时长的手动记录先换算成秒
function makeRunAuto(run) {
  if (run && run.manual) {
    run.playSeconds = Math.max(0, Number(run.hours) || 0) * 3600 + Math.max(0, Number(run.playSeconds) || 0);
    run.hours = 0;
    run.manual = false;
  }
  return run;
}

// 剧情性游玩：不满 1 分钟就作废，所以启动时先不建游玩记录、不改状态；
// 等计时结束、确认满 1 分钟后才在 applyPlayEvents 里真正落盘。
// 这里只预测这次会续记到哪一次（上次还没通关就接着记，否则算下一次新的游玩）。
function pendingStoryRun(game) {
  const last = latestRun(game);
  return last && !last.completed ? last : null;
}

function updatePlayTimer() {
  const el = $('#play-timer');
  if (!el) return;
  const session = ui.detailId ? playSessionFor(ui.detailId) : null;
  if (!session) {
    el.className = 'play-timer';
    el.dataset.session = '';
    el.innerHTML = '';
    return;
  }
  const seconds = Math.max(0, (Date.now() - Date.parse(session.startedAt)) / 1000);
  const label = session.mode === 'view' ? '鉴赏性游玩' : '剧情性游玩';
  if (el.dataset.session !== session.id) {
    el.dataset.session = session.id;
    el.className = 'play-timer on';
    el.innerHTML = `<span class="dot"></span><span class="play-elapsed"></span><button type="button" class="btn ghost small" data-action="stop-play" data-session="${esc(session.id)}">结束计时</button>`;
  }
  const text = el.querySelector('.play-elapsed');
  if (text) text.textContent = `${label}计时中 · ${fmtDuration(seconds)}`;
}

async function pollPlayLog() {
  if (playPollBusy || !state) return;
  playPollBusy = true;
  try {
    const data = await api('/api/play-log');
    playLog = {
      active: Array.isArray(data.active) ? data.active : [],
      completed: Array.isArray(data.completed) ? data.completed : [],
    };
    updatePlayTimer();
    if (playLog.completed.length) applyPlayEvents([...playLog.completed]);
  } catch {
    /* 网页版或接口不可用时静默 */
  } finally {
    playPollBusy = false;
  }
}

function localDateStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function localClockStr(d) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/* 自动计时结束：一次游玩至少满 1 分钟才算数。
   - 不足 1 分钟：整次作废，不建/不改游玩记录、不写每日记录、不累计任何时长；
   - 满 1 分钟：按整分钟（向下取整）写成一条可编辑的每日记录并计入时长；
   - 鉴赏性游玩同样要满 1 分钟才计入总时长（也按整分钟）。
   记录 id 由事件 id 派生，同一事件重复应用（确认失败后重放）不会重复计时。 */
function applyPlayEvents(events) {
  const acked = [];
  let changed = false;
  let addedSessions = 0;
  let addedMinutes = 0;
  let viewedMinutes = 0;
  let skippedShort = 0;
  for (const ev of events) {
    const game = findGame(ev.gameId);
    const seconds = Math.max(0, Number(ev.seconds) || 0);
    const minutes = Math.floor(seconds / 60);
    // 未满 1 分钟：整次游玩作废，什么都不记、什么都不改
    if (!game || minutes < 1) {
      if (game && seconds > 0) skippedShort += 1;
      acked.push(ev.id);
      continue;
    }
    if (ev.mode === 'view') {
      game.viewSeconds = Math.max(0, Number(game.viewSeconds) || 0) + minutes * 60;
      viewedMinutes += minutes;
    } else {
      let run = game.runs.find((r) => r.id === ev.runId);
      if (!run) {
        const last = latestRun(game);
        if (last && !last.completed) {
          run = last;
        } else {
          run = createRun(game);
          game.status = last ? 'replaying' : 'playing';
        }
      }
      makeRunAuto(run);
      if (game.status === 'unplayed') game.status = 'playing';
      const sessionId = ev.id ? `session_${ev.id}` : uid('session');
      const known = game.sessions.some((s) => s.id === sessionId);
      if (!known) {
        const launch = { start: ev.startedAt || '', end: ev.endedAt || '', seconds: minutes * 60 };
        const dupLaunch = (run.launches || []).some((l) => l.start === launch.start && l.end === launch.end && l.seconds === launch.seconds);
        if (!dupLaunch) run.launches = [...(run.launches || []), launch];
        const parsed = new Date(ev.startedAt || ev.endedAt || Date.now());
        const startAt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
        const withClock = minutes < 24 * 60;
        const endAt = new Date(startAt.getTime() + minutes * 60000);
        game.sessions.push({
          id: sessionId,
          run: run.id,
          date: localDateStr(startAt),
          hours: Math.round((minutes / 60) * 10000) / 10000,
          startTime: withClock ? localClockStr(startAt) : '',
          endTime: withClock ? localClockStr(endAt) : '',
          note: '',
          auto: true,
        });
        addedSessions += 1;
        addedMinutes += minutes;
      }
      if (!run.startedAt) run.startedAt = localDateStr(new Date(ev.startedAt || Date.now()));
      if (!game.startedAt) game.startedAt = run.startedAt;
      // 让详情页切到这次记下时长的游玩
      detailRunId = run.id;
    }
    game.updatedAt = new Date().toISOString();
    changed = true;
    acked.push(ev.id);
  }
  if (changed) {
    markDirty();
    if (ui.detailId && document.getElementById('detail-play-panel')) refreshDetailPanels();
    refreshLibraryBehind();
    if (ui.view === 'stats' && typeof renderStatsPage === 'function') renderStatsPage();
  }
  // 不足 1 分钟作废时状态没有任何变化，也要给出提示
  const notes = [];
  if (addedSessions) notes.push(`已自动添加 ${addedSessions} 条每日记录 · 共 ${fmtMinutes(addedMinutes)}`);
  if (viewedMinutes) notes.push(`已自动记录鉴赏时长 · 共 ${fmtMinutes(viewedMinutes)}`);
  if (!addedSessions && !viewedMinutes && skippedShort) notes.push('本次游玩不足 1 分钟，已作废（不计入时长和记录）');
  if (notes.length) toast(notes.join('；'));
  if (acked.length) {
    api('/api/play/ack', { method: 'POST', body: { ids: acked } }).catch(() => {});
    playLog.completed = playLog.completed.filter((e) => !acked.includes(e.id));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    pollPlayLog();
    setInterval(updatePlayTimer, 1000);
    setInterval(pollPlayLog, 5000);
  }, 1200);
});

window.addEventListener('resize', () => {
  if (document.getElementById('detail-cat-panel')) scheduleDetailFolds();
});

/* ---------------- overview ---------------- */

function overviewTab(game) {
  const hours = gameHours(game);
  const runs = game.runs || [];
  const run = selectedRun(game);
  const runNo = run ? runNumber(game, run) : 1;
  const lastRun = latestRun(game);
  const sessions = [...game.sessions].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const st = STATUS[game.status];

  const tg = touchgalInfo(game);
  const online = tgExtrasFor(game);
  const isTg = Boolean(tg.uniqueId);

  const sortedLinks = [...game.links].sort((a, b) => {
    const byDownload = (Number(b.download) || 0) - (Number(a.download) || 0);
    return byDownload || String(a.label || '').localeCompare(String(b.label || ''), 'zh-Hans-CN');
  });
  const onlineLinks = online.active ? onlineLinkSort(online.links) : [];
  const fallbackLocal = isTg && !onlineLinks.length && sortedLinks.length > 0;
  const linkTotal = isTg ? (onlineLinks.length || (fallbackLocal ? sortedLinks.length : 0)) : sortedLinks.length;
  const shownLinks = detailLinksExpanded ? sortedLinks : sortedLinks.slice(0, 5);
  const shownOnline = detailLinksExpanded ? onlineLinks : onlineLinks.slice(0, 6);
  const localRows = shownLinks
    .map((link) => {
      const url = safeUrl(link.url);
      return `<div class="link-row">
        <span class="link-icon">${icon('link')}</span>
        <div class="link-main">
          <div class="link-name">${esc(link.label || '下载链接')}${link.download > 0 ? `<span class="link-download">↓ ${Number(link.download).toLocaleString('zh-CN')}</span>` : ''}</div>
          <div class="link-url" title="${esc(link.url)}">${esc(link.url)}</div>
        </div>
        <div class="link-actions">
          ${url ? `<a class="icon-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="打开链接">${icon('external')}</a>` : ''}
          <button type="button" class="icon-btn" data-action="copy-link" data-url="${esc(link.url)}" title="复制链接">${icon('copy')}</button>
          <button type="button" class="icon-btn danger" data-action="delete-link" data-link="${esc(link.id)}" title="删除链接">${icon('trash')}</button>
        </div>
      </div>`;
    })
    .join('');

  let linkRows;
  let onlineStatus = '';
  if (isTg) {
    // 状态行只留一个小的刷新按钮；加载/缓存文案不再堆在链接区顶部
    onlineStatus = `<div class="link-online-status">
      ${online.error ? `<span class="link-online-error">${esc(online.error)}</span>` : ''}
      <button type="button" class="btn ghost small refresh-links-btn" data-action="refresh-tg-extras">${icon('refresh')} 刷新</button>
    </div>`;
    if (onlineLinks.length) {
      linkRows = shownOnline.map((link) => onlineLinkRow(link)).join('');
    } else if (online.loading) {
      linkRows = sortedLinks.length
        ? `<div class="link-fallback-hint">正在读取在线资料，先显示导入时保存的 ${sortedLinks.length} 个链接。</div>${localRows}`
        : '';
    } else if (sortedLinks.length) {
      linkRows = `<div class="link-fallback-hint">在线资料读取失败，先显示导入时保存的 ${sortedLinks.length} 个链接。</div>${localRows}`;
    } else {
      linkRows = '<div class="album-empty" style="border:0;padding:14px">还没有从 TouchGal 读到下载链接，点「刷新」再试一次。</div>';
    }
  } else {
    linkRows = game.links.length
      ? localRows
      : '<div class="album-empty" style="border:0;padding:14px">还没有下载链接，添加官方商店页或下载地址。</div>';
  }
  const linkToggle = linkTotal > (isTg ? 6 : 5)
    ? `<div class="link-toggle-wrap"><button type="button" class="btn ghost small" data-action="toggle-links">${detailLinksExpanded ? '收起链接' : `展开全部 ${linkTotal} 个链接`}</button></div>`
    : '';

  const noteText = String(game.notes || '');
  const notesLong = noteText.split('\n').length > 60 || noteText.length > 60 * 70;

  const runSessions = run ? sessions.filter((s) => s.run === run.id) : [];
  const editSession = sessionEditId ? runSessions.find((s) => s.id === sessionEditId) : null;
  if (sessionEditId && !editSession) sessionEditId = '';
  const sessionRows = runSessions.length
    ? runSessions
        .map(
          (s) => `<div class="session${s.id === sessionEditId ? ' editing' : ''}">
            <div class="session-rail"><span class="session-dot"></span><span class="session-line"></span></div>
            <div class="session-main">
              <div class="session-top">
                <span class="session-date">${formatDate(s.date)}</span>
                ${s.startTime || s.endTime ? `<span class="session-time">${esc(s.startTime || '—')} – ${esc(s.endTime || '—')}</span>` : ''}
                <span class="session-side">${s.auto ? '<span class="session-auto">自动计时</span>' : ''}<span class="session-hours">${fmtSessionHours(s.hours)}</span></span>
              </div>
              ${s.note ? `<div class="session-note">${esc(s.note)}</div>` : ''}
            </div>
            <div class="session-actions">
              <button type="button" class="icon-btn" data-action="edit-session" data-session="${esc(s.id)}" title="编辑记录">${icon('edit')}</button>
              <button type="button" class="icon-btn danger" data-action="delete-session" data-session="${esc(s.id)}" title="删除记录">${icon('x')}</button>
            </div>
          </div>`,
        )
        .join('')
    : '<div class="session-empty">这次游玩还没有每日记录，从下面添加第一条吧。</div>';

  const sessionForm = `<form class="inline-form session-form${editSession ? ' editing' : ''}" id="session-form" autocomplete="off">
    <input type="hidden" name="run" value="${run ? esc(run.id) : ''}">
    <input type="hidden" name="editSession" value="${editSession ? esc(editSession.id) : ''}">
    <input class="input" type="date" name="date" value="${esc(editSession ? editSession.date : todayStr())}" style="flex:0 0 132px">
    <input class="input" type="time" name="startTime" aria-label="开始时间" title="开始时间" value="${esc(editSession ? editSession.startTime : '')}" style="flex:0 0 96px">
    <input class="input" type="time" name="endTime" aria-label="结束时间" title="结束时间" value="${esc(editSession ? editSession.endTime : '')}" style="flex:0 0 96px">
    <input class="input" type="number" name="hours" min="0" max="999" step="any" placeholder="或填小时" value="${editSession && !editSession.startTime && !editSession.endTime ? esc(String(Math.round(editSession.hours * 10000) / 10000)) : ''}" style="flex:0 0 88px">
    <input class="input" name="note" maxlength="200" placeholder="这次玩到哪里？" value="${esc(editSession ? editSession.note : '')}" style="flex:1 1 140px">
    <button type="submit" class="btn soft small">${editSession ? `${icon('check')} 保存修改` : `${icon('plus')} 记录`}</button>
    ${editSession ? '<button type="button" class="btn ghost small" data-action="cancel-session-edit">取消</button>' : ''}
    <p class="field-hint session-hint">${editSession ? '改时长可以改起止时间；只改小时数请先清空起止时间。' : '填写起止时间会自动计算时长；也可以直接填小时数。'}一次游玩至少 1 分钟，未满 1 分钟不计入时长和记录。</p>
  </form>`;

  const runTabs = runs
    .map(
      (r, i) => `<button type="button" class="run-tab ${run && r.id === run.id ? 'active' : ''}" data-action="select-run" data-run="${esc(r.id)}">第 ${i + 1} 次${r.manual ? ' · 总时长' : ''}${r.completed ? ' · 已通关' : ''}</button>`,
    )
    .join('');

  const cats = state.categories
    .map(
      (c) => `<button type="button" class="tag-toggle ${game.categories.includes(c.id) ? 'on' : ''}" data-action="toggle-cat" data-cat="${esc(c.id)}" style="--c:${esc(c.color)}">
        <span class="dot"></span>${esc(c.name)}
      </button>`,
    )
    .join('');

  const catEditorHtml = categoryGroups()
    .map((group) => {
      if (!group.items.length) return '';
      const buttons = group.items
        .map(
          (c) => `<button type="button" class="tag-toggle ${game.categories.includes(c.id) ? 'on' : ''}" data-action="toggle-cat" data-cat="${esc(c.id)}" style="--c:${esc(c.color)}">
            <span class="dot"></span>${esc(c.name)}
          </button>`,
        )
        .join('');
      const foldKey = `cat-${group.key}`;
      const open = Boolean(detailFoldState[foldKey]);
      return `<div class="cat-group-block">
        <div class="cat-group-title">${group.label}<span>${group.hint}</span></div>
        <div class="fold-row ${open ? 'expanded' : ''}" data-fold="${foldKey}">
          <div class="tag-editor fold-chips">${buttons}</div>
          <button type="button" class="filter-more fold-btn" data-action="toggle-cat-fold" data-fold="${foldKey}">${open ? '收起' : '展开全部'}</button>
        </div>
      </div>`;
    })
    .join('');

  const tgBits = [];
  if (tg.count > 0) tgBits.push(`${tg.count} 人评分`);
  if (tg.commentCount > 0) tgBits.push(`${tg.commentCount} 条评论`);
  const ratingPanel = `<section class="panel rating-pair">
    <div class="panel-head"><div class="panel-title">${icon('star')} 评分</div><span class="field-hint">我的评分仅保存在本机</span></div>
    <div class="panel-body rating-pair-body">
      <div class="rating-side">
        <div class="rating-side-head">我的评分<small>/ 5</small></div>
        <div class="rating-big tone-${myRatingTone(game.rating)}"><span id="rating-value">${game.rating > 0 ? fmtScore(game.rating) : '—'}</span><small>/ 5</small></div>
        <div class="rating-hint">${game.rating > 0 ? '个人评分 · 精确到 0.1' : '尚未评分 · 精确到 0.1'}</div>
        <div class="rating-pips">
          ${Array.from({ length: 5 }, (_, i) => `<button type="button" class="pip ${game.rating >= i + 0.5 ? 'on' : ''}" data-action="rate" data-score="${i + 1}" title="评分 ${i + 1} 分"></button>`).join('')}
        </div>
        <div class="rating-fine">
          <input class="input rating-number" id="rating-number" type="number" min="0" max="5" step="0.1" value="${game.rating > 0 ? esc(String(game.rating)) : ''}" aria-label="个人评分（0 到 5，精确到 0.1）" placeholder="0.0">
          <input class="rating-range" id="rating-range" type="range" min="0" max="5" step="0.1" value="${game.rating || 0}" aria-label="拖动调整个人评分">
        </div>
      </div>
      <div class="rating-side tg-side">
        <div class="rating-side-head">TouchGal 评分<small>/ 10</small></div>
        <div class="tg-score">${tg.rating > 0 ? fmtScore(tg.rating) : '—'}<small>/ 10</small></div>
        <div class="tg-meta">${tgBits.join(' · ') || (tg.url ? '前往 TouchGal 查看评分与讨论' : '这部作品还没有绑定 TouchGal')}</div>
        ${tg.url
          ? `<div class="tg-actions">
              <a class="btn ghost small" href="${esc(touchgalTabUrl(tg.url, 'rating'))}" target="_blank" rel="noopener noreferrer">${icon('star')} 游戏评价</a>
              <a class="btn ghost small" href="${esc(touchgalTabUrl(tg.url, 'comments'))}" target="_blank" rel="noopener noreferrer">${icon('external')} 讨论版</a>
              <a class="btn ghost small" href="${esc(tg.url)}" target="_blank" rel="noopener noreferrer">${icon('link')} 作品页</a>
            </div>`
          : '<p class="rating-note">在 TouchGal 导入作品后，这里会显示社区评分。</p>'}
        <p class="rating-note">TouchGal 评分由社区提供；本机不会向 TouchGal 发布评分或评论。</p>
      </div>
    </div>
  </section>`;

  return `
    <div class="overview-grid">
      <div class="overview-col">
        ${ratingPanel}
        <section class="panel">
          <div class="panel-head"><div class="panel-title">${icon('edit')} 简介与备注</div><span class="field-hint">失焦自动保存</span></div>
          <div class="panel-body">
            <div class="notes-wrap">
              <textarea id="detail-notes" class="note-area ${notesLong ? 'is-long' : ''}" data-field="notes" maxlength="4000" placeholder="写下第一印象、路线感想，或者提醒自己还没有走完哪条线…">${esc(game.notes)}</textarea>
              ${notesLong ? `<div class="notes-toggle-wrap"><button type="button" class="btn ghost small" id="notes-toggle" data-action="toggle-notes">展开查看剩余内容</button></div>` : ''}
            </div>
            <div id="detail-intro-panel" data-panel="intro">${isTg && !noteText.trim() && online.intro ? `<div class="online-intro"><div class="online-intro-head">${icon('link')} 在线简介<span>来自 TouchGal，不写入备份</span></div><p>${esc(online.intro)}</p></div>` : ''}</div>
          </div>
        </section>

        <section class="panel" data-panel="links" id="detail-links-panel">
          <div class="panel-head"><div class="panel-title">${icon('link')} 下载与相关链接</div><span class="field-hint">${isTg ? `在线 · ${linkTotal} 个链接` : `${linkTotal} 个链接`}</span></div>
          <div class="panel-body flush">
            ${onlineStatus}
            <div class="link-list">${linkRows}</div>
            ${linkToggle}
            ${isTg
              ? '<p class="field-hint link-online-note">链接从 TouchGal 在线读取，只缓存在本机，不会占用启动器文件夹空间。</p>'
              : `<form class="inline-form" id="link-form" autocomplete="off">
              <input class="input label" name="label" maxlength="50" placeholder="名称，如 DLsite">
              <input class="input url" name="url" maxlength="800" placeholder="https:// 或 magnet:?">
              <button type="submit" class="btn soft small">${icon('plus')} 添加</button>
            </form>`}
          </div>
        </section>

        <section class="panel" data-panel="play" id="detail-play-panel">
          <div class="panel-head"><div class="panel-title">${icon('clock')} 游玩记录</div><span class="field-hint">${runs.length ? `共 ${runs.length} 次 · 累计 ${fmtPlayTime(hours)} · 平均 ${fmtPlayTime(hours / runs.length)}/次` : '按游玩次数分别记录'}</span></div>
          <div class="panel-body flush">
            <div class="run-tabs">
              ${runTabs || '<span class="run-tab-hint">还没有游玩记录</span>'}
              <button type="button" class="btn ghost small run-add" data-action="add-run">${icon('plus')} 添加一次游玩</button>
            </div>
            ${run
              ? `<div class="run-body">
                  <div class="run-head">
                    <span class="run-title">第 ${runNo} 次游玩</span>
                    <span class="run-hours">本次 ${fmtPlayTime(runHours(game, run))}</span>
                    ${run.completed ? '<span class="run-done-badge">已通关</span>' : ''}
                    <button type="button" class="btn ghost small run-done ${run.completed ? 'on' : ''}" data-action="complete-run" data-run="${esc(run.id)}">${icon('check')} ${run.completed ? '已通关' : '标记本次通关'}</button>
                    <button type="button" class="icon-btn danger" data-action="delete-run" data-run="${esc(run.id)}" title="删除这次游玩">${icon('trash')}</button>
                  </div>
                  ${run.playSeconds > 0
                    ? `<p class="run-auto">自动计时累计 ${fmtDuration(run.playSeconds)}${run.launches && run.launches.length ? ` · 最后一次 ${formatDate(String(run.launches[run.launches.length - 1].start).slice(0, 10))}` : ''}</p>`
                    : ''}
                  <div class="date-grid run-dates">
                    <label class="date-field"><span>开始日期</span><input class="input" type="date" data-field="runStartedAt" data-run="${esc(run.id)}" value="${esc(run.startedAt)}"></label>
                    <label class="date-field"><span>通关日期</span><input class="input" type="date" data-field="runFinishedAt" data-run="${esc(run.id)}" value="${esc(run.finishedAt)}"></label>
                  </div>
                  ${run.manual
                    ? `<div class="manual-hours-box">
                        <label class="date-field"><span>本次游玩时长（小时）</span><input class="input" type="number" min="0" max="99999" step="0.1" data-field="runHours" data-run="${esc(run.id)}" value="${run.hours > 0 ? esc(String(run.hours)) : ''}" placeholder="例如 42.5"></label>
                        <p class="field-hint">这次不记每日记录，只把总时长计入游戏库与统计页。</p>
                      </div>`
                    : `<div class="session-list">${sessionRows}</div>${sessionForm}`}
                  <div class="manual-hours-toggle">
                    <label class="check-row">
                      <input type="checkbox" id="run-manual-toggle" data-run="${esc(run.id)}" ${run.manual ? 'checked' : ''}>
                      <span>只记总时长（这次忘记每天记录时用；不产生每日记录，也不计入每日记录统计）</span>
                    </label>
                  </div>
                </div>`
              : `<div class="run-body">
                  <p class="run-empty">第一次游玩：可以直接记录每日游玩，或者勾选「只记总时长」。</p>
                  <div class="session-list">${sessionRows}</div>${sessionForm}
                  <div class="manual-hours-toggle">
                    <label class="check-row">
                      <input type="checkbox" id="run-manual-toggle" data-run="">
                      <span>只记总时长（这次忘记每天记录时用；不产生每日记录，也不计入每日记录统计）</span>
                    </label>
                  </div>
                </div>`}
          </div>
        </section>
      </div>

      <div class="overview-col">
        <section class="panel" data-panel="status" id="detail-status-panel">
          <div class="panel-head"><div class="panel-title">${icon('gamepad')} 状态</div><span class="field-hint">${st.label}</span></div>
          <div class="panel-body">
            <div class="status-opts">
              ${STATUS_ORDER.map((s) => `<button type="button" class="status-opt ${game.status === s ? 'active' : ''}" data-action="set-status" data-status="${s}" style="--c:${STATUS[s].color}"><span class="dot"></span>${STATUS[s].label}</button>`).join('')}
            </div>
            <div class="mini-stats">
              <div class="mini-stat"><span>本次游玩</span><strong>${lastRun ? fmtPlayTime(runHours(game, lastRun)) : '0 秒'}</strong></div>
              <div class="mini-stat"><span>累计时长</span><strong>${fmtPlayTime(hours)}</strong></div>
              <div class="mini-stat"><span>游玩次数</span><strong>${runs.length} 次</strong></div>
              <div class="mini-stat"><span>最近游玩</span><strong>${formatDate(lastPlayed(game))}</strong></div>
            </div>
          </div>
        </section>

        <section class="panel" data-panel="launch" id="detail-launch-panel">
          <div class="panel-head"><div class="panel-title">${icon('monitor')} 启动游戏</div><span class="field-hint">本机路径</span></div>
          <div class="panel-body">
            <div class="launch-box">
              <div class="launch-mode-row" role="group" aria-label="游玩模式">
                <button type="button" class="launch-mode ${game.launchMode !== 'view' ? 'active' : ''}" data-action="set-launch-mode" data-mode="story">
                  <strong>剧情性游玩</strong><span>满 1 分钟才记录此次游玩；按最后一次是否通关决定续记或新开</span>
                </button>
              <button type="button" class="launch-mode ${game.launchMode === 'view' ? 'active' : ''}" data-action="set-launch-mode" data-mode="view">
                  <strong>鉴赏性游玩</strong><span>只看 CG，不记游玩次数；满 1 分钟才计入总时长</span>
                </button>
              </div>
              <div class="launch-path-row">
                <input class="input" data-field="launchPath" value="${esc(game.launchPath)}" placeholder="D:\\Games\\作品名\\game.exe" spellcheck="false">
              </div>
              <div class="launch-status" id="launch-status"><span class="dot"></span>正在检查路径…</div>
              <div class="play-timer" id="play-timer"></div>
              <div class="launch-actions">
                <button type="button" class="btn primary small" data-action="launch-game">${icon('play')} 启动</button>
                <button type="button" class="btn ghost small" data-action="open-game-folder">${icon('folder')} 打开文件夹</button>
              </div>
              <p class="field-hint">支持 .exe / .bat / .lnk / .url，也可以直接填作品文件夹；启动后会自动计时，未满 1 分钟的游玩作废，不计入时长和记录。</p>
            </div>
          </div>
        </section>

        <section class="panel" data-panel="chips" id="detail-cat-panel">
          <div class="panel-head"><div class="panel-title">${icon('filter')} 分类与标签</div></div>
          <div class="panel-body">
            <div class="cat-groups">${catEditorHtml || '<span class="field-hint">还没有分类，可在设置中添加。</span>'}</div>
            <div class="field" style="margin-top:12px">
              <label for="detail-tags">自定义标签</label>
              <input class="input slim" id="detail-tags" data-field="tags" value="${esc(game.tags.join(', '))}" placeholder="用逗号分隔" maxlength="200">
            </div>
          </div>
        </section>

        <div class="danger-zone">
          <div><strong>删除这部作品</strong><p>评论、游玩记录与 CG 索引都会一起移除。</p></div>
          <button type="button" class="btn danger small" data-action="delete-game" data-id="${esc(game.id)}">删除</button>
        </div>
      </div>
    </div>`;
}

/* ---------------- reviews ---------------- */

const PLAY_STATUS_LABEL = { played: '玩过', playing: '在玩', want: '想玩', dropped: '弃坑' };

function ratingScoreTone(score) {
  if (score >= 8) return 'good';
  if (score >= 6) return 'mid';
  return 'bad';
}

function onlineReviewRows(ratings) {
  if (!ratings.length) return '<div class="empty-mini">这部作品暂时还没有人留下评价。</div>';
  return ratings
    .map((r) => {
      const author = r.author || '匿名';
      const h = hashStr(author) % 360;
      const tags = [];
      if (r.recommend) tags.push('<span class="review-online-meta good">推荐</span>');
      if (PLAY_STATUS_LABEL[r.playStatus]) tags.push(`<span class="review-online-meta">${esc(PLAY_STATUS_LABEL[r.playStatus])}</span>`);
      if (r.spoilerLevel > 0) tags.push('<span class="review-online-meta warn">含剧透</span>');
      const body = r.summary
        ? `<div class="review-text">${esc(r.summary)}</div>`
        : '<div class="review-text muted">这位玩家只打了分，没写简短评价。</div>';
      return `<article class="review-card online-review">
        <div class="review-head">
          <span class="avatar" style="--h:${h}">${esc(Array.from(author)[0] || '匿')}</span>
          <div>
            <div class="review-author">${esc(author)}</div>
            <div class="review-date">${formatDate(String(r.createdAt || '').slice(0, 10))}${tags.length ? ` · ${tags.join(' · ')}` : ''}</div>
          </div>
          ${r.overall > 0 ? `<span class="review-score ${ratingScoreTone(r.overall)}">${fmtScore(r.overall)}<small>/10</small></span>` : ''}
        </div>
        ${body}
        <div class="review-foot">
          <span class="review-online-meta">${icon('heart')} ${Number(r.likeCount) || 0}</span>
          <span class="review-online-meta">TouchGal 游戏评价</span>
        </div>
      </article>`;
    })
    .join('');
}

function onlineReviewsBody(game) {
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) {
    return `<div class="online-review-gate"><div class="empty-art">${icon('external')}</div><h2 class="online-gate-title">没有 TouchGal 作品标识</h2><p>只有从 TouchGal 导入的作品才能读取在线游戏评价。你也可以先打开 TouchGal 查看。</p><a class="btn ghost small" href="${esc(tg.url || 'https://www.touchgal.pro/')}" target="_blank" rel="noopener noreferrer">${icon('external')} 打开 TouchGal</a></div>`;
  }
  if (onlineReviewsState.loading) {
    return `<div class="online-review-loading"><span class="spinner"></span>正在从 TouchGal 读取游戏评价…</div>`;
  }
  if (onlineReviewsState.needLogin) {
    return `<div class="online-review-gate">
      <div class="empty-art">${icon('lock')}</div>
      <h2 class="online-gate-title">需要登录 TouchGal</h2>
      <p>TouchGal 的游戏评价要求登录后才能查看。登录窗口与导入使用同一个登录会话，登录一次即可。</p>
      <div class="gate-actions">
        <button type="button" class="btn primary small" data-action="touchgal-login">${icon('external')} 打开 TouchGal 登录</button>
        <button type="button" class="btn ghost small" data-action="online-refresh">${icon('refresh')} 登录后刷新</button>
        <a class="btn ghost small" href="${esc(touchgalTabUrl(tg.url, 'rating'))}" target="_blank" rel="noopener noreferrer">${icon('external')} 在浏览器查看</a>
      </div>
      <p class="rating-note">本机不会向 TouchGal 发布评分或评价。</p>
    </div>`;
  }
  if (onlineReviewsState.error) {
    return `<div class="online-review-gate"><div class="empty-art">${icon('x')}</div><h2 class="online-gate-title">在线评价读取失败</h2><p>${esc(onlineReviewsState.error)}</p><div class="gate-actions"><button type="button" class="btn ghost small" data-action="online-refresh">${icon('refresh')} 重试</button></div></div>`;
  }
  const data = onlineReviewsState.data || { ratings: [], total: 0, page: 1 };
  const pageSize = Number(data.limit) || 20;
  const more = Number(data.total) > Number(data.page || 1) * pageSize;
  // 只打分、没写评价内容的条目没有阅读价值，直接不显示
  const shown = (data.ratings || []).filter((r) => String(r.summary || '').trim());
  const hidden = (data.ratings || []).length - shown.length;
  return `<div class="online-review-note">${icon('external')} 以下评价来自 TouchGal 公开的游戏评价，本机只读显示。${hidden > 0 ? ` 已隐藏 ${hidden} 条「只打分没写评价」的条目。` : ''}</div>
    <div class="review-list">${onlineReviewRows(shown)}</div>
    ${more ? `<div class="online-review-more"><button type="button" class="btn ghost small" data-action="online-more">${icon('chevron-down')} 加载更多</button></div>` : ''}`;
}

/* ---------------- TouchGal 讨论版（在线只读） ---------------- */

function discussionRows(comments) {
  if (!comments.length) return '<div class="empty-mini">讨论版暂时没有内容。</div>';
  return comments
    .map((c) => {
      const author = c.author || '匿名';
      const h = hashStr(author) % 360;
      const replies = Array.isArray(c.replies) && c.replies.length
        ? `<div class="reply-list">${c.replies
            .map((r) => `<div class="reply"><span class="reply-author">${esc(r.author || '匿名')}</span><span class="reply-text">${esc(r.content)}</span></div>`)
            .join('')}</div>`
        : '';
      return `<article class="review-card discussion-card">
        <div class="review-head">
          <span class="avatar" style="--h:${h}">${esc(Array.from(author)[0] || '匿')}</span>
          <div>
            <div class="review-author">${esc(author)}</div>
            <div class="review-date">${formatDate(String(c.createdAt || '').slice(0, 10))}${c.isSpoiler ? ' · <span class="review-online-meta warn">含剧透</span>' : ''}</div>
          </div>
        </div>
        <div class="review-text">${esc(c.content)}</div>
        ${replies}
        <div class="review-foot">${c.likeCount > 0 ? `<span class="review-online-meta">${icon('heart')} ${Number(c.likeCount) || 0}</span>` : ''}<span class="review-online-meta">TouchGal 讨论版</span></div>
      </article>`;
    })
    .join('');
}

async function loadOnlineComments(game, page = 1) {
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) {
    onlineCommentsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
    refreshDetailBody();
    return;
  }
  if (page === 1 && !onlineCommentsState.data) {
    const cache = readJsonCache(TG_COMMENTS_CACHE + tg.uniqueId);
    if (cache && Array.isArray(cache.comments)) {
      onlineCommentsState = { loading: true, error: '', needLogin: false, fromCache: true, data: { comments: cache.comments, total: cache.total || cache.comments.length, page: 1, limit: 20 }, page: 1 };
    }
  }
  onlineCommentsState.loading = true;
  onlineCommentsState.error = '';
  refreshDetailBody();
  try {
    const data = await api(`/api/touchgal/comments?uniqueId=${encodeURIComponent(tg.uniqueId)}&page=${page}&limit=20`);
    if (reviewsMode !== 'discussion') return;
    if (!data.ok) {
      onlineCommentsState = {
        loading: false,
        error: data.error || 'TouchGal 没有返回讨论版内容',
        needLogin: Boolean(data.needLogin),
        data: onlineCommentsState.data || null,
        page,
        fromCache: Boolean(onlineCommentsState.data),
      };
    } else {
      const previous = page > 1 && onlineCommentsState.data ? onlineCommentsState.data.comments : [];
      const comments = [...previous, ...(data.comments || [])];
      onlineCommentsState = {
        loading: false,
        error: '',
        needLogin: false,
        data: { comments, total: data.total || comments.length, page, limit: 20 },
        page,
        fromCache: false,
      };
      if (page === 1) writeJsonCache(TG_COMMENTS_CACHE + tg.uniqueId, { comments, total: data.total || comments.length, savedAt: Date.now() });
    }
  } catch (err) {
    if (reviewsMode !== 'discussion') return;
    onlineCommentsState = {
      loading: false,
      error: err.message || '读取讨论版失败',
      needLogin: /登录/.test(String(err.message || '')),
      data: onlineCommentsState.data || null,
      page,
      fromCache: Boolean(onlineCommentsState.data),
    };
  }
  refreshDetailBody();
}

function onlineCommentsBody(game) {
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) {
    return `<div class="online-review-gate"><div class="empty-art">${icon('external')}</div><h2 class="online-gate-title">没有 TouchGal 作品标识</h2><p>只有从 TouchGal 导入的作品才能读取在线讨论版。</p></div>`;
  }
  if (onlineCommentsState.loading && !onlineCommentsState.data) {
    return `<div class="online-review-loading"><span class="spinner"></span>正在从 TouchGal 读取讨论版…</div>`;
  }
  if (onlineCommentsState.needLogin) {
    return `<div class="online-review-gate">
      <div class="empty-art">${icon('lock')}</div>
      <h2 class="online-gate-title">需要登录 TouchGal</h2>
      <p>TouchGal 讨论版要求登录后才能查看。登录窗口与导入使用同一个登录会话，登录一次即可。</p>
      <div class="gate-actions">
        <button type="button" class="btn primary small" data-action="touchgal-login">${icon('external')} 打开 TouchGal 登录</button>
        <button type="button" class="btn ghost small" data-action="discussion-refresh">${icon('refresh')} 登录后刷新</button>
      </div>
    </div>`;
  }
  if (onlineCommentsState.error && !onlineCommentsState.data) {
    return `<div class="online-review-gate"><div class="empty-art">${icon('x')}</div><h2 class="online-gate-title">讨论版读取失败</h2><p>${esc(onlineCommentsState.error)}</p><div class="gate-actions"><button type="button" class="btn ghost small" data-action="discussion-refresh">${icon('refresh')} 重试</button></div></div>`;
  }
  const data = onlineCommentsState.data || { comments: [], total: 0, page: 1 };
  const more = Number(data.total) > Number(data.page || 1) * 20;
  return `<div class="online-review-note">${icon('external')} 以下讨论来自 TouchGal，在线读取、只读显示。${onlineCommentsState.fromCache ? ' <span class="link-online-cache">离线缓存</span>' : ''}</div>
    ${onlineCommentsState.error ? `<div class="online-review-note error">${esc(onlineCommentsState.error)}</div>` : ''}
    <div class="review-list">${discussionRows(data.comments || [])}</div>
    ${more ? `<div class="online-review-more"><button type="button" class="btn ghost small" data-action="discussion-more">${icon('chevron-down')} 加载更多</button></div>` : ''}`;
}

function reviewsTab(game) {
  const avg = reviewAverage(game);
  const tg = touchgalInfo(game);
  const scored = game.reviews.filter((r) => r.score > 0).length;
  const reviews = [...game.reviews].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const defaultAuthor = (state.meta && state.meta.owner) || '我';

  const rows = reviews.length
    ? reviews
        .map((r) => {
          const h = hashStr(r.author || '匿名') % 360;
          return `<article class="review-card">
            <div class="review-head">
              <span class="avatar" style="--h:${h}">${esc(Array.from(r.author || '匿')[0])}</span>
              <div>
                <div class="review-author">${esc(r.author || '匿名')}</div>
                <div class="review-date">${formatDate(String(r.createdAt).slice(0, 10))}</div>
              </div>
              ${r.score > 0 ? `<span class="review-score">${fmtScore(r.score)}<small>/5</small></span>` : ''}
            </div>
            <div class="review-text">${esc(r.text)}</div>
            <div class="review-foot">
              <button type="button" class="icon-btn danger" data-action="delete-review" data-review="${esc(r.id)}" title="删除评论">${icon('trash')}</button>
            </div>
          </article>`;
        })
        .join('')
    : '<div class="empty-mini">还没有评论。写下第一篇，给未来的自己留个记录。</div>';

  const switchMarkup = `<div class="review-switch" role="group" aria-label="评论来源">
    <button type="button" class="review-switch-btn ${reviewsMode === 'local' ? 'active' : ''}" data-action="reviews-mode" data-mode="local">${icon('edit')} 本机评论 <span>${game.reviews.length}</span></button>
    <button type="button" class="review-switch-btn ${reviewsMode === 'online' ? 'active' : ''}" data-action="reviews-mode" data-mode="online">${icon('star')} 在线评价 <span>${tg.ratingCount || ''}</span></button>
    <button type="button" class="review-switch-btn ${reviewsMode === 'discussion' ? 'active' : ''}" data-action="reviews-mode" data-mode="discussion">${icon('external')} 讨论版${tg.commentCount ? ` <span>${tg.commentCount}</span>` : ''}</button>
  </div>`;

  if (reviewsMode === 'online') {
    return `${switchMarkup}
      <div class="reviews-head online-head">
        <div class="reviews-head-info">
          <strong>TouchGal 游戏评价</strong>
          <p>${tg.ratingCount ? `社区共 ${tg.ratingCount} 条评价 · ` : ''}${tg.rating > 0 ? `均分 ${fmtScore(tg.rating)} / 10 · ` : ''}只显示写了评价内容的条目；在线评价只读。</p>
        </div>
      </div>
      ${onlineReviewsBody(game)}`;
  }

  if (reviewsMode === 'discussion') {
    return `${switchMarkup}
      <div class="reviews-head online-head">
        <div class="reviews-head-info">
          <strong>TouchGal 讨论版</strong>
          <p>${tg.commentCount ? `社区共 ${tg.commentCount} 条讨论 · ` : ''}在线读取，只读显示，登录要求与 TouchGal 一致。</p>
        </div>
      </div>
      ${onlineCommentsBody(game)}`;
  }

  return `
    ${switchMarkup}
    <div class="reviews-head">
      <div class="review-avg">${avg ? avg.toFixed(1) : '—'}<small>/ 5</small></div>
      <div class="reviews-head-info">
        <strong>${game.reviews.length} 篇本机评论</strong>
        <p>${scored ? `${scored} 篇带评分 · 综合 ${avg.toFixed(1)} / 5` : '本机评论版，用于记录通关感想、路线推荐与吐槽。'}</p>
        ${tg.url ? `<span class="text-links"><a class="text-link" href="${esc(touchgalTabUrl(tg.url, 'comments'))}" target="_blank" rel="noopener noreferrer">${icon('external')} TouchGal 讨论版</a><a class="text-link" href="${esc(touchgalTabUrl(tg.url, 'rating'))}" target="_blank" rel="noopener noreferrer">${icon('star')} TouchGal 游戏评价</a></span>` : ''}
      </div>
    </div>

    <form class="review-form" id="review-form" autocomplete="off">
      <div class="review-form-row">
        <input class="input author" name="author" maxlength="40" value="${esc(defaultAuthor)}" placeholder="昵称">
      </div>
      <textarea class="textarea" name="text" maxlength="3000" placeholder="这一作最打动你的地方是…" required></textarea>
      <div class="review-form-foot">
        <span class="hint">仅保存在本机，不会发布到 TouchGal。个人评分请在左侧「我的评分」里设置。</span>
        <button type="submit" class="btn primary small">${icon('spark')} 发表评论</button>
      </div>
    </form>

    <div class="review-list">${rows}</div>`;
}

/* ---------------- CG tab ---------------- */

function cgTile(game, album, image, index) {
  return `<button type="button" class="cg-tile" data-action="open-lightbox" data-game="${esc(game.id)}" data-album="${esc(album.id)}" data-index="${index}" title="${esc(image.caption || image.name || '查看 CG')}">
    <img src="${esc(mediaUrl(image.file))}" alt="${esc(image.caption || image.name || 'CG')}" loading="eager">
    ${image.favorite ? `<span class="cg-fav on" style="opacity:1">${icon('heart')}</span>` : ''}
    <span class="cg-tile-caption">${esc(image.caption || image.name || '')}</span>
  </button>`;
}

function cgTab(game) {
  const albums = game.albums;
  const total = cgCount(game);
  const blocks = albums
    .map((album) => {
      const tiles = album.images.map((img, i) => cgTile(game, album, img, i)).join('');
      return `<section class="detail-album">
        <div class="album-head">
          <span class="album-name">${icon('folder')}${esc(album.name)}</span>
          <span class="album-count">${album.images.length} 张</span>
          <div class="album-actions">
            <button type="button" class="icon-btn" data-action="rename-album" data-album="${esc(album.id)}" title="重命名相册">${icon('edit')}</button>
            <button type="button" class="icon-btn danger" data-action="delete-album" data-album="${esc(album.id)}" title="删除相册">${icon('trash')}</button>
          </div>
        </div>
        ${album.description ? `<div class="album-desc">${esc(album.description)}</div>` : ''}
        <div class="cg-grid">
          ${tiles}
          <button type="button" class="upload-tile" data-action="upload-cg" data-album="${esc(album.id)}">${icon('upload')}<span>添加 CG</span></button>
          <button type="button" class="upload-tile link-tile" data-action="add-cg-link" data-album="${esc(album.id)}">${icon('link')}<span>用链接添加</span></button>
        </div>
      </section>`;
    })
    .join('');

  const online = tgExtrasFor(game);
  const tg = touchgalInfo(game);
  const onlineBlock = tg.uniqueId
    ? `<section class="detail-album online-album">
        <div class="album-head">
          <span class="album-name">${icon('external')} TouchGal 在线图集</span>
          <span class="album-count">${online.introImages.length} 张${online.fromCache ? ' · 离线缓存' : online.loading ? ' · 加载中' : ' · 在线'}</span>
          <div class="album-actions">
            <button type="button" class="icon-btn" data-action="refresh-tg-extras" title="刷新在线资料">${icon('refresh')}</button>
          </div>
        </div>
        <div class="album-desc">来自 TouchGal 简介的图片，在线加载，不会保存到启动器文件夹里。</div>
        ${online.error && !online.introImages.length
          ? `<div class="online-review-note error">${esc(online.error)}</div>`
          : online.introImages.length
            ? `<div class="cg-grid online-grid">${online.introImages
                .map((url, i) => `<button type="button" class="cg-tile online-tile" data-action="open-online-lightbox" data-index="${i}" title="TouchGal 在线图片 ${i + 1}"><img src="${esc(url)}" alt="TouchGal 简介图 ${i + 1}" loading="lazy" referrerpolicy="no-referrer"></button>`)
                .join('')}</div>`
            : `<div class="album-empty">${online.loading ? '正在读取在线图集…' : 'TouchGal 简介里没有图片。'}</div>`}
      </section>`
    : '';

  return `
    <div id="detail-cg-panel" data-panel="cg">
    <div class="cg-detail-toolbar">
      <div>
        <div class="panel-title">${icon('image')} 相册整理</div>
        <p>共 ${total} 张本机 CG，分在 ${albums.length} 个相册里。点击图片进入灯箱，可写说明、收藏或设为封面。</p>
      </div>
      <button type="button" class="btn soft small" data-action="add-album">${icon('plus')} 新建相册</button>
    </div>
    ${onlineBlock}
    ${albums.length
      ? blocks
      : `<div class="empty-state" style="padding:48px 20px">
          <div class="empty-art">${icon('image')}</div>
          <h2>还没有整理过 CG</h2>
          <p>先建一个相册，再把喜欢的 CG 拖进来。相册可以按角色、路线或场景划分。</p>
          <div class="empty-actions">
            <button type="button" class="btn primary small" data-action="add-album">${icon('plus')} 新建相册</button>
            <button type="button" class="btn ghost small" data-action="upload-cg" data-album="">${icon('upload')} 直接上传</button>
            <button type="button" class="btn ghost small" data-action="add-cg-link" data-album="">${icon('link')} 用链接添加</button>
          </div>
        </div>
    </div>`}`;
}

/* ---------------- CG upload ---------------- */

async function handleCgLink(game, albumId) {
  if (!game) return;
  const link = await askText({
    title: '用图片链接添加 CG',
    description: '直接填写图片地址（https:// 开头），支持 PNG / JPG / WEBP / GIF。外链图片不占本机空间。',
    placeholder: 'https://example.com/cg.jpg',
    confirmText: '添加到相册',
    maxlength: 800,
  });
  if (!link) return;
  const url = String(link).trim();
  if (!/^https?:\/\//i.test(url)) {
    toast('图片链接需要以 http:// 或 https:// 开头', 'error');
    return;
  }
  let album = game.albums.find((a) => a.id === albumId);
  if (!album) {
    album = normalizeAlbum({ name: '默认相册' });
    game.albums.push(album);
  }
  album.images.push(normalizeImage({ file: url, name: '', caption: '', favorite: false }));
  markDirty();
  if (ui.detailId) refreshDetailBody();
  if (ui.view === 'cg' && typeof renderCgResults === 'function') renderCgResults();
  toast('已用链接添加 1 张 CG');
}

async function handleCgFiles(files) {
  const game = pendingCgUpload ? findGame(pendingCgUpload.gameId) : findGame(ui.detailId);
  if (!game) return;
  let album = game.albums.find((a) => a.id === (pendingCgUpload && pendingCgUpload.albumId));
  if (!album) {
    album = normalizeAlbum({ name: '默认相册' });
    game.albums.push(album);
  }
  pendingCgUpload = null;
  const total = files.length;
  toast(`正在上传 ${total} 张 CG…`, 'info', 1600);
  let added = 0;
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    if (!file.type.startsWith('image/')) continue;
    if (file.size > 32 * 1024 * 1024) {
      toast(`${file.name} 超过 32MB，已跳过`, 'error');
      continue;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api('/api/upload', { method: 'POST', body: { name: file.name, dataUrl } });
      album.images.push(
        normalizeImage({
          file: res.file,
          name: file.name.replace(/\.[^.]+$/, ''),
          caption: '',
          favorite: false,
        }),
      );
      added += 1;
      markDirty();
    } catch (err) {
      toast(`${file.name} 上传失败：${err.message}`, 'error');
    }
  }
  markDirty();
  if (ui.detailId) refreshDetailBody();
  if (ui.view === 'cg' && typeof renderCgResults === 'function') renderCgResults();
  if (added) toast(`已添加 ${added} 张 CG`);
  else toast('没有可用的图片', 'error');
}

/* ---------------- lightbox ---------------- */

function lightboxData() {
  if (!lightbox) return null;
  const game = findGame(lightbox.gameId);
  if (!game) return null;
  if (lightbox.online) {
    const images = lightbox.images || [];
    if (!images.length) return null;
    const index = clamp(lightbox.index, 0, images.length - 1);
    const album = {
      id: '__online__',
      name: 'TouchGal 在线图集',
      images: images.map((url) => ({ id: url, file: url, name: '', caption: '', favorite: false })),
    };
    return { game, album, image: album.images[index], index, online: true };
  }
  const album = game.albums.find((a) => a.id === lightbox.albumId);
  if (!album || !album.images.length) return null;
  const index = clamp(lightbox.index, 0, album.images.length - 1);
  return { game, album, image: album.images[index], index };
}

function openOnlineLightbox(gameId, index = 0) {
  const game = findGame(gameId);
  if (!game) return;
  const tg = touchgalInfo(game);
  const extras = tgExtrasFor(game);
  if (!tg.uniqueId || !extras.introImages.length) return;
  lightbox = { gameId, online: true, images: extras.introImages.slice(), index: clamp(Number(index) || 0, 0, extras.introImages.length - 1) };
  renderLightbox();
}

function openLightbox(gameId, albumId, index = 0) {
  const game = findGame(gameId);
  if (!game) return;
  const album = game.albums.find((a) => a.id === albumId);
  if (!album || !album.images.length) return;
  lightbox = { gameId, albumId, index: clamp(Number(index) || 0, 0, album.images.length - 1) };
  renderLightbox();
}

function closeLightbox() {
  const root = $('#lightbox-root');
  if (!root) return;
  root.innerHTML = '';
  lightbox = null;
  syncBodyLock();
}

function renderLightbox() {
  const root = $('#lightbox-root');
  const data = lightboxData();
  if (!data) {
    closeLightbox();
    return;
  }
  const { game, album, image, index } = data;
  const online = Boolean(lightbox && lightbox.online);
  const total = album.images.length;
  const downloadUrl = mediaUrl(image.file);
  const canDeleteFile = false;
  root.innerHTML = `
    <div class="lightbox">
      <div class="lb-top">
        <div>
          <div class="lb-title">${esc(game.title)}</div>
          <div class="lb-sub">${esc(album.name)} · ${index + 1} / ${total}</div>
        </div>
        <button type="button" class="icon-btn lb-close" data-action="lb-close" aria-label="关闭">${icon('x')}</button>
      </div>
      <div class="lb-main">
        <div class="lb-stage">
          <button type="button" class="lb-nav prev" data-action="lb-prev" aria-label="上一张">${icon('chevron-left')}</button>
          <img class="lb-image" src="${esc(downloadUrl)}" alt="${esc(image.caption || image.name || game.title)}">
          <button type="button" class="lb-nav next" data-action="lb-next" aria-label="下一张">${icon('chevron-right')}</button>
          <div class="lb-counter">${index + 1} / ${total}</div>
        </div>
        <aside class="lb-side">
          ${online
            ? `<div class="field">
            <label>在线图片</label>
            <p class="field-hint">来自 TouchGal 简介，在线加载，不会保存到启动器文件夹里。</p>
          </div>
          <div class="lb-meta">
            ${esc(game.title)}<br>
            TouchGal 在线图集 · 第 ${index + 1} 张
          </div>
          <div class="lb-actions online-actions">
            <a class="btn ghost small" href="${esc(downloadUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} 打开原图</a>
            <a class="btn ghost small" href="/api/download-image?url=${encodeURIComponent(downloadUrl)}" download>${icon('download')} 下载图片</a>
          </div>
          <p class="field-hint">← → 切换 · Esc 关闭</p>`
            : `<div class="field">
            <label for="lb-caption">说明文字</label>
            <input class="input" id="lb-caption" value="${esc(image.caption)}" maxlength="160" placeholder="给这张 CG 写一句注释…">
          </div>
          <div class="field">
            <label for="lb-move">移动到相册</label>
            <select class="select" id="lb-move">
              ${game.albums.map((a) => `<option value="${esc(a.id)}" ${a.id === album.id ? 'selected' : ''}>${esc(a.name)}（${a.images.length}）</option>`).join('')}
            </select>
          </div>
          <div class="lb-meta">
            ${esc(game.title)}<br>
            原文件名：${esc(image.name || '未命名')}<br>
            收录于 ${formatDate(String(image.addedAt).slice(0, 10))}
          </div>
          <div class="lb-actions">
            <button type="button" class="btn ghost small lb-fav ${image.favorite ? 'on' : ''}" data-action="lb-fav">
              ${icon('heart')} ${image.favorite ? '已收藏这张' : '收藏这张'}
            </button>
            <button type="button" class="btn ghost small" data-action="lb-set-cover">${icon('star')} 设为作品封面</button>
            <a class="btn ghost small" href="${esc(downloadUrl)}" download="${esc(image.name || 'cg')}">${icon('download')} 下载原图</a>
            <button type="button" class="btn danger small" data-action="lb-delete">${icon('trash')} 删除这张</button>
          </div>
          <p class="field-hint">← → 切换 · Esc 关闭</p>`}
        </aside>
      </div>
    </div>`;
  syncBodyLock();
}

function refreshGalleryBehind() {
  if (ui.detailId) rerenderDetail({ keepScroll: true });
  if (ui.view === 'cg' && typeof renderCgResults === 'function') renderCgResults();
}

function imageIsReferenced(ref) {
  if (!ref) return false;
  if (state.games.some((g) => g.cover === ref)) return true;
  return state.games.some((g) => g.albums.some((a) => a.images.some((img) => img.file === ref)));
}

function cleanupImages(refs) {
  const unique = [...new Set(refs.filter((r) => r && !r.startsWith('/') && !/^https?:/i.test(r)))];
  unique.forEach((file) => {
    if (!imageIsReferenced(file)) {
      api('/api/delete-image', { method: 'POST', body: { file } }).catch(() => {});
    }
  });
}

/* ---------------- status / path ---------------- */

async function refreshLaunchStatus() {
  const el = $('#launch-status');
  if (!el) return;
  const input = $('.detail-modal [data-field="launchPath"]');
  const path = input ? input.value.trim() : '';
  if (!path) {
    el.className = 'launch-status';
    el.innerHTML = '<span class="dot"></span>尚未设置启动路径';
    return;
  }
  el.className = 'launch-status';
  el.innerHTML = '<span class="dot"></span>正在检查路径…';
  try {
    const info = await api('/api/path-info', { method: 'POST', body: { path } });
    if (!info.exists) {
      el.className = 'launch-status bad';
      el.innerHTML = '<span class="dot"></span>找不到这个路径';
    } else {
      el.className = 'launch-status ok';
      el.innerHTML = `<span class="dot"></span>${info.isDirectory ? '作品文件夹' : '文件'} · ${esc(info.name)}`;
    }
  } catch {
    el.className = 'launch-status bad';
    el.innerHTML = '<span class="dot"></span>无法检查路径';
  }
}

async function deleteGameById(id) {
  const game = findGame(id);
  if (!game) return;
  const ok = await askConfirm({
    title: '删除这部作品？',
    message: `《${game.title}》的评论、游玩记录与 CG 索引会一并删除，且无法恢复。图片文件本身会保留在 data/uploads 中。`,
    confirmText: '删除作品',
  });
  if (!ok) return;
  state.games = state.games.filter((g) => g.id !== id);
  if (ui.detailId === id) ui.detailId = null;
  if (ui.cgGame === id) ui.cgGame = 'all';
  closeModal();
  markDirty();
  renderView();
  toast('作品已删除');
}

/* ---------------- online reviews ---------------- */

async function loadOnlineReviews(game, page = 1) {
  if (!game) return;
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) {
    onlineReviewsState = { loading: false, error: '', needLogin: false, data: null, page: 1 };
    refreshDetailBody();
    return;
  }
  onlineReviewsState.loading = true;
  onlineReviewsState.error = '';
  onlineReviewsState.needLogin = false;
  refreshDetailBody();
  try {
    const data = await api(`/api/touchgal/ratings?uniqueId=${encodeURIComponent(tg.uniqueId)}&page=${page}&limit=20`);
    if (reviewsMode !== 'online') return;
    if (!data.ok) {
      onlineReviewsState = { loading: false, error: data.error || 'TouchGal 没有返回游戏评价', needLogin: Boolean(data.needLogin), data: null, page };
    } else {
      const previous = page > 1 && onlineReviewsState.data ? onlineReviewsState.data.ratings : [];
      onlineReviewsState = {
        loading: false,
        error: '',
        needLogin: false,
        data: { ratings: [...previous, ...(data.ratings || [])], total: data.total || 0, page, limit: data.limit || 20 },
        page,
      };
    }
  } catch (err) {
    if (reviewsMode !== 'online') return;
    onlineReviewsState = { loading: false, error: err.message || '读取在线评价失败', needLogin: /登录/.test(String(err.message || '')), data: null, page };
  }
  refreshDetailBody();
}

/* ---------------- action / change / submit ---------------- */

async function handleDetailAction(action, el) {
  const game = ui.detailId ? findGame(ui.detailId) : null;
  switch (action) {
    case 'detail-tab':
      if (!game) return true;
      ui.detailTab = el.dataset.tab || 'overview';
      if (ui.detailTab === 'reviews' && reviewsMode === 'online' && !onlineReviewsState.data && !onlineReviewsState.loading) {
        loadOnlineReviews(game, 1);
      }
      if (ui.detailTab === 'reviews' && reviewsMode === 'discussion' && !onlineCommentsState.data && !onlineCommentsState.loading) {
        loadOnlineComments(game, 1);
      }
      if (ui.detailTab === 'cg') ensureTgExtras(game);
      refreshDetailBody(true);
      return true;

    case 'reviews-mode':
      if (!game) return true;
      reviewsMode = ['online', 'discussion'].includes(el.dataset.mode) ? el.dataset.mode : 'local';
      if (reviewsMode === 'online' && !onlineReviewsState.data && !onlineReviewsState.loading) {
        loadOnlineReviews(game, 1);
      } else if (reviewsMode === 'discussion' && !onlineCommentsState.data && !onlineCommentsState.loading) {
        loadOnlineComments(game, 1);
      } else {
        refreshDetailBody();
      }
      return true;

    case 'discussion-refresh':
      if (!game) return true;
      loadOnlineComments(game, 1);
      return true;

    case 'discussion-more':
      if (!game) return true;
      loadOnlineComments(game, (onlineCommentsState.page || 1) + 1);
      return true;

    case 'refresh-tg-extras':
      if (!game) return true;
      {
        const tg = touchgalInfo(game);
        if (!tg.uniqueId) return true;
        tgExtras.uniqueId = '';
        tgExtras.attempted = false;
        ensureTgExtras(game);
        toast('正在刷新 TouchGal 在线资料');
      }
      return true;

    case 'toggle-link-intro':
      {
        const url = el.dataset.url || '';
        if (!url) return true;
        if (linkIntroOpen.has(url)) linkIntroOpen.delete(url);
        else linkIntroOpen.add(url);
        // 只换下载链接面板，不整页重绘，展开简介时不会闪
        refreshDetailPanels();
      }
      return true;

    case 'online-refresh':
      if (!game) return true;
      loadOnlineReviews(game, 1);
      return true;

    case 'online-more':
      if (!game) return true;
      loadOnlineReviews(game, (onlineReviewsState.page || 1) + 1);
      return true;

    case 'touchgal-login':
      try {
        await api('/api/touchgal/login', { method: 'POST', body: {} });
        toast('已打开 TouchGal 登录窗口；登录后点「登录后刷新」');
      } catch (err) {
        toast(err.message, 'error');
      }
      return true;

    case 'toggle-notes': {
      const area = $('#detail-notes');
      if (!area) return true;
      const expanded = area.classList.toggle('expanded');
      el.textContent = expanded ? '收起简介' : '展开查看剩余内容';
      return true;
    }

    case 'toggle-links':
      detailLinksExpanded = !detailLinksExpanded;
      refreshDetailPanels();
      return true;

    case 'rate':
      if (!game) return true;
      {
        const score = clamp(roundRating(el.dataset.score), 0, 5);
        game.rating = game.rating === score ? 0 : score;
        game.updatedAt = new Date().toISOString();
        markDirty();
        syncRatingControls(game);
        refreshLibraryBehind();
      }
      return true;

    case 'select-run':
      if (!game) return true;
      detailRunId = el.dataset.run || '';
      sessionEditId = '';
      refreshDetailPanels();
      return true;

    case 'add-run':
      if (!game) return true;
      {
        game.runs.push({
          id: uid('run'),
          manual: false,
          hours: 0,
          startedAt: todayStr(),
          finishedAt: '',
        });
        detailRunId = game.runs[game.runs.length - 1].id;
        sessionEditId = '';
        if (game.status === 'completed') game.status = 'replaying';
        else if (game.status === 'unplayed') {
          game.status = 'playing';
          if (!game.startedAt) game.startedAt = todayStr();
        }
        game.updatedAt = new Date().toISOString();
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
        toast(`已开始第 ${game.runs.length} 次游玩`);
      }
      return true;

    case 'delete-run':
      if (!game) return true;
      {
        const run = game.runs.find((r) => r.id === el.dataset.run);
        if (!run) return true;
        const no = runNumber(game, run);
        const ok = await askConfirm({
          title: `删除第 ${no} 次游玩？`,
          message: '这次游玩下的每日记录也会一起删除。',
          confirmText: '删除这次',
        });
        if (!ok) return true;
        const runId = run.id;
        game.runs = game.runs.filter((r) => r.id !== runId);
        game.sessions = game.sessions.filter((s) => s.run !== runId);
        detailRunId = '';
        sessionEditId = '';
        game.updatedAt = new Date().toISOString();
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
        toast('这次游玩已删除');
      }
      return true;

    case 'set-status':
      if (!game) return true;
      {
        const status = el.dataset.status;
        if (!STATUS[status]) return true;
        game.status = status;
        if ((status === 'playing' || status === 'completed' || status === 'replaying') && !game.startedAt) game.startedAt = todayStr();
        if (status === 'completed' && !game.finishedAt) game.finishedAt = todayStr();
        game.updatedAt = new Date().toISOString();
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
        toast(`已标记为「${STATUS[status].label}」`);
      }
      return true;

    case 'toggle-cat':
      if (!game) return true;
      {
        const catId = el.dataset.cat;
        if (game.categories.includes(catId)) game.categories = game.categories.filter((c) => c !== catId);
        else game.categories.push(catId);
        game.updatedAt = new Date().toISOString();
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
      }
      return true;

    case 'toggle-cat-fold':
      {
        const row = el.closest('.fold-row');
        if (row) {
          const key = row.dataset.fold || '';
          const open = !row.classList.contains('expanded');
          row.classList.toggle('expanded', open);
          if (key) detailFoldState[key] = open;
          syncDetailFolds();
        }
      }
      return true;

    case 'delete-game':
      await deleteGameById(el.dataset.id || (game && game.id));
      return true;

    case 'set-launch-mode':
      if (!game) return true;
      game.launchMode = el.dataset.mode === 'view' ? 'view' : 'story';
      game.updatedAt = new Date().toISOString();
      markDirty();
      $$('.launch-mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === game.launchMode));
      return true;

    case 'launch-game':
      if (!game) return true;
      if (!game.launchPath) {
        toast('请先填写启动路径', 'error');
        return true;
      }
      {
        const mode = game.launchMode === 'view' ? 'view' : 'story';
        // 未满 1 分钟作废：启动时不建记录、不改状态，计时结束确认满 1 分钟后再落盘
        const run = mode === 'story' ? pendingStoryRun(game) : null;
        const nextNumber = run ? runNumber(game, run) : game.runs.length + 1;
        try {
          const res = await api('/api/launch', {
            method: 'POST',
            body: { path: game.launchPath, gameId: game.id, mode, runId: run ? run.id : '' },
          });
          if (res.session) {
            playLog.active = [...(playLog.active || []).filter((s) => s.gameId !== game.id), res.session];
            updatePlayTimer();
          }
          if (mode === 'view') toast('鉴赏性游玩：满 1 分钟才计入总时长，不记游玩次数');
          else toast(`剧情性游玩：正在计时第 ${nextNumber} 次游玩（满 1 分钟才计入）`);
        } catch (err) {
          toast(err.message, 'error');
        }
      }
      return true;

    case 'stop-play':
      {
        const sessionId = el.dataset.session || '';
        try {
          await api('/api/play/stop', { method: 'POST', body: { sessionId, gameId: game ? game.id : '' } });
          await pollPlayLog();
          // 结果提示由 applyPlayEvents 给出：满 1 分钟才记录，不足 1 分钟会提示作废
        } catch (err) {
          toast(err.message, 'error');
        }
      }
      return true;

    case 'complete-run':
      if (!game) return true;
      {
        const run = game.runs.find((r) => r.id === el.dataset.run);
        if (!run) return true;
        run.completed = !run.completed;
        if (run.completed) {
          if (!run.finishedAt) run.finishedAt = todayStr();
          if (!game.startedAt) game.startedAt = run.startedAt || todayStr();
          game.finishedAt = run.finishedAt;
          game.status = 'completed';
          toast(`第 ${runNumber(game, run)} 次游玩已标记通关`);
        } else {
          game.finishedAt = '';
          if (game.status === 'completed') game.status = 'replaying';
          toast(`已取消「第 ${runNumber(game, run)} 次已通关」`);
        }
        game.updatedAt = new Date().toISOString();
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
      }
      return true;

    case 'open-game-folder':
      if (!game) return true;
      if (!game.launchPath) {
        toast('请先填写启动路径', 'error');
        return true;
      }
      try {
        await api('/api/open-folder', { method: 'POST', body: { path: game.launchPath, selectFile: true } });
      } catch (err) {
        toast(err.message, 'error');
      }
      return true;

    case 'copy-link':
      try {
        await navigator.clipboard.writeText(el.dataset.url || '');
        toast('链接已复制');
      } catch {
        toast('复制失败，请手动选择链接', 'error');
      }
      return true;

    case 'delete-link':
      if (!game) return true;
      {
        const id = el.dataset.link;
        game.links = game.links.filter((l) => l.id !== id);
        markDirty();
        refreshDetailPanels();
      }
      return true;

    case 'delete-session':
      if (!game) return true;
      {
        const id = el.dataset.session;
        game.sessions = game.sessions.filter((s) => s.id !== id);
        if (sessionEditId === id) sessionEditId = '';
        markDirty();
        refreshDetailPanels();
        refreshLibraryBehind();
      }
      return true;

    case 'edit-session':
      if (!game) return true;
      {
        const id = el.dataset.session || '';
        if (!game.sessions.some((s) => s.id === id)) return true;
        sessionEditId = id;
        refreshDetailPanels();
        const form = document.getElementById('session-form');
        if (form) {
          form.scrollIntoView({ block: 'nearest' });
          const input = form.querySelector('input[name="date"]');
          if (input) input.focus({ preventScroll: true });
        }
      }
      return true;

    case 'cancel-session-edit':
      sessionEditId = '';
      refreshDetailPanels();
      return true;

    case 'delete-review':
      if (!game) return true;
      {
        const id = el.dataset.review;
        const ok = await askConfirm({ title: '删除这条评论？', message: '删除后无法恢复。', confirmText: '删除' });
        if (!ok) return true;
        game.reviews = game.reviews.filter((r) => r.id !== id);
        markDirty();
        refreshDetailBody();
        toast('评论已删除');
      }
      return true;

    case 'add-album':
      if (!game) return true;
      {
        const name = await askText({
          title: '新建 CG 相册',
          description: '按角色、路线或场景整理都可以。',
          placeholder: '例如：真结局 / 海边场景',
          confirmText: '创建相册',
        });
        if (!name) return true;
        game.albums.push(normalizeAlbum({ name }));
        markDirty();
        ui.detailTab = 'cg';
        refreshDetailBody(true);
        toast('相册已创建');
      }
      return true;

    case 'rename-album':
      if (!game) return true;
      {
        const album = game.albums.find((a) => a.id === el.dataset.album);
        if (!album) return true;
        const name = await askText({ title: '重命名相册', value: album.name, confirmText: '保存' });
        if (!name) return true;
        album.name = name;
        markDirty();
        refreshDetailBody();
      }
      return true;

    case 'delete-album':
      if (!game) return true;
      {
        const album = game.albums.find((a) => a.id === el.dataset.album);
        if (!album) return true;
        const ok = await askConfirm({
          title: '删除这个相册？',
          message: `「${album.name}」里的 ${album.images.length} 张 CG 会从收藏中移除。`,
          confirmText: '删除相册',
        });
        if (!ok) return true;
        const files = album.images.map((i) => i.file);
        game.albums = game.albums.filter((a) => a.id !== album.id);
        if (game.cover && files.includes(game.cover)) game.cover = '';
        markDirty();
        rerenderDetail();
        cleanupImages(files);
        toast('相册已删除');
      }
      return true;

    case 'upload-cg':
      pendingCgUpload = { gameId: el.dataset.game || (game ? game.id : ui.detailId), albumId: el.dataset.album || '' };
      {
        const input = $('#cg-file-input');
        if (input) input.click();
      }
      return true;

    case 'add-cg-link':
      await handleCgLink(game || findGame(el.dataset.game), el.dataset.album || '');
      return true;

    case 'open-lightbox':
      openLightbox(el.dataset.game, el.dataset.album, Number(el.dataset.index) || 0);
      return true;

    case 'open-online-lightbox':
      if (!game) return true;
      openOnlineLightbox(game.id, Number(el.dataset.index) || 0);
      return true;

    case 'lb-close':
      closeLightbox();
      return true;

    case 'lb-prev':
    case 'lb-next':
      if (!lightbox) return true;
      {
        const data = lightboxData();
        if (!data) return true;
        const total = data.album.images.length;
        lightbox.index = action === 'lb-prev' ? (data.index - 1 + total) % total : (data.index + 1) % total;
        renderLightbox();
      }
      return true;

    case 'lb-fav':
      {
        const data = lightboxData();
        if (!data || data.online) return true;
        data.image.favorite = !data.image.favorite;
        markDirty();
        renderLightbox();
        refreshGalleryBehind();
      }
      return true;

    case 'lb-set-cover':
      {
        const data = lightboxData();
        if (!data || data.online) return true;
        data.game.cover = data.image.file;
        markDirty();
        refreshGalleryBehind();
        toast('已设为作品封面');
      }
      return true;

    case 'lb-delete':
      {
        const data = lightboxData();
        if (!data || data.online) return true;
        const ok = await askConfirm({ title: '删除这张 CG？', message: '图片会从相册中移除，如果未被其他作品引用，文件也会删除。', confirmText: '删除' });
        if (!ok) return true;
        const file = data.image.file;
        const album = data.album;
        album.images = album.images.filter((i) => i.id !== data.image.id);
        if (data.game.cover === file) data.game.cover = '';
        markDirty();
        cleanupImages([file]);
        refreshGalleryBehind();
        if (!album.images.length) {
          lightbox.index = 0;
          if (!album.images.length) closeLightbox();
          else renderLightbox();
        } else {
          lightbox.index = clamp(data.index, 0, album.images.length - 1);
          renderLightbox();
        }
        toast('CG 已删除');
      }
      return true;

    default:
      return false;
  }
}

function syncRatingControls(game) {
  const value = game.rating > 0 ? fmtScore(game.rating) : '—';
  const big = $('.rating-big');
  if (big) big.className = `rating-big tone-${myRatingTone(game.rating)}`;
  const label = $('#rating-value');
  if (label) label.textContent = value;
  const hint = $('.rating-hint');
  if (hint) hint.textContent = game.rating > 0 ? '个人评分 · 精确到 0.1' : '尚未评分 · 精确到 0.1';
  const number = $('#rating-number');
  if (number && document.activeElement !== number) number.value = game.rating > 0 ? String(game.rating) : '';
  const range = $('#rating-range');
  if (range) range.value = String(game.rating || 0);
  let hero = $('#detail-hero-score');
  if (!hero && game.rating > 0) {
    const kicker = $('.detail-kicker');
    const anchor = kicker ? kicker.querySelector('.detail-score.touchgal') : null;
    hero = document.createElement('span');
    hero.className = 'detail-score';
    hero.id = 'detail-hero-score';
    if (kicker) kicker.insertBefore(hero, anchor);
  }
  if (hero) {
    if (game.rating > 0) hero.innerHTML = `我的 ${fmtScore(game.rating)}<small>/5</small>`;
    else hero.remove();
  }
  $$('.rating-pips .pip').forEach((pip, i) => {
    pip.classList.toggle('on', game.rating >= i + 0.5);
  });
}

function handleDetailChange(el) {
  if (el.id === 'run-manual-toggle') {
    const game = ui.detailId ? findGame(ui.detailId) : null;
    if (!game) return true;
    const run = game.runs.find((r) => r.id === el.dataset.run) || ensureRun(game);
    run.manual = Boolean(el.checked);
    if (run.manual && !(run.hours > 0)) {
      run.hours = Math.round(runSessionHours(game, run) * 10) / 10;
    }
    detailRunId = run.id;
    game.updatedAt = new Date().toISOString();
    markDirty();
    refreshDetailPanels();
    refreshLibraryBehind();
    if (typeof renderStatsPage === 'function' && ui.view === 'stats') renderStatsPage();
    toast(run.manual ? `第 ${runNumber(game, run)} 次已改为「只记总时长」` : `第 ${runNumber(game, run)} 次已恢复每日记录`);
    return true;
  }
  if (['runHours', 'runStartedAt', 'runFinishedAt'].includes(el.dataset.field || '')) {
    const game = ui.detailId ? findGame(ui.detailId) : null;
    if (!game) return true;
    const run = game.runs.find((r) => r.id === el.dataset.run) || ensureRun(game);
    if (el.dataset.field === 'runHours') run.hours = Math.max(0, Number(el.value) || 0);
    if (el.dataset.field === 'runStartedAt') {
      run.startedAt = el.value;
      if (game.runs[0] && game.runs[0].id === run.id) game.startedAt = el.value;
    }
    if (el.dataset.field === 'runFinishedAt') {
      run.finishedAt = el.value;
      if (game.runs[game.runs.length - 1] && game.runs[game.runs.length - 1].id === run.id) game.finishedAt = el.value;
    }
    detailRunId = run.id;
    game.updatedAt = new Date().toISOString();
    markDirty();
    refreshDetailPanels();
    refreshLibraryBehind();
    if (typeof renderStatsPage === 'function' && ui.view === 'stats') renderStatsPage();
    return true;
  }
  if (el.id === 'rating-number' || el.id === 'rating-range') {
    const game = ui.detailId ? findGame(ui.detailId) : null;
    if (!game) return true;
    game.rating = clamp(roundRating(el.value), 0, 5);
    game.updatedAt = new Date().toISOString();
    if (el.id === 'rating-number') el.value = game.rating > 0 ? String(game.rating) : '';
    syncRatingControls(game);
    markDirty();
    refreshLibraryBehind();
    return true;
  }
  if (el.id === 'lb-caption' && lightbox) {
    const data = lightboxData();
    if (data && !data.online) {
      data.image.caption = el.value;
      markDirty();
      refreshGalleryBehind();
    }
    return true;
  }
  if (el.id === 'lb-move' && lightbox) {
    const data = lightboxData();
    if (!data || data.online) return true;
    const target = data.game.albums.find((a) => a.id === el.value);
    if (!target || target.id === data.album.id) return true;
    data.album.images = data.album.images.filter((i) => i.id !== data.image.id);
    target.images.push(data.image);
    lightbox.albumId = target.id;
    lightbox.index = target.images.length - 1;
    markDirty();
    refreshGalleryBehind();
    renderLightbox();
    toast(`已移动到「${target.name}」`);
    return true;
  }
  return false;
}

async function handleDetailSubmit(form, e) {
  const game = ui.detailId ? findGame(ui.detailId) : null;
  if (!game) return false;

  if (form.id === 'link-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const url = safeUrl(fd.get('url'));
    if (!url) {
      toast('请输入 http(s) 或 magnet 链接', 'error');
      return true;
    }
    let label = String(fd.get('label') || '').trim();
    if (!label) {
      try { label = new URL(url).hostname; } catch { label = '下载链接'; }
    }
    game.links.push({ id: uid('link'), label, url, download: 0 });
    markDirty();
    refreshDetailPanels();
    toast('链接已添加');
    return true;
  }

  if (form.id === 'session-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const editId = String(fd.get('editSession') || '');
    const editing = editId ? game.sessions.find((s) => s.id === editId) : null;
    const date = String(fd.get('date') || todayStr());
    const startTime = String(fd.get('startTime') || '');
    const endTime = String(fd.get('endTime') || '');
    let hours = Math.max(0, Number(fd.get('hours')) || 0);
    if (startTime && endTime) {
      const computed = sessionHours(startTime, endTime);
      if (computed === null) {
        toast('起止时间格式不正确', 'error');
        return true;
      }
      hours = computed;
    } else if (startTime || endTime) {
      toast('请同时填写开始时间和结束时间，或直接填小时数', 'error');
      return true;
    }
    if (!hours) {
      toast('一次游玩至少满 1 分钟；请填写本次游玩小时数，或填写不同的起止时间', 'error');
      return true;
    }
    // 未满 1 分钟的游玩作废：不计入总时长，也不留下每日记录
    if (hours * 60 < 1) {
      toast('一次游玩至少满 1 分钟；未满 1 分钟作废，不计入时长和记录', 'error');
      return true;
    }
    const note = String(fd.get('note') || '').trim();
    if (editing) {
      editing.date = date;
      editing.hours = hours;
      editing.startTime = startTime;
      editing.endTime = endTime;
      editing.note = note;
    } else {
      const runId = String(fd.get('run') || '');
      const run = game.runs.find((r) => r.id === runId) || ensureRun(game);
      if (!run.startedAt) run.startedAt = date;
      game.sessions.push({ id: uid('session'), run: run.id, date, hours, startTime, endTime, note });
      if (!game.startedAt) game.startedAt = date;
      if (game.status === 'unplayed') game.status = 'playing';
    }
    game.updatedAt = new Date().toISOString();
    if (editing) sessionEditId = '';
    markDirty();
    refreshDetailPanels();
    refreshLibraryBehind();
    toast(editing ? `游玩记录已修改 · ${fmtSessionHours(hours)}` : `游玩记录已添加 · ${fmtSessionHours(hours)}`);
    return true;
  }

  if (form.id === 'review-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const text = String(fd.get('text') || '').trim();
    if (!text) {
      toast('评论内容不能为空', 'error');
      return true;
    }
    game.reviews.unshift({
      id: uid('review'),
      author: String(fd.get('author') || '').trim() || '匿名',
      score: 0,
      text,
      createdAt: new Date().toISOString(),
    });
    markDirty();
    refreshDetailBody();
    toast('评论已发表');
    return true;
  }

  return false;
}
