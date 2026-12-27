'use strict';

/* ============================================================
   页面：CG 画廊 / 游玩统计 / 设置 / 示例数据与启动
   ============================================================ */

/* ---------------- demo collection ---------------- */

function demoImage(index, name, caption, favorite = false, date = '2026-10-04') {
  return normalizeImage({
    id: `demo_img_${pad2(index)}`,
    file: `/demo/cg-${pad2(index)}.svg`,
    name,
    caption,
    favorite,
    addedAt: `${date}T20:00:00+08:00`,
  });
}

function demoAlbum(id, name, description, images) {
  return normalizeAlbum({ id, name, description, images });
}

function demoGame(index, fields) {
  return {
    id: `demo_game_${pad2(index)}`,
    cover: `/demo/cover-${pad2(index)}.svg`,
    links: [],
    sessions: [],
    reviews: [],
    albums: [],
    ...fields,
  };
}

function buildDemoGames() {
  return [
    demoGame(1, {
      title: '星降る夜のエピローグ',
      originalTitle: '星降之夜的回声',
      brand: 'Luminous Note',
      releaseDate: '2023-11-24',
      categories: ['cat_pure', 'cat_fantasy', 'cat_tear'],
      tags: ['全年龄', '短篇', '星空', '真结局'],
      status: 'completed',
      rating: 9.5,
      notes: '把“离别”写得很轻，却在最后一场流星雨里全部还给了你。天文台的那段独白值得反复读。',
      createdAt: '2026-09-01T19:20:00+08:00',
      startedAt: '2026-09-12',
      finishedAt: '2026-10-03',
      links: [
        { id: 'demo_link_0101', label: '官方商店', url: 'https://example.com/hoshifuru-epilogue' },
        { id: 'demo_link_0102', label: 'DLsite', url: 'https://www.dlsite.com/maniax/' },
      ],
      sessions: [
        { id: 'demo_session_0101', date: '2026-09-12', hours: 5.5, note: '序章，星空作画很漂亮。' },
        { id: 'demo_session_0102', date: '2026-09-19', hours: 6, note: '读完了天文台的支线。' },
        { id: 'demo_session_0103', date: '2026-10-03', hours: 4.5, note: '真结局，哭到结尾字幕。' },
      ],
      reviews: [
        {
          id: 'demo_review_0101',
          author: '白昼の梦',
          score: 10,
          text: '不是靠催泪堆出来的感动。两个人在星空下承认“会分开”的那一刻，比任何告白都更接近爱。',
          createdAt: '2026-10-04T22:10:00+08:00',
        },
        {
          id: 'demo_review_0102',
          author: '星屑',
          score: 9.5,
          text: '短篇的完成度极高，音乐和 CG 都在为最后的告别服务。唯一可惜的是后日谈太短。',
          createdAt: '2026-10-05T00:20:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0101', '真结局', '最后一次流星雨前后的分镜。', [
          demoImage(1, 'galaxy-farewell', '银河下的告别', true, '2026-10-03'),
          demoImage(2, 'last-hold', '最后的牵手', false, '2026-10-03'),
          demoImage(3, 'before-dawn', '黎明之前', false, '2026-10-03'),
        ]),
        demoAlbum('demo_album_0102', '星空与回忆', '天文台、流星雨与日常片段。', [
          demoImage(4, 'observatory', '天文台的夜晚', true, '2026-09-19'),
          demoImage(5, 'meteor-shower', '流星雨', false, '2026-09-19'),
        ]),
      ],
    }),

    demoGame(2, {
      title: '樱色シンクロニシティ',
      originalTitle: '樱色同步',
      brand: '花筏',
      releaseDate: '2022-04-28',
      categories: ['cat_school', 'cat_pure', 'cat_comedy'],
      tags: ['校园', '青梅竹马', '甜作', '全年龄'],
      status: 'completed',
      rating: 8.5,
      notes: '标准但扎实的校园纯爱。共通线的玩笑节奏很好，告白场景的演出比立绘更出彩。',
      createdAt: '2026-06-20T18:10:00+08:00',
      startedAt: '2026-07-05',
      finishedAt: '2026-07-20',
      links: [
        { id: 'demo_link_0201', label: '官方商店', url: 'https://example.com/sakura-synchronicity' },
        { id: 'demo_link_0202', label: 'Steam', url: 'https://store.steampowered.com/' },
      ],
      sessions: [
        { id: 'demo_session_0201', date: '2026-07-05', hours: 4, note: '共通线，樱井的吐槽太密了。' },
        { id: 'demo_session_0202', date: '2026-07-12', hours: 5, note: '走完青梅竹马线。' },
        { id: 'demo_session_0203', date: '2026-07-19', hours: 3.5, note: '补完两个结局。' },
      ],
      reviews: [
        {
          id: 'demo_review_0201',
          author: '雨宫',
          score: 8,
          text: '没有惊天动地的展开，但每个放学后的傍晚都写得很真实。适合想被温柔对待的时候玩。',
          createdAt: '2026-07-21T21:40:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0201', '告白', '屋顶与樱花树下的两段告白。', [
          demoImage(6, 'rooftop-confession', '屋顶的告白', true, '2026-07-19'),
          demoImage(7, 'sakura-confession', '樱花树下的告白', false, '2026-07-19'),
        ]),
        demoAlbum('demo_album_0202', '放学后的教室', '夕阳、课桌和没写完的留言。', [
          demoImage(8, 'after-school', '放学后的教室', false, '2026-07-12'),
        ]),
      ],
    }),

    demoGame(3, {
      title: '月海のリフレイン',
      originalTitle: '月海回响',
      brand: 'Nocturne Works',
      releaseDate: '2021-08-13',
      categories: ['cat_mystery', 'cat_scifi', 'cat_fantasy'],
      tags: ['悬疑', '循环', '群像', '全年龄'],
      status: 'playing',
      rating: 8,
      notes: '目前走到第三轮循环。每次重来都会多一个细节，月面基地的广播很可疑。',
      createdAt: '2026-10-28T23:00:00+08:00',
      startedAt: '2026-11-08',
      links: [{ id: 'demo_link_0301', label: '官方商店', url: 'https://example.com/moonsea-refrain' }],
      sessions: [
        { id: 'demo_session_0301', date: '2026-11-08', hours: 3.5, note: '第一轮，记下广播里的编号。' },
        { id: 'demo_session_0302', date: '2026-11-15', hours: 2.5, note: '第二轮，发现时间线对不上。' },
        { id: 'demo_session_0303', date: '2026-11-22', hours: 4, note: '第三轮，开始怀疑舰长。' },
      ],
      reviews: [
        {
          id: 'demo_review_0301',
          author: '星屑',
          score: 8,
          text: '悬疑部分很抓人，但日常段略拖。等通关再改评分。',
          createdAt: '2026-11-16T00:05:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0301', '月海', '月面基地与潮汐走廊。', [
          demoImage(9, 'moon-base', '月面基地', true, '2026-11-08'),
          demoImage(10, 'tidal-corridor', '潮汐走廊', false, '2026-11-08'),
        ]),
        demoAlbum('demo_album_0302', '伏笔', '反复出现的广播与门牌号。', [
          demoImage(11, 'broadcast', '午夜广播', false, '2026-11-15'),
        ]),
      ],
    }),

    demoGame(4, {
      title: '放课后、雨の図書館',
      originalTitle: '放学后，雨中的图书馆',
      brand: '紙飛行機',
      releaseDate: '2024-02-22',
      categories: ['cat_daily', 'cat_tear', 'cat_school'],
      tags: ['日常', '治愈', '短篇', '雨'],
      status: 'paused',
      rating: 7.5,
      notes: '氛围很好，但连续几天玩会有点困。适合下雨的晚上一次读一小段。',
      createdAt: '2026-04-15T20:30:00+08:00',
      startedAt: '2026-05-03',
      links: [{ id: 'demo_link_0401', label: '官方商店', url: 'https://example.com/rainy-library' }],
      sessions: [
        { id: 'demo_session_0401', date: '2026-05-03', hours: 2, note: '雨季开始，先放一放。' },
        { id: 'demo_session_0402', date: '2026-05-10', hours: 1.5, note: '读到旧借书卡那一幕。' },
      ],
      reviews: [
        {
          id: 'demo_review_0401',
          author: '雨宫',
          score: 7.5,
          text: '像一杯放凉的茶。喜欢的人会很喜欢，但我需要更好的节奏。',
          createdAt: '2026-05-11T22:00:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0401', '雨中的图书馆', '窗边座位与旧借书卡。', [
          demoImage(12, 'rainy-window', '雨中的窗边', false, '2026-05-10'),
          demoImage(13, 'old-card', '旧借书卡', true, '2026-05-10'),
        ]),
      ],
    }),

    demoGame(5, {
      title: 'NEON HEARTBEAT',
      originalTitle: '霓虹心跳',
      brand: 'SYNTH//PINK',
      releaseDate: '2023-06-30',
      categories: ['cat_scifi', 'cat_comedy'],
      tags: ['赛博', '音乐', '快节奏', '全年龄'],
      status: 'dropped',
      rating: 6,
      notes: '美术和 UI 很潮，但主线像在赶场。先弃了，也许以后会捡回来。',
      createdAt: '2026-02-10T21:15:00+08:00',
      startedAt: '2026-03-14',
      links: [{ id: 'demo_link_0501', label: 'Bandcamp', url: 'https://bandcamp.com/' }],
      sessions: [
        { id: 'demo_session_0501', date: '2026-03-14', hours: 1.5, note: '开场演出很炸。' },
        { id: 'demo_session_0502', date: '2026-03-15', hours: 0.5, note: '卡在第二个追逐战，先放下。' },
      ],
      reviews: [
        {
          id: 'demo_review_0501',
          author: '白昼の梦',
          score: 6,
          text: '视听很潮，人物塑造却像短视频。适合当一块霓虹糖，不适合当正餐。',
          createdAt: '2026-03-16T01:20:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0501', '霓虹街景', '雨夜、广告牌与地下俱乐部。', [
          demoImage(14, 'neon-street', '霓虹街景', true, '2026-03-14'),
          demoImage(15, 'underground-club', '地下俱乐部', false, '2026-03-14'),
        ]),
      ],
    }),

    demoGame(6, {
      title: '夏空のメモリア',
      originalTitle: '夏空的记忆',
      brand: '蝉時雨',
      releaseDate: '2020-07-18',
      categories: ['cat_tear', 'cat_pure', 'cat_daily'],
      tags: ['夏日', '青春', '离别', '全年龄'],
      status: 'completed',
      rating: 9,
      notes: '每年夏天都会想起的一部。最后那张空无一人的海边 CG，比任何台词都重。',
      createdAt: '2025-12-01T19:00:00+08:00',
      startedAt: '2025-12-20',
      finishedAt: '2026-01-10',
      links: [
        { id: 'demo_link_0601', label: '官方商店', url: 'https://example.com/summer-sky-memoria' },
        { id: 'demo_link_0602', label: 'DLsite', url: 'https://www.dlsite.com/maniax/' },
      ],
      sessions: [
        { id: 'demo_session_0601', date: '2025-12-20', hours: 6, note: '序章到夏日祭。' },
        { id: 'demo_session_0602', date: '2025-12-27', hours: 5, note: '烟花大会。' },
        { id: 'demo_session_0603', date: '2026-01-03', hours: 4.5, note: '开始收线。' },
        { id: 'demo_session_0604', date: '2026-01-10', hours: 3, note: '结局，海边。' },
      ],
      reviews: [
        {
          id: 'demo_review_0601',
          author: '星屑',
          score: 9,
          text: '夏天结束的时候，人也会长大。它没有回避这一点，所以最后的告别才成立。',
          createdAt: '2026-01-11T00:30:00+08:00',
        },
      ],
      albums: [
        demoAlbum('demo_album_0601', '夏日海滩', '烟花、海风与蝉鸣。', [
          demoImage(16, 'summer-beach', '夏日海滩', true, '2026-01-10'),
          demoImage(17, 'fireworks', '烟花大会', false, '2025-12-27'),
        ]),
        demoAlbum('demo_album_0602', '毕业', '空无一人的海边与最后一封信。', [
          demoImage(18, 'empty-sea', '空无一人的海', true, '2026-01-10'),
        ]),
      ],
    }),

    demoGame(7, {
      title: '白昼夢のカーテンコール',
      originalTitle: '白日梦谢幕',
      brand: '夢灯',
      releaseDate: '2024-09-20',
      categories: ['cat_fantasy', 'cat_mystery'],
      tags: ['剧场', '梦', '待玩', '全年龄'],
      status: 'unplayed',
      rating: 0,
      notes: '被封面吸引先收进来。等手头的《月海》通关后再开。',
      createdAt: '2026-10-15T22:40:00+08:00',
      links: [{ id: 'demo_link_0701', label: '官方商店', url: 'https://example.com/daydream-curtain-call' }],
      albums: [],
    }),
  ];
}

