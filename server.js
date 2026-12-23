/**
 * Self-contained file logger for detached daemon execution
 */
const fs = require('fs');
const path = require('path');
try {
  const logFile = path.join(__dirname, 'server.log');
  const logStream = fs.createWriteStream(logFile, { flags: 'a' });
  const origLog = console.log;
  const origErr = console.error;
  console.log = function(...args) {
    try { logStream.write(`[${new Date().toISOString()}] [INFO] ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\n'); } catch (_) {}
    try { origLog.apply(console, args); } catch (_) {}
  };
  console.error = function(...args) {
    try { logStream.write(`[${new Date().toISOString()}] [ERROR] ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\n'); } catch (_) {}
    try { origErr.apply(console, args); } catch (_) {}
  };
} catch (_) {}

process.on('uncaughtException', (err) => {
  console.error('[Daemon Guard] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Daemon Guard] Unhandled Rejection:', reason);
});

try {
  if (process.stdout && process.stdout.on) process.stdout.on('error', () => {});
  if (process.stderr && process.stderr.on) process.stderr.on('error', () => {});
} catch (_) {}

/**
 * Antigravity Wallpaper Engine - Media Bridge & Discovery Server (v3.2 Ultimate)
 * ==============================================================================
 * 专为 Google Antigravity 客户端打造的 Wallpaper Engine 本机服务网桥：
 * 1. 自动探测 Steam 库与 431960 创意工坊壁纸目录
 * 2. 极速扫描并解析 project.json（支持 video、web、scene、image）
 * 3. 硬件级流媒体分段传输 (HTTP 206 Partial Content 支持)
 * 4. 预览图与静态资源高性能缓存代理（超清原画优先算法，绝无死黑）
 * 5. WebWallGL 实时 WebGL 场景渲染引擎托管 (/scene-live) 与载荷网桥 (/scene-files)
 * 6. Web 壁纸沙箱注入 WE API 兼容垫片 (WallpaperEngine Shim)
 * 7. 用户偏好持久化与跨组件状态实时同步
 */

const http = require('http');
const os = require('os');
const { execFileSync, spawn } = require('child_process');

const PORT = 43196;
const { pipeline: _streamPipeline } = require('stream');
// EMFILE fix: pipeline destroys the read stream when the client aborts, releasing the fd
function pipeSafe(src, res) { _streamPipeline(src, res, () => {}); }
const CONFIG_FILE = path.join(__dirname, 'config.json');
const WEBWALLGL_DIR = path.join(__dirname, 'webwallgl');

// 默认配置
let userConfig = {
  activeId: '3030184582',
  volume: 0,
  muted: true,
  blur: 0,
  scrimOpacity: 0,
  autoDimBright: true,
  autoPauseOnBlur: true,
  autoRotate: false,
  autoRotateInterval: 15,
  playlistMode: 'all',
  playbackRate: 1.0,
  fit: 'cover',
  saturate: 100,
  saturation: 100,
  contrast: 100,
  brightness: 100,
  sceneFps: 30,
  posX: 50,
  posY: 50,
  scale: 100,
  opacity: 0,
  darkness: 12,
  accent: '#67DCE7',
  glassAlpha: 65,
  glassColor: '#0b1220',
  glassOpacity: 65,
  glassBlur: 14,
  borderOpacity: 35,
  thoughtMode: 'off',
  leftBarGlass: true,
  titleBarGlass: true,
  sidebarRadius: '0px',
  viewMode: 'card',
  sortBy: 'default',
  updatedAt: 0,
};

// 尝试加载已保存配置
try {
  if (fs.existsSync(CONFIG_FILE)) {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
    userConfig = Object.assign(userConfig, JSON.parse(raw));
  }
} catch (e) {
  console.error('[Config] Failed to load config:', e);
}

function saveConfig() {
  try {
    const _tmp = CONFIG_FILE + '.tmp';
    fs.writeFileSync(_tmp, JSON.stringify(userConfig, null, 2), 'utf-8');
    fs.renameSync(_tmp, CONFIG_FILE);
  } catch (e) {
    console.error('[Config] Failed to save config:', e);
  }
}

// 自动探测 Steam 路径 (优先纯文件系统检查并持久化缓存，零 cmd/reg 子进程)
let _cachedSteamPaths = null;
function detectSteamPaths() {
  if (_cachedSteamPaths && _cachedSteamPaths.workshopRoot && fs.existsSync(_cachedSteamPaths.workshopRoot)) {
    return _cachedSteamPaths;
  }

  const candidateRoots = [
    'D:\\Steam',
    'D:\\SteamLibrary',
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    'E:\\SteamLibrary',
    'F:\\SteamLibrary',
  ];

  let weAppRoot = null;
  let workshopRoot = null;

  const scanCandidates = (roots) => {
    for (const root of roots) {
      const weDir = path.join(root, 'steamapps', 'common', 'wallpaper_engine');
      const wsDir = path.join(root, 'steamapps', 'workshop', 'content', '431960');
      if (fs.existsSync(wsDir)) workshopRoot = wsDir;
      if (fs.existsSync(weDir)) weAppRoot = weDir;
      if (workshopRoot) return true;
    }
    for (const root of roots) {
      const vdfPath = path.join(root, 'steamapps', 'libraryfolders.vdf');
      if (fs.existsSync(vdfPath)) {
        try {
          const vdfText = fs.readFileSync(vdfPath, 'utf-8');
          const regex = /"path"\s+"([^"]+)"/g;
          let m;
          while ((m = regex.exec(vdfText)) !== null) {
            const libPath = m[1].replace(/\\\\/g, '\\');
            const wsDir = path.join(libPath, 'steamapps', 'workshop', 'content', '431960');
            if (fs.existsSync(wsDir)) {
              workshopRoot = wsDir;
              return true;
            }
          }
        } catch (e) {}
      }
    }
    return false;
  };

  // 1. 优先纯 fs 检查，完全不启动任何子进程
  if (!scanCandidates(candidateRoots)) {
    // 2. 仅当常见路径都不存在时，才使用 execFileSync('reg.exe') 直接读取（绕过 cmd.exe）
    try {
      const regOut = execFileSync(
        'reg.exe',
        ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'],
        { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
      );
      const match = /SteamPath\s+REG_SZ\s+(.+)/i.exec(regOut);
      if (match && match[1]) {
        const regPath = path.normalize(match[1].trim());
        if (fs.existsSync(regPath) && !candidateRoots.includes(regPath)) {
          scanCandidates([regPath]);
        }
      }
    } catch (e) {}
  }

  _cachedSteamPaths = { weAppRoot, workshopRoot };
  return _cachedSteamPaths;
}

// 扫描所有已安装壁纸（含内存路径缓存 + GIF 静态首帧缩略图 LRU，消除高并发扫盘与 EMFILE）
let wallpaperInventory = [];
let lastScanTime = 0;
const mediaPathCache = new Map();
const gifThumbCache = new Map();
const GIF_THUMB_CACHE_MAX = 96;

function getImageDimensionsQuick(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(32);
    fs.readSync(fd, buf, 0, 32, 0);
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
      return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
    }
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    }
  } catch (_) {} finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch (_) {}
    }
  }
  return { w: 0, h: 0 };
}

