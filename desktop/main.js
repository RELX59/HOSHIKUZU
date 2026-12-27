'use strict';

const { app, BrowserWindow, Menu, dialog, screen, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const APP_TITLE = '星屑 HOSHIKUZU';
const APP_ID = 'com.hoshikuzu.launcher';
const TOUCHGAL_ORIGIN = 'https://www.touchgal.pro';
const TOUCHGAL_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const logFile = path.join(os.tmpdir(), 'hoshikuzu-main.log');

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}\n`;
  try {
    fs.appendFileSync(logFile, line);
  } catch {
    /* ignore */
  }
  console.log(...args);
}

log('main.js loaded, electron=', process.versions.electron, 'packaged=', app.isPackaged);
app.setName('HOSHIKUZU');
app.setAppUserModelId(APP_ID);

const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
const userDataCandidates = [];
if (portableDir) userDataCandidates.push(path.join(portableDir, 'HOSHIKUZU-userdata'));
if (!app.isPackaged) userDataCandidates.push(path.join(appRoot(), 'userdata'));
userDataCandidates.push(path.join(path.dirname(app.getPath('exe')), 'HOSHIKUZU-userdata'));
userDataCandidates.push(path.join(os.tmpdir(), 'HOSHIKUZU-userdata'));

let userDataPath = null;
for (const candidate of userDataCandidates) {
  if (canWrite(candidate)) {
    userDataPath = candidate;
    break;
  }
}
if (!userDataPath) throw new Error('找不到可写的用户数据目录');
app.setPath('userData', userDataPath);
app.setPath('appData', path.dirname(userDataPath));
log('appData=', path.dirname(userDataPath));
log('userData=', userDataPath);

let mainWindow = null;
let serverInstance = null;
let appUrl = '';
let quitting = false;
let backgroundForPlay = false;
let touchgalWindow = null;
let touchgalReady = null;
let touchgalLoginWindow = null;

function appRoot() {
  return app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
}

function canWrite(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, '');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function resolveDataDir() {
  const candidates = [];
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) candidates.push(path.join(portableDir, 'HOSHIKUZU-data'));
  if (!app.isPackaged) candidates.push(path.join(appRoot(), 'data'));
  candidates.push(path.join(path.dirname(app.getPath('exe')), 'HOSHIKUZU-data'));
  candidates.push(path.join(os.tmpdir(), 'HOSHIKUZU-data'));
  for (const candidate of candidates) {
    if (canWrite(candidate)) return candidate;
  }
  throw new Error('找不到可写的数据目录');
}

function migrateLegacyData(target) {
  if (fs.existsSync(path.join(target, 'state.json'))) return;
  const candidates = [];
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) candidates.push(path.join(portableDir, 'data'));
  candidates.push(path.join(appRoot(), 'data'));
  for (const source of candidates) {
    if (!fs.existsSync(path.join(source, 'state.json'))) continue;
    try {
      fs.cpSync(source, target, { recursive: true });
      console.log('[hoshikuzu] migrated data from', source);
      return;
    } catch (err) {
      console.warn('[hoshikuzu] data migration failed:', err.message);
    }
  }
}

function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (['http:', 'https:', 'magnet:'].includes(parsed.protocol)) {
      shell.openExternal(url).catch(() => {});
    }
  } catch {
    /* ignore malformed url */
  }
}

function isAppUrl(url) {
  if (!appUrl) return false;
  try {
    return new URL(url).origin === new URL(appUrl).origin;
  } catch {
    return false;
  }
}

function destroyTouchgalWindow() {
  if (touchgalWindow && !touchgalWindow.isDestroyed()) {
    try { touchgalWindow.destroy(); } catch { /* ignore */ }
  }
  touchgalWindow = null;
  touchgalReady = null;
}

function ensureTouchgalWindow() {
  if (touchgalWindow && !touchgalWindow.isDestroyed()) return touchgalWindow;
  touchgalWindow = new BrowserWindow({
    show: false,
    width: 1100,
    height: 760,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  touchgalWindow.webContents.setUserAgent(TOUCHGAL_UA);
  touchgalWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  touchgalWindow.webContents.on('will-navigate', (event, url) => {
    if (!String(url).startsWith(TOUCHGAL_ORIGIN)) event.preventDefault();
  });
  touchgalWindow.on('closed', () => {
    touchgalWindow = null;
    touchgalReady = null;
  });
  const win = touchgalWindow;
  touchgalReady = (async () => {
    // DOM 就绪即可在页面内 fetch；TouchGal 首页子资源很多，等整页 load 会白等一两分钟。
    const domReady = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('TouchGal 页面加载超时（可能被 Cloudflare 拦截）')), 20000);
      const cleanup = () => {
        clearTimeout(timer);
        win.webContents.removeListener('dom-ready', onReady);
        win.webContents.removeListener('did-fail-load', onFail);
      };
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onFail = (_event, code, desc, _url, isMainFrame) => {
        if (isMainFrame === false || code === -3) return;
        cleanup();
        reject(new Error(`TouchGal 页面加载失败：${desc || code}`));
      };
      win.webContents.on('dom-ready', onReady);
      win.webContents.on('did-fail-load', onFail);
    });
    win.loadURL(`${TOUCHGAL_ORIGIN}/`).catch(() => {
      /* 子资源失败不影响页面里的 fetch，交给 domReady 超时兜底 */
    });
    await domReady;
    for (let i = 0; i < 60; i += 1) {
      const title = await win.webContents.executeJavaScript('document.title').catch(() => '');
      if (String(title).includes('TouchGal')) return;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error('TouchGal 页面加载超时（可能被 Cloudflare 拦截）');
  })().catch((err) => {
    destroyTouchgalWindow();
    throw err;
  });
  return touchgalWindow;
}

function destroyTouchgalLoginWindow() {
  if (touchgalLoginWindow && !touchgalLoginWindow.isDestroyed()) {
    try { touchgalLoginWindow.destroy(); } catch { /* ignore */ }
  }
  touchgalLoginWindow = null;
}

function openTouchgalLoginWindow() {
  if (touchgalLoginWindow && !touchgalLoginWindow.isDestroyed()) {
    touchgalLoginWindow.show();
    touchgalLoginWindow.focus();
    return Promise.resolve();
  }
  touchgalLoginWindow = new BrowserWindow({
    width: 1120,
    height: 820,
    title: '登录 TouchGal',
    show: false,
    backgroundColor: '#08060e',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  const win = touchgalLoginWindow;
  win.webContents.setUserAgent(TOUCHGAL_UA);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (String(url).startsWith(TOUCHGAL_ORIGIN)) return { action: 'allow' };
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!String(url).startsWith(TOUCHGAL_ORIGIN)) {
      event.preventDefault();
      openExternal(url);
    }
  });
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });
  win.on('closed', () => {
    touchgalLoginWindow = null;
  });
  win.loadURL(`${TOUCHGAL_ORIGIN}/`).catch(() => {});
  return Promise.resolve();
}

async function touchgalBridgeFetch(pathname, options = {}) {
  if (!/^\/api\//.test(String(pathname || ''))) throw new Error('TouchGal 接口路径不合法');
  const win = ensureTouchgalWindow();
  await touchgalReady;
  if (!win || win.isDestroyed()) throw new Error('TouchGal 浏览器窗口已关闭');
  const method = String(options.method || 'GET').toUpperCase();
  const request = {
    method,
    headers: options.headers || {},
    credentials: 'include',
    cache: 'no-store',
  };
  if (options.body !== undefined && options.body !== null) request.body = String(options.body);
  const expression = `(async () => {
    try {
      const init = Object.assign(${JSON.stringify(request)}, { signal: AbortSignal.timeout(15000) });
      const r = await fetch(${JSON.stringify(pathname)}, init);
      const body = await r.text();
      return { status: r.status, body };
    } catch (err) {
      return { status: 0, body: '', error: String(err && err.message ? err.message : err) };
    }
  })()`;
  let result;
  try {
    // 页面卡在 Cloudflare 挑战时 executeJavaScript 可能永远不返回，加外层超时兜底。
    result = await Promise.race([
      win.webContents.executeJavaScript(expression, true),
      new Promise((_, reject) => setTimeout(() => reject(new Error('页面响应超时')), 20000)),
    ]);
  } catch (err) {
    destroyTouchgalWindow();
    throw new Error(`TouchGal 页面执行失败：${err.message}`);
  }
  if (!result || result.status === 0) {
    throw new Error(`TouchGal 请求失败：${(result && result.error) || 'unknown'}`);
  }
  return result;
}

function createWindow() {
  log('createWindow, appUrl=', appUrl);
  const work = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.min(1440, Math.max(1024, work.width - 60));
  const height = Math.min(900, Math.max(680, work.height - 60));

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 980,
    minHeight: 640,
    center: true,
    show: false,
    title: APP_TITLE,
    backgroundColor: '#08060e',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.removeMenu();
  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  });
  mainWindow.on('closed', () => {
    log('window closed');
    mainWindow = null;
    destroyTouchgalWindow();
    destroyTouchgalLoginWindow();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
  mainWindow.loadURL(appUrl);

  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) mainWindow.show();
  }, 4000);
}

function fatal(err) {
  const message = err && err.stack ? err.stack : String(err);
  log('FATAL', message);
  console.error('[hoshikuzu]', message);
  try {
    dialog.showErrorBox('星屑启动失败', `桌面版无法启动：\n\n${err && err.message ? err.message : err}`);
  } catch {
    /* ignore */
  }
  app.exit(1);
}

async function boot() {
  log('boot start');
  Menu.setApplicationMenu(null);

  const dataDir = resolveDataDir();
  log('dataDir=', dataDir);
  migrateLegacyData(dataDir);

  const root = appRoot();
  const serverEntry = path.join(root, 'server.js');
  const publicDir = path.join(root, 'public');
  if (!fs.existsSync(serverEntry)) throw new Error(`缺少服务模块：${serverEntry}`);
  if (!fs.existsSync(path.join(publicDir, 'index.html'))) throw new Error(`缺少界面文件：${publicDir}`);

  const { startServer } = require(serverEntry);
  log('starting server...');
  serverInstance = await startServer({
    port: 0,
    quiet: true,
    dataDir,
    publicDir,
    touchgalBridge: touchgalBridgeFetch,
    touchgalLogin: openTouchgalLoginWindow,
    onPlayIdle: () => {
      if (!backgroundForPlay) return;
      log('play sessions finished, leaving background');
      app.quit();
    },
  });
  appUrl = serverInstance.url;
  log('desktop server:', appUrl, 'data:', dataDir);

  session.defaultSession.on('will-download', (event, item) => {
    const name = item.getFilename() || 'hoshikuzu-download';
    item.setSaveDialogOptions({
      title: '保存文件',
      defaultPath: path.join(app.getPath('downloads'), name),
    });
  });

  createWindow();

  // 后台预热 TouchGal 隐藏窗口：Cloudflare 挑战可能要几十秒，提前跑完，第一次搜索就不用等。
  setTimeout(() => {
    if (quitting || touchgalWindow) return;
    log('warming TouchGal window...');
    ensureTouchgalWindow();
    if (touchgalReady) touchgalReady.catch((err) => log('TouchGal warmup failed:', err.message));
  }, 1500);

  app.on('activate', () => {
    if (!mainWindow) createWindow();
  });
}

if (!app.requestSingleInstanceLock()) {
  log('single instance lock not acquired, quitting');
  app.quit();
} else {
  log('single instance lock acquired');
  app.on('second-instance', () => {
    log('second instance requested');
    if (!mainWindow) {
      // 可能是关窗后留在后台等游戏结束，再次打开时把窗口重新建出来
      if (appUrl) {
        backgroundForPlay = false;
        createWindow();
      }
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    log('app ready');
    return boot();
  }).catch(fatal);

  app.on('window-all-closed', () => {
    log('window-all-closed');
    // 关窗时还有游戏在计时：先留在后台继续看进程，等游戏真正关闭后再自动退出
    if (!quitting && serverInstance && typeof serverInstance.hasActivePlaySessions === 'function' && serverInstance.hasActivePlaySessions()) {
      backgroundForPlay = true;
      log('window-all-closed: play session still active, staying in background');
      return;
    }
    app.quit();
  });

  app.on('before-quit', (event) => {
    log('before-quit, quitting=', quitting, 'server=', Boolean(serverInstance));
    destroyTouchgalWindow();
    destroyTouchgalLoginWindow();
    if (quitting) return;
    const instance = serverInstance;
    if (!instance) return;
    event.preventDefault();
    quitting = true;
    try {
      instance.server.closeAllConnections?.();
    } catch {
      /* ignore */
    }
    Promise.resolve(instance.close())
      .catch(() => {})
      .finally(() => app.quit());
  });

  process.on('uncaughtException', fatal);
  process.on('unhandledRejection', fatal);
}