function buildDemoState() {
  // Demo 源数据沿用 10 分制书写；载入时换算成 5 分制，避免旧示例显得突兀。
  const games = buildDemoGames().map((game) => ({
    ...game,
    rating: Math.round((game.rating / 2) * 10) / 10,
    reviews: game.reviews.map((review) => ({ ...review, score: Math.round((review.score / 2) * 10) / 10 })),
  }));
  return normalizeState({
    version: 2,
    meta: {
      createdAt: '2026-09-01T12:00:00+08:00',
      owner: '星屑',
      ratingScale: 5,
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    games,
  });
}

/* ---------------- shared page bits ---------------- */

function thumbMarkup(game, className = 'cg-game-thumb') {
  const first = (game.albums || []).flatMap((a) => a.images || []).find((img) => img.file);
  const ref = game.cover || (first && first.file) || '';
  return `<div class="${className}">${ref
    ? `<img src="${esc(mediaUrl(ref))}" alt="${esc(game.title)}" loading="lazy">`
    : `<span class="thumb-fallback">${icon('image')}</span>`}</div>`;
}

function emptyPage(title, message, actions) {
  return `
    <div class="empty-state">
      <div class="empty-art">${icon('image')}</div>
      <h2>${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="empty-actions">${actions}</div>
    </div>`;
}

/* ---------------- CG gallery ---------------- */

// TouchGal 简介图只在线读取并缓存到 localStorage；这里按作品分别记录，互不覆盖
const cgOnlineState = new Map();

function ensureCgOnline(game) {
  const tg = touchgalInfo(game);
  if (!tg.uniqueId) return null;
  const existing = cgOnlineState.get(tg.uniqueId);
  if (existing) return existing;

  const cache = readJsonCache(TG_EXTRAS_CACHE + tg.uniqueId);
  const cached = cache && Array.isArray(cache.introImages) ? cache.introImages.map(String) : [];
  const entry = { status: 'loading', images: cached, fromCache: cached.length > 0, error: '' };
  cgOnlineState.set(tg.uniqueId, entry);

  api(`/api/touchgal/extras?uniqueId=${encodeURIComponent(tg.uniqueId)}`)
    .then((data) => {
      if (!data || !data.ok) throw new Error((data && data.error) || 'TouchGal 资料读取失败');
      const images = (Array.isArray(data.introImages) ? data.introImages : []).map(String);
      cgOnlineState.set(tg.uniqueId, { status: 'ready', images, fromCache: false, error: '' });
      writeJsonCache(TG_EXTRAS_CACHE + tg.uniqueId, {
        links: Array.isArray(data.links) ? data.links : [],
        introImages: images,
        savedAt: Date.now(),
      });
    })
    .catch((err) => {
      const current = cgOnlineState.get(tg.uniqueId) || { images: [] };
      cgOnlineState.set(tg.uniqueId, { ...current, status: 'error', error: err.message || '读取 TouchGal 资料失败' });
    })
    .finally(() => {
      if (ui.view === 'cg') renderCgResults();
    });
  return entry;
}

function cgOnlineBlock(game, entry) {
  if (!entry) return '';
  const status = entry.status === 'error' && !entry.images.length
    ? ''
    : entry.fromCache
      ? ' · 离线缓存'
      : entry.status === 'loading'
        ? ' · 加载中'
        : ' · 在线';
  return `<div class="album-block online-album">
    <div class="album-head">
      <span class="album-name">${icon('external')} TouchGal 在线图集</span>
      <span class="album-count">${entry.images.length} 张${status}</span>
      <div class="album-actions">
        <button type="button" class="icon-btn" data-action="refresh-cg-online" data-game="${esc(game.id)}" title="刷新在线图集">${icon('refresh')}</button>
      </div>
    </div>
    <div class="album-desc">来自 TouchGal 简介的图片，在线加载，不会保存到启动器文件夹里。</div>
    ${entry.status === 'error' && !entry.images.length
      ? `<div class="online-review-note error">${esc(entry.error || 'TouchGal 资料读取失败')}</div>`
      : entry.images.length
        ? `<div class="cg-grid online-grid">${entry.images
            .map((url, i) => `<button type="button" class="cg-tile online-tile" data-action="open-cg-online" data-game="${esc(game.id)}" data-index="${i}" title="TouchGal 在线图片 ${i + 1}"><img src="${esc(url)}" alt="TouchGal 简介图 ${i + 1}" loading="lazy" referrerpolicy="no-referrer"></button>`)
            .join('')}</div>`
        : `<div class="album-empty">${entry.status === 'loading' ? '正在读取在线图集…' : 'TouchGal 简介里没有图片。'}</div>`}
  </div>`;
}

function renderCGPage() {
  const games = state.games;
  const total = allCgCount();
  const albumCount = games.reduce((sum, g) => sum + g.albums.filter((a) => a.images.length).length, 0);
  const favCount = games.reduce(
    (sum, g) => sum + g.albums.reduce((inner, a) => inner + a.images.filter((img) => img.favorite).length, 0),
    0,
  );
  const options = [
    ['all', '全部作品'],
    ...games.map((g) => [g.id, `${g.title}（${cgCount(g)}）`]),
  ]
    .map(([id, label]) => `<option value="${esc(id)}" ${ui.cgGame === id ? 'selected' : ''}>${esc(label)}</option>`)
    .join('');

  $('#view').innerHTML = `
    ${pageHead('CG ARCHIVE', 'CG 画廊 <em>·</em> 星屑', '把所有作品的 CG 集中在一处，按相册、作品或关键词检索。', `
      <button type="button" class="btn ghost" data-nav="library">${icon('grid')} 游戏库</button>
      <button type="button" class="btn primary" data-action="add-game">${icon('plus')} 添加游戏</button>
    `)}
    <div class="cg-toolbar">
      <div class="search-box">
        ${icon('search')}
        <input class="input" id="cg-search" type="search" placeholder="搜索作品、相册或 CG 说明…" value="${esc(ui.cgSearch)}" autocomplete="off" spellcheck="false">
        <kbd>Ctrl K</kbd>
      </div>
      <select class="select" id="cg-game-filter" aria-label="按作品筛选">${options}</select>
      <span class="cg-stat">${icon('image')} 共 <strong>${total}</strong> 张</span>
      <span class="cg-stat">${icon('folder')} <strong>${albumCount}</strong> 个相册</span>
      <span class="cg-stat">${icon('heart')} <strong>${favCount}</strong> 张收藏</span>
      <button type="button" class="btn ghost small" data-action="clear-cg-filters">${icon('filter')} 重置</button>
    </div>
    <div id="cg-results"></div>`;

  renderCgResults();
}

function renderCgResults() {
  const root = $('#cg-results');
  if (!root || !state) return;

  if (!state.games.length) {
    root.innerHTML = emptyPage(
      '收集中还没有作品',
      '先添加一部 Galgame，或在设置中载入示例数据，再把喜欢的 CG 整理成相册。',
      `<button type="button" class="btn primary" data-action="add-game">${icon('plus')} 添加作品</button>
       <button type="button" class="btn ghost" data-action="load-demo">${icon('spark')} 载入示例数据</button>`,
    );
    return;
  }

  const q = ui.cgSearch.trim().toLowerCase();
  let shown = 0;
  let onlineShown = 0;
  const sections = [];

  state.games.forEach((game) => {
    if (ui.cgGame !== 'all' && game.id !== ui.cgGame) return;
    const gameHit = [game.title, game.titleJa, game.titleEn, game.originalTitle, game.brand, game.tags.join(' ')]
      .join(' ')
      .toLowerCase()
      .includes(q || '__never__');
    const albums = [];

    game.albums.forEach((album) => {
      const albumHit = [album.name, album.description].join(' ').toLowerCase().includes(q || '__never__');
      const entries = album.images.map((image, index) => ({ image, index }));
      const matched = !q || gameHit || albumHit
        ? entries
        : entries.filter(({ image }) =>
            [image.name, image.caption].join(' ').toLowerCase().includes(q),
          );
      if (matched.length) albums.push({ album, entries: matched });
    });

    const onlineEntry = touchgalInfo(game).uniqueId ? ensureCgOnline(game) : null;
    const showOnline = Boolean(onlineEntry) && (!q || gameHit);
    const onlineImages = showOnline ? onlineEntry.images : [];

    if (albums.length || showOnline) {
      const count = albums.reduce((sum, item) => sum + item.entries.length, 0);
      shown += count;
      onlineShown += onlineImages.length;
      sections.push({ game, albums, count, onlineEntry: showOnline ? onlineEntry : null, onlineImages });
    }
  });

  if (!sections.length) {
    root.innerHTML = `
      <div class="empty-state">
        <div class="empty-art">${icon('search')}</div>
        <h2>${q || ui.cgGame !== 'all' ? '没有找到相符的 CG' : 'CG 画廊还是空的'}</h2>
        <p>${q || ui.cgGame !== 'all'
          ? '换一个关键词，或把作品筛选切回「全部作品」。'
          : '打开任意作品的详情，在「CG 画廊」里新建相册并上传图片。'}</p>
        <div class="empty-actions">
          <button type="button" class="btn ghost" data-action="clear-cg-filters">${icon('filter')} 重置筛选</button>
          <button type="button" class="btn primary" data-nav="library">${icon('grid')} 去游戏库</button>
        </div>
      </div>`;
    return;
  }

  root.innerHTML = `
    <div class="results-head" style="margin-bottom:16px">
      <span class="results-count">共展示 <strong>${shown}</strong> 张 CG${onlineShown ? ` · 在线 <strong>${onlineShown}</strong> 张` : ''}</span>
      <span class="results-note">${q ? `关键词「${esc(ui.cgSearch.trim())}」` : '按作品与相册归档'}</span>
    </div>
    ${sections
      .map(
        ({ game, albums, count, onlineEntry, onlineImages }) => `
      <section class="cg-game-section">
        <div class="cg-game-head">
          ${thumbMarkup(game)}
          <div>
            <h3>${esc(game.title)}</h3>
            <p>${esc(game.brand || '未知会社')} · ${count} 张${onlineImages.length ? ` + 在线 ${onlineImages.length} 张` : ''} · ${albums.length} 个相册</p>
          </div>
          <button type="button" class="btn ghost small" data-action="open-game-cg" data-id="${esc(game.id)}">${icon('image')} 整理 CG</button>
          <button type="button" class="btn ghost small" data-action="open-game" data-id="${esc(game.id)}">${icon('external')} 作品详情</button>
        </div>
        ${albums
          .map(
            ({ album, entries }) => `
          <div class="album-block">
            <div class="album-head">
              <span class="album-name">${icon('folder')}${esc(album.name)}</span>
              <span class="album-count">${entries.length} 张</span>
              <div class="album-actions">
                <button type="button" class="icon-btn" data-action="upload-cg" data-game="${esc(game.id)}" data-album="${esc(album.id)}" title="向这个相册添加 CG">${icon('upload')}</button>
                <button type="button" class="icon-btn" data-action="add-cg-link" data-game="${esc(game.id)}" data-album="${esc(album.id)}" title="用图片链接添加 CG">${icon('link')}</button>
              </div>
            </div>
            ${album.description ? `<div class="album-desc">${esc(album.description)}</div>` : ''}
            <div class="cg-grid">
              ${entries.map(({ image, index }) => cgTile(game, album, image, index)).join('')}
              <button type="button" class="upload-tile" data-action="upload-cg" data-game="${esc(game.id)}" data-album="${esc(album.id)}">${icon('upload')}<span>添加 CG</span></button>
              <button type="button" class="upload-tile link-tile" data-action="add-cg-link" data-game="${esc(game.id)}" data-album="${esc(album.id)}">${icon('link')}<span>用链接添加</span></button>
            </div>
          </div>`,
          )
          .join('')}
        ${cgOnlineBlock(game, onlineEntry)}
      </section>`,
      )
      .join('')}`;
}

/* ---------------- stats ---------------- */

function lastMonths(count = 8) {
  const now = new Date();
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`,
      label: `${String(d.getFullYear()).slice(2)}.${pad2(d.getMonth() + 1)}`,
    });
  }
  return months;
}

function renderStatsPage() {
  const games = state.games;
  const total = games.length;
  const completed = games.filter((g) => g.status === 'completed').length;
  const rated = games.filter((g) => g.rating > 0);
  const avgRating = rated.length ? rated.reduce((sum, g) => sum + g.rating, 0) / rated.length : 0;
  const hours = games.reduce((sum, g) => sum + gameHours(g), 0);
  const playedGames = games.filter((g) => playCount(g) > 0);
  const avgPerGame = playedGames.length
    ? playedGames.reduce((sum, g) => sum + gameAvgHours(g), 0) / playedGames.length
    : 0;
  const reviewTotal = allReviewCount();
  const cgTotal = allCgCount();

  if (!total) {
    $('#view').innerHTML = `
      ${pageHead('PLAY LOG', '游玩统计 <em>·</em> 轨迹', '用时长、评分与日期，回看自己在作品里留下的轨迹。', `
        <button type="button" class="btn primary" data-action="add-game">${icon('plus')} 添加游戏</button>
      `)}
      ${emptyPage(
        '还没有可以统计的轨迹',
        '添加作品并记录游玩日期、评分与评论后，这里会自动生成状态分布、分类偏好与每月时长。',
        `<button type="button" class="btn ghost" data-action="load-demo">${icon('spark')} 先看看示例</button>`,
      )}`;
    return;
  }

  const statusCounts = STATUS_ORDER.map((key) => ({
    key,
    count: games.filter((g) => g.status === key).length,
  }));
  const statusMax = Math.max(1, ...statusCounts.map((s) => s.count));
  const statusRows = statusCounts
    .map(
      (item) => `<div class="chart-row">
        <span style="color:${STATUS[item.key].color}">${STATUS[item.key].label}</span>
        <div class="chart-track"><div class="chart-fill" style="width:${(item.count / statusMax) * 100}%;--c:${STATUS[item.key].color}"></div></div>
        <strong>${item.count}</strong>
      </div>`,
    )
    .join('');

  const catData = state.categories
    .map((cat) => ({ cat, count: games.filter((g) => g.categories.includes(cat.id)).length }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const catMax = Math.max(1, ...catData.map((item) => item.count));
  const catRows = catData.length
    ? catData
        .map(
          ({ cat, count }) => `<div class="chart-row">
            <span>${esc(cat.name)}</span>
            <div class="chart-track"><div class="chart-fill" style="width:${(count / catMax) * 100}%;--c:${esc(cat.color)}"></div></div>
            <strong>${count}</strong>
          </div>`,
        )
        .join('')
    : '<div class="empty-mini">还没有给作品分类</div>';

  const bins = [
    { label: '0-1', min: 0, max: 1 },
    { label: '1-2', min: 1, max: 2 },
    { label: '2-3', min: 2, max: 3 },
    { label: '3-4', min: 3, max: 4 },
    { label: '4-5', min: 4, max: 5 },
  ];
  const histogram = bins.map((bin) => ({
    ...bin,
    count: rated.filter((g) => g.rating > bin.min && g.rating <= bin.max).length,
  }));
  const histMax = Math.max(1, ...histogram.map((h) => h.count));
  const histHtml = histogram
    .map(
      (h) => `<div class="hist-col" title="${h.label} 分：${h.count} 部">
        <span class="hist-count">${h.count || ''}</span>
        <div class="hist-bar" style="height:${h.count ? Math.max(4, (h.count / histMax) * 100) : 2}%"></div>
        <span class="hist-label">${h.label}</span>
      </div>`,
    )
    .join('');

  const months = lastMonths(8);
  const manualRunIds = new Set();
  games.forEach((g) => (g.runs || []).forEach((run) => {
    if (run.manual) manualRunIds.add(run.id);
  }));
  const dailySessions = (g) => g.sessions.filter((s) => !manualRunIds.has(s.run));
  const monthly = months.map((month) => ({
    ...month,
    hours: games.reduce(
      (sum, g) =>
        sum +
        dailySessions(g)
          .filter((s) => String(s.date).startsWith(month.key))
          .reduce((inner, s) => inner + (Number(s.hours) || 0), 0),
      0,
    ),
  }));
  const monthMax = Math.max(1, ...monthly.map((m) => m.hours));
  const monthRows = monthly
    .map(
      (m) => `<div class="chart-row">
        <span>${m.label}</span>
        <div class="chart-track"><div class="chart-fill" style="width:${(m.hours / monthMax) * 100}%;--c:#7ee7dd"></div></div>
        <strong>${fmtHours(m.hours)}h</strong>
      </div>`,
    )
    .join('');

  const topRated = [...rated].sort((a, b) => b.rating - a.rating).slice(0, 5);
  const topRatedHtml = topRated.length
    ? topRated
        .map(
          (game, i) => `<div class="top-item" data-action="open-game" data-id="${esc(game.id)}" role="button" tabindex="0">
            <span class="top-rank ${i === 0 ? 'hot' : ''}">${i + 1}</span>
            ${thumbMarkup(game, 'top-thumb')}
            <div class="top-info"><strong>${esc(game.title)}</strong><span>${esc(game.brand || '未知会社')}</span></div>
            <span class="top-score">${fmtScore(game.rating)}<small>/5</small></span>
          </div>`,
        )
        .join('')
    : '<div class="empty-mini">还没有评分</div>';

  const topHours = games
    .map((game) => ({ game, hours: gameHours(game) }))
    .filter((item) => item.hours > 0)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 5);
  const topHoursHtml = topHours.length
    ? topHours
        .map(
          ({ game, hours: h }, i) => `<div class="top-item" data-action="open-game" data-id="${esc(game.id)}" role="button" tabindex="0">
            <span class="top-rank ${i === 0 ? 'hot' : ''}">${i + 1}</span>
            ${thumbMarkup(game, 'top-thumb')}
            <div class="top-info"><strong>${esc(game.title)}</strong><span>${esc(game.brand || '未知会社')} · ${playCount(game)} 次</span></div>
            <span class="top-score">${fmtHours(h)}<small>h</small></span>
          </div>`,
        )
        .join('')
    : '<div class="empty-mini">还没有游玩时长记录</div>';

  const topPlays = games
    .map((game) => ({ game, count: playCount(game) }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const topPlaysHtml = topPlays.length
    ? topPlays
        .map(
          ({ game, count }, i) => `<div class="top-item" data-action="open-game" data-id="${esc(game.id)}" role="button" tabindex="0">
            <span class="top-rank ${i === 0 ? 'hot' : ''}">${i + 1}</span>
            ${thumbMarkup(game, 'top-thumb')}
            <div class="top-info"><strong>${esc(game.title)}</strong><span>${esc(game.brand || '未知会社')} · ${fmtHours(gameHours(game))} 小时</span></div>
            <span class="top-score">${count}<small>次</small></span>
          </div>`,
        )
        .join('')
    : '<div class="empty-mini">还没有游玩次数</div>';

  const sessionTotal = games.reduce((sum, g) => sum + g.sessions.filter((s) => !manualRunIds.has(s.run)).length, 0);
  const manualTotal = games.reduce((sum, g) => sum + (g.runs || []).filter((run) => run.manual).length, 0);
  const playTotal = games.reduce((sum, g) => sum + playCount(g), 0);

  const recent = [];
  games.forEach((game) => {
    game.sessions.forEach((session) => {
      if (!manualRunIds.has(session.run)) recent.push({ game, session });
    });
  });
  recent.sort((a, b) => String(b.session.date).localeCompare(String(a.session.date)));
  const recentHtml = recent.length
    ? recent
        .slice(0, 10)
        .map(
          ({ game, session }) => `<div class="recent-item" data-action="open-game" data-id="${esc(game.id)}" role="button" tabindex="0">
            <span class="recent-date">${formatDate(session.date)}</span>
            <span class="recent-title">${esc(game.title)}${session.note ? ` · ${esc(session.note)}` : ''}</span>
            <span class="recent-hours">${fmtSessionHours(session.hours)}</span>
          </div>`,
        )
        .join('')
    : '<div class="empty-mini">还没有游玩记录</div>';

  // 游戏偏好：只统计真的玩过的作品（有状态记录、时长或每日记录），按三个分类板块汇总
  const played = games.filter((g) => g.status !== 'unplayed' || gameHours(g) > 0 || g.sessions.length > 0);
  const prefGroups = categoryGroups().map((group) => {
    const items = group.items
      .map((cat) => ({ cat, count: played.filter((g) => g.categories.includes(cat.id)).length }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    return { ...group, items, max: Math.max(1, ...items.map((item) => item.count)) };
  });
  const prefHtml = played.length
    ? `<div class="pref-groups">${prefGroups
        .map(
          (group) => `<div class="pref-group">
            <div class="pref-group-head">${group.label}<span>${group.hint}</span></div>
            ${group.items.length
              ? group.items
                  .map(
                    ({ cat, count }) => `<div class="pref-row">
                      <span class="pref-name"><span class="dot" style="--c:${esc(cat.color)}"></span><span class="pref-text">${esc(cat.name)}</span></span>
                      <div class="pref-track"><div class="pref-fill" style="width:${(count / group.max) * 100}%;--c:${esc(cat.color)}"></div></div>
                      <strong>${count}</strong>
                    </div>`,
                  )
                  .join('')
              : '<div class="empty-mini">还没有作品打上这类标签</div>'}
          </div>`,
        )
        .join('')}</div>`
    : '<div class="empty-mini">还没有玩过的作品，记录状态、时长或每日游玩后，这里会统计你偏好的标签。</div>';

  $('#view').innerHTML = `
    ${pageHead('PLAY LOG', '游玩统计 <em>·</em> 轨迹', '用时长、评分与日期，回看自己在作品里留下的轨迹。', `
      <button type="button" class="btn ghost" data-nav="library">${icon('grid')} 游戏库</button>
      <button type="button" class="btn primary" data-action="add-game">${icon('plus')} 添加游戏</button>
    `)}
    <section class="stat-strip">
      <div class="stat-card" style="--glow:rgba(255,127,168,.26)">
        <div class="stat-label">收藏作品</div>
        <div class="stat-value">${total}<small>部</small></div>
        <div class="stat-foot">${reviewTotal} 篇评论 · ${cgTotal} 张 CG</div>
      </div>
      <div class="stat-card" style="--glow:rgba(255,210,122,.24)">
        <div class="stat-label">已通关</div>
        <div class="stat-value">${completed}<small>部</small></div>
        <div class="stat-foot">通关率 ${Math.round((completed / total) * 100)}%</div>
      </div>
      <div class="stat-card" style="--glow:rgba(183,156,255,.24)">
        <div class="stat-label">平均评分</div>
        <div class="stat-value">${avgRating ? avgRating.toFixed(1) : '—'}<small>${avgRating ? '/ 5' : ''}</small></div>
        <div class="stat-foot">${rated.length} 部作品已评分</div>
      </div>
      <div class="stat-card" style="--glow:rgba(126,231,221,.2)">
        <div class="stat-label">累计时长</div>
        <div class="stat-value">${fmtHours(hours)}<small>小时</small></div>
        <div class="stat-foot">${playTotal} 次游玩 · ${sessionTotal} 条每日记录${manualTotal ? ` · ${manualTotal} 次只记总时长` : ''}</div>
      </div>
      <div class="stat-card" style="--glow:rgba(255,183,197,.2)">
        <div class="stat-label">平均时长</div>
        <div class="stat-value">${avgPerGame ? fmtHours(avgPerGame) : '—'}<small>${avgPerGame ? '小时/次' : ''}</small></div>
        <div class="stat-foot">${playedGames.length} 部作品 · 按每部的平均每次时长计算</div>
      </div>
    </section>

    <div class="stats-grid">
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('gamepad')} 状态分布</div></div>
        <div class="panel-body"><div class="chart-rows">${statusRows}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('filter')} 分类偏好</div></div>
        <div class="panel-body"><div class="chart-rows">${catRows}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('star')} 评分分布</div><span class="field-hint">${rated.length} 部已评分</span></div>
        <div class="panel-body">
          <div class="score-histogram">${histHtml}</div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('clock')} 最近 8 个月</div><span class="field-hint">每月游玩时长</span></div>
        <div class="panel-body"><div class="chart-rows">${monthRows}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('star')} 评分最高</div></div>
        <div class="panel-body"><div class="top-list">${topRatedHtml}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('clock')} 游玩最多</div></div>
        <div class="panel-body"><div class="top-list">${topHoursHtml}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div class="panel-title">${icon('play')} 游玩次数最多</div></div>
        <div class="panel-body"><div class="top-list">${topPlaysHtml}</div></div>
      </section>
    </div>

    <section class="panel" style="margin-top:16px">
      <div class="panel-head"><div class="panel-title">${icon('heart')} 游戏偏好</div><span class="field-hint">统计 ${played.length} 部玩过的作品的标签</span></div>
      <div class="panel-body">${prefHtml}</div>
    </section>

    <section class="panel" style="margin-top:16px">
      <div class="panel-head"><div class="panel-title">${icon('calendar')} 最近游玩记录</div><span class="field-hint">${manualTotal ? '只记总时长的次数不产生每日记录' : '点击可打开作品'}</span></div>
      <div class="panel-body"><div class="recent-list">${recentHtml}</div></div>
    </section>`;
}

/* ---------------- settings ---------------- */

const CAT_FOLD_LIMIT = 4;
const settingsCatFold = { game: false, plot: false, character: false };

function renderSettingsPage() {
  const games = state.games;
  const catRow = (cat) => {
    const count = games.filter((g) => g.categories.includes(cat.id)).length;
    return `<div class="cat-row">
        <label class="cat-color" style="background:${esc(cat.color)}" title="选择颜色">
          <input type="color" class="cat-color-input" data-cat="${esc(cat.id)}" value="${esc(cat.color)}" aria-label="${esc(cat.name)} 的颜色">
        </label>
        <input class="input name cat-name" data-cat="${esc(cat.id)}" value="${esc(cat.name)}" maxlength="20" aria-label="分类名称">
        <select class="select cat-group-select" data-cat="${esc(cat.id)}" aria-label="所属板块">
          ${CATEGORY_GROUPS.map((g) => `<option value="${g.key}" ${(cat.group || 'game') === g.key ? 'selected' : ''}>${g.label}</option>`).join('')}
        </select>
        <span class="cat-count">${count} 部</span>
        <button type="button" class="icon-btn danger" data-action="delete-category" data-cat="${esc(cat.id)}" title="删除分类">${icon('trash')}</button>
      </div>`;
  };
  const catRows = categoryGroups()
    .map((group) => {
      const open = Boolean(settingsCatFold[group.key]);
      const shown = open ? group.items : group.items.slice(0, CAT_FOLD_LIMIT);
      const shownRows = shown.map(catRow).join('');
      const foldBtn = group.items.length > CAT_FOLD_LIMIT
        ? `<button type="button" class="mini-btn cat-group-toggle" data-action="toggle-cat-group" data-group="${group.key}" aria-expanded="${open ? 'true' : 'false'}">${open ? '收起' : `展开全部 ${group.items.length} 个`}</button>`
        : '';
      return `<div class="cat-group">
        <div class="cat-group-head"><strong>${group.label}</strong><span>${group.hint} · ${group.items.length} 个</span>${foldBtn}</div>
        <div class="cat-list">${shownRows || `<div class="empty-mini">${group.label}还没有分类。</div>`}</div>
      </div>`;
    })
    .join('');

  const brandRows = brandCatalogue()
    .map(
      (b) => `<div class="brand-row">
        <span class="brand-row-name" title="${esc(b.name)}">${esc(b.name)}</span>
        <span class="cat-count">${b.count} 部</span>
        <button type="button" class="mini-btn" data-action="rename-brand" data-brand="${esc(b.name)}" title="重命名这家会社，名下的作品会一起改名">${icon('edit')}改名</button>
        <button type="button" class="icon-btn danger" data-action="delete-brand" data-brand="${esc(b.name)}" title="删除会社">${icon('trash')}</button>
      </div>`,
    )
    .join('');

  const reviewHint = (state.meta && state.meta.owner) || '未设置';
  const dataActions = `
    <button type="button" class="data-action" data-action="export-data">
      <span class="icon-wrap">${icon('download')}</span>
      <span><strong>导出备份</strong><span>把作品、分类、会社、评分、评论、游玩记录与图片打包成一个文件</span></span>
    </button>
    <button type="button" class="data-action" data-action="import-data">
      <span class="icon-wrap">${icon('upload')}</span>
      <span><strong>导入备份</strong><span>用一个备份文件恢复全部资料（含图片）</span></span>
    </button>
    <button type="button" class="data-action" data-action="open-data-folder">
      <span class="icon-wrap">${icon('folder')}</span>
      <span><strong>打开数据目录</strong><span>查看 state.json 与 uploads 图片</span></span>
    </button>
    <button type="button" class="data-action" data-action="load-demo">
      <span class="icon-wrap">${icon('spark')}</span>
      <span><strong>载入示例数据</strong><span>用 7 部虚构作品体验完整功能</span></span>
    </button>
    <button type="button" class="data-action danger" data-action="clear-data">
      <span class="icon-wrap">${icon('trash')}</span>
      <span><strong>清空所有收藏</strong><span>只保留分类设置，操作前请先备份</span></span>
    </button>`;

  $('#view').innerHTML = `
    ${pageHead('PREFERENCES', '设置 <em>·</em> 整理规则', '收藏主人、分类体系与本机数据的入口。', `
      <button type="button" class="btn ghost" data-nav="library">${icon('grid')} 返回游戏库</button>
    `)}
    <div class="settings-wrap">
      <section class="settings-card">
        <div class="settings-card-head">
          <div><h3>${icon('spark')} 收藏主人</h3><p>发表评论时默认使用的署名，也能显示在关于信息里。</p></div>
        </div>
        <div class="settings-card-body">
          <div class="field" style="max-width:360px">
            <label for="setting-owner">显示名称</label>
            <input class="input" id="setting-owner" maxlength="40" value="${esc((state.meta && state.meta.owner) || '')}" placeholder="例如：星屑" autocomplete="off">
            <span class="field-hint">当前评论默认署名：${esc(reviewHint)}</span>
          </div>
        </div>
      </section>

      <section class="settings-card">
        <div class="settings-card-head">
          <div><h3>${icon('filter')} 分类管理</h3><p>分类分成游戏分类、情节分类、角色分类三块，会同步出现在游戏库筛选、作品编辑与详情页中。修改即时保存。</p></div>
        </div>
        <div class="settings-card-body">
          <div class="cat-groups">${catRows}</div>
          <form class="cat-add" id="cat-add-form" autocomplete="off">
            <label class="cat-color" style="background:#ff8fb1" title="新分类颜色">
              <input type="color" id="cat-new-color" value="#ff8fb1" aria-label="新分类颜色">
            </label>
            <input class="input" id="cat-new-name" name="name" maxlength="20" placeholder="新分类名称，例如：电波" required>
            <select class="select" id="cat-new-group" aria-label="新分类所属板块">
              ${CATEGORY_GROUPS.map((g) => `<option value="${g.key}">${g.label}</option>`).join('')}
            </select>
            <button type="submit" class="btn soft small">${icon('plus')} 添加分类</button>
          </form>
        </div>
      </section>

      <section class="settings-card">
        <div class="settings-card-head">
          <div><h3>${icon('building')} 会社管理</h3><p>作品编辑页只能从这里的会社里挑。新增和删除会社都在这一栏完成。</p></div>
        </div>
        <div class="settings-card-body">
          <div class="brand-settings-list">${brandRows || '<div class="empty-mini">还没有会社，先在下面添加一家。</div>'}</div>
          <form class="cat-add" id="brand-add-form" autocomplete="off">
            <input class="input" id="brand-new-name" name="name" maxlength="80" placeholder="新会社名称，例如：ゆずソフト" required>
            <button type="submit" class="btn soft small">${icon('plus')} 添加会社</button>
          </form>
          <p class="field-hint" style="margin-top:10px">删除会社不会删作品：用到它的作品会变回「未填写会社」。</p>
        </div>
      </section>

      <section class="settings-card">
        <div class="settings-card-head">
          <div><h3>${icon('download')} 数据管理</h3><p>收藏资料保存在本机，图片文件在 data/uploads 中。</p></div>
        </div>
        <div class="settings-card-body">
          <div class="data-actions">${dataActions}</div>
          <p class="field-hint" style="margin-top:12px">备份是一个 JSON 文件，包含作品资料、分类、会社、评分、评论、游玩记录、封面与本地 CG 图片，换电脑或重装后可直接导入恢复；TouchGal 的简介、下载链接与在线图集不写入备份，导入后会在详情页按需在线读取。导入会替换当前收藏。</p>
        </div>
      </section>

      <section class="settings-card">
        <div class="settings-card-head">
          <div><h3>${icon('monitor')} 关于与快捷键</h3><p>星屑 HOSHIKUZU · 本机 Galgame 收藏与启动器</p></div>
        </div>
        <div class="settings-card-body">
          <div class="about-grid">
            <div class="about-brand">
              <span class="brand-mark"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l4.8 14.2L43 23l-14.2 4.8L24 42l-4.8-14.2L5 23l14.2-4.8z"/></svg></span>
              <div><h4>星屑</h4><p>HOSHIKUZU · GAL LAUNCHER</p></div>
            </div>
            <div class="about-meta">
              版本 v${esc(APP_VERSION)}<br>
              数据文件 <code>data/state.json</code><br>
              <span class="kbd">1</span>–<span class="kbd">4</span> 切换页面 · <span class="kbd">Ctrl K</span> 搜索
            </div>
          </div>
        </div>
      </section>
    </div>`;
}

/* ---------------- discover / search ---------------- */

const discoverState = {
  query: '',
  lastQuery: '',
  source: 'all',
  busy: false,
  searched: false,
  gal: null,
  touch: null,
  errors: [],
  importing: '',
  runId: 0,
};

function discoverSourceLabel(source) {
  return ({ all: '全部平台', touchgal: 'TouchGal', searchgal: 'SearchGal' })[source] || '全部平台';
}

function touchgalUniqueFromUrl(raw) {
  try {
    const url = new URL(String(raw || ''));
    if (!/(^|\.)touchgal\.ink$/i.test(url.hostname)) return '';
    const parts = url.pathname.split('/').filter(Boolean);
    if (!parts.length) return '';
    return parts[0] === 'patch' ? (parts[1] || '') : parts[0];
  } catch {
    return '';
  }
}

function discoverPosterMarkup(game, extraClass = '') {
  const src = mediaUrl(game.banner || '');
  const fallback = `<div class="discover-poster-fallback">${icon('image')}<span>${esc(game.name || 'TouchGal')}</span></div>`;
  return `<div class="discover-poster ${extraClass}">
    ${fallback}
    ${src ? `<img src="${esc(src)}" alt="${esc(game.name || '')}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
  </div>`;
}