// 纯 JS GIF87a/89a 首帧静态裁剪器：剥离第 2 帧起的动画块与循环扩展，将 ~1MB 动图压成 ~25KB 单帧静态图
function extractGifFirstFrame(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return buf;
  if (buf[0] !== 0x47 || buf[1] !== 0x49 || buf[2] !== 0x46) return buf; // 'GIF'
  try {
    let pos = 13; // 6B header + 7B logical screen descriptor
    const packed = buf[10];
    if (packed & 0x80) {
      pos += 3 * (1 << ((packed & 0x07) + 1));
    }
    if (pos >= buf.length) return buf;
    const headerEnd = pos;

    const skipSubBlocks = (start) => {
      let p = start;
      while (p < buf.length) {
        const len = buf[p++];
        if (len === 0) return p;
        p += len;
      }
      return -1;
    };

    let lastGce = null;
    while (pos < buf.length) {
      const intro = buf[pos];
      if (intro === 0x21) { // Extension
        if (pos + 2 >= buf.length) return buf;
        const label = buf[pos + 1];
        const nextPos = skipSubBlocks(pos + 2);
        if (nextPos < 0) return buf;
        if (label === 0xF9) {
          lastGce = buf.subarray(pos, nextPos);
        }
        // 丢弃 Application Extension (NETSCAPE2.0 循环控制) 等非必需扩展
        pos = nextPos;
      } else if (intro === 0x2C) { // First Image Descriptor
        if (pos + 10 >= buf.length) return buf;
        const imgStart = pos;
        const imgPacked = buf[pos + 9];
        pos += 10;
        if (imgPacked & 0x80) {
          pos += 3 * (1 << ((imgPacked & 0x07) + 1));
        }
        if (pos >= buf.length) return buf;
        pos += 1; // LZW Minimum Code Size
        const imgEnd = skipSubBlocks(pos);
        if (imgEnd < 0 || imgEnd > buf.length) return buf;
        const parts = [buf.subarray(0, headerEnd)];
        if (lastGce) parts.push(lastGce);
        parts.push(buf.subarray(imgStart, imgEnd));
        parts.push(Buffer.from([0x3B])); // GIF Trailer
        const out = Buffer.concat(parts);
        return out.length < buf.length ? out : buf;
      } else if (intro === 0x3B) {
        return buf;
      } else {
        return buf;
      }
    }
  } catch (_) {}
  return buf;
}

