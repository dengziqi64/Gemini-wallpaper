/**
 * Antigravity Wallpaper Engine - Client Live Render & Liquid Glass Controller (v3.0 Pixel-Perfect)
 * =================================================================================================
 * 1:1 对齐 elysia395/dsh-wallpaper-engine:
 * - 顶栏: 标签页 + Furina Mascot 头像徽章 + 窗口操作按钮
 * - 壁纸库: 4 列 16:10 卡片网格、[视频]/[场景] 角标、声音调节
 * - 外观: 玻璃 UI 与主题设置 (Image 5 & Image 4)
 * - 壁纸属性: 画面微调 9 维度滑块、场景实时渲染、等待时间、帧率 (Image 3)
 * - 播放: 失焦节能守卫、画面自适应、播放速度、轮播间隔
 */

(function() {
  if (typeof window === 'undefined') return;
  if (window.__AGY_WE_BOOTSTRAPPED__) return;
  window.__AGY_WE_BOOTSTRAPPED__ = true;

  const SERVER_URL = 'http://127.0.0.1:43196';

  const CONFIG_STORAGE_KEY = 'agy_we_config';
  const APPEARANCE_DEFAULTS = {
    glassColor: '#0b1220',
    glassOpacity: 65,
    glassBlur: 14,
    borderOpacity: 35,
    thoughtMode: 'off',
    leftBarGlass: true,
    titleBarGlass: true,
    sidebarRadius: '0px',
    autoDimBright: true,
    scrimOpacity: 0,
  };
  const PLAYBACK_DEFAULTS = {
    autoPauseOnBlur: true,
    autoRotate: false,
    autoRotateInterval: 15,
    playlistMode: 'all',
    fit: 'cover',
    playbackRate: 1.0,
    sceneFps: 30,
    viewMode: 'card',
    sortBy: 'default',
  };
  const PROPS_DEFAULTS = {
    blur: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    posX: 50,
    posY: 50,
    scale: 100,
    opacity: 0,
    darkness: 12,
  };

  function normalizeConfigObject(cfg) {
    if (!cfg || typeof cfg !== 'object') return {};
    const out = { ...cfg };
    if (out.saturate !== undefined && out.saturation === undefined) {
      out.saturation = out.saturate;
    }
    if (out.glassAlpha !== undefined && out.glassOpacity === undefined) {
      out.glassOpacity = out.glassAlpha;
    }
    if (out.updatedAt !== undefined) {
      out.updatedAt = Number(out.updatedAt) || 0;
    }
    if (out.scrimOpacity !== undefined) {
      const sNum = Number(out.scrimOpacity);
      out.scrimOpacity = Number.isFinite(sNum) ? Math.max(0, Math.min(75, sNum)) : APPEARANCE_DEFAULTS.scrimOpacity;
    }
    if (out.autoDimBright !== undefined) {
      out.autoDimBright = out.autoDimBright !== false;
    }
    return out;
  }

  function readLocalCachedConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? normalizeConfigObject(parsed) : null;
    } catch (_) {
      return null;
    }
  }

  const GLOBAL_STATE_KEY = '__AGY_WE_STATE__';
  let state = window[GLOBAL_STATE_KEY] || {
    connected: false,
    wallpapers: [],
    currentPlayingId: null,
    manualPaused: false,
    config: {
      activeId: '3030184582',
      volume: 0,
      muted: true,
      ...PROPS_DEFAULTS,
      ...PLAYBACK_DEFAULTS,
      ...APPEARANCE_DEFAULTS,
      updatedAt: 0,
    },
    currentTab: 'wallpapers',
    isPropsView: false,
    activeSlot: 'a',
    modalOpen: false,
    filterType: 'all',
    searchKeyword: '',
    measuredLuminance: null,
    lightBoost: 0,
  };
  const initialLocalCfg = readLocalCachedConfig();
  if (initialLocalCfg) {
    Object.assign(state.config, initialLocalCfg);
  }
  window[GLOBAL_STATE_KEY] = state;

  // 1. 注入样式
  const GW_BUILD_ID = 'v10-v243-perf';
  function injectStyles(force = false) {
    let style = document.getElementById('agy-we-style');
    if (!force && style && style.getAttribute('data-gw-build') === GW_BUILD_ID && style.textContent) {
      return false;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'agy-we-style';
      document.head.appendChild(style);
    }
    style.setAttribute('data-gw-build', GW_BUILD_ID);

    style.textContent = `

      /* === 1. Antigravity 极致通透全局骨架 (仅作用于底层舞台与画布) === */
      html, body, #root, #app,
      [class*="agy-inset-shell"],
      [class*="shell-canvas"],
      [class*="bg-canvas"],
      main[class*="main-content"],
      [class*="chat-container"],
      [role="main"] {
        background: transparent !important;
        background-color: transparent !important;
      }
      :root {
        --background: transparent !important;
        --shell: transparent !important;
        --shell-canvas: transparent !important;
        --sidebar: var(--we-sidebar-bg, rgba(11, 18, 32, 0.68)) !important;
        --sidebar-muted: rgba(255, 255, 255, 0.08) !important;
        --sidebar-secondary: rgba(255, 255, 255, 0.14) !important;
        --we-topbar-bg: transparent;
        --we-topbar-row1-bg: linear-gradient(to bottom, rgba(8, 14, 26, 0.34) 0%, rgba(8, 14, 26, 0.08) 100%);
        --we-topbar-row2-bg: transparent;
        --we-topbar-filter: none;
        --we-topbar-border: transparent;
        --we-sidebar-top-bg: rgba(11, 18, 32, 0.14);
        --we-sidebar-top-end: rgba(11, 18, 32, 0.68);
        --we-sidebar-bg: rgba(11, 18, 32, 0.68);
        --we-glass-bg: rgba(11, 18, 32, 0.68);
        --we-sidebar-filter: blur(14px) saturate(130%);
        --we-sidebar-border: rgba(103, 220, 231, 0.14);
        --we-sidebar-radius: 0px;
        --we-sidebar-muted: rgba(186, 200, 218, 0.80);
        --we-sidebar-text-shadow: none;
        --we-scrim-top: 0.62;
        --we-scrim-mid: 0.14;
        --we-scrim-bot: 0.42;
        --we-ai-bg: rgba(10, 16, 28, 0.62);
        --we-ai-filter: none;
        --we-ai-border: rgba(103, 220, 231, 0.16);
        --we-ai-muted: rgba(203, 213, 225, 0.84);
        --we-composer-bg: rgba(10, 18, 32, 0.64);
        --we-composer-filter: blur(6px);
        --we-composer-border: rgba(103, 220, 231, 0.24);
        --we-composer-sheen: rgba(255, 255, 255, 0.10);
        --we-user-bubble-bg: rgba(14, 28, 46, 0.74);
        --we-user-bubble-border: rgba(103, 220, 231, 0.28);
        --we-pill-bg: rgba(10, 18, 32, 0.52);
        --we-capsule-bg: rgba(10, 18, 32, 0.52);
        --we-capsule-filter: none;
        --we-pill-border: rgba(103, 220, 231, 0.22);
        --we-code-border: rgba(103, 220, 231, 0.24);
        --we-settings-bg: rgba(9, 14, 26, 0.94);
        --we-settings-sidebar-bg: rgba(7, 11, 21, 0.92);
        --we-settings-card-bg: rgba(13, 21, 36, 0.52);
        --we-settings-border: var(--we-sidebar-border, rgba(103, 220, 231, 0.22));
        --we-settings-filter: blur(16px) saturate(130%);
        --we-cyan: #22d3ee;
        --we-cyan-sub: #38bdf8;
        --we-cyan-glow: rgba(34, 211, 238, 0.45);
        --we-bg: rgba(22, 28, 44, 0.92);
        --we-border: rgba(255, 255, 255, 0.12);
        --we-text: #f8fafc;
        --we-text-dim: #94a3b8;
      }

      /* === 2. 左侧栏单层深海藏青液态毛玻璃 (顶部平顺渐入，消除 T 型色差断层与硬分割线) === */
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar),
      aside:not([data-testid="feed-details"]) {
        --muted-foreground: var(--we-sidebar-muted, rgba(186, 200, 218, 0.80));
        --secondary-foreground: #f8fafc;
        --sidebar-accent: rgba(103, 220, 231, 0.16);
        --sidebar-accent-foreground: #f8fafc;
        --accent: rgba(103, 220, 231, 0.14);
        --accent-foreground: #f8fafc;
        --secondary: rgba(103, 220, 231, 0.14);
        --muted: rgba(255, 255, 255, 0.06);
        --sidebar-primary: rgba(103, 220, 231, 0.20);
        --sidebar-primary-foreground: #f8fafc;
        background-color: transparent !important;
        background-image:
          linear-gradient(
            to bottom,
            transparent 0,
            transparent 40px,
            var(--we-sidebar-border, rgba(255, 255, 255, 0.05)) 64px,
            var(--we-sidebar-border, rgba(255, 255, 255, 0.05)) 100%
          ),
          linear-gradient(
            to bottom,
            var(--we-sidebar-top-bg, rgba(11, 18, 32, 0.14)) 0,
            var(--we-sidebar-bg, rgba(11, 18, 32, 0.68)) 48px,
            var(--we-sidebar-bg, rgba(11, 18, 32, 0.68)) 100%
          ) !important;
        background-position: right top, left top !important;
        background-size: 1px 100%, 100% 100% !important;
        background-repeat: no-repeat, no-repeat !important;
        backdrop-filter: var(--we-sidebar-filter, blur(14px) saturate(130%)) !important;
        -webkit-backdrop-filter: var(--we-sidebar-filter, blur(14px) saturate(130%)) !important;
        border-right: none !important;
        border-top: none !important;
        border-radius: var(--we-sidebar-radius, 0px) !important;
        overflow: hidden !important;
      }
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) > div:first-child,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) nav,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [class*="bg-sidebar"]:not([data-selected="true"]),
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [class*="sidebar"]:not([data-selected="true"]):not(.agy-sidebar-raised):not([data-testid="new-conversation-button"]),
      aside:not([data-testid="feed-details"]) > div:first-child,
      aside:not([data-testid="feed-details"]) nav,
      aside:not([data-testid="feed-details"]) [class*="bg-sidebar"]:not([data-selected="true"]),
      aside:not([data-testid="feed-details"]) [class*="sidebar"]:not([data-selected="true"]):not(.agy-sidebar-raised):not([data-testid="new-conversation-button"]),
      [data-peek-surface] {
        background: transparent !important;
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-right: none !important;
        border-bottom: none !important;
        box-shadow: none !important;
      }
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) div[class*="overflow-y-auto"],
      aside:not([data-testid="feed-details"]) div[class*="overflow-y-auto"] {
        padding-bottom: 24px !important;
      }
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) .text-muted-foreground,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [class*="text-muted"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) time,
      aside:not([data-testid="feed-details"]) .text-muted-foreground,
      aside:not([data-testid="feed-details"]) [class*="text-muted"],
      aside:not([data-testid="feed-details"]) time {
        color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.80)) !important;
        text-shadow: var(--we-sidebar-text-shadow, none) !important;
      }
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) a,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) button,
      aside:not([data-testid="feed-details"]) a,
      aside:not([data-testid="feed-details"]) button {
        text-shadow: var(--we-sidebar-text-shadow, none);
      }

      /* 左侧栏「+ 新建会话」(.agy-sidebar-raised) / 悬停项轻量玻璃，告别生硬纯黑方块 */
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) a:not([aria-current]):not([aria-selected="true"]):not([data-active="true"]):not([data-selected="true"]):not([data-state="active"]):not(.agy-sidebar-raised):hover,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) button:not([aria-current]):not([aria-selected="true"]):not([data-active="true"]):not([data-selected="true"]):not([data-state="active"]):not(.agy-sidebar-raised):hover,
      aside:not([data-testid="feed-details"]) a:not([aria-current]):not([aria-selected="true"]):not([data-active="true"]):not([data-selected="true"]):not([data-state="active"]):not(.agy-sidebar-raised):hover,
      aside:not([data-testid="feed-details"]) button:not([aria-current]):not([aria-selected="true"]):not([data-active="true"]):not([data-selected="true"]):not([data-state="active"]):not(.agy-sidebar-raised):hover {
        background: rgba(103, 220, 231, 0.11) !important;
        background-color: transparent !important;
      }
      body[data-agy-theme].dark .agy-sidebar-raised,
      body[data-agy-theme] .agy-sidebar-raised,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-testid="new-conversation-button"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) > div button[class^="bg-"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) > div button[class*=" bg-"],
      aside:not([data-testid="feed-details"]) > div button[class^="bg-"],
      aside:not([data-testid="feed-details"]) > div button[class*=" bg-"] {
        background: rgba(103, 220, 231, 0.12) !important;
        background-color: transparent !important;
        border: 1px solid rgba(103, 220, 231, 0.24) !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-inset-ring-shadow: 0 0 #0000 !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 2px 8px rgba(0, 0, 0, 0.16) !important;
        color: #f8fafc !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5) !important;
      }
      body[data-agy-theme].dark .agy-sidebar-raised:hover,
      body[data-agy-theme] .agy-sidebar-raised:hover,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-testid="new-conversation-button"]:hover {
        background: rgba(103, 220, 231, 0.18) !important;
        background-color: transparent !important;
        border-color: rgba(103, 220, 231, 0.42) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 12px rgba(0, 0, 0, 0.20) !important;
      }

      /* 左侧栏「会话」与「固定会话」当前激活项（高优先级覆盖 body[data-agy-theme].dark .agy-sidebar-row[data-selected="true"]） */
      body[data-agy-theme].dark :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) .agy-sidebar-row[data-selected="true"],
      body[data-agy-theme] :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) .agy-sidebar-row[data-selected="true"],
      body[data-agy-theme].dark .agy-sidebar-row[data-selected="true"],
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"],
      body[data-agy-theme].dark [data-testid="conversation-row-sidebar"][data-selected="true"],
      body[data-agy-theme] [data-testid="conversation-row-sidebar"][data-selected="true"],
      body[data-agy-theme].dark [data-testid^="sidebar-agent-row-"][data-selected="true"],
      body[data-agy-theme] [data-testid^="sidebar-agent-row-"][data-selected="true"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [aria-current="page"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [aria-current="true"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [aria-selected="true"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-active="true"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-selected="true"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-state="active"],
      aside:not([data-testid="feed-details"]) [aria-current="page"],
      aside:not([data-testid="feed-details"]) [aria-current="true"],
      aside:not([data-testid="feed-details"]) [aria-selected="true"],
      aside:not([data-testid="feed-details"]) [data-active="true"],
      aside:not([data-testid="feed-details"]) [data-selected="true"],
      aside:not([data-testid="feed-details"]) [data-state="active"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) div[class*="overflow-y-auto"] [class*=" bg-sidebar-accent"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) div[class*="overflow-y-auto"] [class*=" bg-sidebar-secondary"],
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) div[class*="overflow-y-auto"] [class*=" bg-secondary"],
      aside:not([data-testid="feed-details"]) div[class*="overflow-y-auto"] [class*=" bg-sidebar-accent"],
      aside:not([data-testid="feed-details"]) div[class*="overflow-y-auto"] [class*=" bg-sidebar-secondary"],
      aside:not([data-testid="feed-details"]) div[class*="overflow-y-auto"] [class*=" bg-secondary"] {
        background: linear-gradient(90deg, rgba(103, 220, 231, 0.22) 0%, rgba(16, 28, 44, 0.42) 100%) !important;
        background-color: transparent !important;
        border: 1px solid rgba(103, 220, 231, 0.36) !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-inset-ring-shadow: 0 0 #0000 !important;
        --row-bg: transparent !important;
        box-shadow: inset 2px 0 0 rgba(103, 220, 231, 0.85), 0 4px 12px rgba(0, 0, 0, 0.14) !important;
        border-radius: 10px !important;
        color: #f8fafc !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55) !important;
      }
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"] .agy-row-actions,
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"] .agy-row-actions::before,
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"] .agy-row-shortcut-badge::before,
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"] .agy-status-overflow,
      body[data-agy-theme] .agy-sidebar-row .agy-row-actions::before,
      body[data-agy-theme] .agy-sidebar-row .agy-row-shortcut-badge::before {
        background: transparent !important;
        background-image: none !important;
        box-shadow: none !important;
      }
      body[data-agy-theme] .agy-sidebar-row[data-selected="true"] *:not([data-testid="automations-status-dot"]),
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-selected="true"] *:not([data-testid="automations-status-dot"]),
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [aria-current="page"] *:not([data-testid="automations-status-dot"]),
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [aria-selected="true"] *:not([data-testid="automations-status-dot"]),
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) [data-active="true"] *:not([data-testid="automations-status-dot"]),
      aside:not([data-testid="feed-details"]) [data-selected="true"] *:not([data-testid="automations-status-dot"]),
      aside:not([data-testid="feed-details"]) [aria-current="page"] *:not([data-testid="automations-status-dot"]),
      aside:not([data-testid="feed-details"]) [aria-selected="true"] *:not([data-testid="automations-status-dot"]),
      aside:not([data-testid="feed-details"]) [data-active="true"] *:not([data-testid="automations-status-dot"]) {
        color: #f8fafc !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55) !important;
        background: transparent !important;
        background-color: transparent !important;
      }

      /* === 3. 壁纸舞台背景容器与“上深下透”定向控光遮罩（默认零 filter / 零多余合成层，直通硬件 Video Overlay） === */
      #agy-we-bg-container {
        position: fixed !important;
        inset: 0 !important;
        z-index: 0 !important;
        pointer-events: none !important;
        overflow: hidden !important;
        background-color: #060913;
        contain: strict;
        isolation: isolate;
      }

      .agy-we-layer {
        position: absolute !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        object-fit: cover !important;
        opacity: 0;
        transition: opacity 0.22s cubic-bezier(0.2, 0, 0, 1);
        pointer-events: none !important;
        z-index: 1 !important;
        border: none !important;
        /* Zero filter default for 0ms hardware overlay compositing */
      }

      .agy-we-layer.fading {
        will-change: opacity;
      }

      .agy-we-layer.active {
        opacity: 1 !important;
        z-index: 2 !important;
      }

      /* 定向控光遮罩：上深压暗保字对比度，中段通透留白，下端适度沉底（移除过渡避免 4K 全屏重绘） */
      #agy-we-scrim {
        position: absolute !important;
        inset: 0 !important;
        z-index: 3 !important;
        pointer-events: none !important;
        contain: strict;
        isolation: isolate;
        background: linear-gradient(
          to bottom,
          rgba(6, 12, 22, var(--we-scrim-top, 0.62)) 0%,
          rgba(6, 12, 22, var(--we-scrim-mid, 0.14)) 38%,
          rgba(6, 12, 22, var(--we-scrim-bot, 0.42)) 100%
        ) !important;
      }

      #root, .agy-shell {
        position: relative !important;
        z-index: 1 !important;
      }

      /* === 4. 轻透深海液态毛玻璃底部输入框 (高优先级覆盖 body[data-agy-theme].dark onyx 实黑外框与卡片) === */
      body[data-agy-theme].dark .surface-composer,
      body[data-agy-theme] .surface-composer,
      body[data-agy-theme].dark .agy-floating-composer-pill.surface-composer,
      body[data-agy-theme].dark .agy-floating-composer-expanded .surface-composer,
      body[data-agy-theme] .agy-floating-composer-pill.surface-composer,
      body[data-agy-theme] .agy-floating-composer-expanded .surface-composer,
      .surface-composer {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }
      body[data-agy-theme].dark .surface-composer > .surface-composer-card,
      body[data-agy-theme] .surface-composer > .surface-composer-card,
      body[data-agy-theme] .surface-composer-card,
      .surface-composer-card {
        background: var(--we-composer-bg, rgba(10, 18, 32, 0.64)) !important;
        background-color: var(--we-composer-bg, rgba(10, 18, 32, 0.64)) !important;
        backdrop-filter: var(--we-composer-filter, blur(6px)) !important;
        -webkit-backdrop-filter: var(--we-composer-filter, blur(6px)) !important;
        border: 1px solid var(--we-composer-border, rgba(103, 220, 231, 0.24)) !important;
        border-radius: 18px !important;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.30), inset 0 1px 0 var(--we-composer-sheen, rgba(255, 255, 255, 0.10)) !important;
        transition: background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease !important;
      }
      body[data-agy-theme].dark .surface-composer:focus-within > .surface-composer-card,
      body[data-agy-theme] .surface-composer:focus-within > .surface-composer-card,
      body[data-agy-theme] .surface-composer-card:focus-within,
      .surface-composer-card:focus-within {
        border-color: rgba(103, 220, 231, 0.52) !important;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36), 0 0 18px rgba(103, 220, 231, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;
      }
      body[data-agy-theme] .surface-composer-card > div:not(.bg-error\/10),
      body[data-agy-theme] .surface-composer-card [data-testid="input-box-bottom-toolbar"],
      body[data-agy-theme] .surface-composer-card .agy-composer-footer,
      body[data-agy-theme] .surface-composer-card .bg-card,
      body[data-agy-theme] .surface-composer-card .bg-background,
      body[data-agy-theme] .surface-composer-card .bg-muted {
        background: transparent !important;
        background-color: transparent !important;
        box-shadow: none !important;
      }
      .surface-composer-card textarea, .surface-composer-card [contenteditable="true"] {
        color: #ffffff !important;
      }
      .surface-composer-card textarea::placeholder, .surface-composer-card [data-placeholder]::before {
        color: rgba(226, 232, 240, 0.65) !important;
      }
      body[data-agy-theme] .surface-composer-card button,
      body[data-agy-theme] .agy-composer-footer button,
      body[data-agy-theme] [data-testid="input-box-bottom-toolbar"] button,
      .agy-composer-footer button,
      .surface-composer-card button {
        background: rgba(15, 23, 42, 0.76) !important;
        background-color: rgba(15, 23, 42, 0.76) !important;
        border: 1px solid rgba(148, 163, 184, 0.22) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-radius: 9999px !important;
        color: #e2e8f0 !important;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18) !important;
        transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease !important;
      }
      body[data-agy-theme] .surface-composer-card button:hover:not(:disabled),
      body[data-agy-theme] .agy-composer-footer button:hover:not(:disabled),
      body[data-agy-theme] [data-testid="input-box-bottom-toolbar"] button:hover:not(:disabled),
      .agy-composer-footer button:hover:not(:disabled),
      .surface-composer-card button:hover:not(:disabled) {
        background: rgba(20, 34, 58, 0.88) !important;
        background-color: rgba(20, 34, 58, 0.88) !important;
        border-color: rgba(103, 220, 231, 0.60) !important;
        color: #ffffff !important;
        box-shadow: 0 0 12px rgba(103, 220, 231, 0.22) !important;
      }
      body[data-agy-theme] .surface-composer-card button:disabled,
      .surface-composer-card button:disabled {
        opacity: 0.56 !important;
      }

      /* === 5. 顶栏轻透顶部微渐变 (兼容 v2.43.0 无菜单栏布局与旧版 title-menu-bar，消除高开销 :has() 空耗) === */
      /* v2.43.0 顶栏主条带与副栏标签条：自然淡出无硬底线；browser-hole 态保留原生 box-shadow 遮罩 */
      [data-main-content-header],
      [data-headerless="true"] > .agy-titlebar {
        background: var(--we-topbar-row1-bg, linear-gradient(to bottom, rgba(8, 14, 26, 0.34) 0%, rgba(8, 14, 26, 0.08) 72%, transparent 100%)) !important;
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-top: none !important;
        border-bottom: none !important;
        border-left: none !important;
        box-shadow: none !important;
      }
      body:not([data-has-browser-hole="true"]) [data-side-panel-strip] {
        background: var(--we-topbar-row1-bg, linear-gradient(to bottom, rgba(8, 14, 26, 0.34) 0%, rgba(8, 14, 26, 0.08) 72%, transparent 100%)) !important;
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-bottom-color: transparent !important;
        box-shadow: none !important;
      }

      /* 清除顶栏内部嵌套容器、自定义窗口按钮容器与左右浮动聚类重复背景（严禁误伤下拉菜单与浮层） */
      div[data-testid="title-menu-bar"],
      [data-testid="legacy-window-controls-reserve"],
      [data-main-content-header] > div,
      [data-main-content-header] .agy-titlebar,
      [data-main-content-header] [class*="titlebar"],
      [data-main-content-header] [class*="bg-"]:not(#ag-usage-monitor-capsule):not([data-testid="breadcrumb-segment"]):not(button):not([role="menu"]):not([role="menu"] *):not([role="listbox"]):not([role="listbox"] *):not(.surface-opaque):not(.surface-opaque *):not([class*="popover"]):not([class*="popover"] *):not([class*="dropdown"]):not([class*="dropdown"] *),
      [data-main-content-header] [data-testid="plugin-view-title-bar"],
      [data-main-content-header] [data-testid="pane-titlebar-toolbar"],
      [data-main-content-header] header,
      [data-testid="pane-titlebar-toolbar"],
      [data-testid="custom-window-controls"],
      .agy-inset-shell > div.absolute.left-0.top-0,
      .agy-inset-shell > div.absolute.left-0.top-0 > div,
      .agy-inset-shell > div.absolute.right-0.z-50,
      .agy-inset-shell > div.absolute.right-0.z-50 > div,
      [data-testid="window-controls-reserve"],
      [data-testid="right-cluster-fade"] {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        box-shadow: none !important;
      }

      /* 旧版顶部菜单栏轻量兼容（不使用 :has()） */
      div[data-testid="title-menu-bar"] {
        display: flex !important;
        visibility: visible !important;
        opacity: 1 !important;
        height: 100% !important;
        position: relative !important;
        pointer-events: auto !important;
      }
      button[data-testid="title-menu-bar-item"],
      [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
        border-radius: 6px !important;
        color: rgba(248, 250, 252, 0.96) !important;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7) !important;
        transition: background-color 0.18s ease, color 0.18s ease !important;
        -webkit-app-region: no-drag !important;
      }
      button[data-testid="title-menu-bar-item"] svg {
        filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.7)) !important;
      }
      button[data-testid="title-menu-bar-item"]:hover,
      button[data-testid="title-menu-bar-item"][aria-expanded="true"] {
        background-color: rgba(103, 220, 231, 0.14) !important;
        color: #ffffff !important;
      }

      /* v2.43.0 自定义窗口控制按钮 (保留关闭按钮原生红色 group-hover:bg-window-close 反馈) */
      [data-testid="custom-window-controls"] button {
        background: transparent !important;
        background-color: transparent !important;
        color: rgba(248, 250, 252, 0.94) !important;
      }
      [data-testid="custom-window-controls"] button svg {
        filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.72)) !important;
      }
      [data-testid="custom-window-controls"] [data-testid="window-control-minimize"]:hover,
      [data-testid="custom-window-controls"] [data-testid="window-control-maximize"]:hover {
        background-color: rgba(103, 220, 231, 0.16) !important;
        color: #ffffff !important;
      }

      /* 左上角 Logo 菜单 / 操作图标 (A / 侧栏 / 前进后退 / 搜索) 与右上角工具栏图标：轻暗色投影确保通透锐利 */
      [data-testid="app-logo-menu-trigger"],
      [data-testid="pane-titlebar-toolbar"] button:not([data-testid="breadcrumb-segment"]),
      [data-main-content-header] button:not([data-testid="breadcrumb-segment"]),
      .agy-inset-shell > div.absolute.left-0.top-0 button,
      .agy-inset-shell > div.absolute.right-0.z-50 button,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) > div:first-child button,
      aside:not([data-testid="feed-details"]) > div:first-child button {
        border-radius: 8px !important;
        color: rgba(248, 250, 252, 0.95) !important;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7) !important;
        transition: background-color 0.18s ease, color 0.18s ease !important;
      }
      [data-testid="app-logo-menu-trigger"] svg,
      [data-testid="pane-titlebar-toolbar"] button:not([data-testid="breadcrumb-segment"]) svg,
      [data-main-content-header] button:not([data-testid="breadcrumb-segment"]) svg,
      .agy-inset-shell > div.absolute.left-0.top-0 button svg,
      .agy-inset-shell > div.absolute.right-0.z-50 button svg,
      :is([role="navigation"][aria-label="Sidebar"], [role="navigation"][aria-label="侧边栏"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar) > div:first-child button svg,
      aside:not([data-testid="feed-details"]) > div:first-child button svg {
        filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.72)) !important;
      }
      [data-testid="app-logo-menu-trigger"]:hover,
      [data-testid="pane-titlebar-toolbar"] button:not([data-testid="breadcrumb-segment"]):hover,
      [data-main-content-header] button:not([data-testid="breadcrumb-segment"]):hover,
      .agy-inset-shell > div.absolute.left-0.top-0 button:hover,
      .agy-inset-shell > div.absolute.right-0.z-50 button:hover {
        background-color: rgba(103, 220, 231, 0.14) !important;
        color: #ffffff !important;
      }

      /* === 5.1 v2.43.0 --onyx-* 通透玻璃令牌、副栏 / 概览面板 / 变更文件卡 / 引用条 & 浏览器洞严格保护 === */
      body[data-agy-theme].dark:not([data-has-browser-hole="true"]) {
        --onyx-frame: rgba(10, 16, 28, 0.58);
        --onyx-well: rgba(8, 14, 26, 0.56);
        --onyx-raised: rgba(14, 24, 40, 0.68);
        --card: rgba(12, 20, 34, 0.64);
        --glass: rgba(11, 18, 32, 0.72);
      }
      /* 浏览器洞活跃时恢复实色遮罩令牌，严禁误透穿导致黑块/花屏 */
      body[data-has-browser-hole="true"] {
        --background: #0d111a;
        --shell: #0b0f18;
        --shell-canvas: #0b0f18;
        --onyx-frame: #0D0D11;
        --onyx-well: #111115;
        --onyx-raised: #15151A;
        --card: #17171C;
        --glass: #16161A;
      }
      [data-testid="builtin-browser-webview-pool"],
      body[data-has-browser-hole="true"] [data-has-browser-hole="true"],
      body[data-has-browser-hole="true"] .browser-hole-opaque:not([data-has-browser-hole="true"]) {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      /* 保护 Monaco 编辑器与代码块底板清晰可读 */
      body.dark .monaco-editor,
      body.dark .monaco-editor .margin,
      body.dark .monaco-editor-background {
        background-color: rgba(10, 15, 26, 0.92) !important;
      }
      [data-markdown-root] pre,
      [data-testid="agent-response"] pre {
        background-color: rgba(9, 14, 24, 0.88) !important;
        border: 1px solid var(--we-code-border, rgba(103, 220, 231, 0.22)) !important;
      }

      /* 副栏主体 (非浏览器洞状态)：轻量通透底板，保留原生 ::before/::after 分割线轨迹 */
      body:not([data-has-browser-hole="true"]) .agy-inset-shell [data-side-panel-body]:not([data-has-browser-hole="true"]) {
        background-color: var(--we-ai-bg, rgba(10, 16, 28, 0.62)) !important;
        backdrop-filter: var(--we-ai-filter, none) !important;
        -webkit-backdrop-filter: var(--we-ai-filter, none) !important;
        border-left: 1px solid var(--we-sidebar-border, rgba(103, 220, 231, 0.14)) !important;
        --muted-foreground: rgba(203, 213, 225, 0.82);
        --secondary-foreground: rgba(226, 232, 240, 0.92);
      }

      /* 概览浮层面板 (保留原生 opacity/transform 进出场动画) */
      [data-testid="overview-panel-host"] .animate-overview-panel {
        background-color: var(--we-settings-bg, rgba(9, 14, 26, 0.88)) !important;
        backdrop-filter: blur(8px) !important;
        -webkit-backdrop-filter: blur(8px) !important;
        border: 1px solid var(--we-pill-border, rgba(103, 220, 231, 0.22)) !important;
        border-radius: 14px !important;
        box-shadow: 0 18px 46px rgba(0, 0, 0, 0.56), 0 0 20px rgba(103, 220, 231, 0.10) !important;
        --foreground: #f8fafc;
        --muted-foreground: rgba(203, 213, 225, 0.82);
      }

      /* 变更文件卡片 */
      [data-testid="changed-files-card"] [data-testid="changed-files-card-header"],
      [data-testid="changed-files-card"] .files-changed-header {
        background-color: rgba(12, 22, 38, 0.62) !important;
        border-color: var(--we-ai-border, rgba(103, 220, 231, 0.20)) !important;
        color: #f1f5f9 !important;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22) !important;
      }
      [data-testid="changed-files-card"] [data-testid="changed-files-card-header"]:hover,
      [data-testid="changed-files-card"] .files-changed-header:hover {
        background-color: rgba(18, 32, 54, 0.78) !important;
        border-color: rgba(103, 220, 231, 0.38) !important;
      }
      [data-testid="changed-files-card"] .text-green-500,
      [data-testid="changed-files-card"] .text-emerald-500 {
        color: #4ade80 !important;
      }
      [data-testid="changed-files-card"] .text-red-500,
      [data-testid="changed-files-card"] .text-rose-500 {
        color: #f87171 !important;
      }

      /* 输入框引用条 */
      body[data-agy-theme] .surface-composer > .agy-composer-quote-bar:not(:empty),
      .agy-composer-quote-bar:not(:empty) {
        background-color: rgba(10, 18, 32, 0.60) !important;
        border: 1px solid var(--we-composer-border, rgba(103, 220, 231, 0.22)) !important;
        border-radius: 12px !important;
        margin-bottom: 6px !important;
        padding: 6px 10px !important;
        color: #e2e8f0 !important;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22) !important;
      }

      /* 抹除顶栏内所有导航与面包屑容器背景，消除黑块 */
      header nav,
      [data-main-content-header] nav,
      [class*="titlebar"] nav,
      .agy-layout-vars nav,
      nav[aria-label*="面包屑"],
      nav[aria-label*="breadcrumb"],
      nav ol,
      nav li {
        background: transparent !important;
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        box-shadow: none !important;
      }

      /* 左侧标题胶囊：深透冰青玻璃 (26px 高，与右侧状态栏形成对称呼应) */
      span[data-testid="breadcrumb-segment"],
      a[data-testid="breadcrumb-segment"],
      .agy-layout-vars nav span[role="button"],
      [data-main-content-header] nav span[role="button"] {
        background: var(--we-pill-bg, rgba(10, 18, 32, 0.52)) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1px solid var(--we-pill-border, rgba(103, 220, 231, 0.22)) !important;
        border-radius: 9999px !important;
        padding: 0 12px !important;
        height: 26px !important;
        min-height: 26px !important;
        box-sizing: border-box !important;
        display: inline-flex !important;
        align-items: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25) !important;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease !important;
      }

      span[data-testid="breadcrumb-segment"]:hover,
      a[data-testid="breadcrumb-segment"]:hover,
      .agy-layout-vars nav span[role="button"]:hover,
      [data-main-content-header] nav span[role="button"]:hover {
        background: rgba(16, 32, 54, 0.72) !important;
        border-color: rgba(103, 220, 231, 0.45) !important;
        box-shadow: 0 4px 14px rgba(34, 211, 238, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
      }

      /* 标题文字：晶莹纯白、立体微光阴影 */
      span[data-testid="breadcrumb-segment"] span.truncate,
      a[data-testid="breadcrumb-segment"] span.truncate,
      .agy-layout-vars nav span.truncate,
      [data-main-content-header] nav span.truncate {
        color: #ffffff !important;
        font-size: 13px !important;
        font-weight: 500 !important;
        line-height: 18px !important;
        letter-spacing: 0.4px !important;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65) !important;
      }

      /* 右侧状态信息区 (#ag-usage-monitor-capsule)：同款深透冰青圆角胶囊 */
      [data-main-content-header] #ag-usage-monitor-capsule,
      #ag-usage-monitor-capsule[data-dock="flow"],
      #ag-usage-monitor-capsule[data-dock="fixed"],
      #ag-usage-monitor-capsule[data-dock="ide-titlebar"] {
        background: var(--we-capsule-bg, var(--we-pill-bg, rgba(10, 18, 32, 0.52))) !important;
        backdrop-filter: var(--we-capsule-filter, none) !important;
        -webkit-backdrop-filter: var(--we-capsule-filter, none) !important;
        border: 1px solid var(--we-pill-border, rgba(103, 220, 231, 0.22)) !important;
        border-radius: 9999px !important;
        padding: 2px 10px !important;
        height: 26px !important;
        min-height: 26px !important;
        box-sizing: border-box !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px !important;
        overflow: visible !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25) !important;
        --text-primary: rgba(248, 250, 252, 0.96);
        --text-secondary: rgba(203, 213, 225, 0.88);
        --metric-danger: #f87171;
        --metric-warn: #fbbf24;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease !important;
      }
      [data-main-content-header] #ag-usage-monitor-capsule:hover,
      #ag-usage-monitor-capsule[data-dock="flow"]:hover,
      #ag-usage-monitor-capsule[data-dock="fixed"]:hover,
      #ag-usage-monitor-capsule[data-dock="ide-titlebar"]:hover {
        background: rgba(16, 32, 54, 0.72) !important;
        border-color: rgba(103, 220, 231, 0.45) !important;
        box-shadow: 0 4px 14px rgba(34, 211, 238, 0.22) !important;
      }

      /* 顶栏独立 Mascot 徽章 (动态读取顶栏高度与安全水平空隙，绝不与标题/胶囊/窗口按钮重叠) */
      #agy-mascot-avatar {
        position: fixed !important;
        top: var(--we-mascot-top, 11px) !important;
        left: var(--we-mascot-left, 50%) !important;
        transform: translateX(-50%) !important;
        z-index: 999999 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 24px !important;
        height: 24px !important;
        border-radius: 50% !important;
        cursor: pointer !important;
        user-select: none;
        -webkit-app-region: no-drag;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.55) !important;
        transition: left 0.24s cubic-bezier(0.22, 1, 0.36, 1), top 0.18s ease, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease !important;
      }
      body.agy-we-sidebar-resizing #agy-mascot-avatar {
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease !important;
      }
      #agy-mascot-avatar svg {
        width: 24px !important;
        height: 24px !important;
        display: block !important;
      }
      #agy-mascot-avatar:hover {
        transform: translateX(-50%) scale(1.16) !important;
        box-shadow: 0 0 16px rgba(56, 189, 248, 0.85), 0 0 26px rgba(129, 140, 248, 0.45) !important;
      }
      #agy-mascot-avatar .agy-kbd-tooltip {
        top: calc(100% + 10px);
        left: 50%;
        right: auto;
        transform: translateX(-50%) translateY(-3px);
      }
      #agy-mascot-avatar:hover .agy-kbd-tooltip {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      /* 隐藏左下角粗笨胶囊，由顶栏 Mascot 头像优雅接管 */
      #agy-we-pill {
        display: none !important;
      }

      /* === 6. 会话气泡层次、AI 回复轻量高可读底板、双向滚动羽化与回到底部按钮 === */
      [data-testid="user-message"],
      .agy-user-bubble-frame {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }
      .agy-user-bubble-frame {
        padding: 0 !important;
      }

      /* 右侧用户提问气泡：略偏冷青的深海底色 + 右侧细微冰青内边线，与 AI 回复区拉开层次 */
      body[data-agy-theme] [data-testid="user-message-bubble"],
      body[data-agy-theme] .agy-user-bubble,
      [data-testid="user-message-bubble"],
      .agy-user-bubble {
        background: var(--we-user-bubble-bg, rgba(14, 28, 46, 0.74)) !important;
        background-color: var(--we-user-bubble-bg, rgba(14, 28, 46, 0.74)) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1px solid var(--we-user-bubble-border, rgba(103, 220, 231, 0.28)) !important;
        border-radius: 14px !important;
        padding: 9px 11px 11px 13px !important;
        box-shadow: inset -2px 0 0 rgba(103, 220, 231, 0.56), 0 4px 14px rgba(0, 0, 0, 0.26) !important;
      }

      /* 长提问气泡内部滚动容器：预留右侧/底部呼吸边距防遮字与贴边，并定制 4px 细滚动条 */
      [data-testid="user-message-bubble"] [data-testid="user-message-content"],
      .agy-user-bubble [data-testid="user-message-content"],
      [data-testid="user-message-bubble"] > div[class*="overflow-y-auto"] {
        padding-right: 6px !important;
        padding-bottom: 6px !important;
      }
      [data-testid="user-message-bubble"] [data-testid="user-message-content"]::-webkit-scrollbar,
      .agy-user-bubble [data-testid="user-message-content"]::-webkit-scrollbar,
      [data-testid="user-message-bubble"] ::-webkit-scrollbar {
        width: 4px !important;
        height: 4px !important;
      }
      [data-testid="user-message-bubble"] [data-testid="user-message-content"]::-webkit-scrollbar-track,
      .agy-user-bubble [data-testid="user-message-content"]::-webkit-scrollbar-track,
      [data-testid="user-message-bubble"] ::-webkit-scrollbar-track {
        background: transparent !important;
      }
      [data-testid="user-message-bubble"] [data-testid="user-message-content"]::-webkit-scrollbar-thumb,
      .agy-user-bubble [data-testid="user-message-content"]::-webkit-scrollbar-thumb,
      [data-testid="user-message-bubble"] ::-webkit-scrollbar-thumb {
        background: rgba(103, 220, 231, 0.28) !important;
        border-radius: 9999px !important;
      }
      [data-testid="user-message-bubble"] [data-testid="user-message-content"]::-webkit-scrollbar-thumb:hover,
      .agy-user-bubble [data-testid="user-message-content"]::-webkit-scrollbar-thumb:hover,
      [data-testid="user-message-bubble"] ::-webkit-scrollbar-thumb:hover {
        background: rgba(103, 220, 231, 0.55) !important;
      }

      /* 文件变更统计栏与变更胶囊内的 +N / -N 行数提亮（柔和亮绿 #4ade80 / 珊瑚红 #f87171） */
      [role="img"][aria-label*="lines added"] .text-green-500,
      [role="img"][aria-label*="lines added"] .text-emerald-500,
      [data-testid*="diff-stats"] .text-green-500,
      [data-testid*="diff-stats"] .text-emerald-500,
      [data-main-content-body] .font-mono .text-green-500,
      [data-main-content-body] .font-mono .text-emerald-500,
      [data-testid="agent-response"] .text-green-500,
      [data-testid="agent-response"] .text-emerald-500 {
        color: #4ade80 !important;
      }
      [role="img"][aria-label*="lines removed"] .text-red-500,
      [role="img"][aria-label*="lines removed"] .text-rose-500,
      [data-testid*="diff-stats"] .text-red-500,
      [data-testid*="diff-stats"] .text-rose-500,
      [data-main-content-body] .font-mono .text-red-500,
      [data-main-content-body] .font-mono .text-rose-500,
      [data-testid="agent-response"] .text-red-500,
      [data-testid="agent-response"] .text-rose-500 {
        color: #f87171 !important;
      }

      /* 对话正文与侧栏中次要文字对比度抬升（如「工作耗时 / 24m ago / Thought for」） */
      [data-main-content-body],
      [data-testid="agent-response"] {
        --muted-foreground: rgba(203, 213, 225, 0.82);
        --secondary-foreground: rgba(226, 232, 240, 0.92);
      }

      /* AI 回复主容器：由 --we-ai-bg / --we-ai-filter / --we-ai-border 驱动；隔离内部布局重算并去除昂贵嵌套 :has() */
      [data-testid="agent-response"] {
        background-color: var(--we-ai-bg, rgba(10, 16, 28, 0.62)) !important;
        backdrop-filter: var(--we-ai-filter, none) !important;
        -webkit-backdrop-filter: var(--we-ai-filter, none) !important;
        border: 1px solid var(--we-ai-border, rgba(103, 220, 231, 0.16)) !important;
        border-radius: 14px !important;
        padding: 12px 14px !important;
        box-sizing: border-box !important;
        contain: layout style;
      }
      [data-testid="agent-response"]:empty,
      [data-testid="agent-response"][data-we-empty="true"] {
        background: transparent !important;
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        margin: 0 !important;
        min-height: 0 !important;
      }
      [data-testid="agent-response"] .text-muted-foreground,
      [data-testid="agent-response"] [data-testid="thinking-collapsible-trigger"] {
        color: var(--we-ai-muted, rgba(203, 213, 225, 0.84)) !important;
      }
      [data-testid="agent-response"] [data-testid="agent-response"] {
        background-color: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        padding: 0 !important;
      }

      /* 回复正文内行内 code 与文件胶囊强化 */
      [data-testid="agent-response"] code:not(pre code),
      [data-markdown-root] code:not(pre code) {
        background-color: rgba(14, 24, 38, 0.82) !important;
        border: 1px solid var(--we-code-border, rgba(103, 220, 231, 0.24)) !important;
        border-radius: 6px !important;
        padding: 1px 6px !important;
      }
      [data-testid="agent-response"] a[data-testid="entity-pill"],
      [data-testid="agent-response"] .inline-pill,
      [data-markdown-root] a[data-testid="entity-pill"],
      [data-markdown-root] .inline-pill,
      [data-markdown-root] a[href^="file://"] {
        background-color: rgba(14, 24, 38, 0.82) !important;
        border: 1px solid var(--we-code-border, rgba(103, 220, 231, 0.24)) !important;
        border-radius: 6px !important;
        padding: 1px 6px !important;
      }

      /* 回复正文内 Markdown 表格轻量暗色底板与细冷色边框 */
      [data-testid="agent-response"] table,
      [data-markdown-root] table,
      [data-markdown-root] .agy-md-table {
        background-color: rgba(10, 18, 30, 0.72) !important;
        border: 1px solid var(--we-pill-border, rgba(103, 220, 231, 0.22)) !important;
        border-radius: 10px !important;
        overflow: hidden !important;
      }
      [data-testid="agent-response"] .agy-md-table > table,
      [data-markdown-root] .agy-md-table > table {
        background-color: transparent !important;
        border: none !important;
        border-radius: 0 !important;
      }
      [data-testid="agent-response"] thead th,
      [data-markdown-root] thead th {
        background-color: rgba(16, 28, 46, 0.88) !important;
        border: 1px solid var(--we-pill-border, rgba(103, 220, 231, 0.22)) !important;
        color: #f8fafc !important;
      }
      [data-testid="agent-response"] td,
      [data-markdown-root] td {
        background-color: rgba(10, 18, 30, 0.52) !important;
        border: 1px solid var(--we-topbar-border, rgba(103, 220, 231, 0.14)) !important;
      }

      /* 主聊天滚动容器：取消全屏 mask-image 离屏光栅化遮罩，释放滚轮滚动与动态视频合成性能 */
      [data-main-content-body] [data-testid="autoscroll-viewport"] {
        -webkit-mask-image: none !important;
        mask-image: none !important;
      }

      /* 聊天区悬浮“回到底部 (↓)”按钮：高遮蔽深海圆形底板，去除冗余 backdrop-filter */
      [data-autoscroll-overlay-host] .agy-scroll-bottom,
      body[data-agy-theme] .agy-scroll-bottom,
      .agy-scroll-bottom {
        background-color: rgba(12, 20, 34, 0.88) !important;
        background-image: none !important;
        border: 1px solid rgba(103, 220, 231, 0.28) !important;
        color: #f8fafc !important;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45), 0 0 10px rgba(103, 220, 231, 0.14) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      [data-autoscroll-overlay-host] .agy-scroll-bottom:hover,
      body[data-agy-theme] .agy-scroll-bottom:hover,
      .agy-scroll-bottom:hover {
        background-color: rgba(18, 32, 54, 0.94) !important;
        background-image: none !important;
        border-color: rgba(103, 220, 231, 0.62) !important;
        color: #ffffff !important;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.52), 0 0 16px rgba(103, 220, 231, 0.36) !important;
      }

      /* === 7. 【核心防穿透】弹窗、模态对话框、设置页与浮层：高遮蔽防穿透液态毛玻璃体系 === */
      /* 遮罩背景：变暗并叠加雾化，彻底隔离底层会话文本与立绘干扰 */
      .settings-modal-backdrop,
      [class*="modal-backdrop"],
      [class*="dialog-backdrop"],
      [data-radix-portal] [class*="backdrop"] {
        background-color: rgba(4, 7, 16, 0.72) !important;
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
      }

      /* 轻量提示框 / 常规对话框主体：高密度深海藏青毛玻璃，严防纯白方块与底层穿透 */
      .agy-dialog,
      [role="dialog"],
      [role="alertdialog"],
      [data-radix-dialog-content],
      [data-radix-alert-dialog-content],
      [data-testid="toast-notification"],
      [data-hover-card-popup],
      .agy-overlay,
      [class*="modal-container"],
      [class*="modal-window"]:not(.agy-modal-window) {
        --background: rgba(16, 22, 38, 0.94) !important;
        --card: rgba(16, 22, 38, 0.94) !important;
        --popover: rgba(16, 23, 40, 0.96) !important;
        --foreground: #f8fafc !important;
        --card-foreground: #f8fafc !important;
        --popover-foreground: #f8fafc !important;
        background: rgba(16, 22, 38, 0.94) !important;
        background-color: rgba(16, 22, 38, 0.94) !important;
        color: #f8fafc !important;
        backdrop-filter: blur(12px) saturate(125%) !important;
        -webkit-backdrop-filter: blur(12px) saturate(125%) !important;
        border: 1px solid var(--we-settings-border, var(--we-sidebar-border, rgba(103, 220, 231, 0.22))) !important;
        box-shadow: 0 25px 70px rgba(0, 0, 0, 0.85), 0 0 35px rgba(103, 220, 231, 0.16) !important;
      }

      /* Antigravity「设置」大弹窗 (.settings-modal-container)：与主界面统一的深海液态玻璃体系 */
      .settings-modal-container,
      .agy-dialog.settings-modal-container {
        --background: transparent !important;
        --card: var(--we-settings-card-bg, rgba(13, 21, 36, 0.52)) !important;
        --popover: rgba(12, 20, 34, 0.96) !important;
        --sidebar: var(--we-settings-sidebar-bg, rgba(7, 11, 21, 0.92)) !important;
        --secondary: rgba(16, 28, 46, 0.72) !important;
        --muted: rgba(255, 255, 255, 0.05) !important;
        --border: var(--we-sidebar-border, rgba(103, 220, 231, 0.14)) !important;
        --foreground: #f8fafc !important;
        --card-foreground: #f8fafc !important;
        --popover-foreground: #f8fafc !important;
        --secondary-foreground: #e2e8f0 !important;
        --muted-foreground: rgba(186, 200, 218, 0.78) !important;
        background: var(--we-settings-bg, rgba(9, 14, 26, 0.94)) !important;
        background-color: var(--we-settings-bg, rgba(9, 14, 26, 0.94)) !important;
        backdrop-filter: var(--we-settings-filter, blur(16px) saturate(130%)) !important;
        -webkit-backdrop-filter: var(--we-settings-filter, blur(16px) saturate(130%)) !important;
        border: 1px solid var(--we-settings-border, var(--we-sidebar-border, rgba(103, 220, 231, 0.22))) !important;
        box-shadow: 0 28px 80px rgba(0, 0, 0, 0.88), 0 0 38px rgba(103, 220, 231, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.07) !important;
      }

      /* 弹窗内层背景壳体透出外层高遮蔽毛玻璃（顶部吸顶返回栏保留深底防透字） */
      .settings-modal-container > div > [class*="bg-background"],
      .settings-modal-container [data-split-root] [class*="bg-background"]:not(.sticky) {
        background: transparent !important;
        background-color: transparent !important;
      }
      .settings-modal-container .sticky[class*="bg-background"] {
        background-color: var(--we-settings-bg, rgba(9, 14, 26, 0.96)) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-bottom-color: rgba(103, 220, 231, 0.14) !important;
      }

      .agy-dialog:not(.settings-modal-container) [class*="bg-background"],
      [role="dialog"]:not(.settings-modal-container) [class*="bg-background"] {
        background-color: rgba(16, 22, 38, 0.94) !important;
      }

      /* 右上角关闭按钮：暗色圆形微玻璃态 + 悬停冰青描边与微光 */
      .settings-modal-container > button.agy-button,
      .settings-modal-container > button[aria-label] {
        width: 30px !important;
        height: 30px !important;
        min-width: 30px !important;
        min-height: 30px !important;
        padding: 0 !important;
        border-radius: 9999px !important;
        background: rgba(14, 23, 39, 0.86) !important;
        border: 1px solid rgba(103, 220, 231, 0.22) !important;
        color: rgba(226, 232, 240, 0.88) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.34) !important;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease !important;
      }
      .settings-modal-container > button.agy-button:hover,
      .settings-modal-container > button[aria-label]:hover {
        background: rgba(20, 38, 62, 0.92) !important;
        border-color: rgba(103, 220, 231, 0.58) !important;
        color: #f8fafc !important;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45), 0 0 14px rgba(103, 220, 231, 0.36) !important;
      }

      /* 设置窗左侧分类导航栏：深潜底板 + 细冷色分割线（精确匹配 .bg-sidebar，避免误伤 hover:bg-sidebar-muted 按钮） */
      .settings-modal-container [data-testid="settings-sidebar"],
      .settings-modal-container [data-testid="settings-sidebar"].bg-sidebar,
      .agy-dialog:not(.settings-modal-container) .bg-sidebar {
        background: var(--we-settings-sidebar-bg, rgba(7, 11, 21, 0.92)) !important;
        background-color: var(--we-settings-sidebar-bg, rgba(7, 11, 21, 0.92)) !important;
        border-right: 1px solid var(--we-settings-border, var(--we-sidebar-border, rgba(103, 220, 231, 0.16))) !important;
      }
      .settings-modal-container [data-split-sash] {
        background-color: rgba(103, 220, 231, 0.14) !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] .sticky {
        background: var(--we-settings-sidebar-bg, rgba(7, 11, 21, 0.96)) !important;
        background-color: var(--we-settings-sidebar-bg, rgba(7, 11, 21, 0.96)) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        padding-bottom: 6px !important;
        z-index: 5 !important;
      }

      /* 设置弹窗顶部搜索框与聚焦态冰青微光 */
      .settings-modal-container [data-testid="settings-sidebar"] .agy-field {
        background-color: rgba(12, 20, 34, 0.76) !important;
        border: 1px solid rgba(103, 220, 231, 0.18) !important;
        border-radius: 9px !important;
        transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] .agy-field:hover {
        background-color: rgba(16, 27, 46, 0.86) !important;
        border-color: rgba(103, 220, 231, 0.34) !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] .agy-field:focus-within {
        background-color: rgba(15, 28, 48, 0.96) !important;
        border-color: rgba(103, 220, 231, 0.65) !important;
        box-shadow: 0 0 0 2px rgba(103, 220, 231, 0.16), 0 0 14px rgba(103, 220, 231, 0.24) !important;
        outline: none !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] input[data-testid="settings-search-input"] {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        color: #f8fafc !important;
      }

      /* 左侧分组小标题：增加上边距与冷灰文字色，让分组边界更清晰 */
      .settings-modal-container [data-testid="settings-sidebar"] div.px-4:has(> h1, > h2),
      .settings-modal-container [data-testid="settings-sidebar"] div.px-4.mt-2 {
        margin-top: 12px !important;
        margin-bottom: 4px !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] > div > div.sticky + div.px-4 {
        margin-top: 6px !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] div.px-4 h1,
      .settings-modal-container [data-testid="settings-sidebar"] div.px-4 h2 {
        color: rgba(148, 163, 184, 0.8) !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        letter-spacing: 0.03em !important;
      }

      /* 左侧导航项 & 激活态：冰青竖线 + 提亮文字 */
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"] {
        border-radius: 8px !important;
        color: rgba(203, 213, 225, 0.85) !important;
        transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"] span {
        color: rgba(203, 213, 225, 0.86) !important;
        transition: color 0.16s ease !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"]:hover {
        background-color: rgba(103, 220, 231, 0.08) !important;
        color: #f8fafc !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"]:hover span {
        color: #f8fafc !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"].bg-sidebar-secondary,
      .settings-modal-container [data-testid="settings-sidebar"] .bg-sidebar-secondary[data-testid^="settings-nav-item-"] {
        background-color: rgba(103, 220, 231, 0.14) !important;
        box-shadow: inset 2px 0 0 #67dce7 !important;
        color: #f8fafc !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid^="settings-nav-item-"].bg-sidebar-secondary span,
      .settings-modal-container [data-testid="settings-sidebar"] .bg-sidebar-secondary[data-testid^="settings-nav-item-"] span {
        color: #f8fafc !important;
        font-weight: 500 !important;
      }

      /* 左下角个人资料区：极细冷色顶部分隔线 */
      .settings-modal-container [data-testid="settings-sidebar"] > div.border-t,
      .settings-modal-container [data-testid="settings-sidebar"] > div:has(> [data-testid="settings-nav-item-Account"]) {
        border-top: 1px solid rgba(103, 220, 231, 0.16) !important;
        background: rgba(6, 10, 20, 0.34) !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid="settings-nav-item-Account"] .text-foreground {
        color: #f8fafc !important;
      }
      .settings-modal-container [data-testid="settings-sidebar"] [data-testid="settings-nav-item-Account"] .text-muted-foreground {
        color: rgba(148, 163, 184, 0.82) !important;
      }

      /* 左右滚动区统一 4px 宽半透明冰青细滚动条，右侧内容底部留白 28px */
      .settings-modal-container ::-webkit-scrollbar {
        width: 4px !important;
        height: 4px !important;
      }
      .settings-modal-container ::-webkit-scrollbar-track {
        background: transparent !important;
      }
      .settings-modal-container ::-webkit-scrollbar-thumb {
        background: rgba(103, 220, 231, 0.28) !important;
        border-radius: 9999px !important;
      }
      .settings-modal-container ::-webkit-scrollbar-thumb:hover {
        background: rgba(103, 220, 231, 0.56) !important;
      }
      .settings-modal-container [data-split-root] > div:last-child div.grow.w-full {
        padding-bottom: 28px !important;
      }

      /* 隐藏残留 BetterGravity 设置入口 */
      [data-bettergravity-nav-group],
      [data-bettergravity-nav],
      [data-bettergravity-screen] {
        display: none !important;
      }

      /* 设置项分组卡片容器 */
      .settings-modal-container .agy-card {
        background-color: var(--we-settings-card-bg, rgba(13, 21, 36, 0.52)) !important;
        border-color: rgba(103, 220, 231, 0.14) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04) !important;
      }
      .settings-modal-container .agy-card.divide-y > * {
        border-color: rgba(103, 220, 231, 0.10) !important;
      }

      /* 右侧“界面布局”卡片（如软件工程 / 开发者）：高对比冰青选中态 */
      .settings-modal-container #project4kMode [data-testid^="mode-option-"] {
        background: rgba(12, 20, 34, 0.50) !important;
        border: 1px solid rgba(255, 255, 255, 0.10) !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-offset-shadow: 0 0 #0000 !important;
        box-shadow: none !important;
        transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease !important;
      }
      .settings-modal-container #project4kMode [data-testid^="mode-option-"]:hover:not([data-disabled]) {
        background: rgba(18, 30, 50, 0.74) !important;
        border-color: rgba(103, 220, 231, 0.30) !important;
      }
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][aria-checked="true"],
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][data-checked],
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][data-composite-item-active] {
        background: rgba(103, 220, 231, 0.16) !important;
        border: 1px solid rgba(103, 220, 231, 0.48) !important;
        box-shadow: 0 0 18px rgba(103, 220, 231, 0.16), inset 0 1px 0 rgba(165, 243, 252, 0.18) !important;
      }
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][aria-checked="true"] > div:first-child,
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][aria-checked="true"] .font-medium,
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][data-checked] > div:first-child,
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][data-checked] .font-medium {
        color: #ecfeff !important;
      }
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][aria-checked="true"] .text-muted-foreground,
      .settings-modal-container #project4kMode [data-testid^="mode-option-"][data-checked] .text-muted-foreground {
        color: rgba(207, 250, 254, 0.82) !important;
      }

      /* 所有分段切换控件（排队/立即发送、Enter/Ctrl+Enter 等）：高对比冰青选中态 */
      .settings-modal-container [data-slot="toggle-group"] {
        background: rgba(8, 14, 26, 0.68) !important;
        border: 1px solid rgba(103, 220, 231, 0.16) !important;
        padding: 2px !important;
        border-radius: 9px !important;
      }
      .settings-modal-container [data-slot="toggle-group"] button {
        background: transparent !important;
        border: 1px solid transparent !important;
        color: rgba(186, 200, 218, 0.82) !important;
        border-radius: 7px !important;
        box-sizing: border-box !important;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease !important;
      }
      .settings-modal-container [data-slot="toggle-group"] button:hover:not([disabled]):not([data-pressed]):not([aria-pressed="true"]) {
        background: rgba(255, 255, 255, 0.06) !important;
        color: #f8fafc !important;
      }
      .settings-modal-container [data-slot="toggle-group"] button[data-pressed],
      .settings-modal-container [data-slot="toggle-group"] button[aria-pressed="true"] {
        background: rgba(103, 220, 231, 0.16) !important;
        border: 1px solid rgba(103, 220, 231, 0.48) !important;
        color: #ecfeff !important;
        font-weight: 500 !important;
        box-shadow: 0 0 12px rgba(103, 220, 231, 0.16) !important;
      }

      /* 下拉选择框与“打开 / 更改”按钮：深海微玻璃态 + 冰青细边悬停过渡 */
      .settings-modal-container .agy-select-trigger,
      .settings-modal-container select,
      .settings-modal-container button.bg-secondary:not([role="switch"]),
      .settings-modal-container .agy-button.bg-muted,
      .settings-modal-container .agy-button.border-border {
        background-color: rgba(16, 28, 46, 0.72) !important;
        border: 1px solid rgba(103, 220, 231, 0.18) !important;
        color: rgba(226, 232, 240, 0.92) !important;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease !important;
      }
      .settings-modal-container .agy-select-trigger:hover,
      .settings-modal-container .agy-select-trigger[data-popup-open],
      .settings-modal-container .agy-select-trigger[aria-expanded="true"],
      .settings-modal-container select:hover,
      .settings-modal-container select:focus-visible,
      .settings-modal-container button.bg-secondary:not([role="switch"]):hover:not(:disabled),
      .settings-modal-container .agy-button.bg-muted:hover:not(:disabled),
      .settings-modal-container .agy-button.border-border:hover:not(:disabled) {
        background-color: rgba(20, 38, 62, 0.90) !important;
        border-color: rgba(103, 220, 231, 0.52) !important;
        color: #f8fafc !important;
        box-shadow: 0 0 12px rgba(103, 220, 231, 0.18) !important;
      }

      /* 设置页其余输入框/文本域（如插件搜索、自定义脚本）聚焦冰青边框 */
      .settings-modal-container input:not([data-testid="settings-search-input"]):not([type="radio"]):not([type="checkbox"]):focus,
      .settings-modal-container textarea:focus {
        border-color: rgba(103, 220, 231, 0.62) !important;
        box-shadow: 0 0 0 2px rgba(103, 220, 231, 0.14), 0 0 12px rgba(103, 220, 231, 0.20) !important;
        outline: none !important;
      }

      /* 气泡菜单、下拉选择框、右键菜单与 Tooltip 浮层防透（高优先级覆盖顶栏去背景规则） */
      [role="menu"],
      [role="listbox"],
      .surface-opaque,
      div[data-testid="title-menu-bar"] [role="menu"],
      div[data-testid="title-menu-bar"] .surface-opaque,
      div[data-testid="title-menu-bar"] > div.absolute,
      div[data-testid="title-menu-bar"] > div.fixed,
      [data-radix-menu-content],
      [data-slot="menubar-content"],
      [data-slot="dropdown-menu-content"],
      [data-radix-popper-content-wrapper] > div,
      [class*="popover-content"],
      [class*="dropdown-content"],
      [class*="select-content"],
      [class*="tooltip-content"] {
        --background: rgba(14, 21, 38, 0.96) !important;
        --popover: rgba(14, 21, 38, 0.96) !important;
        --popover-foreground: #f8fafc !important;
        background: rgba(14, 21, 38, 0.96) !important;
        background-color: rgba(14, 21, 38, 0.96) !important;
        color: #f8fafc !important;
        backdrop-filter: blur(8px) !important;
        -webkit-backdrop-filter: blur(8px) !important;
        border: 1px solid rgba(103, 220, 231, 0.24) !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.78), 0 0 18px rgba(103, 220, 231, 0.12) !important;
        z-index: 999999 !important;
      }
      [data-radix-popper-content-wrapper] > div:empty,
      [class*="popover-content"]:empty,
      [class*="tooltip-content"]:empty {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      /* === 8. 现代化右侧推挤停靠式液态玻璃壁纸侧边栏 (1:1 对齐 DSH 侧边栏 + 零遮挡主工作区) === */
      .agy-sheet {
        transition: padding-right 0.24s cubic-bezier(0.22, 1, 0.36, 1) !important;
      }
      body.agy-we-sidebar-open .agy-sheet {
        padding-right: var(--we-sidebar-dock-w, 468px) !important;
        box-sizing: border-box !important;
      }
      body.agy-we-sidebar-resizing,
      body.agy-we-sidebar-resizing * {
        user-select: none !important;
        cursor: col-resize !important;
      }
      body.agy-we-sidebar-resizing .agy-sheet,
      body.agy-we-sidebar-resizing #agy-we-modal {
        transition: none !important;
      }

      #agy-we-modal {
        position: fixed !important;
        top: var(--we-topbar-h, 46px) !important;
        right: 0 !important;
        bottom: 0 !important;
        left: auto !important;
        width: var(--we-sidebar-dock-w, 468px) !important;
        max-width: 100vw !important;
        z-index: 100000 !important;
        display: none;
        align-items: stretch !important;
        justify-content: flex-end !important;
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        contain: layout style;
        transition: width 0.24s cubic-bezier(0.22, 1, 0.36, 1) !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      #agy-we-modal.visible {
        display: flex !important;
      }
      body.agy-we-sidebar-expanded #agy-we-modal {
        width: calc(100vw - var(--we-left-sidebar-w, 256px)) !important;
      }
      body.agy-we-sidebar-expanded #agy-we-modal .agy-cards-grid:not(.view-list) {
        grid-template-columns: repeat(auto-fill, minmax(126px, 1fr)) !important;
      }

      /* 侧边栏左边缘隐形拖拽调宽手柄 */
      .agy-drawer-resizer {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: 6px;
        cursor: col-resize;
        z-index: 40;
        background: transparent;
        transition: background 0.16s ease;
      }
      .agy-drawer-resizer::after {
        content: "";
        position: absolute;
        left: 0;
        top: 12px;
        bottom: 12px;
        width: 2px;
        background: transparent;
        transition: background 0.16s ease;
      }
      .agy-drawer-resizer:hover::after,
      body.agy-we-sidebar-resizing .agy-drawer-resizer::after {
        background: rgba(103, 220, 231, 0.58);
      }
      body.agy-we-sidebar-expanded .agy-drawer-resizer {
        display: none;
      }

      @keyframes agy-drawer-in {
        from { opacity: 0; transform: translateX(22px); }
        to { opacity: 1; transform: translateX(0); }
      }

      .agy-win-close:hover {
        background: rgba(239, 68, 68, 0.8) !important;
        color: #ffffff !important;
      }

      .agy-gallery-wrap {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .agy-gallery-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .agy-filter-pills {
        display: flex;
        gap: 6px;
      }
      .agy-pill-btn {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 11px;
        color: #94a3b8;
        cursor: pointer;
      }
      .agy-pill-btn.active {
        background: rgba(34, 211, 238, 0.2);
        border-color: #22d3ee;
        color: #22d3ee;
        font-weight: 600;
      }

      .agy-gallery-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
        max-height: 480px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .agy-we-card {
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        overflow: hidden;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        transition: all 0.2s;
        aspect-ratio: 16/10;
        position: relative;
      }
      .agy-we-card:hover {
        border-color: #22d3ee;
        transform: translateY(-2px);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4), 0 0 12px rgba(34, 211, 238, 0.25);
      }
      .agy-we-card.active {
        border: 2px solid #22d3ee;
        box-shadow: 0 0 16px rgba(34, 211, 238, 0.4);
      }
      .agy-card-thumb {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .agy-card-label {
        position: absolute;
        bottom: 0;
        inset-x: 0;
        padding: 4px 6px;
        background: linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 100%);
        font-size: 10px;
        color: #f1f5f9;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

/* 右侧贴边通透液态玻璃抽屉 (1:1 同步左侧栏液态玻璃配方：底色 / 透明度 / 雾化 / 边线 / 圆角 / 亮色压暗) */
#agy-we-modal .agy-modal-window {
  position: relative;
  z-index: 10;
  width: 100%;
  max-width: none;
  height: 100%;
  --muted-foreground: var(--we-sidebar-muted, rgba(186, 200, 218, 0.80));
  background: transparent !important;
  background-color: transparent !important;
  background-image:
    linear-gradient(
      to bottom,
      transparent 0,
      transparent 4px,
      var(--we-sidebar-border, rgba(255, 255, 255, 0.05)) 28px,
      var(--we-sidebar-border, rgba(255, 255, 255, 0.05)) 100%
    ),
    linear-gradient(
      to bottom,
      var(--we-sidebar-top-bg, rgba(11, 18, 32, 0.14)) 0,
      var(--we-sidebar-bg, rgba(11, 18, 32, 0.68)) 12px,
      var(--we-sidebar-bg, rgba(11, 18, 32, 0.68)) 100%
    ) !important;
  background-position: left top, left top !important;
  background-size: 1px 100%, 100% 100% !important;
  background-repeat: no-repeat, no-repeat !important;
  border: none !important;
  border-left: none !important;
  border-top: none !important;
  border-radius: var(--we-sidebar-radius, 0px) !important;
  display: flex;
  flex-direction: column;
  box-shadow: none !important;
  backdrop-filter: var(--we-sidebar-filter, blur(14px) saturate(130%)) !important;
  -webkit-backdrop-filter: var(--we-sidebar-filter, blur(14px) saturate(130%)) !important;
  overflow: hidden;
  color: #f8fafc;
  text-shadow: var(--we-sidebar-text-shadow, none);
  user-select: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  box-sizing: border-box;
  animation: agy-drawer-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.agy-modal-window * {
  box-sizing: border-box;
}

/* 1. 顶部极简页签栏 (对齐图1: 壁纸 × + 右侧 3 枚侧栏控制图标与快捷键提示气泡) */
.agy-win-titlebar {
  position: relative;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 12px 5px 14px;
  background: transparent;
  border-bottom: 1px solid var(--we-sidebar-border, rgba(255, 255, 255, 0.06));
  min-height: 38px;
  flex-shrink: 0;
  overflow: visible;
}

.agy-win-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
}

.agy-win-tab {
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 7px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.agy-win-tab-close {
  font-size: 11px;
  opacity: 0.65;
  cursor: pointer;
  line-height: 1;
}
.agy-win-tab-close:hover {
  opacity: 1;
  color: #f87171;
}

.agy-win-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.agy-save-toast {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  color: #67dce7;
  background: rgba(10, 22, 36, 0.78);
  border: 1px solid rgba(103, 220, 231, 0.34);
  opacity: 0;
  transform: translateY(-2px);
  pointer-events: none;
  transition: opacity 0.24s ease, transform 0.24s ease;
  margin-right: 4px;
}
.agy-save-toast.visible {
  opacity: 1;
  transform: translateY(0);
}

/* 截图同款极简线条侧栏控制图标按钮与深色快捷键气泡 */
.agy-win-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: 1px solid transparent;
  color: rgba(226, 232, 240, 0.84);
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.agy-win-btn svg {
  width: 15px;
  height: 15px;
  display: block;
  pointer-events: none;
}
.agy-win-btn:hover {
  background: rgba(148, 184, 214, 0.16);
  color: #ffffff;
}
.agy-win-btn.active {
  background: rgba(148, 184, 214, 0.22);
  border-color: rgba(186, 216, 240, 0.14);
  color: #ffffff;
}
.agy-win-btn.active:hover {
  background: rgba(148, 184, 214, 0.30);
}

.agy-kbd-tooltip {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: rgba(44, 46, 52, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 9px;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.52);
  color: #f8fafc;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transform: translateY(-3px);
  transition: opacity 0.14s ease, transform 0.14s ease;
  z-index: 999999;
  text-shadow: none !important;
}
.agy-kbd-tooltip kbd {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 5px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 11.5px;
  font-weight: 500;
  color: #f1f5f9;
  line-height: 1.3;
}
.agy-win-btn:hover .agy-kbd-tooltip,
.agy-win-btn:focus-visible .agy-kbd-tooltip {
  opacity: 1;
  transform: translateY(0);
}

/* 抽屉顶部固定控区 (当前壁纸 + 快捷轮播 + 三段主 Tab) */
.agy-drawer-header {
  padding: 10px 14px 8px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex-shrink: 0;
  background: transparent;
  border-bottom: 1px solid var(--we-sidebar-border, rgba(255, 255, 255, 0.06));
}

/* 抽屉主体自适应滚动区 */
.agy-modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 14px 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.agy-modal-body::-webkit-scrollbar {
  width: 5px;
}
.agy-modal-body::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.18);
  border-radius: 9999px;
}

/* 2. 当前壁纸状态行 (无厚重外框 + 圆形头像 + 精致胶囊按钮) */
.agy-current-card {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 2px 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.agy-current-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  background: #0b0f1c;
  border: 1.5px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  flex-shrink: 0;
}

.agy-current-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.agy-current-title {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.agy-current-sub {
  font-size: 11px;
  color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.80));
}

.agy-current-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.agy-btn-action {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 7px;
  padding: 4px 10px;
  font-size: 11.5px;
  font-weight: 600;
  color: #f1f5f9;
  cursor: pointer;
  transition: all 0.18s;
  white-space: nowrap;
}
.agy-btn-action:hover,
.agy-btn-action.active {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(103, 232, 249, 0.55);
  color: #ffffff;
}

/* 3. 顶部快捷轮播控制条 (对齐图1) */
.agy-playlist-box {
  display: flex;
  flex-direction: column;
  gap: 7px;
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 2px 0;
}

.agy-playlist-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.agy-playlist-select-wrap {
  flex: 1;
  position: relative;
}

.agy-playlist-select {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 7px;
  padding: 5px 10px;
  font-size: 12px;
  color: #e2e8f0;
  outline: none;
  cursor: pointer;
}
.agy-playlist-select option {
  background: #0f172a;
  color: #f8fafc;
}

.agy-autorotate-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.agy-autorotate-title {
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
}

.agy-autorotate-hint {
  font-size: 10.5px;
  color: #67dce7;
  margin-top: 1px;
}

/* 4. 三段式主导航 [壁纸] [外观] [播放] (玻璃槽风格，同步左侧栏质感) */
.agy-main-tabs {
  display: flex;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.10);
  border-radius: 9px;
  padding: 3px;
  gap: 3px;
}

.agy-tab-item {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.80));
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.18s;
  border: 1px solid transparent;
}
.agy-tab-item:hover {
  color: #ffffff;
}
.agy-tab-item.active {
  background: rgba(103, 220, 231, 0.16);
  color: #ffffff;
  border-color: rgba(103, 220, 231, 0.26);
  box-shadow: none;
}

.agy-sub-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 6px 0;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
}
.agy-sub-btn:hover {
  background: rgba(255, 255, 255, 0.09);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.18);
}
.agy-sub-btn.active {
  background: rgba(34, 211, 238, 0.2);
  border-color: #22d3ee;
  color: #22d3ee;
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.3);
}

/* 标签面板容器 */
.agy-tab-panel {
  display: none;
  flex-direction: column;
  gap: 9px;
  min-height: 0;
}
.agy-tab-panel.active {
  display: flex;
}
#agy-panel-wallpapers.active {
  flex: 1;
}

/* === 标签页 1: 壁纸库 (对齐图1: 搜索筛选行 + 轻量列表/卡片行 + 近正方形4列高密度网格) === */
.agy-search-filter-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
  flex-shrink: 0;
}

.agy-search-input-wrap {
  flex: 1;
  min-width: 120px;
}

.agy-search-input {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 7px;
  padding: 5.5px 10px;
  font-size: 12px;
  color: #f8fafc;
  outline: none;
  transition: border-color 0.18s;
}
.agy-search-input::placeholder {
  color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.65));
}
.agy-search-input:focus {
  border-color: var(--we-cyan);
}

.agy-filter-dropdowns {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.agy-dropdown-select {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 7px;
  padding: 5px 8px;
  font-size: 11.5px;
  color: #e2e8f0;
  outline: none;
  cursor: pointer;
  white-space: nowrap;
}
.agy-dropdown-select option {
  background: #0f172a;
  color: #f8fafc;
}

.agy-view-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0 2px;
}

.agy-view-toggle {
  display: inline-flex;
  align-items: center;
  background: transparent;
  border: none;
  padding: 0;
  gap: 12px;
  flex-shrink: 0;
}

.agy-view-btn {
  padding: 2px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.72));
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.agy-view-btn:hover {
  color: #f1f5f9;
}
.agy-view-btn.active {
  background: rgba(103, 220, 231, 0.16);
  color: #ffffff;
}

.agy-wp-count {
  font-size: 11px;
  color: var(--we-sidebar-muted, rgba(186, 200, 218, 0.72));
}

/* 4 列近正方形壁纸卡片 (自适应占满抽屉剩余高度，一次浏览 4~5 行) */
.agy-cards-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: max-content;
  gap: 7px;
  flex: 1;
  min-height: 180px;
  overflow-y: auto;
  padding-right: 3px;
  align-content: start;
}
.agy-cards-grid.view-list {
  grid-template-columns: 1fr;
  gap: 6px;
}
.agy-cards-grid::-webkit-scrollbar {
  width: 5px;
}
.agy-cards-grid::-webkit-scrollbar-thumb {
  background: rgba(103, 220, 231, 0.28);
  border-radius: 9999px;
}

.agy-wp-card {
  position: relative;
  aspect-ratio: 1 / 0.92;
  height: auto;
  border-radius: 7px;
  overflow: hidden;
  background: rgba(8, 14, 26, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.12);
  cursor: pointer;
  contain: layout paint style;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.agy-wp-card:hover {
  transform: translateY(-1px);
  border-color: rgba(103, 232, 249, 0.7);
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.45);
}
.agy-wp-card.active {
  border: 2px solid var(--we-cyan);
  box-shadow: 0 0 12px var(--we-cyan-glow);
}

.agy-cards-grid.view-list .agy-wp-card {
  aspect-ratio: auto;
  height: 48px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px 4px 4px;
  background: rgba(255, 255, 255, 0.05);
}
.agy-cards-grid.view-list .agy-wp-card:hover {
  transform: none;
  background: rgba(103, 220, 231, 0.10);
}
.agy-cards-grid.view-list .agy-wp-thumb {
  width: 64px;
  height: 38px;
  border-radius: 5px;
  flex-shrink: 0;
}
.agy-cards-grid.view-list .agy-wp-badge {
  position: static;
  flex-shrink: 0;
  order: 3;
}
.agy-cards-grid.view-list .agy-wp-overlay {
  position: static;
  flex: 1;
  min-width: 0;
  padding: 0;
  background: none;
  order: 2;
}

.agy-wp-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.agy-wp-badge {
  position: absolute;
  top: 4px;
  left: 4px;
  background: rgba(8, 14, 26, 0.68);
  color: rgba(241, 245, 249, 0.92);
  font-size: 9.5px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  letter-spacing: 0.2px;
  z-index: 2;
  line-height: 1.35;
}

.agy-wp-badge.badge-video {
  background: rgba(8, 18, 30, 0.74) !important;
  color: #6ee7b7 !important;
  font-weight: 600 !important;
  border: 1px solid rgba(110, 231, 183, 0.30) !important;
}

.agy-wp-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 18px 5px 4px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.88) 0%, rgba(0, 0, 0, 0.42) 55%, transparent 100%);
  pointer-events: none;
  z-index: 2;
}

.agy-wp-title {
  display: block;
  font-size: 10.5px;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
}

/* 底部常驻声音 + 画面微调入口 (对齐图1贴底布局，透底与左侧栏完全一致) */
.agy-drawer-footer {
  flex-shrink: 0;
  padding: 10px 14px 12px 14px;
  border-top: 1px solid var(--we-sidebar-border, rgba(255, 255, 255, 0.08));
  background: transparent;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.agy-sound-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: none;
  padding-top: 0;
}

.agy-section-title {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
}

.agy-slider-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.agy-slider-label {
  width: 90px;
  font-size: 12px;
  color: var(--we-sidebar-muted, #cbd5e1);
  flex-shrink: 0;
}

.agy-cyan-slider {
  -webkit-appearance: none;
  appearance: none;
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.15);
  outline: none;
  cursor: pointer;
  transition: all 0.2s;
}
.agy-cyan-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 6px rgba(34, 211, 238, 0.8), 0 2px 4px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.agy-cyan-slider::-webkit-slider-thumb:hover {
  transform: scale(1.2);
  background: #67e8f9;
}

.agy-value-badge {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 600;
  min-width: 52px;
  text-align: center;
  color: #f8fafc;
  flex-shrink: 0;
}

.agy-track-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.agy-track-title {
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
}

.agy-track-hint {
  font-size: 11px;
  color: var(--we-cyan-sub);
  margin-top: 2px;
}

.agy-toggle {
  width: 42px;
  height: 24px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.18);
  position: relative;
  cursor: pointer;
  transition: background 0.25s ease, box-shadow 0.25s ease;
  flex-shrink: 0;
}
.agy-toggle.active {
  background: var(--we-cyan);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.55);
}

.agy-toggle-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  position: absolute;
  top: 3px;
  left: 3px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.agy-toggle.active .agy-toggle-thumb {
  transform: translateX(18px);
}

.agy-footer-action-wrap {
  display: flex;
  justify-content: center;
  margin-top: 6px;
}

.agy-btn-footer {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 8px 0;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.2s;
  text-align: center;
}
.agy-btn-footer:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

/* === 标签页 2 & 3 分组小卡片与玻璃色块样式 === */
.agy-theme-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.agy-sub-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--we-sidebar-border, rgba(255, 255, 255, 0.08));
  border-radius: 10px;
  padding: 12px 14px;
}

.agy-sec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0;
  margin-bottom: 2px;
}

.agy-sec-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.agy-sec-title {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
}

.agy-sec-icons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.agy-icon-btn {
  font-size: 12px;
  color: #94a3b8;
  cursor: pointer;
  background: none;
  border: none;
  padding: 2px 4px;
  transition: color 0.15s;
}
.agy-icon-btn:hover {
  color: #ffffff;
}

.agy-color-swatches-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.agy-color-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.22);
  transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.agy-color-circle:hover {
  transform: scale(1.15);
}
.agy-color-circle.active {
  border: 2px solid var(--we-cyan);
  box-shadow: 0 0 8px rgba(34, 211, 238, 0.7);
}

.agy-color-none {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
}
.agy-color-none::after {
  content: "⊘";
  font-size: 13px;
  color: #cbd5e1;
}

.agy-link-custom {
  font-size: 12px;
  color: var(--we-cyan);
  cursor: pointer;
  margin-left: 2px;
}
.agy-link-custom:hover {
  text-decoration: underline;
}

.agy-text-input {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 7px 12px;
  font-size: 12px;
  color: #f8fafc;
  outline: none;
  transition: border-color 0.2s;
}
.agy-text-input:focus {
  border-color: var(--we-cyan);
}
.agy-text-input::placeholder {
  color: rgba(255, 255, 255, 0.25);
}

.agy-segmented-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.agy-seg-title {
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
}

.agy-seg-hint {
  font-size: 11px;
  color: var(--we-cyan-sub);
}

.agy-segmented-group {
  display: flex;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 3px;
  gap: 4px;
}

.agy-seg-btn {
  flex: 1;
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: #94a3b8;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}
.agy-seg-btn:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.05);
}
.agy-seg-btn.active {
  background: var(--we-cyan);
  color: #080d1a;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(34, 211, 238, 0.35);
}

/* === 壁纸属性微调视图 (Image 3) === */
.agy-appearance-section {
  display: flex;
  flex-direction: column;
  gap: 11px;
}
    `;
  }

  // 2. 挂载 DOM
  function mountDOM() {
    if (!document.body) return false;

    // 确保原生四大菜单栏 (Antigravity 工作区 视图 窗口) 与周边内容 100% 正常可见与交互
    const menuBar = document.querySelector('[data-testid="title-menu-bar"]');
    if (menuBar) {
      menuBar.style.display = '';
      menuBar.style.visibility = '';
      menuBar.style.opacity = '';
      if (menuBar.parentElement) {
        menuBar.parentElement.style.display = '';
        menuBar.parentElement.style.height = '';
        menuBar.parentElement.style.visibility = '';
      }
    }

    // 背景舞台
    let bgContainer = document.getElementById('agy-we-bg-container');
    if (!bgContainer) {
      bgContainer = document.createElement('div');
      bgContainer.id = 'agy-we-bg-container';

      const videoA = document.createElement('video');
      videoA.id = 'agy-we-video-a';
      videoA.className = 'agy-we-layer';
      videoA.crossOrigin = 'anonymous';
      videoA.loop = true;
      videoA.playsInline = true;
      videoA.muted = true;
      videoA.disablePictureInPicture = true;
      videoA.disableRemotePlayback = true;
      videoA.setAttribute('playsinline', '');
      videoA.setAttribute('disablepictureinpicture', '');
      videoA.setAttribute('disableremoteplayback', '');
      videoA.preload = 'none';
      bgContainer.appendChild(videoA);

      const videoB = document.createElement('video');
      videoB.id = 'agy-we-video-b';
      videoB.className = 'agy-we-layer';
      videoB.crossOrigin = 'anonymous';
      videoB.loop = true;
      videoB.playsInline = true;
      videoB.muted = true;
      videoB.disablePictureInPicture = true;
      videoB.disableRemotePlayback = true;
      videoB.setAttribute('playsinline', '');
      videoB.setAttribute('disablepictureinpicture', '');
      videoB.setAttribute('disableremoteplayback', '');
      videoB.preload = 'none';
      bgContainer.appendChild(videoB);

      const iframe = document.createElement('iframe');
      iframe.id = 'agy-we-iframe';
      iframe.className = 'agy-we-layer';
      bgContainer.appendChild(iframe);

      const imageLayer = document.createElement('img');
      imageLayer.id = 'agy-we-image';
      imageLayer.className = 'agy-we-layer';
      imageLayer.crossOrigin = 'anonymous';
      imageLayer.decoding = 'async';
      bgContainer.appendChild(imageLayer);

      document.body.prepend(bgContainer);
    }

    if (!document.getElementById('agy-we-scrim')) {
      const scrim = document.createElement('div');
      scrim.id = 'agy-we-scrim';
      bgContainer.appendChild(scrim);
    }

    // 悬浮顶栏 Mascot
    let mascot = document.getElementById('agy-mascot-avatar');
    if (!mascot) {
      mascot = document.createElement('div');
      mascot.id = 'agy-mascot-avatar';
      mascot.className = 'agy-mascot-badge';
      mascot.innerHTML = `
        <svg viewBox="0 0 36 36" width="22" height="22">
          <defs>
            <linearGradient id="topMGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#c084fc"/>
            </linearGradient>
          </defs>
          <circle cx="18" cy="18" r="16" fill="url(#topMGrad)" stroke="rgba(255,255,255,0.7)" stroke-width="1.5"/>
          <path d="M18 7 L20.5 14.5 L28 17 L20.5 19.5 L18 27 L15.5 19.5 L8 17 L15.5 14.5 Z" fill="#ffffff"/>
          <circle cx="18" cy="17" r="2.5" fill="#38bdf8"/>
        </svg>
        <span class="agy-kbd-tooltip" id="agy-mascot-tooltip"><span>展开侧边栏</span><kbd>Ctrl + Alt + B</kbd></span>
      `;
      mascot.addEventListener('click', toggleModal);
      document.body.appendChild(mascot);
    }

    // 右侧推挤停靠式液态玻璃壁纸侧边栏 (1:1 复刻 DSH 侧边栏与顶栏控制组)
    let modal = document.getElementById('agy-we-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'agy-we-modal';
      modal.innerHTML = `
        <div class="agy-drawer-resizer" id="agy-drawer-resizer" title="拖动调整侧边栏宽度"></div>
        <div class="agy-modal-window">
          <!-- 1. 顶部极简页签栏 -->
          <div class="agy-win-titlebar">
            <div class="agy-win-tabs">
              <div class="agy-win-tab">
                <span>壁纸</span>
                <span class="agy-win-tab-close" id="agy-btn-close-tab" title="收起侧边栏">✕</span>
              </div>
            </div>
            <div class="agy-win-actions">
              <span class="agy-save-toast" id="agy-save-toast">✓ 已保存</span>
              <button class="agy-win-btn" id="agy-btn-split-width" aria-label="切换宽窄分栏">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="2.5" width="12" height="11" rx="1.6"/>
                  <line x1="8" y1="2.5" x2="8" y2="13.5"/>
                </svg>
                <span class="agy-kbd-tooltip" id="agy-tip-split"><span>对半宽栏模式</span></span>
              </button>
              <button class="agy-win-btn" id="agy-btn-expand-full" aria-label="全屏浏览壁纸">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M5.5 2.5H3.5a1 1 0 0 0-1 1v2"/>
                  <path d="M10.5 2.5h2a1 1 0 0 1 1 1v2"/>
                  <path d="M5.5 13.5H3.5a1 1 0 0 1-1-1v-2"/>
                  <path d="M10.5 13.5h2a1 1 0 0 0 1-1v-2"/>
                </svg>
                <span class="agy-kbd-tooltip" id="agy-tip-expand"><span>全屏浏览壁纸</span></span>
              </button>
              <button class="agy-win-btn active" id="agy-btn-modal-close" aria-label="收起侧边栏">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="2.5" width="12" height="11" rx="1.6"/>
                  <line x1="10.5" y1="2.5" x2="10.5" y2="13.5"/>
                </svg>
                <span class="agy-kbd-tooltip" id="agy-tip-collapse"><span>收起侧边栏</span><kbd>Ctrl + Alt + B</kbd></span>
              </button>
            </div>
          </div>

          <!-- 2. 固定顶部控区：当前壁纸 + 快捷轮播 + 三段主导航 -->
          <div class="agy-drawer-header">
            <div class="agy-current-card">
              <img class="agy-current-avatar" id="agy-cur-avatar" alt="preview" decoding="async" />
              <div class="agy-current-info">
                <div class="agy-current-title" id="agy-cur-title">blue eyes anime girl</div>
                <div class="agy-current-sub" id="agy-cur-sub">场景 · 实时渲染 · 播放中</div>
              </div>
              <div class="agy-current-actions">
                <button class="agy-btn-action" id="agy-action-pause">暂停</button>
                <button class="agy-btn-action" id="agy-action-refresh">刷新</button>
                <button class="agy-btn-action" id="agy-action-clear">重置</button>
              </div>
            </div>

            <div class="agy-playlist-box">
              <div class="agy-playlist-row">
                <div class="agy-playlist-select-wrap">
                  <select class="agy-playlist-select" id="agy-playlist-select">
                    <option value="all">全部壁纸轮播</option>
                    <option value="video">仅动态视频轮播</option>
                    <option value="scene">仅交互场景 / 网页</option>
                  </select>
                </div>
                <button class="agy-btn-action" id="agy-action-next">下一张</button>
              </div>
              <div class="agy-autorotate-row">
                <div>
                  <div class="agy-autorotate-title">自动轮播</div>
                  <div class="agy-autorotate-hint">按当前轮播范围与间隔自动切换下一张</div>
                </div>
                <div class="agy-toggle" id="agy-autorotate-toggle">
                  <div class="agy-toggle-thumb"></div>
                </div>
              </div>
            </div>

            <div class="agy-main-tabs">
              <div class="agy-tab-item active" data-tab="wallpapers">壁纸</div>
              <div class="agy-tab-item" data-tab="appearance">外观</div>
              <div class="agy-tab-item" data-tab="playback">播放</div>
            </div>
          </div>

          <div class="agy-modal-body">
            <!-- 4. 标签页 1: 壁纸库 -->
            <div class="agy-tab-panel active" id="agy-panel-wallpapers">
              <div class="agy-search-filter-row">
                <div class="agy-search-input-wrap">
                  <input type="text" class="agy-search-input" id="agy-search-input" placeholder="搜索壁纸标题..." />
                </div>
                <div class="agy-filter-dropdowns">
                  <select class="agy-dropdown-select" id="agy-filter-type">
                    <option value="all">类型</option>
                    <option value="scene">场景</option>
                    <option value="video">视频</option>
                    <option value="web">网页</option>
                  </select>
                  <select class="agy-dropdown-select" id="agy-filter-sort">
                    <option value="default">排序</option>
                    <option value="title">按名称</option>
                    <option value="mtime">最新</option>
                  </select>
                </div>
              </div>

              <div class="agy-view-row">
                <div class="agy-view-toggle">
                  <div class="agy-view-btn" data-mode="list">列表</div>
                  <div class="agy-view-btn active" data-mode="card">卡片</div>
                </div>
                <span class="agy-wp-count" id="agy-wp-count"></span>
              </div>

              <!-- 4 列近正方形高密度壁纸卡片网格 -->
              <div class="agy-cards-grid" id="agy-cards-grid"></div>
            </div>

            <!-- 5. 标签页 2: 外观 - 玻璃 UI 与细节设置 -->
            <div class="agy-tab-panel" id="agy-panel-appearance">
              <div class="agy-theme-section">
                <!-- 细节分组卡片 -->
                <div class="agy-sub-card">
                  <div class="agy-sec-header">
                    <div class="agy-sec-title">细节</div>
                    <div class="agy-sec-icons">
                      <button class="agy-icon-btn" id="agy-btn-reset-details" title="重置细节">↺</button>
                    </div>
                  </div>
                  <div class="agy-slider-row">
                    <span class="agy-slider-label">边框</span>
                    <input type="range" class="agy-cyan-slider" id="agy-slider-border" min="0" max="100" value="35" />
                    <span class="agy-value-badge" id="agy-badge-border">35 %</span>
                  </div>
                  <div class="agy-slider-row">
                    <span class="agy-slider-label">侧边栏圆角</span>
                    <select class="agy-dropdown-select" id="agy-select-sidebar-radius" style="flex: 1;">
                      <option value="0px" selected>0px</option>
                      <option value="8px">8px</option>
                      <option value="12px">12px</option>
                      <option value="16px">16px</option>
                      <option value="24px">24px</option>
                    </select>
                    <button class="agy-icon-btn" id="agy-btn-reset-radius" title="重置圆角">↺</button>
                  </div>
                  <div class="agy-slider-row">
                    <span class="agy-slider-label">壁纸压暗遮罩</span>
                    <input type="range" class="agy-cyan-slider" id="agy-slider-scrim" min="0" max="75" value="0" />
                    <span class="agy-value-badge" id="agy-badge-scrim">0 %</span>
                  </div>
                </div>

                <!-- 玻璃 UI 分组卡片 -->
                <div class="agy-sub-card">
                  <div class="agy-sec-header">
                    <div class="agy-sec-title">玻璃 UI</div>
                    <div class="agy-sec-icons">
                      <button class="agy-icon-btn" id="agy-btn-reset-glass" title="重置玻璃 UI">↺</button>
                    </div>
                  </div>

                  <div class="agy-slider-row">
                    <span class="agy-slider-label">玻璃颜色</span>
                    <div class="agy-color-swatches-row" id="agy-glass-color-swatches">
                      <div class="agy-color-circle active" style="background: #0b1220;" data-color="#0b1220" title="深海藏青 (默认)"></div>
                      <div class="agy-color-circle" style="background: #ffffff;" data-color="#ffffff" title="冰霜白"></div>
                      <div class="agy-color-circle" style="background: #0f2936;" data-color="#0f2936" title="深海青"></div>
                      <div class="agy-color-circle" style="background: #38bdf8;" data-color="#38bdf8" title="天青蓝"></div>
                      <div class="agy-color-circle" style="background: #f472b6;" data-color="#f472b6" title="樱花粉"></div>
                      <div class="agy-color-circle" style="background: #fb923c;" data-color="#fb923c" title="落日橙"></div>
                      <div class="agy-color-circle" style="background: #fb7185;" data-color="#fb7185" title="绯红玫瑰"></div>
                      <div class="agy-color-circle" style="background: #0f172a;" data-color="#0f172a" title="极夜蓝"></div>
                      <label class="agy-link-custom" for="agy-glass-color-custom" style="cursor: pointer;">自定义<input type="color" id="agy-glass-color-custom" value="#0b1220" style="position: absolute; opacity: 0; width: 0; height: 0; pointer-events: none;" /></label>
                    </div>
                  </div>

                  <div class="agy-slider-row">
                    <span class="agy-slider-label">玻璃透明度</span>
                    <input type="range" class="agy-cyan-slider" id="agy-slider-glass-opacity" min="0" max="100" value="65" />
                    <span class="agy-value-badge" id="agy-badge-glass-opacity">65 %</span>
                  </div>

                  <div class="agy-slider-row">
                    <span class="agy-slider-label">雾化</span>
                    <input type="range" class="agy-cyan-slider" id="agy-slider-glass-blur" min="0" max="30" value="14" />
                    <span class="agy-value-badge" id="agy-badge-glass-blur">14 px</span>
                  </div>

                  <div class="agy-segmented-block">
                    <div class="agy-track-title">思考块 / 回复底板液态玻璃</div>
                    <div class="agy-track-hint">AI 回复底板三挡：关（轻量半透明）/ 液态玻璃 / 原生实底</div>
                    <div class="agy-segmented-group" id="agy-seg-thought">
                      <div class="agy-seg-btn active" data-val="off">关</div>
                      <div class="agy-seg-btn" data-val="liquid">液态玻璃</div>
                      <div class="agy-seg-btn" data-val="native">原生</div>
                    </div>
                  </div>

                  <div class="agy-track-row">
                    <div>
                      <div class="agy-track-title">左侧栏液态玻璃</div>
                      <div class="agy-track-hint">左侧栏与右侧壁纸面板同步跟随玻璃配方（颜色 / 透明度 / 雾化 / 边框 / 圆角）</div>
                    </div>
                    <div class="agy-toggle active" id="agy-toggle-left-bar">
                      <div class="agy-toggle-thumb"></div>
                    </div>
                  </div>

                  <div class="agy-track-row">
                    <div>
                      <div class="agy-track-title">标题栏液态玻璃</div>
                      <div class="agy-track-hint">双层顶栏跟随玻璃配方（玻璃颜色 / 透明度 / 雾化 / 边框）</div>
                    </div>
                    <div class="agy-toggle active" id="agy-toggle-title-bar">
                      <div class="agy-toggle-thumb"></div>
                    </div>
                  </div>

                  <div class="agy-track-row">
                    <div>
                      <div class="agy-track-title">亮色壁纸自动压暗</div>
                      <div class="agy-track-hint" id="agy-auto-dim-hint">壁纸亮度检测中，暗色壁纸保持原透度</div>
                    </div>
                    <div class="agy-toggle active" id="agy-toggle-auto-dim">
                      <div class="agy-toggle-thumb"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 6. 画面微调视图 (通过状态卡片「画面」按钮打开) -->
            <div class="agy-tab-panel" id="agy-panel-props">
              <div class="agy-sub-card">
                <div class="agy-sec-header">
                  <div class="agy-sec-title">画面微调</div>
                  <div class="agy-sec-icons">
                    <button class="agy-icon-btn" id="agy-btn-reset-props" title="重置画面参数">↺ 重置</button>
                    <button class="agy-icon-btn" id="agy-btn-props-back" title="返回">返回 ✕</button>
                  </div>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">壁纸模糊</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-blur" min="0" max="32" value="0" />
                  <span class="agy-value-badge" id="agy-badge-blur">0 px</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">亮度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-brightness" min="50" max="150" value="95" />
                  <span class="agy-value-badge" id="agy-badge-brightness">95 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">对比度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-contrast" min="50" max="150" value="110" />
                  <span class="agy-value-badge" id="agy-badge-contrast">110 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">饱和度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-saturation" min="0" max="250" value="115" />
                  <span class="agy-value-badge" id="agy-badge-saturation">115 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">水平偏移</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-posx" min="0" max="100" value="50" />
                  <span class="agy-value-badge" id="agy-badge-posx">50 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">垂直偏移</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-posy" min="0" max="100" value="50" />
                  <span class="agy-value-badge" id="agy-badge-posy">50 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">画面缩放</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-scale" min="50" max="200" value="100" />
                  <span class="agy-value-badge" id="agy-badge-scale">100 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">壁纸透明度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-opacity" min="0" max="100" value="0" />
                  <span class="agy-value-badge" id="agy-badge-opacity">0 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">暗化遮罩</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-darkness" min="0" max="100" value="12" />
                  <span class="agy-value-badge" id="agy-badge-darkness">12 %</span>
                </div>
              </div>
            </div>

            <!-- 7. 标签页 3: 播放配置（整合轮播列表与节能控制） -->
            <div class="agy-tab-panel" id="agy-panel-playback">
              <div class="agy-theme-section">
                <div class="agy-sub-card">
                  <div class="agy-sec-header">
                    <div class="agy-sec-title">播放与节能</div>
                  </div>
                  <div class="agy-track-row">
                    <div>
                      <div class="agy-track-title">失焦节能守卫</div>
                      <div class="agy-track-hint">离开焦点或最小化时挂起视频/WebGL渲染（0 占用）</div>
                    </div>
                    <div class="agy-toggle active" id="agy-guard-toggle">
                      <div class="agy-toggle-thumb"></div>
                    </div>
                  </div>

                  <div class="agy-segmented-block">
                    <div class="agy-seg-title">画面自适应方式</div>
                    <div class="agy-segmented-group" id="agy-seg-fit">
                      <div class="agy-seg-btn active" data-val="cover">居中填充 (Cover)</div>
                      <div class="agy-seg-btn" data-val="contain">完整显示 (Contain)</div>
                    </div>
                  </div>

                  <div class="agy-segmented-block">
                    <div class="agy-seg-title">播放速度</div>
                    <div class="agy-segmented-group" id="agy-seg-speed">
                      <div class="agy-seg-btn" data-val="0.75">0.75x</div>
                      <div class="agy-seg-btn active" data-val="1.0">1.0x</div>
                      <div class="agy-seg-btn" data-val="1.25">1.25x</div>
                      <div class="agy-seg-btn" data-val="1.5">1.5x</div>
                    </div>
                  </div>

                  <div class="agy-segmented-block">
                    <div class="agy-seg-title">场景帧率上限（WebGL）</div>
                    <div class="agy-seg-hint">核显推荐 30 FPS 省电流畅，减少 GPU 占用与风扇噪音</div>
                    <div class="agy-segmented-group" id="agy-seg-scene-fps">
                      <div class="agy-seg-btn active" data-val="30">30 FPS 省电</div>
                      <div class="agy-seg-btn" data-val="60">60 FPS 高刷</div>
                    </div>
                  </div>
                </div>

                <div class="agy-sub-card">
                  <div class="agy-sec-header">
                    <div class="agy-sec-title">轮播间隔</div>
                  </div>
                  <div class="agy-segmented-block">
                    <div class="agy-seg-hint">顶部快捷条可直接选择轮播范围、切下一张与开关自动轮播</div>
                    <div class="agy-segmented-group" id="agy-seg-interval">
                      <div class="agy-seg-btn" data-val="5">5 分钟</div>
                      <div class="agy-seg-btn active" data-val="15">15 分钟</div>
                      <div class="agy-seg-btn" data-val="30">30 分钟</div>
                      <div class="agy-seg-btn" data-val="60">60 分钟</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          <!-- 8. 底部贴底常驻：声音控制 + 通栏画面微调/壁纸引擎设置入口 -->
          <div class="agy-drawer-footer">
            <div class="agy-sound-section">
              <div class="agy-section-title">声音</div>
              <div class="agy-slider-row">
                <span class="agy-slider-label" style="width: 44px;">音量</span>
                <input type="range" class="agy-cyan-slider" id="agy-slider-volume" min="0" max="100" value="0" />
                <span class="agy-value-badge" id="agy-badge-volume">0 %</span>
              </div>
              <div class="agy-track-row">
                <div>
                  <div class="agy-track-title">壁纸音轨</div>
                  <div class="agy-track-hint">关闭=静音 (保留音量数值) · 开启时音量 0 自动 50%</div>
                </div>
                <div class="agy-toggle" id="agy-track-toggle">
                  <div class="agy-toggle-thumb"></div>
                </div>
              </div>
            </div>
            <button class="agy-btn-footer" id="agy-we-btn-props" title="打开画面微调参数">壁纸引擎设置 ›</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      bindModalEvents();
    }

    // 若热刷新保留了旧节点，清理可能残留的历史内联 top/left，统一交由 CSS 变量控制
    if (mascot) {
      mascot.style.removeProperty('top');
      mascot.style.removeProperty('left');
    }
    if (modal) {
      modal.style.removeProperty('top');
    }
    ensureLayoutWatchers();
    applyDrawerLayoutVars();

    return true;
  }

  // 3. 推挤式右侧停靠侧边栏状态、顶栏动态几何与 Mascot 安全位置计算
  const DRAWER_WIDTH_KEY = 'agy_we_drawer_width';
  const DRAWER_OPEN_KEY = 'agy_we_drawer_open';
  const DEFAULT_DRAWER_WIDTH = 468;
  const _layoutVarCache = Object.create(null);

  function setCssVarIfChanged(root, name, val) {
    if (_layoutVarCache[name] === val && root.style.getPropertyValue(name) === val) return;
    _layoutVarCache[name] = val;
    root.style.setProperty(name, val);
  }

  function detectTopbarMetrics() {
    const legacyMenuBar = document.querySelector('[data-testid="title-menu-bar"]');
    if (legacyMenuBar) {
      return { height: 36, mascotTop: 5, isLegacy: true };
    }
    const cwc = document.querySelector('[data-testid="custom-window-controls"]');
    const header = document.querySelector('[data-main-content-header]');
    const rawH = (cwc ? cwc.getBoundingClientRect().height : 0)
      || (header ? header.getBoundingClientRect().height : 0)
      || 46;
    const h = Math.max(36, Math.min(56, Math.round(rawH) || 46));
    return { height: h, mascotTop: Math.round((h - 24) / 2), isLegacy: false };
  }

  function isElementVisibleInTopbar(el, topbarH) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    if (r.bottom <= 0 || r.top >= topbarH + 8) return null;
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null;
    return r;
  }

  function computeMascotSafeLeft(topbarH, clampedW, isDrawerOpen, isDrawerExpanded) {
    const vw = window.innerWidth || 1280;
    const MASCOT_HALF = 12;
    const MIN_GAP = 28;
    const PAD = 8;
    const obstacles = [[0, 8], [vw - 8, vw]];

    const pushEl = (el) => {
      const r = isElementVisibleInTopbar(el, topbarH);
      if (r) obstacles.push([Math.max(0, r.left - PAD), Math.min(vw, r.right + PAD)]);
    };

    // 左上角 Logo / 侧栏开关 / 前进后退 / 搜索按钮
    const leftCluster = document.querySelector('.agy-inset-shell > div.absolute.left-0.top-0');
    if (leftCluster) {
      pushEl(leftCluster);
    } else {
      pushEl(document.querySelector('[data-testid="app-logo-menu-trigger"]'));
      pushEl(document.querySelector('[data-testid="sidebar-toggle"]'));
      pushEl(document.querySelector('[data-testid="sidebar-search-button"]'));
    }

    // 左侧旧版菜单栏兼容
    document.querySelectorAll('[data-testid="title-menu-bar"] button').forEach(pushEl);

    // 标题面包屑胶囊与主顶栏按钮
    document.querySelectorAll('[data-testid="breadcrumb-segment"]').forEach(pushEl);
    document.querySelectorAll('[data-main-content-header] button:not([data-testid="breadcrumb-segment"])').forEach(pushEl);

    // 用量胶囊与 pane-titlebar-toolbar 内实际可见项
    pushEl(document.getElementById('ag-usage-monitor-capsule'));
    const toolbar = document.querySelector('[data-testid="pane-titlebar-toolbar"]');
    if (toolbar) {
      toolbar.querySelectorAll('button, [data-testid="breadcrumb-segment"], #ag-usage-monitor-capsule').forEach(pushEl);
    }

    // 副栏标签条可见元素
    const sideStrip = document.querySelector('[data-side-panel-strip]');
    if (sideStrip && isElementVisibleInTopbar(sideStrip, topbarH)) {
      sideStrip.querySelectorAll('button, [role="tab"], a').forEach(pushEl);
    }

    // 右侧固定按钮（切换副栏）与自定义窗口控制按钮（最小化/最大化/关闭）
    pushEl(document.querySelector('[data-testid="toggle-aux-sidebar"]'));
    pushEl(document.querySelector('[data-testid="custom-window-controls"]'));
    pushEl(document.querySelector('[data-testid="window-controls-reserve"]'));

    // 合并重叠障碍区间并求可用空隙
    obstacles.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const seg of obstacles) {
      if (!merged.length || seg[0] > merged[merged.length - 1][1]) {
        merged.push([seg[0], seg[1]]);
      } else if (seg[1] > merged[merged.length - 1][1]) {
        merged[merged.length - 1][1] = seg[1];
      }
    }

    const freeGaps = [];
    for (let i = 0; i < merged.length - 1; i++) {
      const a = merged[i][1];
      const b = merged[i + 1][0];
      if (b - a >= MIN_GAP) {
        freeGaps.push({ a, b, w: b - a });
      }
    }

    const preferredX = (isDrawerOpen && !isDrawerExpanded)
      ? Math.round(vw - clampedW / 2 - 68)
      : Math.round(vw / 2);

    if (!freeGaps.length) {
      return preferredX;
    }

    // 优先落在包含目标位置的空隙内
    const containing = freeGaps.find(g => preferredX >= g.a + MASCOT_HALF && preferredX <= g.b - MASCOT_HALF);
    if (containing) {
      return Math.round(preferredX);
    }

    // 否则在宽度足够的空隙里挑选最接近目标位置的一个
    const comfortable = freeGaps.filter(g => g.w >= 36);
    const pool = comfortable.length ? comfortable : freeGaps;
    let best = pool[0];
    let bestDist = Infinity;
    for (const g of pool) {
      const mid = (g.a + g.b) / 2;
      const dist = Math.abs(mid - preferredX);
      if (dist < bestDist) {
        bestDist = dist;
        best = g;
      }
    }
    return Math.round((best.a + best.b) / 2);
  }

  let layoutRafId = 0;
  let layoutSettleTimer = null;
  function scheduleDrawerLayoutVars(withSettle = false) {
    if (!layoutRafId) {
      layoutRafId = requestAnimationFrame(() => {
        layoutRafId = 0;
        applyDrawerLayoutVars();
      });
    }
    if (withSettle) {
      if (layoutSettleTimer) clearTimeout(layoutSettleTimer);
      layoutSettleTimer = setTimeout(() => {
        layoutSettleTimer = null;
        applyDrawerLayoutVars();
      }, 280);
    }
  }

  function ensureLayoutWatchers() {
    window.__AGY_WE_SCHEDULE_LAYOUT__ = scheduleDrawerLayoutVars;
    window.__AGY_WE_APPLY_LAYOUT__ = applyDrawerLayoutVars;
    window.__AGY_WE_TOGGLE_SIDEBAR__ = toggleModal;
    if (!window.__AGY_WE_RESIZE_BOUND__) {
      window.__AGY_WE_RESIZE_BOUND__ = true;
      window.addEventListener('resize', () => {
        if (window.__AGY_WE_SCHEDULE_LAYOUT__) window.__AGY_WE_SCHEDULE_LAYOUT__(false);
        else if (window.__AGY_WE_APPLY_LAYOUT__) window.__AGY_WE_APPLY_LAYOUT__();
      }, { passive: true });
    }
    if (!window.__AGY_WE_LAYOUT_WATCH_BOUND__) {
      window.__AGY_WE_LAYOUT_WATCH_BOUND__ = true;
      document.addEventListener('click', (ev) => {
        const t = ev.target && ev.target.closest ? ev.target.closest('[data-testid="sidebar-toggle"], [data-testid="toggle-aux-sidebar"], [data-testid="toggle-overview-panel"]') : null;
        if (t && window.__AGY_WE_SCHEDULE_LAYOUT__) {
          window.__AGY_WE_SCHEDULE_LAYOUT__(true);
        }
      }, true);
      document.addEventListener('transitionend', (ev) => {
        if ((ev.propertyName === 'padding-right' || ev.propertyName === 'margin-left' || ev.propertyName === 'width') &&
            ev.target && ev.target.matches && ev.target.matches('.agy-sheet, [data-testid="sidebar-split"] > div')) {
          if (window.__AGY_WE_SCHEDULE_LAYOUT__) window.__AGY_WE_SCHEDULE_LAYOUT__(false);
        }
      }, true);
    }
  }

  function getSavedDrawerWidth() {
    try {
      const n = Number(localStorage.getItem(DRAWER_WIDTH_KEY));
      if (Number.isFinite(n) && n >= 340 && n <= 820) return Math.round(n);
    } catch (_) {}
    return DEFAULT_DRAWER_WIDTH;
  }

  function applyDrawerLayoutVars() {
    const root = document.documentElement;
    if (!root) return;

    const topbar = detectTopbarMetrics();
    setCssVarIfChanged(root, '--we-topbar-h', `${topbar.height}px`);
    setCssVarIfChanged(root, '--we-mascot-top', `${topbar.mascotTop}px`);

    const leftNav = document.querySelector('[role="navigation"][aria-label="侧边栏"], [role="navigation"][aria-label="Sidebar"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar');
    const leftW = leftNav ? Math.round(leftNav.getBoundingClientRect().width) : 0;
    setCssVarIfChanged(root, '--we-left-sidebar-w', `${leftW}px`);

    const availW = Math.max(360, window.innerWidth - leftW);
    const desiredW = state.drawerWideMode
      ? Math.max(468, Math.round(availW * 0.5))
      : (Number(state.drawerWidth) || getSavedDrawerWidth());
    const maxSafeW = Math.max(340, Math.min(780, Math.round(availW * 0.62)));
    const clampedW = Math.max(340, Math.min(maxSafeW, desiredW));
    setCssVarIfChanged(root, '--we-sidebar-dock-w', `${clampedW}px`);

    const safeMascotX = computeMascotSafeLeft(topbar.height, clampedW, !!state.modalOpen, !!state.drawerExpanded);
    setCssVarIfChanged(root, '--we-mascot-left', `${safeMascotX}px`);

    const splitBtn = document.getElementById('agy-btn-split-width');
    const tipSplit = document.getElementById('agy-tip-split');
    if (splitBtn) splitBtn.classList.toggle('active', !!state.drawerWideMode && !state.drawerExpanded);
    if (tipSplit) tipSplit.innerHTML = `<span>${state.drawerWideMode ? '恢复标准侧栏' : '对半宽栏模式'}</span>`;

    const expandBtn = document.getElementById('agy-btn-expand-full');
    const tipExpand = document.getElementById('agy-tip-expand');
    if (expandBtn) expandBtn.classList.toggle('active', !!state.drawerExpanded);
    if (tipExpand) tipExpand.innerHTML = `<span>${state.drawerExpanded ? '还原侧边栏' : '全屏浏览壁纸'}</span>`;

    const collapseBtn = document.getElementById('agy-btn-modal-close');
    if (collapseBtn) collapseBtn.classList.toggle('active', !!state.modalOpen && !state.drawerExpanded);

    const mascotTip = document.getElementById('agy-mascot-tooltip');
    if (mascotTip) {
      mascotTip.innerHTML = `<span>${state.modalOpen ? '收起侧边栏' : '展开侧边栏'}</span><kbd>Ctrl + Alt + B</kbd>`;
    }
  }

  let drawerCleanupTimer = null;

  function setDrawerOpen(nextOpen, persist = true) {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;
    state.modalOpen = !!nextOpen;
    if (!state.modalOpen) {
      state.drawerExpanded = false;
    }
    modal.classList.toggle('visible', state.modalOpen);
    document.body.classList.toggle('agy-we-sidebar-open', state.modalOpen && !state.drawerExpanded);
    document.body.classList.toggle('agy-we-sidebar-expanded', state.modalOpen && !!state.drawerExpanded);
    applyDrawerLayoutVars();
    scheduleDrawerLayoutVars(true);

    if (drawerCleanupTimer) {
      clearTimeout(drawerCleanupTimer);
      drawerCleanupTimer = null;
    }

    if (state.modalOpen) {
      syncAppearanceControls();
      renderCards();
    } else {
      // 收起侧边栏 20 秒后自动释放大批量已挂载卡片与缩略图缓存，为 8GB 内存设备减负
      drawerCleanupTimer = setTimeout(() => {
        drawerCleanupTimer = null;
        if (state.modalOpen) return;
        const grid = document.getElementById('agy-cards-grid');
        if (grid && grid.childElementCount > 48) {
          grid.textContent = '';
          cardRenderState.key = '';
          cardRenderState.items = [];
          cardRenderState.renderedCount = 0;
        }
      }, 20000);
    }
    if (persist) {
      try {
        localStorage.setItem(DRAWER_OPEN_KEY, state.modalOpen ? '1' : '0');
      } catch (_) {}
    }
  }

  function toggleModal() {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;
    const isCurrentlyVisible = modal.classList.contains('visible');
    setDrawerOpen(!isCurrentlyVisible, true);
  }

  function toggleDrawerWideMode() {
    if (!state.modalOpen) setDrawerOpen(true, true);
    state.drawerExpanded = false;
    state.drawerWideMode = !state.drawerWideMode;
    document.body.classList.add('agy-we-sidebar-open');
    document.body.classList.remove('agy-we-sidebar-expanded');
    applyDrawerLayoutVars();
  }

  function toggleDrawerExpanded() {
    if (!state.modalOpen) setDrawerOpen(true, true);
    state.drawerExpanded = !state.drawerExpanded;
    document.body.classList.toggle('agy-we-sidebar-open', !state.drawerExpanded);
    document.body.classList.toggle('agy-we-sidebar-expanded', !!state.drawerExpanded);
    applyDrawerLayoutVars();
  }

  // 4. 标签页与壁纸属性视图切换
  function switchTab(tabKey) {
    state.currentTab = tabKey;
    state.isPropsView = false;
    const propsBtn = document.getElementById('agy-we-btn-props');
    if (propsBtn) {
      propsBtn.classList.remove('active');
      propsBtn.textContent = '壁纸引擎设置 ›';
    }

    document.querySelectorAll('.agy-main-tabs .agy-tab-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabKey);
    });

    const pWp = document.getElementById('agy-panel-wallpapers');
    const pApp = document.getElementById('agy-panel-appearance');
    const pPlay = document.getElementById('agy-panel-playback');
    const pProps = document.getElementById('agy-panel-props');

    if (pWp) pWp.classList.toggle('active', tabKey === 'wallpapers');
    if (pApp) pApp.classList.toggle('active', tabKey === 'appearance');
    if (pPlay) pPlay.classList.toggle('active', tabKey === 'playback');
    if (pProps) pProps.classList.remove('active');
  }

  function togglePropsView() {
    state.isPropsView = !state.isPropsView;
    const propsBtn = document.getElementById('agy-we-btn-props');
    if (propsBtn) {
      propsBtn.classList.toggle('active', state.isPropsView);
      propsBtn.textContent = state.isPropsView ? '‹ 返回壁纸列表' : '壁纸引擎设置 ›';
    }

    const pWp = document.getElementById('agy-panel-wallpapers');
    const pApp = document.getElementById('agy-panel-appearance');
    const pPlay = document.getElementById('agy-panel-playback');
    const pProps = document.getElementById('agy-panel-props');

    if (state.isPropsView) {
      if (pWp) pWp.classList.remove('active');
      if (pApp) pApp.classList.remove('active');
      if (pPlay) pPlay.classList.remove('active');
      if (pProps) pProps.classList.add('active');
    } else {
      switchTab(state.currentTab);
    }
  }

  function updateSliderFill(slider) {
    if (!slider) return;
    const min = parseFloat(slider.min) || 0;
    const max = parseFloat(slider.max) || 100;
    const val = parseFloat(slider.value) || 0;
    const pct = ((val - min) / (max - min)) * 100;
    slider.style.background = `linear-gradient(to right, #22d3ee 0%, #22d3ee ${pct}%, rgba(255, 255, 255, 0.18) ${pct}%, rgba(255, 255, 255, 0.18) 100%)`;
  }

  function applyFilters() {
    const bgContainer = document.getElementById('agy-we-bg-container');
    if (!bgContainer) return;

    const blur = Number(state.config.blur) || 0;
    const brightness = state.config.brightness !== undefined ? Number(state.config.brightness) : 100;
    const contrast = state.config.contrast !== undefined ? Number(state.config.contrast) : 100;
    const saturation = state.config.saturation !== undefined ? Number(state.config.saturation) : 100;
    const scale = state.config.scale !== undefined ? Number(state.config.scale) : 100;
    const posX = state.config.posX !== undefined ? Number(state.config.posX) : 50;
    const posY = state.config.posY !== undefined ? Number(state.config.posY) : 50;
    const opacityPct = Number(state.config.opacity) || 0;

    // 硬件 Video Overlay 零拷贝直通优化：
    // 只要未修改模糊/对比度/饱和度且亮度 <= 100%，用纯色遮罩压暗替代 CSS filter: brightness(...)，
    // 保持 bgContainer.style.filter = 'none'，避免 Chromium 退化到全屏 3D 离屏滤镜合成。
    const onlyDimming = blur === 0 && contrast === 100 && saturation === 100 && brightness <= 100;
    let nextDimAlpha = 0;
    const filterParts = [];
    if (onlyDimming) {
      nextDimAlpha = Math.max(0, Math.min(0.6, (100 - brightness) / 100));
    } else {
      if (blur !== 0) filterParts.push(`blur(${blur}px)`);
      if (brightness !== 100) filterParts.push(`brightness(${brightness}%)`);
      if (contrast !== 100) filterParts.push(`contrast(${contrast}%)`);
      if (saturation !== 100) filterParts.push(`saturate(${saturation}%)`);
    }

    const prevDimAlpha = state.brightnessDimAlpha || 0;
    state.brightnessDimAlpha = nextDimAlpha;
    if (Math.abs(prevDimAlpha - nextDimAlpha) > 0.001) {
      applyAppearance();
    }

    bgContainer.style.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';
    bgContainer.style.opacity = opacityPct > 0 ? String(1 - opacityPct / 100) : '1';
    const isDefaultTransform = scale === 100 && posX === 50 && posY === 50;
    bgContainer.style.transform = isDefaultTransform
      ? 'none'
      : `scale(${scale / 100}) translate(${posX - 50}%, ${posY - 50}%)`;

    // 清理子图层上可能残留的历史内联 opacity / filter
    const layers = bgContainer.querySelectorAll('.agy-we-layer');
    layers.forEach(l => {
      if (l.style.filter) l.style.filter = '';
      if (l.style.opacity) l.style.opacity = '';
      if (l.style.transform) l.style.transform = '';
    });
  }

  function hexToRgb(hex) {
    const clean = String(hex || '').trim().replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 11, g: 18, b: 32 };
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
    };
  }

  let saveConfigTimer = null;
  let saveToastTimer = null;
  let hasPendingConfigSync = false;

  function buildConfigPayload() {
    return {
      ...state.config,
      saturate: state.config.saturation,
      glassAlpha: state.config.glassOpacity,
    };
  }

  function showSavedToast() {
    const toast = document.getElementById('agy-save-toast');
    if (!toast) return;
    toast.classList.add('visible');
    if (saveToastTimer) {
      clearTimeout(saveToastTimer);
    }
    saveToastTimer = setTimeout(() => {
      toast.classList.remove('visible');
      saveToastTimer = null;
    }, 1500);
  }

  function pushConfigToServer(showToast = true) {
    const payload = buildConfigPayload();
    fetch(`${SERVER_URL}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then((resp) => {
        if (resp && resp.ok) {
          hasPendingConfigSync = false;
          if (showToast) showSavedToast();
        }
      })
      .catch(() => {});
  }

  function saveConfigSnapshot(immediate = false, showToast = true) {
    state.config.updatedAt = Date.now();
    const payload = buildConfigPayload();
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}

    hasPendingConfigSync = true;
    if (saveConfigTimer) {
      clearTimeout(saveConfigTimer);
      saveConfigTimer = null;
    }
    if (immediate) {
      pushConfigToServer(showToast);
    } else {
      saveConfigTimer = setTimeout(() => {
        saveConfigTimer = null;
        pushConfigToServer(showToast);
      }, 150);
    }
  }

  function flushPendingConfigOnUnload() {
    if (!hasPendingConfigSync && !saveConfigTimer) return;
    if (saveConfigTimer) {
      clearTimeout(saveConfigTimer);
      saveConfigTimer = null;
    }
    const payloadStr = JSON.stringify(buildConfigPayload());
    let sent = false;
    try {
      if (navigator.sendBeacon) {
        sent = navigator.sendBeacon(
          `${SERVER_URL}/api/config`,
          new Blob([payloadStr], { type: 'application/json' })
        );
      }
    } catch (_) {}
    if (!sent) {
      try {
        fetch(`${SERVER_URL}/api/config`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payloadStr,
          keepalive: true,
        }).catch(() => {});
      } catch (_) {}
    }
    hasPendingConfigSync = false;
  }

  if (!window.__AGY_WE_UNLOAD_BOUND__) {
    window.__AGY_WE_UNLOAD_BOUND__ = true;
    window.addEventListener('beforeunload', flushPendingConfigOnUnload);
    window.addEventListener('pagehide', flushPendingConfigOnUnload);
  }

  function applyPlaybackSettings() {
    const fitMode = state.config.fit === 'contain' ? 'contain' : 'cover';
    const rate = Number(state.config.playbackRate);
    const playbackRate = Number.isFinite(rate) && rate > 0 ? rate : 1.0;
    const isMuted = state.config.muted !== false;
    const volNum = Number(state.config.volume);
    const volume = Number.isFinite(volNum) ? Math.max(0, Math.min(1, volNum / 100)) : 0;

    ['agy-we-video-a', 'agy-we-video-b', 'agy-we-image'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.style.setProperty('object-fit', fitMode, 'important');
      }
    });

    ['agy-we-video-a', 'agy-we-video-b'].forEach((id) => {
      const vid = document.getElementById(id);
      if (!vid) return;
      vid.muted = isMuted;
      vid.volume = volume;
      try {
        if (Math.abs(vid.playbackRate - playbackRate) > 0.01) {
          vid.playbackRate = playbackRate;
        }
      } catch (_) {}
    });
  }

  function getPlaylistCandidates() {
    const all = state.wallpapers || [];
    const mode = state.config.playlistMode || 'all';
    if (mode === 'video') {
      const vids = all.filter(w => w.hasVideo);
      return vids.length > 0 ? vids : all;
    }
    if (mode === 'scene') {
      const scenes = all.filter(w => !w.hasVideo);
      return scenes.length > 0 ? scenes : all;
    }
    return all;
  }

  function playNextInPlaylist() {
    const list = getPlaylistCandidates();
    if (!list || list.length === 0) return;
    const curIdx = list.findIndex(w => String(w.id) === String(state.config.activeId));
    const nextItem = list[(curIdx + 1) % list.length];
    if (nextItem) {
      applyWallpaperById(nextItem.id, true);
    }
  }

  let autoRotateTimer = null;
  function resetAutoRotateTimer() {
    if (autoRotateTimer) {
      clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
    if (!state.config.autoRotate) return;
    const mins = Number(state.config.autoRotateInterval);
    const validMins = Number.isFinite(mins) && mins > 0 ? mins : 15;
    autoRotateTimer = setInterval(() => {
      if (!state.manualPaused) {
        playNextInPlaylist();
      }
    }, validMins * 60 * 1000);
  }

  // 4.5 壁纸感知亮度采样与智能控光
  const SAMPLE_W = 32;
  const SAMPLE_H = 18;
  let sampleCanvas = null;
  let sampleCtx = null;
  let lastSampleTimestamp = 0;
  let lastSampleWallpaperId = null;
  let sampleRescheduleTimer = null;

  function computeLightBoost(luma) {
    if (luma === null || !Number.isFinite(luma) || luma <= 95) return 0;
    if (luma >= 210) return 1;
    return +((luma - 95) / (210 - 95)).toFixed(3);
  }

  function sampleMediaLuminance(mediaEl) {
    if (!mediaEl) return null;
    try {
      const tag = String(mediaEl.tagName || '').toUpperCase();
      if (tag === 'VIDEO') {
        if (mediaEl.readyState < 2 || !mediaEl.videoWidth || !mediaEl.videoHeight) return null;
      } else if (tag === 'IMG') {
        if (!mediaEl.complete || !mediaEl.naturalWidth || !mediaEl.naturalHeight) return null;
      } else {
        return null;
      }

      if (!sampleCanvas) {
        sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = SAMPLE_W;
        sampleCanvas.height = SAMPLE_H;
        sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      }
      if (!sampleCtx) return null;

      sampleCtx.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
      sampleCtx.drawImage(mediaEl, 0, 0, SAMPLE_W, SAMPLE_H);
      const data = sampleCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
      if (!data || data.length === 0) return null;

      let sum = 0;
      const pixels = SAMPLE_W * SAMPLE_H;
      for (let i = 0; i < data.length; i += 4) {
        sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      }
      return +(sum / pixels).toFixed(1);
    } catch (_) {
      return null;
    }
  }

  function updateAutoDimHint() {
    const hintEl = document.getElementById('agy-auto-dim-hint');
    if (!hintEl) return;
    const autoDim = state.config.autoDimBright !== false;
    const luma = state.measuredLuminance;
    if (!autoDim) {
      hintEl.textContent = luma !== null
        ? `已关闭自动压暗（当前亮度 L=${Math.round(luma)}）`
        : '已关闭自动压暗，按当前手动透明度渲染';
      return;
    }
    if (luma === null) {
      hintEl.textContent = '壁纸亮度检测中，暗色壁纸保持原透度';
    } else if (state.lightBoost > 0) {
      hintEl.textContent = `当前壁纸偏亮（L=${Math.round(luma)}），已自动补强对比度`;
    } else {
      hintEl.textContent = `当前壁纸偏暗（L=${Math.round(luma)}），保持原透度`;
    }
  }

  function updateMeasuredLuminance(luma) {
    state.measuredLuminance = (luma !== null && Number.isFinite(luma)) ? luma : null;
    state.lightBoost = computeLightBoost(state.measuredLuminance);
    applyAppearance();
    updateAutoDimHint();
  }

  function sampleActiveWallpaperLuminance(preferredEl, wallpaperId) {
    const targetId = wallpaperId !== undefined ? String(wallpaperId) : String(state.currentPlayingId || state.config.activeId || '');
    const luma = sampleMediaLuminance(preferredEl);
    if (luma !== null) {
      lastSampleTimestamp = Date.now();
      lastSampleWallpaperId = targetId;
      updateMeasuredLuminance(luma);
      return;
    }

    // 若视频/iframe 不可直接像素采样，安全降级采样当前壁纸高清帧/预览图
    const activeWp = (state.wallpapers || []).find(w => String(w.id) === targetId);
    const fallbackSrc = activeWp
      ? `${SERVER_URL}${activeWp.hasScenePkg ? `/media/frame/${activeWp.id}` : activeWp.previewUrl}`
      : (targetId ? `${SERVER_URL}/media/preview/${targetId}` : '');
    if (!fallbackSrc) {
      updateMeasuredLuminance(null);
      return;
    }

    try {
      const probe = new Image();
      probe.crossOrigin = 'anonymous';
      probe.onload = () => {
        if (String(state.currentPlayingId || state.config.activeId || '') !== targetId) return;
        const imgLuma = sampleMediaLuminance(probe);
        if (imgLuma !== null) {
          lastSampleTimestamp = Date.now();
          lastSampleWallpaperId = targetId;
          updateMeasuredLuminance(imgLuma);
        }
      };
      probe.onerror = () => {};
      probe.src = fallbackSrc;
    } catch (_) {}
  }

  function scheduleLuminanceSample(preferredEl, genSnapshot, wallpaperId) {
    const targetId = wallpaperId !== undefined ? String(wallpaperId) : String(state.currentPlayingId || state.config.activeId || '');
    if (lastSampleWallpaperId === targetId && state.measuredLuminance !== null) {
      return;
    }
    sampleActiveWallpaperLuminance(preferredEl, targetId);
    if (sampleRescheduleTimer) {
      clearTimeout(sampleRescheduleTimer);
      sampleRescheduleTimer = null;
    }
    sampleRescheduleTimer = setTimeout(() => {
      sampleRescheduleTimer = null;
      if (genSnapshot !== undefined && genSnapshot !== switchGeneration) return;
      if (lastSampleWallpaperId === targetId && state.measuredLuminance !== null) return;
      const vidA = document.getElementById('agy-we-video-a');
      const vidB = document.getElementById('agy-we-video-b');
      const imgLayer = document.getElementById('agy-we-image');
      const activeEl = (vidA && vidA.classList.contains('active'))
        ? vidA
        : ((vidB && vidB.classList.contains('active'))
          ? vidB
          : ((imgLayer && imgLayer.classList.contains('active')) ? imgLayer : preferredEl));
      sampleActiveWallpaperLuminance(activeEl, targetId);
    }, 800);
  }

  function applyAppearance() {
    const root = document.documentElement;
    if (!root) return;

    const glassColor = state.config.glassColor || APPEARANCE_DEFAULTS.glassColor;
    const glassOpacity = Number.isFinite(Number(state.config.glassOpacity))
      ? Math.max(0, Math.min(100, Number(state.config.glassOpacity)))
      : APPEARANCE_DEFAULTS.glassOpacity;
    const glassBlur = Number.isFinite(Number(state.config.glassBlur))
      ? Math.max(0, Math.min(30, Number(state.config.glassBlur)))
      : APPEARANCE_DEFAULTS.glassBlur;
    const borderOpacity = Number.isFinite(Number(state.config.borderOpacity))
      ? Math.max(0, Math.min(100, Number(state.config.borderOpacity)))
      : APPEARANCE_DEFAULTS.borderOpacity;
    const thoughtMode = state.config.thoughtMode || APPEARANCE_DEFAULTS.thoughtMode;
    const leftBarGlass = state.config.leftBarGlass !== false;
    const titleBarGlass = state.config.titleBarGlass !== false;
    const sidebarRadius = state.config.sidebarRadius || APPEARANCE_DEFAULTS.sidebarRadius;
    const autoDimBright = state.config.autoDimBright !== false;
    const scrimPct = Number.isFinite(Number(state.config.scrimOpacity))
      ? Math.max(0, Math.min(75, Number(state.config.scrimOpacity)))
      : APPEARANCE_DEFAULTS.scrimOpacity;

    const rawBoost = Number.isFinite(state.lightBoost) ? Math.max(0, Math.min(1, state.lightBoost)) : 0;
    const effectiveBoost = autoDimBright ? rawBoost : 0;

    const { r, g, b } = hexToRgb(glassColor);
    const isDefaultTint = String(glassColor).toLowerCase() === '#0b1220';
    const tintLuminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const isBrightTint = tintLuminance > 72;

    // 暗色模式防洗白保护：无论壁纸明暗，纯白/高亮度玻璃色仅最多混入 12% 到深海暗底 (#0a1220)，严防白字被洗白发糊
    const brightMix = 0.12;
    const safeR = isBrightTint ? Math.round(10 * (1 - brightMix) + r * brightMix) : r;
    const safeG = isBrightTint ? Math.round(18 * (1 - brightMix) + g * brightMix) : g;
    const safeB = isBrightTint ? Math.round(32 * (1 - brightMix) + b * brightMix) : b;

    const topR = isDefaultTint ? 8 : (isBrightTint ? 10 : Math.round(safeR * 0.85));
    const topG = isDefaultTint ? 14 : (isBrightTint ? 16 : Math.round(safeG * 0.85));
    const topB = isDefaultTint ? 26 : (isBrightTint ? 28 : Math.round(safeB * 0.88));
    const aiR = (isDefaultTint || isBrightTint) ? 10 : safeR;
    const aiG = (isDefaultTint || isBrightTint) ? 16 : safeG;
    const aiB = (isDefaultTint || isBrightTint) ? 28 : safeB;
    const pillR = (isDefaultTint || isBrightTint) ? 10 : Math.round(safeR * 0.9);
    const pillG = (isDefaultTint || isBrightTint) ? 18 : Math.round(safeG * 0.95);
    const pillB = (isDefaultTint || isBrightTint) ? 32 : safeB;
    const userR = (isDefaultTint || isBrightTint) ? 14 : Math.min(48, Math.round(safeR * 1.15));
    const userG = (isDefaultTint || isBrightTint) ? 28 : Math.min(68, Math.round(safeG * 1.35));
    const userB = (isDefaultTint || isBrightTint) ? 46 : Math.min(92, Math.round(safeB * 1.35));

    const opRatio = glassOpacity / 100;
    const sidebarFloor = effectiveBoost > 0 ? +(0.46 + effectiveBoost * 0.16).toFixed(3) : 0;
    const topbarFloor = effectiveBoost > 0 ? +(0.24 + effectiveBoost * 0.10).toFixed(3) : 0;
    const aiFloor = effectiveBoost > 0 ? +(0.68 + effectiveBoost * 0.10).toFixed(3) : 0.62;

    const topbarBaseAlpha = +Math.max(topbarFloor, Math.min(0.96, opRatio * 0.9538)).toFixed(3);
    const topbarTopAlpha = effectiveBoost > 0
      ? +Math.max(topbarBaseAlpha, Math.min(0.96, 0.26 + effectiveBoost * 0.08)).toFixed(3)
      : topbarBaseAlpha;
    const topbarBotAlpha = effectiveBoost > 0
      ? +Math.max(0.06, Math.min(0.96, topbarTopAlpha * 0.24)).toFixed(3)
      : +(topbarBaseAlpha * 0.35).toFixed(3);

    const sidebarAlpha = +Math.max(sidebarFloor, Math.min(0.96, opRatio * 1.0462)).toFixed(3);
    const aiAlpha = +Math.max(aiFloor, Math.min(0.94, opRatio * 0.88)).toFixed(3);
    const userAlpha = +Math.max(effectiveBoost > 0 ? 0.78 : 0.74, Math.min(0.95, opRatio * 1.15)).toFixed(3);
    const pillAlpha = +Math.max(0.52, Math.min(0.92, opRatio * 0.85)).toFixed(3);
    const capsuleAlpha = effectiveBoost > 0
      ? +Math.max(pillAlpha, 0.62 + effectiveBoost * 0.12).toFixed(3)
      : pillAlpha;

    const bdRatio = borderOpacity / 100;
    const edgeBorderAlpha = +Math.max(effectiveBoost > 0 ? 0.05 : 0, Math.min(0.18, bdRatio * 0.35)).toFixed(3);
    const aiBorderAlpha = +Math.max(effectiveBoost > 0 ? 0.18 : 0.16, Math.min(0.9, bdRatio * 0.45)).toFixed(3);
    const pillBorderAlpha = +Math.max(effectiveBoost > 0 ? 0.28 : 0.22, Math.min(0.95, bdRatio * 0.6286)).toFixed(3);
    const userBorderAlpha = +Math.max(0.28, Math.min(0.95, bdRatio * 0.6857)).toFixed(3);
    const codeBorderAlpha = +Math.max(0.22, Math.min(0.95, bdRatio * 0.6857)).toFixed(3);

    // 去除多余 saturate() 色彩矩阵着色通道，仅保留纯 blur，降低核显动态视频叠层合成开销
    const glassFilter = glassBlur > 0 ? `blur(${glassBlur}px)` : 'none';
    const composerFilter = glassBlur > 0 ? `blur(${Math.min(8, Math.max(2, glassBlur))}px)` : 'none';

    const topbarBg = 'transparent';
    const topbarRow1Bg = titleBarGlass
      ? `linear-gradient(to bottom, rgba(${topR}, ${topG}, ${topB}, ${topbarTopAlpha}) 0%, rgba(${topR}, ${topG}, ${topB}, ${topbarBotAlpha}) 72%, rgba(${topR}, ${topG}, ${topB}, 0) 100%)`
      : 'rgba(13, 19, 31, 0.92)';
    const topbarRow2Bg = 'transparent';
    const topbarFilter = 'none';
    const topbarBorder = 'transparent';

    const sidebarTopStart = leftBarGlass
      ? `rgba(${safeR}, ${safeG}, ${safeB}, ${effectiveBoost > 0 ? Math.max(topbarBotAlpha, 0.14) : topbarBotAlpha})`
      : 'rgba(13, 19, 31, 0.92)';
    const sidebarTopEnd = leftBarGlass ? `rgba(${safeR}, ${safeG}, ${safeB}, ${sidebarAlpha})` : 'rgba(13, 19, 31, 0.92)';
    const sidebarBg = leftBarGlass ? `rgba(${safeR}, ${safeG}, ${safeB}, ${sidebarAlpha})` : 'rgba(13, 19, 31, 0.92)';
    const sidebarFilter = leftBarGlass ? glassFilter : 'none';
    const sidebarBorder = leftBarGlass
      ? (bdRatio > 0 ? `rgba(103, 220, 231, ${edgeBorderAlpha})` : `rgba(255, 255, 255, ${edgeBorderAlpha})`)
      : 'rgba(255, 255, 255, 0.05)';

    let aiBg = `rgba(${aiR}, ${aiG}, ${aiB}, ${aiAlpha})`;
    let aiFilter = 'none';
    let aiBorder = isBrightTint
      ? `rgba(${Math.round(103 * 0.72 + r * 0.28)}, ${Math.round(220 * 0.72 + g * 0.28)}, ${Math.round(231 * 0.72 + b * 0.28)}, ${aiBorderAlpha})`
      : `rgba(103, 220, 231, ${aiBorderAlpha})`;
    if (thoughtMode === 'liquid') {
      const safeAiBlur = Math.min(6, Math.max(0, Math.round(glassBlur)));
      aiFilter = safeAiBlur > 0 ? `blur(${safeAiBlur}px)` : 'none';
    } else if (thoughtMode === 'native') {
      aiBg = 'rgba(13, 18, 28, 0.92)';
      aiFilter = 'none';
      aiBorder = 'rgba(255, 255, 255, 0.08)';
    }

    // 全局控光遮罩：亮色壁纸下顶部适度放透防止“黑额头”，中下段保持压暗保底（同时承载亮度压暗零滤镜旁路）
    const dimBypass = Number.isFinite(state.brightnessDimAlpha) ? Math.max(0, Math.min(0.6, state.brightnessDimAlpha)) : 0;
    const extraScrim = Math.min(0.88, (scrimPct / 100) + effectiveBoost * 0.42 + dimBypass);
    const baseTopStop = effectiveBoost > 0 ? Math.max(0.24, 0.62 - effectiveBoost * 0.34) : 0.62;
    const topExtraScrim = Math.min(0.88, (scrimPct / 100) + effectiveBoost * 0.22 + dimBypass);
    const scrimTop = +(1 - (1 - baseTopStop) * (1 - topExtraScrim)).toFixed(3);
    const scrimMid = +(1 - (1 - 0.14) * (1 - extraScrim)).toFixed(3);
    const scrimBot = +(1 - (1 - 0.42) * (1 - extraScrim)).toFixed(3);

    const sidebarMuted = effectiveBoost > 0
      ? `rgba(235, 242, 252, ${+(0.84 + effectiveBoost * 0.10).toFixed(3)})`
      : 'rgba(186, 200, 218, 0.80)';
    const sidebarTextShadow = effectiveBoost > 0
      ? `0 1px 2px rgba(0, 0, 0, ${+(0.35 + effectiveBoost * 0.25).toFixed(2)})`
      : 'none';
    const aiMuted = effectiveBoost > 0
      ? `rgba(226, 232, 240, ${+(0.86 + effectiveBoost * 0.08).toFixed(3)})`
      : 'rgba(203, 213, 225, 0.84)';
    const composerR = (isDefaultTint || isBrightTint) ? 10 : safeR;
    const composerG = (isDefaultTint || isBrightTint) ? 18 : safeG;
    const composerB = (isDefaultTint || isBrightTint) ? 32 : safeB;
    const composerAlpha = effectiveBoost > 0
      ? +(0.64 + effectiveBoost * 0.08).toFixed(3)
      : 0.64;
    const composerBg = `rgba(${composerR}, ${composerG}, ${composerB}, ${composerAlpha})`;
    const composerBorder = isBrightTint
      ? `rgba(${Math.round(103 * 0.72 + r * 0.28)}, ${Math.round(220 * 0.72 + g * 0.28)}, ${Math.round(231 * 0.72 + b * 0.28)}, 0.24)`
      : 'rgba(103, 220, 231, 0.24)';
    const composerSheen = isBrightTint
      ? `rgba(${r}, ${g}, ${b}, 0.12)`
      : 'rgba(255, 255, 255, 0.10)';
    const capsuleBg = effectiveBoost > 0
      ? `rgba(10, 16, 28, ${capsuleAlpha})`
      : `rgba(${pillR}, ${pillG}, ${pillB}, ${pillAlpha})`;
    const capsuleFilter = 'none';

    const settingsR = isDefaultTint ? 9 : Math.max(4, Math.round(safeR * 0.80));
    const settingsG = isDefaultTint ? 14 : Math.max(6, Math.round(safeG * 0.82));
    const settingsB = isDefaultTint ? 26 : Math.max(12, Math.round(safeB * 0.86));
    const settingsSideR = isDefaultTint ? 7 : Math.max(3, Math.round(safeR * 0.64));
    const settingsSideG = isDefaultTint ? 11 : Math.max(5, Math.round(safeG * 0.66));
    const settingsSideB = isDefaultTint ? 21 : Math.max(9, Math.round(safeB * 0.72));
    const settingsAlpha = +Math.max(0.90, Math.min(0.96, sidebarAlpha + 0.24)).toFixed(3);
    const settingsSideAlpha = +Math.max(0.88, Math.min(0.95, sidebarAlpha + 0.22)).toFixed(3);
    const settingsCardR = isDefaultTint ? 13 : Math.min(48, Math.round(safeR * 1.15));
    const settingsCardG = isDefaultTint ? 21 : Math.min(58, Math.round(safeG * 1.15));
    const settingsCardB = isDefaultTint ? 36 : Math.min(76, Math.round(safeB * 1.15));
    const settingsBorderAlpha = +Math.min(0.92, Math.max(bdRatio > 0 ? 0.16 : 0.08, bdRatio * 0.62)).toFixed(3);
    const settingsFilter = glassBlur > 0
      ? `blur(${Math.max(8, Math.min(14, glassBlur + 2))}px)`
      : 'blur(8px)';

    root.style.setProperty('--we-topbar-bg', topbarBg);
    root.style.setProperty('--we-topbar-row1-bg', topbarRow1Bg);
    root.style.setProperty('--we-topbar-row2-bg', topbarRow2Bg);
    root.style.setProperty('--we-topbar-filter', topbarFilter);
    root.style.setProperty('--we-topbar-border', topbarBorder);
    root.style.setProperty('--we-sidebar-top-bg', sidebarTopStart);
    root.style.setProperty('--we-sidebar-top-end', sidebarTopEnd);
    root.style.setProperty('--we-sidebar-bg', sidebarBg);
    root.style.setProperty('--we-glass-bg', sidebarBg);
    root.style.setProperty('--we-sidebar-filter', sidebarFilter);
    root.style.setProperty('--we-sidebar-border', sidebarBorder);
    root.style.setProperty('--we-sidebar-radius', sidebarRadius);
    root.style.setProperty('--we-sidebar-muted', sidebarMuted);
    root.style.setProperty('--we-sidebar-text-shadow', sidebarTextShadow);
    root.style.setProperty('--we-scrim-top', String(scrimTop));
    root.style.setProperty('--we-scrim-mid', String(scrimMid));
    root.style.setProperty('--we-scrim-bot', String(scrimBot));
    root.style.setProperty('--we-ai-bg', aiBg);
    root.style.setProperty('--we-ai-filter', aiFilter);
    root.style.setProperty('--we-ai-border', aiBorder);
    root.style.setProperty('--we-ai-muted', aiMuted);
    root.style.setProperty('--we-composer-bg', composerBg);
    root.style.setProperty('--we-composer-filter', composerFilter);
    root.style.setProperty('--we-composer-border', composerBorder);
    root.style.setProperty('--we-composer-sheen', composerSheen);
    root.style.setProperty('--we-user-bubble-bg', `rgba(${userR}, ${userG}, ${userB}, ${userAlpha})`);
    root.style.setProperty('--we-user-bubble-border', `rgba(103, 220, 231, ${userBorderAlpha})`);
    root.style.setProperty('--we-pill-bg', `rgba(${pillR}, ${pillG}, ${pillB}, ${pillAlpha})`);
    root.style.setProperty('--we-capsule-bg', capsuleBg);
    root.style.setProperty('--we-capsule-filter', capsuleFilter);
    root.style.setProperty('--we-pill-border', `rgba(103, 220, 231, ${pillBorderAlpha})`);
    root.style.setProperty('--we-code-border', `rgba(103, 220, 231, ${codeBorderAlpha})`);
    root.style.setProperty('--we-settings-bg', `rgba(${settingsR}, ${settingsG}, ${settingsB}, ${settingsAlpha})`);
    root.style.setProperty('--we-settings-sidebar-bg', `rgba(${settingsSideR}, ${settingsSideG}, ${settingsSideB}, ${settingsSideAlpha})`);
    root.style.setProperty('--we-settings-card-bg', `rgba(${settingsCardR}, ${settingsCardG}, ${settingsCardB}, 0.52)`);
    root.style.setProperty('--we-settings-border', `rgba(103, 220, 231, ${settingsBorderAlpha})`);
    root.style.setProperty('--we-settings-filter', settingsFilter);
    // 右侧壁纸抽屉 1:1 同步左侧栏玻璃配方，取消独立透明度下限与边框色差
    root.style.setProperty('--we-drawer-bg', sidebarBg);
    root.style.setProperty('--we-drawer-border', sidebarBorder);
  }

  function syncAppearanceControls() {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;

    const sliderBindings = [
      { id: 'agy-slider-volume', badge: 'agy-badge-volume', unit: ' %', val: state.config.volume ?? 0 },
      { id: 'agy-slider-blur', badge: 'agy-badge-blur', unit: ' px', val: state.config.blur ?? 0 },
      { id: 'agy-slider-brightness', badge: 'agy-badge-brightness', unit: ' %', val: state.config.brightness ?? 100 },
      { id: 'agy-slider-contrast', badge: 'agy-badge-contrast', unit: ' %', val: state.config.contrast ?? 100 },
      { id: 'agy-slider-saturation', badge: 'agy-badge-saturation', unit: ' %', val: state.config.saturation ?? 100 },
      { id: 'agy-slider-posx', badge: 'agy-badge-posx', unit: ' %', val: state.config.posX ?? 50 },
      { id: 'agy-slider-posy', badge: 'agy-badge-posy', unit: ' %', val: state.config.posY ?? 50 },
      { id: 'agy-slider-scale', badge: 'agy-badge-scale', unit: ' %', val: state.config.scale ?? 100 },
      { id: 'agy-slider-opacity', badge: 'agy-badge-opacity', unit: ' %', val: state.config.opacity ?? 0 },
      { id: 'agy-slider-darkness', badge: 'agy-badge-darkness', unit: ' %', val: state.config.darkness ?? PROPS_DEFAULTS.darkness },
      { id: 'agy-slider-border', badge: 'agy-badge-border', unit: ' %', val: state.config.borderOpacity ?? APPEARANCE_DEFAULTS.borderOpacity },
      { id: 'agy-slider-scrim', badge: 'agy-badge-scrim', unit: ' %', val: state.config.scrimOpacity ?? APPEARANCE_DEFAULTS.scrimOpacity },
      { id: 'agy-slider-glass-opacity', badge: 'agy-badge-glass-opacity', unit: ' %', val: state.config.glassOpacity ?? APPEARANCE_DEFAULTS.glassOpacity },
      { id: 'agy-slider-glass-blur', badge: 'agy-badge-glass-blur', unit: ' px', val: state.config.glassBlur ?? APPEARANCE_DEFAULTS.glassBlur },
    ];
    sliderBindings.forEach(s => {
      const el = document.getElementById(s.id);
      const bd = document.getElementById(s.badge);
      if (el) {
        el.value = String(s.val);
        updateSliderFill(el);
      }
      if (bd) bd.textContent = s.val + s.unit;
    });

    const colorVal = String(state.config.glassColor || APPEARANCE_DEFAULTS.glassColor).toLowerCase();
    const swatchRow = document.getElementById('agy-glass-color-swatches');
    if (swatchRow) {
      swatchRow.querySelectorAll('.agy-color-circle').forEach(sw => {
        sw.classList.toggle('active', String(sw.getAttribute('data-color') || '').toLowerCase() === colorVal);
      });
    }
    const customInput = document.getElementById('agy-glass-color-custom');
    if (customInput && /^#[0-9a-f]{6}$/i.test(colorVal)) {
      customInput.value = colorVal;
    }

    const thoughtMode = state.config.thoughtMode || APPEARANCE_DEFAULTS.thoughtMode;
    const thoughtGrp = document.getElementById('agy-seg-thought');
    if (thoughtGrp) {
      thoughtGrp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-val') === thoughtMode);
      });
    }

    const leftToggle = document.getElementById('agy-toggle-left-bar');
    if (leftToggle) leftToggle.classList.toggle('active', state.config.leftBarGlass !== false);

    const titleToggle = document.getElementById('agy-toggle-title-bar');
    if (titleToggle) titleToggle.classList.toggle('active', state.config.titleBarGlass !== false);

    const autoDimToggle = document.getElementById('agy-toggle-auto-dim');
    if (autoDimToggle) autoDimToggle.classList.toggle('active', state.config.autoDimBright !== false);
    updateAutoDimHint();

    const trackToggle = document.getElementById('agy-track-toggle');
    if (trackToggle) trackToggle.classList.toggle('active', state.config.muted === false);

    const guardToggle = document.getElementById('agy-guard-toggle');
    if (guardToggle) guardToggle.classList.toggle('active', state.config.autoPauseOnBlur !== false);

    const autoRotateToggle = document.getElementById('agy-autorotate-toggle');
    if (autoRotateToggle) autoRotateToggle.classList.toggle('active', state.config.autoRotate === true);

    const playlistSel = document.getElementById('agy-playlist-select');
    if (playlistSel) {
      const pMode = state.config.playlistMode || PLAYBACK_DEFAULTS.playlistMode;
      playlistSel.value = ['all', 'video', 'scene'].includes(pMode) ? pMode : 'all';
    }

    const fitMode = state.config.fit === 'contain' ? 'contain' : 'cover';
    const fitGrp = document.getElementById('agy-seg-fit');
    if (fitGrp) {
      fitGrp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-val') === fitMode);
      });
    }

    const speedNum = Number(state.config.playbackRate);
    const speedStr = Number.isFinite(speedNum) && speedNum > 0 ? String(speedNum) : '1.0';
    const speedGrp = document.getElementById('agy-seg-speed');
    if (speedGrp) {
      speedGrp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-val')) === Number(speedStr));
      });
    }

    const sceneFpsNum = Number(state.config.sceneFps) === 60 ? 60 : 30;
    const sceneFpsGrp = document.getElementById('agy-seg-scene-fps');
    if (sceneFpsGrp) {
      sceneFpsGrp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-val')) === sceneFpsNum);
      });
    }

    const intervalNum = Number(state.config.autoRotateInterval) || 15;
    const intervalGrp = document.getElementById('agy-seg-interval');
    if (intervalGrp) {
      intervalGrp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-val')) === intervalNum);
      });
    }

    const viewMode = state.config.viewMode === 'list' ? 'list' : 'card';
    modal.querySelectorAll('.agy-view-toggle .agy-view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === viewMode);
    });
    const grid = document.getElementById('agy-cards-grid');
    if (grid) {
      grid.classList.toggle('view-list', viewMode === 'list');
    }

    const sortSel = document.getElementById('agy-filter-sort');
    if (sortSel) {
      sortSel.value = state.config.sortBy || 'default';
    }

    const radiusSel = document.getElementById('agy-select-sidebar-radius');
    if (radiusSel) radiusSel.value = state.config.sidebarRadius || APPEARANCE_DEFAULTS.sidebarRadius;

    // 同步当前播放壁纸头图、标题与状态
    const activeWp = (state.wallpapers || []).find(w => String(w.id) === String(state.config.activeId));
    if (activeWp) {
      const av = document.getElementById('agy-cur-avatar');
      const ti = document.getElementById('agy-cur-title');
      const su = document.getElementById('agy-cur-sub');
      if (av) av.src = `${SERVER_URL}${activeWp.thumbUrl || `/media/thumb/${activeWp.id}`}`;
      if (ti) ti.textContent = activeWp.title || String(activeWp.id);
      if (su) {
        const modeTxt = activeWp.hasVideo ? '视频 · 硬件解码' : (activeWp.isWeb ? '网页 · 沙箱渲染' : '场景 · 实时渲染');
        su.textContent = `${modeTxt} · ${state.manualPaused ? '已暂停' : '播放中'}`;
      }
    }
  }

  // 5. 事件绑定
  function bindModalEvents() {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;

    document.getElementById('agy-btn-modal-close').addEventListener('click', toggleModal);
    document.getElementById('agy-btn-close-tab').addEventListener('click', toggleModal);
    const splitWidthBtn = document.getElementById('agy-btn-split-width');
    if (splitWidthBtn) splitWidthBtn.addEventListener('click', toggleDrawerWideMode);
    const expandFullBtn = document.getElementById('agy-btn-expand-full');
    if (expandFullBtn) expandFullBtn.addEventListener('click', toggleDrawerExpanded);

    // 左边缘拖拽调整侧边栏宽度（mousedown 缓存 leftW + rAF 合并更新，消除每像素同步回流抖动）
    const resizer = document.getElementById('agy-drawer-resizer');
    if (resizer) {
      resizer.addEventListener('mousedown', (ev) => {
        if (ev.button !== 0 || state.drawerExpanded) return;
        ev.preventDefault();
        state.drawerWideMode = false;
        document.body.classList.add('agy-we-sidebar-resizing');
        const leftNav = document.querySelector('[role="navigation"][aria-label="侧边栏"], [role="navigation"][aria-label="Sidebar"], [data-testid="sidebar-split"] [role="navigation"].bg-sidebar');
        const cachedLeftW = leftNav ? Math.round(leftNav.getBoundingClientRect().width) : 0;
        let rafDrag = 0;
        let pendingX = ev.clientX;
        const onMove = (moveEv) => {
          pendingX = moveEv.clientX;
          if (rafDrag) return;
          rafDrag = requestAnimationFrame(() => {
            rafDrag = 0;
            const maxSafeW = Math.max(360, Math.min(780, Math.round((window.innerWidth - cachedLeftW) * 0.62)));
            const nextW = Math.max(340, Math.min(maxSafeW, Math.round(window.innerWidth - pendingX)));
            state.drawerWidth = nextW;
            document.documentElement.style.setProperty('--we-sidebar-dock-w', `${nextW}px`);
          });
        };
        const onUp = () => {
          if (rafDrag) {
            cancelAnimationFrame(rafDrag);
            rafDrag = 0;
          }
          document.body.classList.remove('agy-we-sidebar-resizing');
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          if (Number.isFinite(state.drawerWidth)) {
            try { localStorage.setItem(DRAWER_WIDTH_KEY, String(state.drawerWidth)); } catch (_) {}
          }
          applyDrawerLayoutVars();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    }

    // 窗口缩放与侧栏切换时同步更新顶栏高度与 Mascot 安全位置（rAF 防抖，避免频繁重排）
    ensureLayoutWatchers();
    // 兼容历史热注入留下的 Escape 监听：停靠态按 Esc 仅退出全屏，不误关常驻侧边栏
    window.__AGY_WE_TOGGLE__ = () => {
      if (state.drawerExpanded) {
        toggleDrawerExpanded();
      } else if (window.__AGY_WE_ALLOW_LEGACY_TOGGLE__) {
        toggleModal();
      }
    };
    if (!window.__AGY_WE_ESC_BOUND__) {
      window.__AGY_WE_ESC_BOUND__ = true;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && window.__AGY_WE_STATE__?.drawerExpanded && window.__AGY_WE_TOGGLE__) {
          window.__AGY_WE_TOGGLE__();
        }
      });
    }

    // 恢复上次宽度与开关状态（不覆盖当前正在打开的态）
    if (!Number.isFinite(state.drawerWidth)) {
      state.drawerWidth = getSavedDrawerWidth();
    }
    applyDrawerLayoutVars();
    try {
      const savedOpen = localStorage.getItem(DRAWER_OPEN_KEY);
      if (savedOpen === '1' || state.modalOpen) {
        setDrawerOpen(true, false);
      }
    } catch (_) {}

    // 标签页点击
    modal.querySelectorAll('.agy-main-tabs .agy-tab-item').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // 画面微调切换与返回
    document.getElementById('agy-we-btn-props').addEventListener('click', togglePropsView);
    const propsBackBtn = document.getElementById('agy-btn-props-back');
    if (propsBackBtn) {
      propsBackBtn.addEventListener('click', () => switchTab(state.currentTab || 'wallpapers'));
    }
    const resetPropsBtn = document.getElementById('agy-btn-reset-props');
    if (resetPropsBtn) {
      resetPropsBtn.addEventListener('click', () => {
        Object.assign(state.config, PROPS_DEFAULTS);
        syncAppearanceControls();
        applyFilters();
        saveConfigSnapshot(true);
      });
    }

    // 搜索与过滤、排序、视图切换（搜索加 120ms 防抖，避免击键全量重绘）
    let searchDebounceTimer = null;
    document.getElementById('agy-search-input').addEventListener('input', (e) => {
      const nextVal = e.target.value.trim().toLowerCase();
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        state.searchKeyword = nextVal;
        renderCards(true);
      }, 120);
    });

    document.getElementById('agy-filter-type').addEventListener('change', (e) => {
      state.filterType = e.target.value;
      renderCards(true);
    });

    const sortSel = document.getElementById('agy-filter-sort');
    if (sortSel) {
      sortSel.addEventListener('change', (e) => {
        state.config.sortBy = e.target.value || 'default';
        renderCards(true);
        saveConfigSnapshot(true);
      });
    }

    modal.querySelectorAll('.agy-view-toggle .agy-view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-mode') === 'list' ? 'list' : 'card';
        state.config.viewMode = mode;
        modal.querySelectorAll('.agy-view-toggle .agy-view-btn').forEach(b => {
          b.classList.toggle('active', b === btn);
        });
        const grid = document.getElementById('agy-cards-grid');
        if (grid) grid.classList.toggle('view-list', mode === 'list');
        saveConfigSnapshot(true);
      });
    });

    // 状态卡片动作按钮 & 轮播切换
    const pauseBtn = document.getElementById('agy-action-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        state.manualPaused = !state.manualPaused;
        pauseBtn.textContent = state.manualPaused ? '恢复' : '暂停';
        pauseBtn.classList.toggle('active', state.manualPaused);
        const subEl = document.getElementById('agy-cur-sub');
        if (subEl && subEl.textContent) {
          subEl.textContent = state.manualPaused
            ? subEl.textContent.replace(/播放中|已暂停/, '已暂停')
            : subEl.textContent.replace(/已暂停|播放中/, '播放中');
        }
        updateThermalState();
      });
    }
    document.getElementById('agy-action-refresh').addEventListener('click', () => fetchInventory(true));
    document.getElementById('agy-action-clear').addEventListener('click', () => {
      const defaultId = (state.wallpapers.find(w => String(w.id) === '3030184582') || state.wallpapers[0])?.id || '3030184582';
      applyWallpaperById(defaultId, true);
    });

    const nextBtn = document.getElementById('agy-action-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', playNextInPlaylist);
    }

    const playlistSel = document.getElementById('agy-playlist-select');
    if (playlistSel) {
      playlistSel.addEventListener('change', (e) => {
        state.config.playlistMode = e.target.value || 'all';
        saveConfigSnapshot(true);
      });
    }

    // 滑块联动
    const sliders = [
      { id: 'agy-slider-volume', badge: 'agy-badge-volume', unit: ' %', key: 'volume', kind: 'playback' },
      { id: 'agy-slider-blur', badge: 'agy-badge-blur', unit: ' px', key: 'blur', kind: 'filter' },
      { id: 'agy-slider-brightness', badge: 'agy-badge-brightness', unit: ' %', key: 'brightness', kind: 'filter' },
      { id: 'agy-slider-contrast', badge: 'agy-badge-contrast', unit: ' %', key: 'contrast', kind: 'filter' },
      { id: 'agy-slider-saturation', badge: 'agy-badge-saturation', unit: ' %', key: 'saturation', kind: 'filter' },
      { id: 'agy-slider-posx', badge: 'agy-badge-posx', unit: ' %', key: 'posX', kind: 'filter' },
      { id: 'agy-slider-posy', badge: 'agy-badge-posy', unit: ' %', key: 'posY', kind: 'filter' },
      { id: 'agy-slider-scale', badge: 'agy-badge-scale', unit: ' %', key: 'scale', kind: 'filter' },
      { id: 'agy-slider-opacity', badge: 'agy-badge-opacity', unit: ' %', key: 'opacity', kind: 'filter' },
      { id: 'agy-slider-darkness', badge: 'agy-badge-darkness', unit: ' %', key: 'darkness', kind: 'filter' },
      { id: 'agy-slider-border', badge: 'agy-badge-border', unit: ' %', key: 'borderOpacity', kind: 'appearance' },
      { id: 'agy-slider-scrim', badge: 'agy-badge-scrim', unit: ' %', key: 'scrimOpacity', kind: 'appearance' },
      { id: 'agy-slider-glass-opacity', badge: 'agy-badge-glass-opacity', unit: ' %', key: 'glassOpacity', kind: 'appearance' },
      { id: 'agy-slider-glass-blur', badge: 'agy-badge-glass-blur', unit: ' px', key: 'glassBlur', kind: 'appearance' },
    ];

    sliders.forEach(s => {
      const el = document.getElementById(s.id);
      const bd = document.getElementById(s.badge);
      if (el) {
        updateSliderFill(el);
        el.addEventListener('input', (e) => {
          const val = e.target.value;
          if (bd) bd.textContent = val + s.unit;
          updateSliderFill(el);
          if (s.key) {
            state.config[s.key] = parseFloat(val);
            if (s.kind === 'appearance') {
              applyAppearance();
            } else if (s.kind === 'playback') {
              applyPlaybackSettings();
            } else {
              applyFilters();
            }
            saveConfigSnapshot(false, true);
          }
        });
        el.addEventListener('change', () => saveConfigSnapshot(true, true));
      }
    });

    // Toggles
    modal.querySelectorAll('.agy-toggle').forEach(t => {
      t.addEventListener('click', () => {
        t.classList.toggle('active');
        const isActive = t.classList.contains('active');
        if (t.id === 'agy-track-toggle') {
          state.config.muted = !isActive;
          if (isActive && (!state.config.volume || Number(state.config.volume) <= 0)) {
            state.config.volume = 50;
            const volSlider = document.getElementById('agy-slider-volume');
            const volBadge = document.getElementById('agy-badge-volume');
            if (volSlider) {
              volSlider.value = '50';
              updateSliderFill(volSlider);
            }
            if (volBadge) volBadge.textContent = '50 %';
          }
          applyPlaybackSettings();
        } else if (t.id === 'agy-guard-toggle') {
          state.config.autoPauseOnBlur = isActive;
          updateThermalState();
        } else if (t.id === 'agy-autorotate-toggle') {
          state.config.autoRotate = isActive;
          resetAutoRotateTimer();
        } else if (t.id === 'agy-toggle-left-bar') {
          state.config.leftBarGlass = isActive;
          applyAppearance();
        } else if (t.id === 'agy-toggle-title-bar') {
          state.config.titleBarGlass = isActive;
          applyAppearance();
        } else if (t.id === 'agy-toggle-auto-dim') {
          state.config.autoDimBright = isActive;
          applyAppearance();
          updateAutoDimHint();
        }
        saveConfigSnapshot(true);
      });
    });

    // Segmented buttons
    modal.querySelectorAll('.agy-segmented-group').forEach(grp => {
      grp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          grp.querySelectorAll('.agy-seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const val = btn.getAttribute('data-val');
          if (grp.id === 'agy-seg-thought') {
            state.config.thoughtMode = val || 'off';
            applyAppearance();
          } else if (grp.id === 'agy-seg-fit') {
            state.config.fit = val === 'contain' ? 'contain' : 'cover';
            applyPlaybackSettings();
          } else if (grp.id === 'agy-seg-speed') {
            state.config.playbackRate = parseFloat(val) || 1.0;
            applyPlaybackSettings();
          } else if (grp.id === 'agy-seg-scene-fps') {
            state.config.sceneFps = Number(val) === 60 ? 60 : 30;
            const ifr = document.getElementById('agy-we-iframe');
            if (ifr && ifr.classList.contains('active') && state.config.activeId) {
              applyWallpaperById(state.config.activeId, false);
            }
          } else if (grp.id === 'agy-seg-interval') {
            state.config.autoRotateInterval = parseInt(val, 10) || 15;
            resetAutoRotateTimer();
          }
          saveConfigSnapshot(true);
        });
      });
    });

    // 玻璃颜色预设色板 & 自定义拾色器
    const glassSwatches = document.getElementById('agy-glass-color-swatches');
    if (glassSwatches) {
      glassSwatches.querySelectorAll('.agy-color-circle').forEach(sw => {
        sw.addEventListener('click', () => {
          glassSwatches.querySelectorAll('.agy-color-circle').forEach(s => s.classList.remove('active'));
          sw.classList.add('active');
          const color = sw.getAttribute('data-color');
          if (color) {
            state.config.glassColor = color;
            const customPicker = document.getElementById('agy-glass-color-custom');
            if (customPicker && /^#[0-9a-f]{6}$/i.test(color)) customPicker.value = color;
            applyAppearance();
            saveConfigSnapshot(true);
          }
        });
      });
    }
    const customColorInput = document.getElementById('agy-glass-color-custom');
    if (customColorInput) {
      customColorInput.addEventListener('input', (e) => {
        const val = e.target.value;
        if (glassSwatches) {
          glassSwatches.querySelectorAll('.agy-color-circle').forEach(s => s.classList.remove('active'));
        }
        state.config.glassColor = val;
        applyAppearance();
        saveConfigSnapshot(false);
      });
      customColorInput.addEventListener('change', () => saveConfigSnapshot(true));
    }

    // 侧边栏圆角
    const radiusSelect = document.getElementById('agy-select-sidebar-radius');
    if (radiusSelect) {
      radiusSelect.addEventListener('change', (e) => {
        state.config.sidebarRadius = e.target.value;
        applyAppearance();
        saveConfigSnapshot(true);
      });
    }

    // 外观重置按钮
    const btnResetRadius = document.getElementById('agy-btn-reset-radius');
    if (btnResetRadius) {
      btnResetRadius.addEventListener('click', () => {
        state.config.sidebarRadius = APPEARANCE_DEFAULTS.sidebarRadius;
        syncAppearanceControls();
        applyAppearance();
        saveConfigSnapshot(true);
      });
    }
    const btnResetDetails = document.getElementById('agy-btn-reset-details');
    if (btnResetDetails) {
      btnResetDetails.addEventListener('click', () => {
        state.config.borderOpacity = APPEARANCE_DEFAULTS.borderOpacity;
        state.config.sidebarRadius = APPEARANCE_DEFAULTS.sidebarRadius;
        state.config.scrimOpacity = APPEARANCE_DEFAULTS.scrimOpacity;
        syncAppearanceControls();
        applyAppearance();
        saveConfigSnapshot(true);
      });
    }
    const btnResetGlass = document.getElementById('agy-btn-reset-glass');
    if (btnResetGlass) {
      btnResetGlass.addEventListener('click', () => {
        Object.assign(state.config, {
          glassColor: APPEARANCE_DEFAULTS.glassColor,
          glassOpacity: APPEARANCE_DEFAULTS.glassOpacity,
          glassBlur: APPEARANCE_DEFAULTS.glassBlur,
          thoughtMode: APPEARANCE_DEFAULTS.thoughtMode,
          leftBarGlass: APPEARANCE_DEFAULTS.leftBarGlass,
          titleBarGlass: APPEARANCE_DEFAULTS.titleBarGlass,
          autoDimBright: APPEARANCE_DEFAULTS.autoDimBright,
        });
        syncAppearanceControls();
        applyAppearance();
        saveConfigSnapshot(true);
      });
    }

    syncAppearanceControls();

    // 全局快捷键 Ctrl+Alt+B（与截图同款）+ Alt+W 唤醒侧边栏（热注入去重保护，零双触发）
    if (!window.__AGY_WE_CTRLALTB_BOUND__) {
      window.__AGY_WE_CTRLALTB_BOUND__ = true;
      window.addEventListener('keydown', (e) => {
        const isCtrlAltB = e.ctrlKey && e.altKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB');
        const isAltW = e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'w' || e.key === 'W');
        if ((isCtrlAltB || isAltW) && window.__AGY_WE_TOGGLE_SIDEBAR__) {
          e.preventDefault();
          window.__AGY_WE_TOGGLE_SIDEBAR__();
        }
      });
    }
  }

  // 6. 拉取壁纸清单（防重入 + 已加载短路 + 基于 updatedAt 时间戳合并）
  let inventoryInFlight = false;
  async function fetchInventory(forceRefresh = false) {
    if (!forceRefresh) {
      if (inventoryInFlight) return;
      if (state.connected && Array.isArray(state.wallpapers) && state.wallpapers.length > 0) {
        if (!state.currentPlayingId && state.config.activeId) {
          applyWallpaperById(String(state.config.activeId), false);
        }
        return;
      }
    }
    inventoryInFlight = true;
    try {
      const url = forceRefresh ? `${SERVER_URL}/api/inventory?refresh=1` : `${SERVER_URL}/api/inventory`;
      const resp = await fetch(url);
      const data = await resp.json();
      state.connected = true;
      state.wallpapers = data.wallpapers || [];

      const freshLocal = readLocalCachedConfig();
      if (freshLocal && (Number(freshLocal.updatedAt) || 0) > (Number(state.config.updatedAt) || 0)) {
        Object.assign(state.config, freshLocal);
      }

      if (data && data.config) {
        const serverCfg = normalizeConfigObject(data.config);
        const localTs = Number(state.config.updatedAt) || 0;
        const serverTs = Number(serverCfg.updatedAt) || 0;

        if (localTs > serverTs) {
          // 本地配置更新：仅补全缺失键，并把本地更新配置反向同步回服务端
          for (const [k, v] of Object.entries(serverCfg)) {
            if (state.config[k] === undefined && v !== undefined) {
              state.config[k] = v;
            }
          }
          try {
            localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(buildConfigPayload()));
          } catch (_) {}
          pushConfigToServer(false);
        } else {
          // 服务端更新或首次拉取：同步写入 state.config 与 localStorage
          Object.assign(state.config, serverCfg);
          try {
            localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(buildConfigPayload()));
          } catch (_) {}
        }

        syncAppearanceControls();
        applyAppearance();
        applyFilters();
        applyPlaybackSettings();
        resetAutoRotateTimer();
      }
      // 仅在侧边栏打开时渲染卡片网格，关闭态做到 0 卡片 DOM、0 缩略图请求
      if (state.modalOpen) {
        renderCards(forceRefresh);
      }

      let targetId = state.config.activeId ? String(state.config.activeId) : null;
      if (!targetId && data && data.config && data.config.activeId) {
        targetId = String(data.config.activeId);
      }
      if (!targetId) {
        try { targetId = localStorage.getItem('agy_we_active_id'); } catch(_) {}
      }
      if (!targetId) targetId = state.wallpapers[0] ? state.wallpapers[0].id : null;
      if (!state.currentPlayingId || state.currentPlayingId !== String(targetId) || (() => {
        const curVid = state.activeSlot === 'a' ? document.getElementById('agy-we-video-a') : document.getElementById('agy-we-video-b');
        return curVid && curVid.error;
      })()) {
        if (targetId) applyWallpaperById(targetId, false);
      }
    } catch (e) {
      console.warn('[AGY-WE] Media server reconnecting...', e);
      setTimeout(() => fetchInventory(false), 3000);
    } finally {
      inventoryInFlight = false;
    }
  }

  // 7. 渲染壁纸卡片/列表网格（懒挂载 + 分批增量渲染 + 静态首帧缩略图 + 单一事件委托）
  const CARD_BATCH_SIZE = 36;
  const cardRenderState = {
    key: '',
    items: [],
    renderedCount: 0,
    listenersBound: false,
  };

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function syncCardActiveState(grid) {
    if (!grid) return;
    const actId = String(state.config.activeId || '');
    const prev = grid.querySelector('.agy-wp-card.active');
    if (prev && prev.getAttribute('data-id') !== actId) {
      prev.classList.remove('active');
    }
    const next = grid.querySelector(`.agy-wp-card[data-id="${actId}"]`);
    if (next) next.classList.add('active');
  }

  function appendNextCardBatch(grid) {
    if (!grid) return;
    const { items, renderedCount } = cardRenderState;
    if (renderedCount >= items.length) return;
    const end = Math.min(items.length, renderedCount + CARD_BATCH_SIZE);
    const actId = String(state.config.activeId || '');
    const htmlParts = [];
    for (let i = renderedCount; i < end; i++) {
      const w = items[i];
      const isAct = String(w.id) === actId;
      const isVid = w.hasVideo;
      const badgeLabel = isVid ? '视频' : (w.isWeb ? '网页' : '场景');
      const safeTitle = escapeAttr(w.title);
      const thumbPath = w.thumbUrl || `/media/thumb/${w.id}`;
      htmlParts.push(`
        <div class="agy-wp-card ${isAct ? 'active' : ''}" data-id="${w.id}" title="${safeTitle}">
          <img class="agy-wp-thumb" src="${SERVER_URL}${thumbPath}" alt="${safeTitle}" loading="lazy" decoding="async" />
          <div class="agy-wp-badge ${isVid ? 'badge-video' : ''}">${badgeLabel}</div>
          <div class="agy-wp-overlay">
            <span class="agy-wp-title">${safeTitle}</span>
          </div>
        </div>
      `);
    }
    grid.insertAdjacentHTML('beforeend', htmlParts.join(''));
    cardRenderState.renderedCount = end;
  }

  function bindGridDelegation(grid) {
    if (!grid || cardRenderState.listenersBound) return;
    cardRenderState.listenersBound = true;

    grid.addEventListener('click', (e) => {
      const card = e.target && e.target.closest ? e.target.closest('.agy-wp-card') : null;
      if (!card || !grid.contains(card)) return;
      e.preventDefault();
      const id = card.getAttribute('data-id');
      if (!id) return;
      const prev = grid.querySelector('.agy-wp-card.active');
      if (prev && prev !== card) prev.classList.remove('active');
      card.classList.add('active');
      applyWallpaperById(id, true);
    });

    let scrollTick = false;
    grid.addEventListener('scroll', () => {
      if (scrollTick || cardRenderState.renderedCount >= cardRenderState.items.length) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 280) {
          appendNextCardBatch(grid);
        }
      });
    }, { passive: true });
  }

  function renderCards(forceRebuild = false) {
    const grid = document.getElementById('agy-cards-grid');
    if (!grid || !state.modalOpen) return;
    bindGridDelegation(grid);

    const viewMode = state.config.viewMode === 'list' ? 'list' : 'card';
    grid.classList.toggle('view-list', viewMode === 'list');

    const sortBy = state.config.sortBy || 'default';
    const nextKey = `${state.filterType}|${state.searchKeyword}|${sortBy}|${(state.wallpapers || []).length}`;
    if (!forceRebuild && cardRenderState.key === nextKey && grid.childElementCount > 0) {
      syncCardActiveState(grid);
      return;
    }

    let filtered = [...(state.wallpapers || [])];
    if (state.filterType !== 'all') {
      filtered = filtered.filter(w => w.type === state.filterType);
    }
    if (state.searchKeyword) {
      filtered = filtered.filter(w => (w.title || '').toLowerCase().includes(state.searchKeyword));
    }
    if (sortBy === 'title') {
      filtered.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN'));
    } else if (sortBy === 'mtime') {
      filtered.sort((a, b) => (Number(b.mtime) || 0) - (Number(a.mtime) || 0));
    }

    const countEl = document.getElementById('agy-wp-count');
    if (countEl) countEl.textContent = `${filtered.length} 项`;

    cardRenderState.key = nextKey;
    cardRenderState.items = filtered;
    cardRenderState.renderedCount = 0;
    grid.textContent = '';
    grid.scrollTop = 0;
    appendNextCardBatch(grid);
  }

  // 跨图层平滑双缓冲 Crossfade 调度器 + 彻底释放非活跃 4K 视频解码器与 WebGL 显存
  let switchGeneration = 0;
  let transitionTimer = null;

  function releaseInactiveLayer(l) {
    if (!l) return;
    l.style.display = 'none';
    l.classList.remove('active', 'fading');
    if (l.tagName === 'VIDEO') {
      try {
        l.oncanplay = null;
        l.onloadeddata = null;
        l.onplaying = null;
        l.onseeked = null;
        l.onerror = null;
        l.pause();
        if (l.getAttribute('src') || l.src) {
          l.removeAttribute('src');
          l.load(); // 立即通知 Chromium 销毁闲置 4K 解码器与百兆显存帧缓冲
        }
      } catch (_) {}
    } else if (l.tagName === 'IFRAME') {
      try {
        if (l.contentWindow) {
          l.contentWindow.postMessage({ __weLive: 1, op: 'pause' }, '*');
        }
      } catch (_) {}
      try {
        if (l.src && l.src !== 'about:blank') {
          l.onload = null;
          l.src = 'about:blank';
          delete l.dataset.loaded;
        }
      } catch (_) {}
    }
  }

  function fadeToLayer(targetLayer, oldLayers, onDone) {
    if (transitionTimer) {
      clearTimeout(transitionTimer);
      transitionTimer = null;
    }
    if (!targetLayer) return;

    // 1. 仅在 240ms Crossfade 过渡期间临时启用 will-change，避免常驻 GPU 纹理显存
    targetLayer.classList.add('fading');
    targetLayer.style.display = 'block';
    targetLayer.offsetWidth; // 触发样式重排以确保过渡生效
    targetLayer.classList.add('active');

    // 2. 旧图层保持渲染并淡出 (1 -> 0)
    oldLayers.forEach(l => {
      if (l && l !== targetLayer) {
        l.classList.add('fading');
        l.classList.remove('active');
      }
    });

    // 3. 过渡时间(240ms)结束后彻底释放旧图层解码器与显存
    transitionTimer = setTimeout(() => {
      transitionTimer = null;
      targetLayer.classList.remove('fading');
      oldLayers.forEach(l => {
        if (l && l !== targetLayer) {
          releaseInactiveLayer(l);
        }
      });
      if (onDone) onDone();
    }, 240);
  }

  // 监听 WebWallGL 场景首帧就绪 / 兜底回落通知（防重复绑定）
  if (!window.__AGY_WE_MSG_BOUND__) {
    window.__AGY_WE_MSG_BOUND__ = true;
    window.addEventListener('message', (e) => {
      if (!e.data) return;
      const iframe = document.getElementById('agy-we-iframe');
      const videoA = document.getElementById('agy-we-video-a');
      const videoB = document.getElementById('agy-we-video-b');
      const imgLayer = document.getElementById('agy-we-image');
      if (e.data.type === 'WE_SCENE_READY') {
        if (iframe && iframe.style.display !== 'none' && (!e.data.id || String(state.config.activeId) === String(e.data.id))) {
          fadeToLayer(iframe, [videoA, videoB, imgLayer]);
        }
      } else if (e.data.type === 'WE_SCENE_FALLBACK' && e.data.id) {
        if (String(state.config.activeId) === String(e.data.id) && imgLayer) {
          imgLayer.onerror = () => { imgLayer.src = `${SERVER_URL}/media/preview/${e.data.id}`; };
          imgLayer.src = `${SERVER_URL}/media/frame/${e.data.id}`;
          fadeToLayer(imgLayer, [videoA, videoB, iframe]);
        }
      }
    });
  }

  // 8. 应用壁纸
  async function applyWallpaperById(id, syncServer = true) {
    mountDOM();

    if (!state.wallpapers || state.wallpapers.length === 0) {
      try {
        const resp = await fetch(`${SERVER_URL}/api/inventory`);
        const data = await resp.json();
        state.wallpapers = data.wallpapers || [];
        if (data && data.config) Object.assign(state.config, data.config);
      } catch(e) {}
    }

    const target = state.wallpapers.find(w => String(w.id) === String(id)) || state.wallpapers[0];
    if (!target) return;

    state.config.activeId = String(id);
    state.currentPlayingId = String(id);
    try { localStorage.setItem('agy_we_active_id', String(id)); } catch(_) {}

    // 0ms 即时触感：顶部标题与头像立即更新
    const titleEl = document.getElementById('agy-cur-title');
    const subEl = document.getElementById('agy-cur-sub');
    const avatarEl = document.getElementById('agy-cur-avatar');
    if (titleEl) titleEl.textContent = target.title;
    if (subEl) subEl.textContent = target.hasVideo ? '视频 · 硬件解码 · 播放中' : (target.hasScenePkg ? '场景 · 实时渲染 · 播放中' : '静态原画 · 纯净直出');
    if (avatarEl) avatarEl.src = `${SERVER_URL}${target.thumbUrl || `/media/thumb/${target.id}`}`;

    // 0ms 即时更新卡片网格选中状态，杜绝 innerHTML 全量重绘带来的主线程卡顿
    const grid = document.getElementById('agy-cards-grid');
    if (grid) {
      grid.querySelectorAll('.agy-wp-card').forEach(c => {
        if (c.getAttribute('data-id') === String(id)) c.classList.add('active');
        else c.classList.remove('active');
      });
    }

    const videoA = document.getElementById('agy-we-video-a');
    const videoB = document.getElementById('agy-we-video-b');
    const iframe = document.getElementById('agy-we-iframe');
    const imgLayer = document.getElementById('agy-we-image');

    const thisGen = ++switchGeneration;

    if (target.hasVideo && target.videoUrl) {
      const nextSlot = state.activeSlot === 'a' ? 'b' : 'a';
      const curVideo = state.activeSlot === 'a' ? videoA : videoB;
      const nextVideo = state.activeSlot === 'a' ? videoB : videoA;

      nextVideo.crossOrigin = 'anonymous';
      nextVideo.loop = true;
      nextVideo.playsInline = true;
      nextVideo.disablePictureInPicture = true;
      nextVideo.disableRemotePlayback = true;
      nextVideo.setAttribute('playsinline', '');
      nextVideo.setAttribute('disablepictureinpicture', '');
      nextVideo.setAttribute('disableremoteplayback', '');
      nextVideo.muted = state.config.muted;
      nextVideo.volume = state.config.volume / 100;
      nextVideo.playbackRate = state.config.playbackRate || 1.0;
      nextVideo.preload = 'auto';

      let transitioned = false;
      const startCrossfade = () => {
        if (transitioned || thisGen !== switchGeneration) return;
        transitioned = true;
        state.activeSlot = nextSlot;
        fadeToLayer(nextVideo, [curVideo, iframe, imgLayer]);
        scheduleLuminanceSample(nextVideo, thisGen, target.id);
        updateThermalState();
      };

      nextVideo.oncanplay = startCrossfade;
      nextVideo.onloadeddata = () => {
        startCrossfade();
        if (thisGen === switchGeneration) {
          scheduleLuminanceSample(nextVideo, thisGen, target.id);
        }
      };
      nextVideo.onseeked = () => {
        if (thisGen !== switchGeneration || !nextVideo.classList.contains('active')) return;
        if (lastSampleWallpaperId === String(target.id) && state.measuredLuminance !== null) return;
        sampleActiveWallpaperLuminance(nextVideo, target.id);
      };
      nextVideo.onplaying = startCrossfade;
      let stallRetryCount = 0;
      nextVideo.onstalled = () => {
        if (thisGen !== switchGeneration || !nextVideo.classList.contains('active') || nextVideo.paused) return;
        if (stallRetryCount >= 2) return;
        const savedTime = nextVideo.currentTime || 0;
        setTimeout(() => {
          if (thisGen !== switchGeneration || !nextVideo.classList.contains('active') || nextVideo.paused) return;
          if (nextVideo.readyState < 3 && Math.abs((nextVideo.currentTime || 0) - savedTime) < 0.05) {
            stallRetryCount++;
            const curUrl = nextVideo.getAttribute('src');
            if (curUrl) {
              nextVideo.src = curUrl;
              nextVideo.load();
              try { nextVideo.currentTime = savedTime; } catch (_) {}
              updateThermalState();
            }
          }
        }, 2500);
      };
      nextVideo.onerror = () => {
        if (thisGen !== switchGeneration || !imgLayer) return;
        const frameUrl = `${SERVER_URL}/media/frame/${target.id}`;
        const previewUrl = `${SERVER_URL}/media/preview/${target.id}`;
        imgLayer.crossOrigin = 'anonymous';
        imgLayer.onload = () => {
          if (thisGen === switchGeneration) {
            scheduleLuminanceSample(imgLayer, thisGen, target.id);
          }
        };
        imgLayer.onerror = () => { imgLayer.src = previewUrl; };
        imgLayer.src = frameUrl;
        fadeToLayer(imgLayer, [curVideo, nextVideo, iframe]);
      };

    const shouldPlayNow = !state.manualPaused && (state.config.autoPauseOnBlur === false || (document.hasFocus() && !document.hidden));
      const mediaUrl = `${SERVER_URL}${target.videoUrl}`;
      if (nextVideo.src !== mediaUrl || nextVideo.error) {
        nextVideo.src = mediaUrl;
      }
      if (shouldPlayNow) {
        nextVideo.play().catch(() => {});
      }

      if (nextVideo.readyState >= 2) {
        startCrossfade();
      } else {
        setTimeout(startCrossfade, 350);
      }
    } else if (target.isWeb && target.webUrl) {
      iframe.style.display = 'block';
      iframe.src = `${SERVER_URL}${target.webUrl}`;
      iframe.onload = () => {
        if (thisGen === switchGeneration) {
          fadeToLayer(iframe, [videoA, videoB, imgLayer]);
          scheduleLuminanceSample(null, thisGen, target.id);
        }
      };
      setTimeout(() => {
        if (thisGen === switchGeneration) fadeToLayer(iframe, [videoA, videoB, imgLayer]);
      }, 400);
    } else {
      // 场景 / WebGL 实时动态渲染 或 纯原画超清呈现
      if (target.hasScenePkg && iframe) {
        const sceneFps = Number(state.config.sceneFps) === 60 ? 60 : 30;
        const liveSrc = `${SERVER_URL}/scene-live/index.html?type=scene&src=${target.id}&mediaBase=${SERVER_URL}/scene-files&sceneFps=${sceneFps}&renderDpr=1&vidscale=0.75`;
        // 先确保 iframe 拥有真实屏幕尺寸 (否则 WebGL 0x0 画布会导致着色器编译失败)
        iframe.style.display = 'block';
        iframe.offsetWidth;

        // 切换新场景期间先用高清预览图垫底，彻底消除加载等待期与兼容兜底的黑屏
        if (imgLayer) {
          imgLayer.crossOrigin = 'anonymous';
          const preloader = new Image();
          preloader.crossOrigin = 'anonymous';
          preloader.onload = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = preloader.src;
            if (!iframe.classList.contains('active')) {
              fadeToLayer(imgLayer, [videoA, videoB]);
            }
            scheduleLuminanceSample(preloader, thisGen, target.id);
          };
          preloader.onerror = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = `${SERVER_URL}/media/preview/${target.id}`;
            if (!iframe.classList.contains('active')) {
              fadeToLayer(imgLayer, [videoA, videoB]);
            }
            scheduleLuminanceSample(null, thisGen, target.id);
          };
          preloader.src = `${SERVER_URL}/media/frame/${target.id}`;
        }

        // 每次切换场景均以全新干净的 WebGL 上下文装载，彻底杜绝旧 iframe postMessage 状态残留导致卡死/黑屏
        iframe.classList.remove('active');
        iframe.dataset.loaded = '1';
        iframe.src = `${liveSrc}&_ts=${Date.now()}`;
      } else {
        // 纯静态原画壁纸
        if (imgLayer) {
          imgLayer.crossOrigin = 'anonymous';
          const frameUrl = `${SERVER_URL}/media/frame/${target.id}`;
          const previewUrl = `${SERVER_URL}/media/preview/${target.id}`;
          const preloader = new Image();
          preloader.crossOrigin = 'anonymous';
          preloader.onload = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = preloader.src;
            fadeToLayer(imgLayer, [videoA, videoB, iframe]);
            scheduleLuminanceSample(preloader, thisGen, target.id);
          };
          preloader.onerror = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = previewUrl;
            fadeToLayer(imgLayer, [videoA, videoB, iframe]);
            scheduleLuminanceSample(imgLayer, thisGen, target.id);
          };
          preloader.src = frameUrl;
        }
      }
    }

    applyFilters();
    applyPlaybackSettings();

    if (syncServer) {
      state.config.updatedAt = Date.now();
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(buildConfigPayload()));
      } catch (_) {}
      try {
        await fetch(`${SERVER_URL}/api/set-active`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, updatedAt: state.config.updatedAt }),
        });
      } catch (e) {}
    }
  }


  // 10. 智能节能与失焦休眠守卫 (Auto Pause & Thermal Throttle Guard)
  let isWindowFocused = document.hasFocus();
  function updateThermalState() {
    const videoA = document.getElementById('agy-we-video-a');
    const videoB = document.getElementById('agy-we-video-b');
    const iframe = document.getElementById('agy-we-iframe');
    const activeVid = state.activeSlot === 'a' ? videoA : videoB;
    const inactiveVid = state.activeSlot === 'a' ? videoB : videoA;
    if (inactiveVid && !inactiveVid.paused) inactiveVid.pause();

    if (state.manualPaused) {
      if (activeVid && !activeVid.paused) activeVid.pause();
      if (iframe && iframe.classList.contains('active') && iframe.contentWindow) {
        try { iframe.contentWindow.postMessage({ __weLive: 1, op: 'pause' }, '*'); } catch (_) {}
      }
      return;
    }

    const shouldPlay = state.config.autoPauseOnBlur === false ? true : (isWindowFocused && !document.hidden);
    if (activeVid) {
      if (shouldPlay) {
        if (activeVid.paused && activeVid.src && activeVid.classList.contains('active')) {
          activeVid.play().catch(() => {});
        }
      } else {
        if (!activeVid.paused) {
          activeVid.pause();
        }
      }
    }
    if (iframe && iframe.classList.contains('active') && iframe.contentWindow) {
      try {
        iframe.contentWindow.postMessage({ __weLive: 1, op: shouldPlay ? 'resume' : 'pause' }, '*');
      } catch (_) {}
    }
  }
  if (!window.__AGY_WE_THERMAL_BOUND__) {
    window.__AGY_WE_THERMAL_BOUND__ = true;
    window.addEventListener('blur', () => { isWindowFocused = false; updateThermalState(); });
    window.addEventListener('focus', () => { isWindowFocused = true; updateThermalState(); });
    document.addEventListener('visibilitychange', () => {
      updateThermalState();
      if (!document.hidden && window.__AGY_WE_SCHEDULE_LAYOUT__) {
        window.__AGY_WE_SCHEDULE_LAYOUT__(false);
      }
    });
  }

  let lastCapsuleDock = null;
  function ensureUsageCapsuleStyled() {
    const capsuleHost = document.getElementById('ag-usage-monitor-capsule');
    if (!capsuleHost || !capsuleHost.shadowRoot) return false;
    const dock = capsuleHost.getAttribute('data-dock');
    const existing = capsuleHost.shadowRoot.getElementById('agy-we-capsule-style');
    if (dock === lastCapsuleDock && ((dock === 'composer' && !existing) || (dock !== 'composer' && existing))) {
      return true;
    }
    lastCapsuleDock = dock;
    if (dock === 'composer') {
      if (existing) existing.remove();
      return true;
    }
    if (!existing) {
      const s = document.createElement('style');
      s.id = 'agy-we-capsule-style';
      s.textContent = `
        :host(.wm-capsule-host) {
          height: 26px !important;
          min-height: 26px !important;
          gap: 4px !important;
          align-items: center !important;
          line-height: 18px !important;
          --metric-danger: #f87171 !important;
          --metric-warn: #fbbf24 !important;
        }
        .wm-cap-slot.tone-danger,
        .wm-cap-slot.tone-danger .wm-slot-text {
          color: #f87171 !important;
        }
        .wm-ring-fill.tone-danger {
          stroke: #f87171 !important;
        }
        .wm-multi-btn,
        .wm-capsule-btn {
          height: 20px !important;
          min-height: 20px !important;
          padding: 0 7px !important;
          border-radius: 9999px !important;
          display: inline-flex !important;
          align-items: center !important;
          line-height: 18px !important;
          overflow: visible !important;
        }
        .wm-multi-btn:hover,
        .wm-capsule-btn:hover {
          background: rgba(103, 220, 231, 0.14) !important;
        }
        .wm-multi-label,
        .wm-cap-slot,
        .wm-slot-text,
        .wm-ctx-pct,
        .wm-quota-text {
          display: inline-flex !important;
          align-items: center !important;
          height: 18px !important;
          line-height: 18px !important;
          overflow: visible !important;
          text-overflow: clip !important;
          font-variant-numeric: tabular-nums !important;
        }
        .wm-multi-label {
          min-width: auto !important;
        }
        .wm-ctx-seg {
          width: auto !important;
          min-width: 58px !important;
          padding-right: 2px !important;
          gap: 5px !important;
          justify-content: center !important;
          align-items: center !important;
          overflow: visible !important;
        }
        .wm-ring-svg {
          display: block !important;
          flex-shrink: 0 !important;
        }
        .wm-ctx-pct {
          width: auto !important;
          min-width: 30px !important;
          padding-right: 2px !important;
        }
        .wm-sep {
          height: 10px !important;
          align-self: center !important;
        }
      `;
      capsuleHost.shadowRoot.appendChild(s);
    }
    return true;
  }

  function isAgentResponseEmpty(el) {
    if (!el) return false;
    if (!el.firstChild) return true;
    // O(1) 快路径：绝大多数已渲染回复直接有可见文本且不含需特殊剥离的唯一 sr-only，零 TreeWalker 开销
    const rawTxt = el.textContent;
    if (rawTxt && /\S/.test(rawTxt) && !el.querySelector('.sr-only')) {
      return false;
    }
    if (el.querySelector('[data-testid="agent-loading"]')) return false;
    const visibleMedia = el.querySelectorAll('img, video, canvas, svg, pre, table, button, a, input, textarea, iframe, [role="button"]');
    for (const node of visibleMedia) {
      if (!node.closest('.sr-only')) return false;
    }
    if (!rawTxt || !/\S/.test(rawTxt)) return true;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let txtNode;
    while ((txtNode = walker.nextNode())) {
      if (!txtNode.nodeValue || !/\S/.test(txtNode.nodeValue)) continue;
      const parent = txtNode.parentElement;
      if (parent && parent.closest('.sr-only')) continue;
      return false;
    }
    return true;
  }

  function syncEmptyAgentResponses() {
    const nodes = document.querySelectorAll('[data-testid="agent-response"]');
    for (const el of nodes) {
      const empty = isAgentResponseEmpty(el);
      if (empty) {
        if (el.getAttribute('data-we-empty') !== 'true') {
          el.setAttribute('data-we-empty', 'true');
        }
      } else if (el.hasAttribute('data-we-empty')) {
        el.removeAttribute('data-we-empty');
      }
    }
  }

  let capsuleObserverStarted = false;
  let capsuleThrottleTimer = null;
  let capsuleIdleHandle = null;

  function isIrrelevantMutation(m) {
    const target = m.target;
    if (!target) return true;
    const tag = target.nodeName;
    if (tag === 'STYLE' || tag === 'SCRIPT') return true;
    const el = target.nodeType === 1 ? target : target.parentElement;
    if (el && el.closest && (el.closest('#agy-we-modal') || el.closest('#agy-we-bg-container'))) {
      return true;
    }
    if (m.type === 'childList') {
      const nodes = [...m.addedNodes, ...m.removedNodes];
      if (nodes.length > 0 && nodes.every(n => {
        if (!n) return true;
        const nTag = n.nodeName;
        if (nTag === 'STYLE' || nTag === 'SCRIPT') return true;
        return n.nodeType === 1 && (n.id === 'agy-we-modal' || n.id === 'agy-we-bg-container' || n.id === 'agy-we-style');
      })) {
        return true;
      }
    }
    return false;
  }

  function runIdleEmptyScan() {
    capsuleIdleHandle = null;
    if (document.hidden) return;
    ensureUsageCapsuleStyled();
    syncEmptyAgentResponses();
  }

  function scheduleIdleEmptyScan() {
    if (capsuleIdleHandle !== null) return;
    if (typeof window.requestIdleCallback === 'function') {
      capsuleIdleHandle = window.requestIdleCallback(runIdleEmptyScan, { timeout: 500 });
    } else {
      capsuleIdleHandle = setTimeout(runIdleEmptyScan, 0);
    }
  }

  function watchUsageCapsule() {
    ensureUsageCapsuleStyled();
    if (!document.hidden) syncEmptyAgentResponses();
    if (capsuleObserverStarted || !document.body) return;
    capsuleObserverStarted = true;
    if (window.__AGY_WE_CAPSULE_OBS__) {
      try { window.__AGY_WE_CAPSULE_OBS__.disconnect(); } catch (_) {}
    }
    const obs = new MutationObserver((mutations) => {
      if (document.hidden || capsuleThrottleTimer) return;
      if (!mutations || mutations.every(isIrrelevantMutation)) return;
      capsuleThrottleTimer = setTimeout(() => {
        capsuleThrottleTimer = null;
        if (document.hidden) return;
        scheduleIdleEmptyScan();
      }, 450);
    });
    // 取消 characterData: true，过滤 #agy-we-modal 与 style/script 无关变更，450ms 节流 + 空闲调度
    obs.observe(document.body, { childList: true, subtree: true });
    window.__AGY_WE_CAPSULE_OBS__ = obs;
  }

  function isCoreMounted() {
    const style = document.getElementById('agy-we-style');
    return !!(
      style &&
      style.getAttribute('data-gw-build') === GW_BUILD_ID &&
      document.getElementById('agy-we-bg-container') &&
      document.getElementById('agy-we-modal') &&
      document.getElementById('agy-mascot-avatar')
    );
  }

  // 热刷新接口：清理旧观察器与定时调度，就地应用最新样式与顶栏几何
  window.__AGY_WE_HOT_REFRESH__ = function(options = {}) {
    if (capsuleThrottleTimer) {
      clearTimeout(capsuleThrottleTimer);
      capsuleThrottleTimer = null;
    }
    if (capsuleIdleHandle !== null) {
      if (typeof window.cancelIdleCallback === 'function') {
        try { window.cancelIdleCallback(capsuleIdleHandle); } catch (_) {}
      } else {
        clearTimeout(capsuleIdleHandle);
      }
      capsuleIdleHandle = null;
    }
    if (window.__AGY_WE_CAPSULE_OBS__) {
      try { window.__AGY_WE_CAPSULE_OBS__.disconnect(); } catch (_) {}
      window.__AGY_WE_CAPSULE_OBS__ = null;
    }
    capsuleObserverStarted = false;
    injectStyles(!!options.forceStyle);
    applyAppearance();
    mountDOM();
    applyDrawerLayoutVars();
    applyFilters();
    applyPlaybackSettings();
    watchUsageCapsule();
    if (options.refreshInventory) {
      fetchInventory(true);
    }
    const root = document.documentElement;
    return {
      build: GW_BUILD_ID,
      topbarH: root.style.getPropertyValue('--we-topbar-h'),
      mascotTop: root.style.getPropertyValue('--we-mascot-top'),
      mascotLeft: root.style.getPropertyValue('--we-mascot-left'),
      drawerW: root.style.getPropertyValue('--we-sidebar-dock-w'),
      drawerOpen: !!state.modalOpen,
      inventoryCount: Array.isArray(state.wallpapers) ? state.wallpapers.length : 0,
    };
  };

  // 9. 自启动保证
  function ensureMounted() {
    if (!document.body) {
      setTimeout(ensureMounted, 50);
      return;
    }
    injectStyles();
    applyAppearance();
    mountDOM();
    applyFilters();
    applyPlaybackSettings();
    watchUsageCapsule();
    fetchInventory();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureMounted);
  } else {
    ensureMounted();
  }
  setTimeout(() => {
    if (!isCoreMounted()) ensureMounted();
  }, 300);
})();