function discoverTouchCard(game) {
  const tags = [...(game.platform || []), ...(game.language || [])].filter(Boolean).slice(0, 5);
  return `<article class="discover-game">
    <a class="discover-game-cover" href="${esc(game.url || '#')}" target="_blank" rel="noreferrer" title="在 TouchGal 打开">
      ${discoverPosterMarkup(game)}
    </a>
    <div class="discover-game-body">
      <div class="discover-game-top">
        <h3>${esc(game.name || '未命名作品')}</h3>
        <span class="discover-score">${game.averageRating ? fmtScore(game.averageRating) : '—'}</span>
      </div>
      <div class="discover-game-meta">
        <span>${icon('download')} ${Number(game.download || 0).toLocaleString('zh-CN')}</span>
        <span>${icon('link')} ${Number(game.resourceCount || 0)} 个资源</span>
      </div>
      ${tags.length ? `<div class="discover-tags">${tags.map((tag) => `<span>${esc(tag)}</span>`).join('')}</div>` : ''}
      <div class="discover-game-actions">
        <button type="button" class="btn primary small" data-action="discover-import" data-unique="${esc(game.uniqueId)}" ${discoverState.importing === game.uniqueId ? 'disabled' : ''}>
          ${discoverState.importing === game.uniqueId ? '正在导入…' : '导入到游戏库'}
        </button>
        <a class="btn ghost small" href="${esc(game.url || '#')}" target="_blank" rel="noreferrer">${icon('external')} 查看</a>
      </div>
    </div>
  </article>`;
}