function resolveMediaPathsForDir(itemDir, meta) {
  let files = [];
  try {
    files = fs.readdirSync(itemDir);
  } catch (_) {
    return { itemDir, previewPath: null, framePath: null, thumbPath: null, videoPath: null };
  }

  const type = String((meta && meta.type) || 'scene').toLowerCase();
  const mainFile = (meta && meta.file) || '';
  const mainFileAbs = mainFile ? path.join(itemDir, mainFile) : '';

  // 1. 视频文件
  let videoPath = null;
  if ((type === 'video' || mainFile.toLowerCase().endsWith('.mp4') || mainFile.toLowerCase().endsWith('.webm')) && mainFileAbs && fs.existsSync(mainFileAbs)) {
    videoPath = mainFileAbs;
  } else {
    const mp4 = files.find(f => {
      const l = f.toLowerCase();
      return l.endsWith('.mp4') || l.endsWith('.webm');
    });
    if (mp4) videoPath = path.join(itemDir, mp4);
  }

  // 2. 收集全部图片候选（零重复扫盘）
  const candidates = [];
  const seen = new Set();
  const addCandidate = (absPath) => {
    const key = absPath.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    try {
      const sz = fs.statSync(absPath).size;
      const lower = absPath.toLowerCase();
      candidates.push({
        path: absPath,
        name: path.basename(absPath).toLowerCase(),
        size: sz,
        isStatic: !lower.endsWith('.gif'),
      });
    } catch (_) {}
  };

  for (const name of ['preview.jpg', 'preview.png', 'preview.webp', 'preview_static.jpg', 'preview.gif']) {
    const p = path.join(itemDir, name);
    if (fs.existsSync(p)) addCandidate(p);
  }
  for (const f of files) {
    const l = f.toLowerCase();
    if (l.endsWith('.jpg') || l.endsWith('.jpeg') || l.endsWith('.png') || l.endsWith('.webp') || l.endsWith('.gif')) {
      addCandidate(path.join(itemDir, f));
    }
  }

  let framePath = null;
  let thumbPath = null;
  let previewPath = null;

  if (candidates.length > 0) {
    // 仅在存在多候选且需要区分缩略图与原画时探测 GIF/PNG 头部尺寸
    if (candidates.length > 1) {
      for (const c of candidates) {
        const dim = getImageDimensionsQuick(c.path);
        c.isThumbnail = (dim.w > 0 && dim.w <= 360) || (dim.h > 0 && dim.h <= 360);
      }
    } else {
      candidates[0].isThumbnail = false;
    }

    // framePath：全屏背景原画优先（非缩略图静态大图 > 非缩略图大图 > 体积最大图）
    const fullResStatic = candidates.filter(c => c.isStatic && !c.isThumbnail && c.size >= 80000).sort((a, b) => b.size - a.size)[0];
    const fullResGif = candidates.filter(c => !c.isStatic && !c.isThumbnail && c.size >= 100000).sort((a, b) => b.size - a.size)[0];
    const anyNonThumb = candidates.filter(c => !c.isThumbnail).sort((a, b) => b.size - a.size)[0];
    const largest = [...candidates].sort((a, b) => b.size - a.size)[0];
    framePath = (fullResStatic || fullResGif || anyNonThumb || largest).path;
    previewPath = framePath;

    // thumbPath：卡片小缩略图优先（优先轻量静态图，杜绝把 5MB 动图或超大原图塞进 95px 小卡片）
    const namedStatic = candidates.find(c => c.isStatic && (c.name === 'preview.jpg' || c.name === 'preview.webp' || c.name === 'preview.png' || c.name === 'preview_static.jpg'));
    const smallStatic = candidates.filter(c => c.isStatic && c.size > 2048).sort((a, b) => a.size - b.size)[0];
    const namedGif = candidates.find(c => !c.isStatic && c.name === 'preview.gif');
    thumbPath = (namedStatic || smallStatic || namedGif || largest).path;
  }

  return { itemDir, previewPath, framePath, thumbPath, videoPath };
}

function getCachedMediaPaths(id) {
  const cached = mediaPathCache.get(String(id));
  if (cached) return cached;
  const { workshopRoot } = detectSteamPaths();
  if (!workshopRoot) return null;
  const itemDir = path.join(workshopRoot, String(id));
  if (!fs.existsSync(itemDir)) return null;
  let meta = null;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(itemDir, 'project.json'), 'utf-8'));
  } catch (_) {}
  const resolved = resolveMediaPathsForDir(itemDir, meta);
  mediaPathCache.set(String(id), resolved);
  return resolved;
}