function discoverGalPlatform(platform) {
  const items = (platform.items || []).slice(0, 6);
  const extra = Math.max(0, (platform.items || []).length - items.length);
  if (!items.length) return '';
  return `<section class="discover-platform">
    <header class="discover-platform-head">
      <div class="discover-platform-title">
        <span class="discover-platform-dot" style="--c:${esc(platform.color || 'var(--pink)')}"></span>
        <strong>${esc(platform.name)}</strong>
        <span class="discover-platform-count">${(platform.items || []).length}</span>
      </div>
      ${platform.error ? `<span class="discover-platform-error">${esc(platform.error)}</span>` : ''}
    </header>
    <div class="discover-link-list">
      ${items.map((item) => {
        const unique = touchgalUniqueFromUrl(item.url);
        return `<div class="discover-link-row">
          <a href="${esc(safeUrl(item.url) || '#')}" target="_blank" rel="noreferrer" title="${esc(item.url)}">
            <span class="discover-link-icon">${icon('link')}</span>
            <span class="discover-link-name">${esc(item.name || item.url)}</span>
            <span class="discover-link-host">${esc((() => { try { return new URL(item.url).hostname; } catch { return ''; } })())}</span>
          </a>
          ${unique ? `<button type="button" class="btn soft small" data-action="discover-import" data-unique="${esc(unique)}" ${discoverState.importing === unique ? 'disabled' : ''}>${discoverState.importing === unique ? '导入中…' : '导入'}</button>` : ''}
        </div>`;
      }).join('')}
    </div>
    ${extra ? `<div class="discover-more">还有 ${extra} 条结果，打开上方平台链接查看</div>` : ''}
  </section>`;
}