function scanWallpapers() {
  const { weAppRoot, workshopRoot } = detectSteamPaths();
  if (!workshopRoot || !fs.existsSync(workshopRoot)) {
    return { weAppRoot, workshopRoot, count: 0, items: [] };
  }

  mediaPathCache.clear();
  const items = [];
  try {
    const dirs = fs.readdirSync(workshopRoot);
    for (const id of dirs) {
      const itemDir = path.join(workshopRoot, id);
      try {
        const stat = fs.statSync(itemDir);
        if (!stat.isDirectory()) continue;

        const projPath = path.join(itemDir, 'project.json');
        if (!fs.existsSync(projPath)) continue;

        const raw = fs.readFileSync(projPath, 'utf-8');
        const meta = JSON.parse(raw);

        const type = (meta.type || 'scene').toLowerCase();
        const title = meta.title || `Wallpaper ${id}`;
        const file = meta.file || '';

        const resolved = resolveMediaPathsForDir(itemDir, meta);
        mediaPathCache.set(String(id), resolved);

        let mainFileAbs = file ? path.join(itemDir, file) : '';
        const previewFileAbs = resolved.previewPath || '';
        const videoFileAbs = resolved.videoPath || '';

        // 检查 web 壁纸入口
        let isWeb = type === 'web' && mainFileAbs && fs.existsSync(mainFileAbs);
        if (!isWeb && fs.existsSync(path.join(itemDir, 'index.html'))) {
          isWeb = true;
          mainFileAbs = path.join(itemDir, 'index.html');
        }

        let previewSize = 0;
        try {
          if (previewFileAbs && fs.existsSync(previewFileAbs)) {
            previewSize = fs.statSync(previewFileAbs).size;
          }
        } catch(e) {}

        const hasRealVideo = Boolean(videoFileAbs);
        const effectiveType = hasRealVideo ? 'video' : (isWeb ? 'web' : type);
        const hasScenePkg = fs.existsSync(path.join(itemDir, 'scene.pkg'));
        const isLowRes = !hasRealVideo && !isWeb && !hasScenePkg && (previewSize > 0 && previewSize < 200000);

        items.push({
          id,
          title,
          type: effectiveType,
          description: meta.description || '',
          tags: meta.tags || [],
          file,
          preview: path.basename(previewFileAbs || 'preview.jpg'),
          hasPreview: Boolean(previewFileAbs),
          hasVideo: hasRealVideo,
          videoFileName: videoFileAbs ? path.basename(videoFileAbs) : '',
          isWeb,
          isLowRes,
          hasScenePkg,
          thumbUrl: `/media/thumb/${id}`,
          previewUrl: `/media/preview/${id}`,
          frameUrl: `/media/frame/${id}`,
          videoUrl: hasRealVideo ? `/media/video/${id}` : null,
          webUrl: isWeb ? `/media/web/${id}/index.html` : null,
          sceneLiveUrl: hasScenePkg ? `/scene-live/index.html?type=scene&src=${id}&mediaBase=/scene-files` : null,
          mtime: stat.mtimeMs,
        });
      } catch (err) {
        // 单个壁纸损坏跳过
      }
    }
  } catch (err) {
    console.error('[Scan] Error reading workshop directory:', err);
  }

  // 排序
  items.sort((a, b) => {
    const typeWeight = { video: 3, web: 2, scene: 1, image: 0 };
    const wA = typeWeight[a.type] || 0;
    const wB = typeWeight[b.type] || 0;
    if (wB !== wA) return wB - wA;
    return a.title.localeCompare(b.title, 'zh-CN');
  });

  wallpaperInventory = items;
  lastScanTime = Date.now();

  if (!userConfig.activeId && items.length > 0) {
    const firstVideo = items.find(i => i.type === 'video') || items[0];
    userConfig.activeId = firstVideo.id;
    saveConfig();
  }

  return { weAppRoot, workshopRoot, count: items.length, items };
}

// MIME 映射
const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pkg': 'application/octet-stream',
  '.tex': 'application/octet-stream',
};