function renderDiscoverPage() {
  const sourceButtons = ['all', 'touchgal', 'searchgal']
    .map((source) => `<button type="button" class="discover-source-btn ${discoverState.source === source ? 'active' : ''}" data-action="discover-source" data-source="${source}">${discoverSourceLabel(source)}</button>`)
    .join('');
  const hasResults = Boolean(discoverState.touch || discoverState.gal);
  let results = '';
  if (discoverState.busy) {
    results = `<div class="discover-loading">
      <div class="discover-loading-mark">${icon('spark')}</div>
      <p>正在询问星海…</p>
      <span>SearchGal 与 TouchGal 正在返回结果</span>
      <div class="discover-loading-grid">${Array.from({ length: 4 }, () => '<div class="skeleton"></div>').join('')}</div>
    </div>`;
  } else if (!discoverState.searched) {
    results = `<div class="discover-empty">
      <div class="discover-empty-art">${icon('search')}</div>
      <h2>从星海捞起一部作品</h2>
      <p>输入作品名，SearchGal 会汇总 20+ 个 Galgame 站点；TouchGal 结果可以一键导入下载链接与简介 CG。</p>
      <div class="discover-tips">
        <span><strong>${icon('spark')}</strong> 支持中文、日文原名</span>
        <span><strong>${icon('image')}</strong> 自动抓取简介 CG</span>
        <span><strong>${icon('link')}</strong> 网盘链接写入作品</span>
      </div>
    </div>`;
  } else if (!hasResults && !discoverState.errors.length) {
    results = `<div class="discover-empty compact">
      <div class="discover-empty-art">${icon('x')}</div>
      <h2>没有找到「${esc(discoverState.lastQuery)}」</h2>
      <p>换一个关键词，或切换搜索来源再试一次。</p>
    </div>`;
  } else {
    if (discoverState.errors.length) {
      results += `<div class="discover-error">${icon('x')}<div>${discoverState.errors.map(esc).join('<br>')}</div></div>`;
    }
    if (discoverState.touch) {
      const touch = discoverState.touch;
      results += `<section class="discover-section">
        <header class="discover-section-head">
          <div><span class="eyebrow">TOUCHGAL</span><h2>TouchGal 结果 <span>${touch.total || 0}</span></h2></div>
          <p>导入会读取简介 CG 和资源网盘链接，耗时取决于图片数量。</p>
        </header>
        <div class="discover-game-grid">${(touch.games || []).map(discoverTouchCard).join('') || '<p class="discover-no-result">TouchGal 没有匹配结果。</p>'}</div>
      </section>`;
    }
    if (discoverState.gal) {
      const gal = discoverState.gal;
      const platforms = (gal.platforms || []).filter((platform) => (platform.items || []).length);
      results += `<section class="discover-section">
        <header class="discover-section-head">
          <div><span class="eyebrow">SEARCHGAL</span><h2>SearchGal 汇总 <span>${gal.total || platforms.length} 个平台</span></h2></div>
          <p>来自 ${platforms.length} 个站点的结果，点击链接会在浏览器打开；TouchGal 结果可一键导入。</p>
        </header>
        <div class="discover-platforms">${platforms.map(discoverGalPlatform).join('') || '<p class="discover-no-result">SearchGal 没有匹配结果。</p>'}</div>
      </section>`;
    }
  }

  $('#view').innerHTML = `
    ${pageHead('DISCOVER / 星海寻迹', '搜索下载', '在 SearchGal 与 TouchGal 中寻找作品，把下载链接、简介和 CG 一起收进游戏库。', '<button type="button" class="btn ghost" data-action="discover-reset">重置</button>')}
    <section class="discover-shell">
      <form id="discover-form" class="discover-search">
        <div class="discover-input-row">
          <div class="discover-input-box">
            ${icon('search')}
            <input id="discover-input" name="q" class="input" autocomplete="off" spellcheck="false" placeholder="输入作品名，例如：千恋万花" value="${esc(discoverState.query)}">
          </div>
          <button class="btn primary discover-submit" type="submit" ${discoverState.busy ? 'disabled' : ''}>${discoverState.busy ? '搜索中…' : '开始搜索'}</button>
        </div>
        <div class="discover-source-row">
          <div class="discover-source">${sourceButtons}</div>
          <span class="discover-source-hint">${discoverState.source === 'touchgal' ? 'TouchGal 支持一键导入' : discoverState.source === 'searchgal' ? 'SearchGal 汇总多个站点' : '同时搜索两个来源'}</span>
        </div>
      </form>
      <div id="discover-results">${results}</div>
    </section>`;
}