// HTTP 请求处理
const server = http.createServer((req, res) => {
  // CORS 跨域头放行
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, HEAD');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = parsedUrl.pathname;

  // 1. 获取清单接口（60s 缓存，支持 ?refresh=1 强制重扫，消除频繁全盘同步 I/O）
  if (pathname === '/api/inventory') {
    const now = Date.now();
    const forceRefresh = parsedUrl.searchParams.get('refresh') === '1';
    if (forceRefresh || now - lastScanTime > 60000 || wallpaperInventory.length === 0) {
      scanWallpapers();
    }
    const { weAppRoot, workshopRoot } = detectSteamPaths();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      status: 'ok',
      steamRoot: weAppRoot,
      workshopRoot,
      count: wallpaperInventory.length,
      config: userConfig,
      wallpapers: wallpaperInventory,
    }));
    return;
  }

  // 2. 状态查询接口
  if (pathname === '/api/status') {
    const activeItem = wallpaperInventory.find(i => i.id === userConfig.activeId) || null;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      status: 'ok',
      uptime: process.uptime(),
      config: userConfig,
      activeItem,
      totalCount: wallpaperInventory.length,
      autoHeal: autoHealState,
    }));
    return;
  }

  // 2b. 自动自愈补丁状态接口
  if (pathname === '/api/patch-status') {
    let report = null;
    try {
      if (fs.existsSync(PATCH_REPORT_FILE)) {
        report = JSON.parse(fs.readFileSync(PATCH_REPORT_FILE, 'utf-8'));
      }
    } catch (_) {}
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      status: 'ok',
      watcher: autoHealState,
      report,
    }));
    return;
  }

  // 3. 设置壁纸接口 (POST /api/set-active)
  if (pathname === '/api/set-active' && req.method === 'POST') {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf-8');
        const data = JSON.parse(body || '{}');
        if (data.id) {
          userConfig.activeId = String(data.id);
          const ts = Number(data.updatedAt);
          userConfig.updatedAt = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
          saveConfig();
          const activeItem = wallpaperInventory.find(i => i.id === userConfig.activeId) || null;
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ status: 'ok', activeId: userConfig.activeId, updatedAt: userConfig.updatedAt, activeItem }));
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing wallpaper id' }));
        }
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // 4. 更新配置接口 (POST /api/config) - 完整接收并持久化所有外观/播放/画面字段
  if (pathname === '/api/config' && req.method === 'POST') {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf-8');
        const patch = JSON.parse(body || '{}');
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid config payload' }));
          return;
        }
        const incomingTs = Number(patch.updatedAt);
        const currentTs = Number(userConfig.updatedAt) || 0;
        if (Number.isFinite(incomingTs) && incomingTs > 0 && currentTs > incomingTs) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ status: 'ok', staleIgnored: true, config: userConfig }));
          return;
        }
        for (const [k, v] of Object.entries(patch)) {
          if (v !== undefined) {
            userConfig[k] = v;
          }
        }
        if (patch.saturation !== undefined && patch.saturate === undefined) {
          userConfig.saturate = patch.saturation;
        } else if (patch.saturate !== undefined && patch.saturation === undefined) {
          userConfig.saturation = patch.saturate;
        }
        if (patch.glassOpacity !== undefined && patch.glassAlpha === undefined) {
          userConfig.glassAlpha = patch.glassOpacity;
        } else if (patch.glassAlpha !== undefined && patch.glassOpacity === undefined) {
          userConfig.glassOpacity = patch.glassAlpha;
        }
        if (patch.scrimOpacity !== undefined) {
          const scrimNum = Number(patch.scrimOpacity);
          userConfig.scrimOpacity = Number.isFinite(scrimNum) ? Math.max(0, Math.min(75, scrimNum)) : 0;
        }
        if (patch.autoDimBright !== undefined) {
          userConfig.autoDimBright = patch.autoDimBright !== false;
        }
        userConfig.updatedAt = Number.isFinite(incomingTs) && incomingTs > 0 ? incomingTs : Date.now();
        saveConfig();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ status: 'ok', config: userConfig }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // 0. 吉祥物头像分发 (/media/mascot)
  if (pathname === '/media/mascot') {
    const mascotDir = path.join(os.homedir(), '.dsh-wallpaper-engine', 'mascot');
    let mascotPath = null;
    try {
      if (fs.existsSync(mascotDir)) {
        const files = fs.readdirSync(mascotDir).filter(f => /\.(png|jpe?g|webp|gif)$/i.test(f));
        if (files.length > 0) mascotPath = path.join(mascotDir, files[0]);
      }
    } catch (_) {}
    if (mascotPath && fs.existsSync(mascotPath)) {
      const ext = path.extname(mascotPath).toLowerCase();
      const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/png';
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400',
      });
      pipeSafe(fs.createReadStream(mascotPath), res);
      return;
    }
  }

  // 5. 极速静态缩略图 (/media/thumb/:id) 与高清预览/场景帧 (/media/preview/:id, /media/frame/:id)
  const previewMatch = /^\/media\/(thumb|preview|frame)\/(\d+)$/.exec(pathname);
  if (previewMatch) {
    const kind = previewMatch[1];
    const id = previewMatch[2];
    const { workshopRoot } = detectSteamPaths();
    if (!workshopRoot) {
      res.writeHead(404);
      res.end('Workshop root not found');
      return;
    }

    const cached = getCachedMediaPaths(id);
    const bestPath = cached
      ? (kind === 'thumb' ? (cached.thumbPath || cached.previewPath) : (cached.framePath || cached.previewPath))
      : null;

    if (!bestPath || !fs.existsSync(bestPath)) {
      const fallbackSvg = Buffer.from(`
        <svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
          <defs>
            <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#0a1020"/>
              <stop offset="50%" stop-color="#141e34"/>
              <stop offset="100%" stop-color="#070b14"/>
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#g)"/>
        </svg>
      `.trim(), 'utf-8');
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml',
        'Content-Length': fallbackSvg.length,
        'Cache-Control': 'no-cache',
      });
      res.end(fallbackSvg);
      return;
    }

    const ext = path.extname(bestPath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    // /media/thumb/:id 遇到 GIF 动图时自动剥离为极速单帧静态 GIF（~25KB，0 动画定时器开销）
    if (kind === 'thumb' && ext === '.gif') {
      try {
        let staticBuf = gifThumbCache.get(id);
        if (!staticBuf) {
          const rawBuf = fs.readFileSync(bestPath);
          staticBuf = extractGifFirstFrame(rawBuf);
          if (gifThumbCache.size >= GIF_THUMB_CACHE_MAX) {
            const oldestKey = gifThumbCache.keys().next().value;
            if (oldestKey !== undefined) gifThumbCache.delete(oldestKey);
          }
          gifThumbCache.set(id, staticBuf);
        } else {
          // LRU refresh
          gifThumbCache.delete(id);
          gifThumbCache.set(id, staticBuf);
        }
        res.writeHead(200, {
          'Content-Type': 'image/gif',
          'Content-Length': staticBuf.length,
          'Cache-Control': 'public, max-age=86400, immutable',
        });
        res.end(staticBuf);
        return;
      } catch (e) {
        // 失败则回落普通文件流
      }
    }

    try {
      const stat = fs.statSync(bestPath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=86400, immutable',
      });
      pipeSafe(fs.createReadStream(bestPath), res);
    } catch (e) {
      res.writeHead(500);
      res.end('Error reading preview');
    }
    return;
  }

  // 6. 视频分段流式分发 (/media/video/:id，支持 HTTP 206 Range 请求 + 256KB 大缓冲顺序读)
  const videoMatch = /^\/media\/video\/(\d+)$/.exec(pathname);
  if (videoMatch) {
    const id = videoMatch[1];
    const { workshopRoot } = detectSteamPaths();
    if (!workshopRoot) {
      res.writeHead(404);
      res.end('Workshop root not found');
      return;
    }

    const cached = getCachedMediaPaths(id);
    const videoPath = cached ? cached.videoPath : null;

    if (!videoPath || !fs.existsSync(videoPath)) {
      res.writeHead(404);
      res.end('Video file not found');
      return;
    }

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    const ext = path.extname(videoPath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'video/mp4';

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? Math.min(fileSize - 1, parseInt(parts[1], 10)) : fileSize - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= fileSize || end < start) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        res.end();
        return;
      }
      const chunkSize = (end - start) + 1;
      const fileStream = fs.createReadStream(videoPath, { start, end, highWaterMark: 256 * 1024 });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      pipeSafe(fileStream, res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      pipeSafe(fs.createReadStream(videoPath, { highWaterMark: 256 * 1024 }), res);
    }
    return;
  }

  // 7. Web 壁纸资源代理与沙箱注入 (/media/web/:id/...)
  const webMatch = /^\/media\/web\/(\d+)\/(.*)$/.exec(pathname);
  if (webMatch) {
    const id = webMatch[1];
    const subpath = decodeURIComponent(webMatch[2] || 'index.html');
    const { workshopRoot } = detectSteamPaths();
    if (!workshopRoot) {
      res.writeHead(404);
      res.end('Workshop root not found');
      return;
    }

    const filePath = path.join(workshopRoot, id, subpath);
    if (!filePath.startsWith(path.join(workshopRoot, id))) {
      res.writeHead(403);
      res.end('Access denied');
      return;
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('File not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    if (ext === '.html' || ext === '.htm') {
      try {
        let htmlContent = fs.readFileSync(filePath, 'utf-8');
        const shim = `
        <script>
          // Wallpaper Engine Polyfill Shim
          window.wallpaperRegisterAudioListener = function(callback) {
            setInterval(() => {
              const fakeData = new Array(64).fill(0).map(() => Math.random() * 0.4);
              callback(fakeData);
            }, 60);
          };
          window.wallpaperPropertyListener = {
            applyUserProperties: function(props) {},
            applyGeneralProperties: function(props) {}
          };
          window.wallpaperRequestRandomFileForProperty = function(name, callback) {
            callback('');
          };
        </script>
        `;
        htmlContent = htmlContent.replace(/<head>/i, '<head>' + shim);
        const buf = Buffer.from(htmlContent, 'utf-8');
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': buf.length,
          'Cache-Control': 'no-cache',
        });
        res.end(buf);
        return;
      } catch (e) {
        res.writeHead(500);
        res.end('Error injecting shim');
        return;
      }
    }

    try {
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=3600',
      });
      pipeSafe(fs.createReadStream(filePath), res);
    } catch (e) {
      res.writeHead(500);
      res.end('Error serving file');
    }
    return;
  }

  // 8. WebWallGL 实时场景渲染器静态资源托管 (/scene-live/...)
  const liveMatch = /^\/scene-live\/(.*)$/.exec(pathname);
  if (liveMatch) {
    let subpath = decodeURIComponent(liveMatch[1] || 'index.html');
    if (!subpath || subpath.endsWith('/')) subpath += 'index.html';

    const filePath = path.join(WEBWALLGL_DIR, subpath);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('WebWallGL resource not found: ' + subpath);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    try {
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': (ext === '.html' || ext === '.js') ? 'no-cache' : 'public, max-age=86400',
      });
      pipeSafe(fs.createReadStream(filePath), res);
    } catch (e) {
      res.writeHead(500);
      res.end('Error serving WebWallGL resource');
    }
    return;
  }

  // 9. 场景载荷服务 (/scene-files/:id/...)，供 WebWallGL 请求 scene.pkg、project.json 等资源
  const sceneFileMatch = /^\/scene-files\/(\d+)\/(.*)$/.exec(pathname);
  if (sceneFileMatch) {
    const id = sceneFileMatch[1];
    const subpath = decodeURIComponent(sceneFileMatch[2] || '');
    const { workshopRoot } = detectSteamPaths();
    if (!workshopRoot) {
      res.writeHead(404);
      res.end('Workshop root not found');
      return;
    }

    const filePath = path.join(workshopRoot, id, subpath);
    if (!filePath.startsWith(path.join(workshopRoot, id))) {
      res.writeHead(403);
      res.end('Access denied');
      return;
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Scene file not found: ' + subpath);
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;
      const fileStream = fs.createReadStream(filePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      pipeSafe(fileStream, res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
      });
      pipeSafe(fs.createReadStream(filePath), res);
    }
    return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Antigravity Wallpaper Engine Bridge - 404 Not Found');
});