async function runDiscoverSearch(query, source) {
  const q = String(query || '').trim();
  if (!q) {
    toast('请先输入作品名', 'error');
    const input = $('#discover-input');
    if (input) input.focus();
    return;
  }
  const runId = ++discoverState.runId;
  discoverState.query = q;
  discoverState.lastQuery = q;
  discoverState.source = source;
  discoverState.busy = true;
  discoverState.searched = true;
  discoverState.gal = null;
  discoverState.touch = null;
  discoverState.errors = [];
  renderDiscoverPage();

  const jobs = [];
  if (source === 'all' || source === 'searchgal') {
    jobs.push(api(`/api/searchgal?q=${encodeURIComponent(q)}`).then((data) => {
      if (runId === discoverState.runId) discoverState.gal = data;
    }).catch((err) => {
      if (runId === discoverState.runId) discoverState.errors.push(`SearchGal：${err.message}`);
    }));
  }
  if (source === 'all' || source === 'touchgal') {
    jobs.push(api('/api/touchgal/search', { method: 'POST', body: { q, limit: 12 } }).then((data) => {
      if (runId === discoverState.runId) discoverState.touch = data;
    }).catch((err) => {
      if (runId === discoverState.runId) discoverState.errors.push(`TouchGal：${err.message}`);
    }));
  }
  await Promise.all(jobs);
  if (runId !== discoverState.runId) return;
  discoverState.busy = false;
  renderDiscoverPage();
}