// 处理端口冲突与异常错误
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`[Antigravity WE Bridge] Port ${PORT} already in use. Existing daemon is active.`);
    process.exit(0);
  } else {
    console.error('[Antigravity WE Bridge] Server error:', err);
    process.exit(1);
  }
});

// ============================================================================
// 零耗电事件驱动更新自愈监听 (Mode B: fs.watch on resources\app.asar)
// ============================================================================
const LOCAL_APP_DATA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const ROAMING_APP_DATA = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
const AGY_RESOURCES_DIR = path.join(LOCAL_APP_DATA, 'Programs', 'antigravity', 'resources');
const AGY_APP_ASAR = path.join(AGY_RESOURCES_DIR, 'app.asar');
const PATCHER_SCRIPT = path.join(ROAMING_APP_DATA, 'AntigravityCustomCache', 'fast_update_patcher.py');
const PATCH_REPORT_FILE = path.join(ROAMING_APP_DATA, 'AntigravityCustomCache', 'last_patch_report.json');
const PYTHONW_CANDIDATES = [
  path.join(LOCAL_APP_DATA, 'Programs', 'Python', 'Python313', 'pythonw.exe'),
  path.join(LOCAL_APP_DATA, 'Programs', 'Python', 'Python312', 'pythonw.exe'),
  path.join(LOCAL_APP_DATA, 'Programs', 'Python', 'Python311', 'pythonw.exe'),
  path.join(LOCAL_APP_DATA, 'Programs', 'Python', 'Python312', 'python.exe'),
];