// 导入先把 TouchGal 的在线封面挂上，入库后再在后台缓存成本地文件。
async function cacheTouchgalCover(game) {
  const meta = (game && game.meta) || {};
  const remote = String(meta.coverRemote || '').trim();
  if (!/^https?:\/\//i.test(remote) || meta.coverCached) return;
  const data = await api('/api/touchgal/cover', { method: 'POST', body: { url: remote } });
  if (!data || !data.ok || !data.url) return;
  const fresh = state.games.find((item) => item.id === game.id);
  if (!fresh) return;
  fresh.cover = data.url;
  fresh.meta = { ...(fresh.meta || {}), coverCached: true };
  markDirty();
  await flushSave();
  if (ui.detailId === fresh.id && typeof rerenderDetail === 'function') rerenderDetail();
  else if (ui.view === 'library') applyFilters();
}

async function importTouchgalGame(uniqueId) {
  const existing = state.games.find((game) => game.meta && game.meta.source === 'touchgal' && game.meta.uniqueId === uniqueId);
  if (existing) {
    toast('这部作品已经在游戏库里了', 'info');
    setView('library');
    setTimeout(() => openDetail(existing.id), 120);
    return;
  }
  if (discoverState.importing) return;
  discoverState.importing = uniqueId;
  renderDiscoverPage();
  try {
    const data = await api('/api/touchgal/import', { method: 'POST', body: { uniqueId } });
    if (!data || !data.game) throw new Error('导入接口没有返回作品数据');
    const game = normalizeGame(data.game);
    if (state.games.some((item) => item.id === game.id || (item.meta && item.meta.source === 'touchgal' && item.meta.uniqueId === uniqueId))) {
      throw new Error('这部作品已经在游戏库里了');
    }
    state.games.push(game);
    markDirty();
    await flushSave();
    toast(`已导入「${game.title}」`);
    discoverState.importing = '';
    setView('library');
    setTimeout(() => openDetail(game.id), 180);
    cacheTouchgalCover(game).catch(() => {});
  } catch (err) {
    discoverState.importing = '';
    renderDiscoverPage();
    toast(err.message || '导入失败', 'error');
  }
}

/* ---------------- page actions / changes ---------------- */

async function handlePageAction(action, el) {
  switch (action) {
    case 'discover-source':
      discoverState.source = el.dataset.source || 'all';
      if (discoverState.lastQuery) await runDiscoverSearch(discoverState.lastQuery, discoverState.source);
      else renderDiscoverPage();
      return true;

    case 'discover-reset':
      discoverState.query = '';
      discoverState.lastQuery = '';
      discoverState.source = 'all';
      discoverState.busy = false;
      discoverState.searched = false;
      discoverState.gal = null;
      discoverState.touch = null;
      discoverState.errors = [];
      discoverState.importing = '';
      discoverState.runId += 1;
      renderDiscoverPage();
      return true;

    case 'discover-import':
      await importTouchgalGame(el.dataset.unique || '');
      return true;

    case 'clear-cg-filters':
      ui.cgSearch = '';
      ui.cgGame = 'all';
      renderCGPage();
      return true;

    case 'open-game-cg':
      openDetail(el.dataset.id, 'cg');
      return true;

    case 'load-demo':
      await loadDemoCollection();
      return true;

    case 'export-data':
      exportBackup();
      return true;

    case 'import-data': {
      const input = $('#import-file');
      if (input) input.click();
      return true;
    }

    case 'open-data-folder':
      try {
        await api('/api/reveal-data', { method: 'POST', body: {} });
        toast('已打开数据目录');
      } catch (err) {
        toast(err.message, 'error');
      }
      return true;

    case 'clear-data':
      await clearCollection();
      return true;

    case 'delete-category':
      await deleteCategory(el.dataset.cat);
      return true;

    case 'toggle-cat-group': {
      const key = el.dataset.group;
      settingsCatFold[key] = !settingsCatFold[key];
      renderSettingsPage();
      return true;
    }

    case 'delete-brand':
      await deleteCompany(el.dataset.brand);
      return true;

    case 'rename-brand':
      await renameCompany(el.dataset.brand);
      return true;

    case 'open-cg-online': {
      const game = findGame(el.dataset.game);
      if (!game) return true;
      const tg = touchgalInfo(game);
      const entry = tg.uniqueId ? cgOnlineState.get(tg.uniqueId) : null;
      const images = entry ? entry.images : [];
      if (!tg.uniqueId || !images.length) return true;
      lightbox = {
        gameId: game.id,
        online: true,
        images: images.slice(),
        index: clamp(Number(el.dataset.index) || 0, 0, images.length - 1),
      };
      renderLightbox();
      return true;
    }

    case 'refresh-cg-online': {
      const game = findGame(el.dataset.game);
      const tg = game ? touchgalInfo(game) : {};
      if (tg.uniqueId) cgOnlineState.delete(tg.uniqueId);
      renderCgResults();
      return true;
    }

    default:
      return false;
  }
}

function handlePageChange(el) {
  if (el.id === 'cg-game-filter') {
    ui.cgGame = el.value;
    renderCgResults();
    return true;
  }
  if (el.id === 'setting-owner') {
    state.meta.owner = el.value.trim();
    markDirty();
    const hint = $('.settings-card .field-hint');
    if (hint) hint.textContent = `当前评论默认署名：${state.meta.owner || '未设置'}`;
    return true;
  }
  if (el.classList.contains('cat-name')) {
    const cat = categoryById(el.dataset.cat);
    if (!cat) return true;
    const name = el.value.trim();
    if (!name) {
      toast('分类名称不能为空', 'error');
      el.value = cat.name;
      return true;
    }
    if (state.categories.some((c) => c.id !== cat.id && c.name === name)) {
      toast('已经有同名分类', 'error');
      el.value = cat.name;
      return true;
    }
    cat.name = name;
    markDirty();
    return true;
  }
  if (el.classList.contains('cat-group-select')) {
    const cat = categoryById(el.dataset.cat);
    if (!cat) return true;
    const group = el.value;
    if (CATEGORY_GROUP_KEYS.includes(group) && cat.group !== group) {
      cat.group = group;
      markDirty();
      renderSettingsPage();
      toast(`已把「${cat.name}」移到${categoryGroupLabel(group)}`);
    }
    return true;
  }
  if (el.classList.contains('cat-color-input')) {
    const cat = categoryById(el.dataset.cat);
    if (!cat || !/^#[0-9a-f]{6}$/i.test(el.value)) return true;
    cat.color = el.value;
    const box = el.closest('.cat-color');
    if (box) box.style.background = el.value;
    markDirty();
    return true;
  }
  if (el.id === 'cat-new-color') {
    previewCatColor(el);
    return true;
  }
  return false;
}

async function handlePageSubmit(form, e) {
  if (form.id === 'discover-form') {
    e.preventDefault();
    const input = $('#discover-input', form);
    await runDiscoverSearch(input ? input.value : '', discoverState.source);
    return true;
  }
  if (form.id === 'brand-add-form') {
    e.preventDefault();
    const brandInput = $('#brand-new-name', form);
    const brandName = brandInput ? brandInput.value.trim() : '';
    if (!brandName) {
      toast('请输入会社名称', 'error');
      if (brandInput) brandInput.focus();
      return true;
    }
    if (brandByName(brandName)) {
      toast('已经有这家会社了', 'error');
      if (brandInput) brandInput.focus();
      return true;
    }
    state.brands.push({ id: uid('brand'), name: brandName, createdAt: new Date().toISOString() });
    markDirty();
    renderSettingsPage();
    toast(`已添加会社「${brandName}」`);
    return true;
  }
  if (form.id !== 'cat-add-form') return false;
  e.preventDefault();
  const nameInput = $('#cat-new-name', form);
  const colorInput = $('#cat-new-color', form);
  const name = nameInput ? nameInput.value.trim() : '';
  if (!name) {
    toast('请输入分类名称', 'error');
    if (nameInput) nameInput.focus();
    return true;
  }
  if (state.categories.some((c) => c.name === name)) {
    toast('已经有同名分类', 'error');
    if (nameInput) nameInput.focus();
    return true;
  }
  const color = colorInput && /^#[0-9a-f]{6}$/i.test(colorInput.value) ? colorInput.value : '#ff8fb1';
  const groupInput = $('#cat-new-group', form);
  const group = groupInput && CATEGORY_GROUP_KEYS.includes(groupInput.value) ? groupInput.value : 'game';
  const created = { id: uid('cat'), name, color, group };
  state.categories.push(created);
  settingsCatFold[group] = true;
  markDirty();
  renderSettingsPage();
  const freshRow = document.querySelector(`.cat-name[data-cat="${created.id}"]`);
  if (freshRow && typeof freshRow.scrollIntoView === 'function') freshRow.scrollIntoView({ block: 'center' });
  toast(`已添加${categoryGroupLabel(group)}「${name}」`);
  return true;
}

/* ---------------- data operations ---------------- */

function isTouchgalGame(game) {
  const meta = (game && game.meta) || {};
  return meta.source === 'touchgal' || Boolean(meta.uniqueId);
}

// 在线内容（简介、下载链接、在线图集）不写进备份：导入后可重新从 TouchGal 在线读取。
function backupState(snapshot) {
  const copy = JSON.parse(JSON.stringify(snapshot));
  (copy.games || []).forEach((game) => {
    if (!isTouchgalGame(game)) return;
    game.notes = '';
    game.links = [];
    game.albums = (game.albums || []).filter((album) => !/^TouchGal 简介/.test(String((album && album.name) || '')));
  });
  return copy;
}

function collectBackupImages(snapshot) {
  const names = new Set();
  const add = (url) => {
    const m = String(url || '').match(/^\/uploads\/([^/?#]+)/);
    if (m) names.add(decodeURIComponent(m[1]));
  };
  (snapshot.games || []).forEach((game) => {
    add(game.cover);
    (game.albums || []).forEach((album) => {
      (album.images || []).forEach((img) => add(img.file ? `/uploads/${img.file}` : ''));
    });
  });
  return [...names];
}

function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function exportBackup() {
  const snapshot = backupState(state);
  const names = collectBackupImages(snapshot);
  const images = {};
  if (names.length) toast(`正在打包 ${names.length} 张图片…`);
  for (const name of names) {
    try {
      const res = await fetch(`/uploads/${encodeURIComponent(name)}`);
      if (!res.ok) continue;
      images[name] = bufferToBase64(await res.arrayBuffer());
    } catch {
      // 单张图片读取失败不阻断整份备份
    }
  }
  const bundle = {
    format: 'hoshikuzu-backup',
    formatVersion: 1,
    appVersion: typeof APP_VERSION === 'string' ? APP_VERSION : '',
    exportedAt: new Date().toISOString(),
    onlineExcluded: true,
    state: snapshot,
    images,
  };
  const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hoshikuzu-backup-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`备份已导出：${state.games.length} 部作品 · ${Object.keys(images).length} 张图片`);
}

async function handleImportFile(file) {
  if (!file) return;
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    toast('导入失败：文件不是有效的 JSON', 'error');
    return;
  }
  const isBundle = Boolean(parsed && parsed.format === 'hoshikuzu-backup' && parsed.state);
  const incoming = isBundle ? parsed.state : parsed;
  if (!incoming || !Array.isArray(incoming.games) || !Array.isArray(incoming.categories)) {
    toast('导入失败：不是星屑备份文件', 'error');
    return;
  }
  const images = isBundle && parsed.images && typeof parsed.images === 'object' ? parsed.images : {};
  const imageCount = Object.keys(images).length;
  const ok = await askConfirm({
    title: '导入这份备份？',
    message: `将用备份中的 ${incoming.games.length} 部作品${imageCount ? `、${imageCount} 张图片` : ''}替换当前收藏。当前收藏不会自动备份，建议先导出。`,
    confirmText: '导入',
  });
  if (!ok) return;
  if (imageCount) {
    try {
      const res = await fetch('/api/restore-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    } catch (err) {
      toast(`图片恢复失败：${err.message || err}`, 'error');
      return;
    }
  }
  state = normalizeState(incoming);
  ui.search = '';
  ui.catFilters = { game: 'all', plot: 'all', character: 'all' };
  ui.status = 'all';
  ui.cgSearch = '';
  ui.cgGame = 'all';
  closeModal();
  closeLightbox();
  markDirty();
  await flushSave();
  setView('library');
  toast(`已导入 ${state.games.length} 部作品${imageCount ? ` · ${imageCount} 张图片` : ''}`);
}

async function loadDemoCollection() {
  if (state.games.length) {
    const ok = await askConfirm({
      title: '载入示例数据？',
      message: '当前收藏会被 7 部虚构作品替换。示例数据只用于体验功能，建议先导出备份。',
      confirmText: '载入示例',
      danger: false,
    });
    if (!ok) return;
  }
  state = buildDemoState();
  ui.search = '';
  ui.catFilters = { game: 'all', plot: 'all', character: 'all' };
  ui.status = 'all';
  ui.cgSearch = '';
  ui.cgGame = 'all';
  ui.detailId = null;
  markDirty();
  await flushSave();
  setView('library');
  toast('示例数据已载入，可随时在设置中清空');
}

async function clearCollection() {
  if (!state.games.length) {
    toast('当前收藏已经是空的', 'info');
    return;
  }
  const ok = await askConfirm({
    title: '清空所有收藏？',
    message: `全部 ${state.games.length} 部作品、评论、游玩记录与 CG 索引都会被删除。分类设置会保留，建议先导出备份。`,
    confirmText: '清空收藏',
  });
  if (!ok) return;
  state.games = [];
  ui.search = '';
  ui.catFilters = { game: 'all', plot: 'all', character: 'all' };
  ui.status = 'all';
  ui.cgGame = 'all';
  ui.cgSearch = '';
  ui.detailId = null;
  closeModal();
  closeLightbox();
  markDirty();
  renderView();
  toast('收藏已清空');
}

async function deleteCategory(id) {
  const cat = categoryById(id);
  if (!cat) return;
  const used = state.games.filter((g) => g.categories.includes(id)).length;
  const ok = await askConfirm({
    title: '删除这个分类？',
    message: used
      ? `「${cat.name}」正在被 ${used} 部作品使用，删除后这些作品会取消该分类。`
      : `「${cat.name}」还没有被任何作品使用。`,
    confirmText: '删除分类',
  });
  if (!ok) return;
  state.categories = state.categories.filter((c) => c.id !== id);
  state.games.forEach((game) => {
    game.categories = game.categories.filter((c) => c !== id);
  });
  markDirty();
  renderSettingsPage();
  toast('分类已删除');
}

async function deleteCompany(name) {
  const target = String(name || '').trim();
  if (!target) return;
  const used = state.games.filter((g) => brandKey(g) === target);
  const ok = await askConfirm({
    title: `删除会社「${target}」？`,
    message: used.length
      ? `有 ${used.length} 部作品属于这家会社，删除后它们会变回「未填写会社」。作品本身不会被删除。`
      : '这家会社暂时没有作品，删除只影响编辑页的可选列表。',
    confirmText: '删除会社',
  });
  if (!ok) return;
  state.brands = (state.brands || []).filter((b) => String(b.name) !== target);
  used.forEach((game) => {
    game.brand = '';
  });
  if (ui.brand === target) ui.brand = 'all';
  markDirty();
  renderSettingsPage();
  toast(`已删除会社「${target}」`);
}

/* ---------------- 会社改名 / 新分类取色 ---------------- */

// 新分类取色器：本地先换色块背景，真正的颜色在提交时从 input.value 读取，
// 提交后 renderSettingsPage() 会把表单重建成默认粉色。
function previewCatColor(input) {
  if (!input || !/^#[0-9a-f]{6}$/i.test(input.value)) return;
  const box = input.closest('.cat-color');
  if (box) box.style.background = input.value;
}

async function renameCompany(name) {
  const from = String(name || '').trim();
  if (!from) return;
  const used = state.games.filter((g) => brandKey(g) === from);
  const next = await askText({
    title: '重命名会社',
    description: used.length
      ? `「${from}」名下有 ${used.length} 部作品，改名后它们会一起换成新名字。`
      : `「${from}」名下暂时没有作品，只改会社档案。`,
    value: from,
    placeholder: '新的会社名称',
    confirmText: '保存',
    maxlength: 80,
  });
  if (next === null) return;
  const to = next.trim();
  if (!to || to === from) return;
  const clash = brandCatalogue().find((b) => b.name !== from && b.name.toLowerCase() === to.toLowerCase());
  if (clash) {
    toast(`已经有会社叫「${clash.name}」，换个名字试试`, 'error');
    return;
  }
  const profile = (state.brands || []).find((b) => String(b.name) === from);
  if (profile) {
    profile.name = to;
  } else {
    state.brands.push({ id: uid('brand'), name: to, createdAt: new Date().toISOString() });
  }
  used.forEach((game) => {
    game.brand = to;
  });
  if (ui.brand === from) ui.brand = to;
  markDirty();
  renderSettingsPage();
  toast(`已把「${from}」改名为「${to}」`);
}

document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el) return;
  if (el.id === 'cat-new-color') previewCatColor(el);
});

/* ---------------- boot ---------------- */

async function initApp() {
  try {
    const raw = await api('/api/state');
    const needsMigration = !raw || Number(raw.version) < 2;
    state = normalizeState(raw);
    setSaveStatus('saved', '本机数据 · 已连接');
    if (needsMigration) {
      // 旧 10 分制只换算一次：立刻写回 version 2，避免每次启动重复除以 2。
      markDirty();
      flushSave().catch(() => {});
    }
  } catch (err) {
    state = normalizeState(null);
    setSaveStatus('error', '无法连接本地服务');
    toast(`读取数据失败：${err.message}`, 'error', 5000);
  }
  renderView();
  const boot = $('#boot');
  if (boot) {
    requestAnimationFrame(() => {
      boot.classList.add('hide');
      setTimeout(() => boot.remove(), 600);
    });
  }
}

document.addEventListener('DOMContentLoaded', initApp);