const autoHealState = {
  watcherActive: false,
  isHealing: false,
  lastCheckAt: null,
  lastAttemptSig: null,
  lastOutcome: null,
  needsAiAdapt: false,
  hostedBy: path.basename(process.execPath),
};

let asarWatcher = null;
let healDebounceTimer = null;
let reattachTimer = null;

function inspectAsarQuick(asarPath) {
  let fd = null;
  try {
    if (!fs.existsSync(asarPath)) return { exists: false };
    const st = fs.statSync(asarPath);
    if (st.size <= 3000000 || st.size >= 25000000) {
      return { exists: true, isCleanOfficial: false, size: st.size, mtimeMs: st.mtimeMs };
    }
    fd = fs.openSync(asarPath, 'r');
    const hdrPrefix = Buffer.alloc(16);
    fs.readSync(fd, hdrPrefix, 0, 16, 0);
    const jsonSize = hdrPrefix.readUInt32LE(12);
    if (jsonSize <= 0 || jsonSize > 4 * 1024 * 1024) {
      return { exists: true, isCleanOfficial: false, size: st.size, mtimeMs: st.mtimeMs };
    }
    const jsonBuf = Buffer.alloc(jsonSize);
    fs.readSync(fd, jsonBuf, 0, jsonSize, 16);
    const hdr = JSON.parse(jsonBuf.toString('utf-8'));
    const topFiles = (hdr && hdr.files) || {};
    const isCleanOfficial = Boolean(
      topFiles.dist && !topFiles['.custom_bootstrap.json'] && !topFiles['.bettergravity.json']
    );
    return { exists: true, isCleanOfficial, size: st.size, mtimeMs: st.mtimeMs };
  } catch (e) {
    return { exists: false, error: String(e) };
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch (_) {}
    }
  }
}

function triggerAutoHeal(reason) {
  if (autoHealState.isHealing) return;
  autoHealState.lastCheckAt = new Date().toISOString();

  const first = inspectAsarQuick(AGY_APP_ASAR);
  if (!first.isCleanOfficial) {
    return;
  }

  // 等待 1.5s 确认官方更新器写盘完全稳定
  setTimeout(() => {
    if (autoHealState.isHealing) return;
    const second = inspectAsarQuick(AGY_APP_ASAR);
    if (!second.isCleanOfficial) return;
    if (second.size !== first.size || Math.round(second.mtimeMs) !== Math.round(first.mtimeMs)) {
      // 仍在写盘，延后重试
      if (healDebounceTimer) clearTimeout(healDebounceTimer);
      healDebounceTimer = setTimeout(() => triggerAutoHeal('write-stabilize'), 4000);
      return;
    }

    const sig = `${second.size}:${Math.round(second.mtimeMs)}`;
    if (autoHealState.lastAttemptSig === sig) {
      return;
    }
    if (!fs.existsSync(PATCHER_SCRIPT)) return;

    const pyBin = PYTHONW_CANDIDATES.find(p => fs.existsSync(p)) || 'python';
    autoHealState.isHealing = true;
    autoHealState.lastAttemptSig = sig;
    console.log(`[AutoHeal] Clean official app.asar detected (${reason}, ${second.size} bytes). Running strict pre-patch via ${path.basename(pyBin)}...`);

    try {
      const child = spawn(pyBin, [PATCHER_SCRIPT, '--strict', '--if-official-only'], {
        cwd: path.dirname(PATCHER_SCRIPT),
        env: Object.assign({}, process.env, { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }),
        windowsHide: true,
        stdio: 'ignore',
      });
      const killTimer = setTimeout(() => {
        try { child.kill(); } catch (_) {}
      }, 25000);

      child.on('close', (code) => {
        clearTimeout(killTimer);
        autoHealState.isHealing = false;
        if (code === 0) {
          autoHealState.lastOutcome = 'pre_patched_ok';
          autoHealState.needsAiAdapt = false;
          console.log('[AutoHeal] Strict pre-patch succeeded (100% hooks + syntax + readback PASS). Ready for next launch.');
        } else if (code === 2) {
          autoHealState.lastOutcome = 'partial_mismatch_kept_official';
          autoHealState.needsAiAdapt = true;
          console.log('[AutoHeal] Strict pre-patch aborted due to upstream hook mismatch; official app.asar kept intact. Say "更新了" in Antigravity for AI auto-adaptation.');
        } else {
          autoHealState.lastOutcome = `failed_code_${code}`;
          console.error(`[AutoHeal] Patcher exited with code ${code}`);
        }
      });

      child.on('error', (err) => {
        clearTimeout(killTimer);
        autoHealState.isHealing = false;
        autoHealState.lastOutcome = 'spawn_error';
        console.error('[AutoHeal] Failed to spawn patcher:', err);
      });
    } catch (err) {
      autoHealState.isHealing = false;
      autoHealState.lastOutcome = 'spawn_exception';
      console.error('[AutoHeal] Spawn exception:', err);
    }
  }, 1500);
}

function startUpdateAutoHealWatcher() {
  if (asarWatcher) {
    try { asarWatcher.close(); } catch (_) {}
    asarWatcher = null;
  }
  if (!fs.existsSync(AGY_RESOURCES_DIR)) {
    autoHealState.watcherActive = false;
    if (!reattachTimer) {
      reattachTimer = setTimeout(() => {
        reattachTimer = null;
        startUpdateAutoHealWatcher();
      }, 15000);
    }
    return;
  }

  try {
    asarWatcher = fs.watch(AGY_RESOURCES_DIR, { persistent: false }, (_eventType, filename) => {
      if (filename && String(filename).toLowerCase() !== 'app.asar') return;
      if (healDebounceTimer) clearTimeout(healDebounceTimer);
      healDebounceTimer = setTimeout(() => triggerAutoHeal('fs.watch'), 5000);
    });
    asarWatcher.on('error', (err) => {
      autoHealState.watcherActive = false;
      console.error('[AutoHeal] Watcher error (will re-attach in 15s):', err && err.message ? err.message : err);
      try { asarWatcher.close(); } catch (_) {}
      asarWatcher = null;
      if (!reattachTimer) {
        reattachTimer = setTimeout(() => {
          reattachTimer = null;
          startUpdateAutoHealWatcher();
          triggerAutoHeal('reattach');
        }, 15000);
      }
    });
    autoHealState.watcherActive = true;
    console.log(`[AutoHeal] Zero-CPU fs.watch active on ${AGY_RESOURCES_DIR} (host=${autoHealState.hostedBy})`);
  } catch (e) {
    autoHealState.watcherActive = false;
    console.error('[AutoHeal] Failed to initialize fs.watch:', e);
  }
}

// 启动监听
server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Antigravity WE Bridge] Server listening on http://127.0.0.1:${PORT}`);
  scanWallpapers();
  console.log(`[Antigravity WE Bridge] Initial scan completed. Found ${wallpaperInventory.length} wallpapers.`);
  startUpdateAutoHealWatcher();
  setTimeout(() => triggerAutoHeal('startup'), 3000);
  // 超轻量 NSIS 目录重建兜底：每 60s 仅做一次 statSync(size > 3MB)，0 读盘、解决 NSIS 删建 resources 致旧句柄失效
  setInterval(() => {
    try {
      if (!fs.existsSync(AGY_APP_ASAR)) return;
      const st = fs.statSync(AGY_APP_ASAR);
      if (st.size > 3000000 && st.size < 25000000) {
        startUpdateAutoHealWatcher();
        triggerAutoHeal('nsis-recreate-guard');
      }
    } catch (_) {}
  }, 60000).unref();
});

// 优雅退出处理
process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});
process.on('SIGTERM', () => {
  server.close();
  process.exit(0);
});
