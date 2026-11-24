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

  const SERVER_URL = 'http://127.0.0.1:43196';

  const GLOBAL_STATE_KEY = '__AGY_WE_STATE__';
  let state = window[GLOBAL_STATE_KEY] || {
    connected: false,
    wallpapers: [],
    currentPlayingId: null,
    config: {
      activeId: '3008666979',
      volume: 0,
      muted: true,
      blur: 0,
      brightness: 95,
      contrast: 110,
      saturation: 150,
      posX: 50,
      posY: 50,
      scale: 100,
      opacity: 0,
      darkness: 50,
      autoPauseOnBlur: true,
      fit: 'cover',
      playbackRate: 1.0,
    },
    currentTab: 'wallpapers',
    isPropsView: false,
    activeSlot: 'a',
    modalOpen: false,
    filterType: 'all',
    searchKeyword: '',
  };
  window[GLOBAL_STATE_KEY] = state;

  // 1. 注入样式
  function injectStyles() {
    let style = document.getElementById('agy-we-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'agy-we-style';
      document.head.appendChild(style);
    }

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
        --sidebar: rgba(13, 21, 36, 0.72) !important;
        --sidebar-muted: rgba(255, 255, 255, 0.08) !important;
        --sidebar-secondary: rgba(255, 255, 255, 0.14) !important;
      }

      /* === 2. 左侧栏深海藏青液态毛玻璃 (严格限定于侧边栏，严禁污染顶栏标题/面包屑) === */
      aside, aside nav, [class*="bg-sidebar"], [class*="sidebar"]:not([class*="titlebar"]) {
        background-color: rgba(13, 21, 36, 0.78) !important;
        backdrop-filter: blur(4px) saturate(120%) !important;
        -webkit-backdrop-filter: blur(4px) saturate(120%) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      aside div[class*="overflow-y-auto"], aside nav div[class*="overflow-y-auto"], [class*="sidebar"]:not([class*="titlebar"]) div[class*="overflow-y-auto"] {
        padding-bottom: 24px !important;
      }

      /* === 3. 壁纸舞台背景容器 (0 遮罩、全景高饱和原生直出) === */
      #agy-we-bg-container {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        overflow: hidden;
        background-color: #060913;
        will-change: transform;
        transform: translateZ(0);
      }

      .agy-we-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity 0.45s cubic-bezier(0.4, 0, 0.2, 1);
        will-change: opacity;
        /* Zero filter default for 0ms compositing */
      }

      .agy-we-layer.active {
        opacity: 1;
      }

      /* 彻底禁用全局黑蒙层，让壁纸 100% 纯净呈现 */
      #agy-we-scrim {
        display: none !important;
      }

      /* === 4. 苹果 iOS 液态玻璃浮动输入卡片 (1:1 对齐 DSH Composer) === */
      .surface-composer {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }
      .surface-composer-card {
        background: rgba(20, 26, 42, 0.78) !important;
        backdrop-filter: blur(4px) saturate(120%) !important;
        -webkit-backdrop-filter: blur(4px) saturate(120%) !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 18px !important;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
        transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
      }
      .surface-composer-card:focus-within {
        border-color: rgba(103, 220, 231, 0.65) !important;
        box-shadow: 0 12px 42px rgba(0, 0, 0, 0.45), 0 0 24px rgba(103, 220, 231, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.35) !important;
      }
      .surface-composer-card textarea, .surface-composer-card [contenteditable="true"] {
        color: #ffffff !important;
      }
      .surface-composer-card textarea::placeholder, .surface-composer-card [data-placeholder]::before {
        color: rgba(255, 255, 255, 0.65) !important;
      }
      .agy-composer-footer button, .surface-composer-card button {
        background: rgba(255, 255, 255, 0.08) !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        backdrop-filter: blur(10px) !important;
        -webkit-backdrop-filter: blur(10px) !important;
        border-radius: 9999px !important;
        color: rgba(255, 255, 255, 0.9) !important;
        transition: all 0.2s ease !important;
      }
      .agy-composer-footer button:hover, .surface-composer-card button:hover {
        background: rgba(103, 220, 231, 0.25) !important;
        border-color: #67dce7 !important;
        color: #ffffff !important;
      }

      /* === 5. 顶栏液态玻璃、通透自然融入标题体系与 Mascot 头像 === */
      header, [class*="titlebar"], [class*="topbar"], .agy-titlebar {
        background: rgba(10, 16, 32, 0.45) !important;
        backdrop-filter: blur(4px) !important;
        -webkit-backdrop-filter: blur(4px) !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
      }

      /* 抹除顶栏内所有导航与面包屑容器背景，彻底消除深色黑块，实现自然通透悬浮 */
      header nav,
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

      /* 标题胶囊：如水滴晨露般自然融入壁纸的圆角微光液态玻璃 */
      span[data-testid="breadcrumb-segment"],
      .agy-layout-vars nav span[role="button"],
      [class*="titlebar"] nav span[role="button"] {
        background: rgba(255, 255, 255, 0.12) !important;
        backdrop-filter: blur(4px) !important;
        -webkit-backdrop-filter: blur(4px) !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 9999px !important;
        padding: 2px 14px !important;
        height: 28px !important;
        display: inline-flex !important;
        align-items: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25) !important;
        transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
      }

      span[data-testid="breadcrumb-segment"]:hover,
      .agy-layout-vars nav span[role="button"]:hover,
      [class*="titlebar"] nav span[role="button"]:hover {
        background: rgba(34, 211, 238, 0.22) !important;
        border-color: rgba(34, 211, 238, 0.55) !important;
        box-shadow: 0 4px 16px rgba(34, 211, 238, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.3) !important;
        transform: translateY(-0.5px) !important;
      }

      /* 标题文字：晶莹纯白、立体微光阴影 */
      span[data-testid="breadcrumb-segment"] span.truncate,
      .agy-layout-vars nav span.truncate,
      [class*="titlebar"] nav span.truncate {
        color: #ffffff !important;
        font-size: 13px !important;
        font-weight: 500 !important;
        letter-spacing: 0.4px !important;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65) !important;
      }

      #agy-mascot-avatar {
        position: fixed;
        top: 2px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9999;
        width: 44px;
        height: 48px;
        cursor: pointer;
        user-select: none;
        -webkit-app-region: no-drag;
        transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.25s ease;
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45));
      }
      #agy-mascot-avatar:hover {
        transform: translateX(-50%) scale(1.15) translateY(2px);
        filter: drop-shadow(0 0 18px rgba(103, 220, 231, 0.9));
      }

      /* 隐藏左下角粗笨胶囊，由顶栏 Mascot 头像优雅接管 */
      #agy-we-pill {
        display: none !important;
      }

      /* === 6. 会话气泡液态毛玻璃微调 (极速零着色器开销模式) === */
      [class*="bubble"], [class*="message"], [data-message-container] {
        background-color: rgba(13, 21, 36, 0.78) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1px solid rgba(255, 255, 255, 0.08) !important;
        border-radius: 14px !important;
      }

      /* === 7. 【核心防穿透】弹窗、模态对话框、设置页与浮层：高遮蔽防穿透液态毛玻璃体系 === */
      /* 遮罩背景：变暗并叠加 18px 雾化，彻底隔离底层会话文本与立绘干扰 */
      .settings-modal-backdrop,
      [class*="modal-backdrop"],
      [class*="dialog-backdrop"],
      [data-radix-portal] [class*="backdrop"] {
        background-color: rgba(4, 7, 16, 0.72) !important;
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
      }

      /* 对话框 / 设置窗主体：高密度深海藏青毛玻璃，严防底层正文透射重叠 */
      .settings-modal-container,
      .agy-dialog,
      [role="dialog"],
      [class*="modal-container"],
      [class*="modal-window"],
      [data-radix-dialog-content] {
        --background: rgba(16, 22, 38, 0.94) !important;
        background: rgba(16, 22, 38, 0.94) !important;
        background-color: rgba(16, 22, 38, 0.94) !important;
        backdrop-filter: blur(8px) saturate(120%) !important;
        -webkit-backdrop-filter: blur(8px) saturate(120%) !important;
        border: 1px solid rgba(255, 255, 255, 0.16) !important;
        box-shadow: 0 25px 70px rgba(0, 0, 0, 0.85), 0 0 35px rgba(103, 220, 231, 0.18) !important;
      }

      /* 设置窗右侧内容面板：彻底阻断底层穿透 */
      .settings-modal-container [class*="bg-background"],
      .agy-dialog [class*="bg-background"],
      [role="dialog"] [class*="bg-background"] {
        background-color: rgba(16, 22, 38, 0.94) !important;
      }

      /* 设置窗左侧分类导航栏 */
      .settings-modal-container [class*="bg-sidebar"],
      .agy-dialog [class*="bg-sidebar"] {
        background-color: rgba(11, 16, 28, 0.85) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.08) !important;
      }

      /* 气泡菜单、下拉选择框、右键菜单与 Tooltip 浮层防透 */
      [role="menu"],
      [role="listbox"],
      [data-radix-popper-content-wrapper] > div,
      [class*="popover-content"],
      [class*="dropdown-content"],
      [class*="select-content"],
      [class*="tooltip-content"] {
        background-color: rgba(16, 23, 40, 0.96) !important;
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65) !important;
      }

      /* === 8. 现代化液态毛玻璃壁纸模态抽屉 === */
      #agy-we-modal {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: none;
        align-items: center;
        justify-content: center;
        background: rgba(4, 7, 16, 0.65);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        animation: agy-fade-in 0.22s ease-out;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      #agy-we-modal.visible {
        display: flex;
      }

      @keyframes agy-fade-in {
        from { opacity: 0; transform: scale(0.98); }
        to { opacity: 1; transform: scale(1); }
      }

      .agy-modal-window {
        width: 92vw;
        max-width: 660px;
        height: 90vh;
        max-height: 860px;
        background: rgba(22, 28, 44, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 18px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8), 0 0 30px rgba(34, 211, 238, 0.15);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        overflow: hidden;
        color: #f8fafc;
        user-select: none;
      }

      .agy-win-titlebar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 16px 0 16px;
        background: rgba(255, 255, 255, 0.03);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        min-height: 42px;
      }
      .agy-win-tabs {
        display: flex;
        align-items: flex-end;
        gap: 6px;
      }
      .agy-win-tab {
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-bottom: none;
        border-radius: 8px 8px 0 0;
        padding: 6px 14px;
        font-size: 13px;
        font-weight: 600;
        color: #f1f5f9;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
      }
      .agy-win-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .agy-win-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        font-size: 13px;
        cursor: pointer;
        padding: 4px;
        border-radius: 4px;
      }
      .agy-win-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #f8fafc;
      }
      .agy-win-close:hover {
        background: rgba(239, 68, 68, 0.8) !important;
        color: #ffffff !important;
      }

      .agy-modal-body {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .agy-current-card {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 12px 14px;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .agy-current-avatar {
        width: 48px;
        height: 48px;
        border-radius: 10px;
        object-fit: cover;
        background: #0b0f1c;
        border: 1px solid rgba(255, 255, 255, 0.15);
      }
      .agy-current-info {
        flex: 1;
        min-width: 0;
      }
      .agy-current-title {
        font-size: 14px;
        font-weight: 700;
        color: #f8fafc;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .agy-current-sub {
        font-size: 11px;
        color: #94a3b8;
      }
      .agy-btn-action {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 6px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 600;
        color: #f1f5f9;
        cursor: pointer;
        transition: all 0.2s;
      }
      .agy-btn-action:hover {
        background: rgba(34, 211, 238, 0.2);
        border-color: #22d3ee;
        color: #ffffff;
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
      .agy-search-input {
        flex: 1;
        background: rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 6px 12px;
        font-size: 12px;
        color: #f8fafc;
        outline: none;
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
    

      
:root {
  --we-cyan: #22d3ee;
  --we-cyan-sub: #38bdf8;
  --we-cyan-glow: rgba(34, 211, 238, 0.45);
  --we-bg: rgba(22, 28, 44, 0.92);
  --we-border: rgba(255, 255, 255, 0.12);
  --we-text: #f8fafc;
  --we-text-dim: #94a3b8;
}

/* 模态主窗口 (1:1 还原 Wallpaper Engine 亚克力与液态玻璃风格) */
.agy-modal-window {
  position: relative;
  z-index: 10;
  width: 92vw;
  max-width: 630px;
  height: 94vh;
  max-height: 880px;
  background: var(--we-bg);
  border: 1px solid var(--we-border);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8), 0 0 30px rgba(34, 211, 238, 0.12);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  overflow: hidden;
  color: #f8fafc;
  user-select: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  box-sizing: border-box;
}

.agy-modal-window * {
  box-sizing: border-box;
}

/* 1. 顶部 Window 标题栏 */
.agy-win-titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px 0 16px;
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  min-height: 40px;
}

.agy-win-tabs {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}

.agy-win-tab {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-bottom: none;
  border-radius: 8px 8px 0 0;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #f1f5f9;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.agy-win-tab-close {
  font-size: 11px;
  opacity: 0.6;
  cursor: pointer;
}
.agy-win-tab-close:hover {
  opacity: 1;
  color: #f87171;
}

.agy-win-tab-add {
  padding: 6px 10px;
  font-size: 14px;
  color: #94a3b8;
  cursor: pointer;
  border-radius: 6px 6px 0 0;
  transition: background 0.15s;
}
.agy-win-tab-add:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #f1f5f9;
}

.agy-win-mascot {
  display: flex;
  align-items: center;
  justify-content: center;
}
.agy-mascot-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: radial-gradient(circle, #38bdf8 0%, #0284c7 70%, #0369a1 100%);
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.35);
  cursor: pointer;
}

.agy-win-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.agy-win-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 13px;
  padding: 5px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
}
.agy-win-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

/* 模态主体滚动区域 */
.agy-modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 18px 24px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.agy-modal-body::-webkit-scrollbar {
  width: 6px;
}
.agy-modal-body::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 3px;
}

/* 2. 当前壁纸状态卡片 */
.agy-current-card {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.agy-current-avatar {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  object-fit: cover;
  background: #0b0f1c;
  border: 1px solid rgba(255, 255, 255, 0.15);
  flex-shrink: 0;
}

.agy-current-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.agy-current-title {
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.agy-current-sub {
  font-size: 11px;
  color: #94a3b8;
}

.agy-current-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.agy-btn-action {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
  cursor: pointer;
  transition: all 0.2s;
}
.agy-btn-action:hover {
  background: rgba(34, 211, 238, 0.2);
  border-color: #22d3ee;
  color: #ffffff;
}

/* 3. 轮播列表控制行 */
.agy-playlist-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(0, 0, 0, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 10px;
  padding: 10px 14px;
}

.agy-playlist-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.agy-playlist-select-wrap {
  flex: 1;
  position: relative;
}

.agy-playlist-select {
  width: 100%;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 12px;
  color: #cbd5e1;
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
}

.agy-autorotate-title {
  font-size: 12px;
  font-weight: 600;
  color: #f1f5f9;
}

.agy-autorotate-hint {
  font-size: 11px;
  color: var(--we-cyan-sub);
  margin-top: 1px;
}

/* 4. 三段式主导航 [壁纸] [外观] [播放] */
.agy-main-tabs {
  display: flex;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 3px;
  gap: 4px;
}

.agy-tab-item {
  flex: 1;
  text-align: center;
  padding: 7px 0;
  font-size: 13px;
  font-weight: 600;
  color: #94a3b8;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}
.agy-tab-item:hover {
  color: #f8fafc;
}
.agy-tab-item.active {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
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
  gap: 12px;
}
.agy-tab-panel.active {
  display: flex;
}

/* === 标签页 1: 壁纸库 (Image 2) === */
.agy-search-filter-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.agy-search-input-wrap {
  flex: 1;
  min-width: 180px;
}

.agy-search-input {
  width: 100%;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 12px;
  color: #f8fafc;
  outline: none;
  transition: border-color 0.2s;
}
.agy-search-input:focus {
  border-color: var(--we-cyan);
}

.agy-filter-dropdowns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.agy-dropdown-select {
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  color: #cbd5e1;
  outline: none;
  cursor: pointer;
}
.agy-dropdown-select option {
  background: #0f172a;
  color: #f8fafc;
}

.agy-view-mode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.agy-view-toggle {
  display: inline-flex;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}

.agy-view-btn {
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;
}
.agy-view-btn.active {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

/* 4 列 16:10 壁纸卡片 */
.agy-cards-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
  padding-right: 4px;
}
.agy-cards-grid::-webkit-scrollbar {
  width: 5px;
}
.agy-cards-grid::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 3px;
}

.agy-wp-card {
  position: relative;
  height: 82px;
  border-radius: 6px;
  overflow: hidden;
  background: #0a0e1c;
  border: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.agy-wp-card:hover {
  transform: translateY(-2px);
  border-color: rgba(34, 211, 238, 0.6);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5);
}
.agy-wp-card.active {
  border: 2px solid var(--we-cyan);
  box-shadow: 0 0 14px var(--we-cyan-glow);
}

.agy-wp-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.agy-wp-badge {
  position: absolute;
  top: 5px;
  left: 5px;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  letter-spacing: 0.2px;
  z-index: 2;
}

.agy-wp-badge.badge-video {
  background: #84cc16 !important;
  color: #0b1120 !important;
  font-weight: 700 !important;
  border: none !important;
}

.agy-wp-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px 6px 4px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.45) 55%, transparent 100%);
  pointer-events: none;
  z-index: 2;
}

.agy-wp-title {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}

/* 声音控制面板 */
.agy-sound-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 12px;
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
  color: #cbd5e1;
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
  background: rgba(0, 0, 0, 0.55);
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

/* === 标签页 2: 外观 - 玻璃 UI 与主题设置 (Image 5 & Image 4) === */
.agy-theme-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.agy-sec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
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
  border: 2px solid transparent;
  transition: transform 0.15s, border-color 0.15s;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.agy-color-circle:hover {
  transform: scale(1.15);
}
.agy-color-circle.active {
  border-color: var(--we-cyan);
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
  background: rgba(0, 0, 0, 0.28);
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


      /* 宿主背景舞台挂载 */
      #agy-we-bg-container {
        position: fixed !important;
        inset: 0 !important;
        z-index: 0 !important;
        overflow: hidden !important;
        pointer-events: none !important;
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
      }
      .agy-we-layer.active {
        opacity: 1 !important;
        z-index: 2 !important;
      }
      #root, .agy-shell {
        position: relative !important;
        z-index: 1 !important;
      }

      /* 模态浮层包裹 */
      #agy-we-modal {
        position: fixed !important;
        inset: 0 !important;
        z-index: 1000000 !important;
        display: none;
        align-items: center !important;
        justify-content: center !important;
        background: rgba(0, 0, 0, 0.45) !important;
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
      }
      #agy-we-modal.visible {
        display: flex !important;
      }

      /* 顶栏原生菜单栏 (Antigravity 工作区 视图 窗口) 高层级常驻保障，防遮挡防覆盖 */
      div[data-testid="title-menu-bar"],
      .shrink-0:has(> [data-testid="title-menu-bar"]),
      div:has(> [data-testid="title-menu-bar"]) {
        display: flex !important;
        visibility: visible !important;
        opacity: 1 !important;
        height: 35px !important;
        min-height: 35px !important;
        position: relative !important;
        z-index: 99999 !important;
        pointer-events: auto !important;
      }

      /* 顶栏独立 Mascot 徽章 (在宿主顶栏悬浮) */
      #agy-mascot-avatar {
        position: fixed !important;
        top: 6px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        z-index: 999999 !important;
        width: 32px !important;
        height: 32px !important;
        border-radius: 50% !important;
        cursor: pointer !important;
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.7) !important;
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
      }
      #agy-mascot-avatar:hover {
        transform: translateX(-50%) scale(1.15) !important;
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
      videoA.loop = true;
      videoA.playsInline = true;
      videoA.muted = true;
      bgContainer.appendChild(videoA);

      const videoB = document.createElement('video');
      videoB.id = 'agy-we-video-b';
      videoB.className = 'agy-we-layer';
      videoB.loop = true;
      videoB.playsInline = true;
      videoB.muted = true;
      bgContainer.appendChild(videoB);

      const iframe = document.createElement('iframe');
      iframe.id = 'agy-we-iframe';
      iframe.className = 'agy-we-layer';
      bgContainer.appendChild(iframe);

      const imageLayer = document.createElement('img');
      imageLayer.id = 'agy-we-image';
      imageLayer.className = 'agy-we-layer active';
      imageLayer.src = `${SERVER_URL}/media/preview/3225111901`;
      bgContainer.appendChild(imageLayer);

      document.body.prepend(bgContainer);
    }

    // 悬浮顶栏 Mascot
    let mascot = document.getElementById('agy-mascot-avatar');
    if (!mascot) {
      mascot = document.createElement('div');
      mascot.id = 'agy-mascot-avatar';
      mascot.className = 'agy-mascot-badge';
      mascot.title = '🌸 动态壁纸控制台 (点击呼出)';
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
      `;
      mascot.addEventListener('click', toggleModal);
      document.body.appendChild(mascot);
    }

    // 模态弹窗
    let modal = document.getElementById('agy-we-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'agy-we-modal';
      modal.innerHTML = `
        <div class="agy-modal-window">
          <!-- 1. Window 标题栏 -->
          <div class="agy-win-titlebar">
            <div class="agy-win-tabs">
              <div class="agy-win-tab">
                <span>壁纸</span>
                <span class="agy-win-tab-close" id="agy-btn-close-tab" title="关闭标签页">✕</span>
              </div>
              <div class="agy-win-tab-add" title="添加标签页">+</div>
            </div>
            <div class="agy-win-mascot">
              <div class="agy-mascot-badge" title="水神芙宁娜 · Mascot">
                <svg viewBox="0 0 36 36" width="24" height="24">
                  <defs>
                    <linearGradient id="modalMGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stop-color="#38bdf8"/>
                      <stop offset="50%" stop-color="#818cf8"/>
                      <stop offset="100%" stop-color="#c084fc"/>
                    </linearGradient>
                  </defs>
                  <circle cx="18" cy="18" r="16" fill="url(#modalMGrad)" stroke="rgba(255,255,255,0.7)" stroke-width="1.5"/>
                  <path d="M18 7 L20.5 14.5 L28 17 L20.5 19.5 L18 27 L15.5 19.5 L8 17 L15.5 14.5 Z" fill="#ffffff"/>
                  <circle cx="18" cy="17" r="2.5" fill="#38bdf8"/>
                </svg>
              </div>
            </div>
            <div class="agy-win-actions">
              <button class="agy-win-btn" title="分屏">◫</button>
              <button class="agy-win-btn" title="全屏">⛶</button>
              <button class="agy-win-btn" id="agy-btn-modal-close" title="关闭窗口">✕</button>
            </div>
          </div>

          <div class="agy-modal-body">
            <!-- 2. 当前壁纸状态卡片 -->
            <div class="agy-current-card">
              <img class="agy-current-avatar" id="agy-cur-avatar" src="${SERVER_URL}/media/preview/3225111901" alt="preview" />
              <div class="agy-current-info">
                <div class="agy-current-title" id="agy-cur-title">blue eyes anime girl</div>
                <div class="agy-current-sub" id="agy-cur-sub">场景 · 实时渲染 · 播放中</div>
              </div>
              <div class="agy-current-actions">
                <button class="agy-btn-action" id="agy-action-pause">暂停</button>
                <button class="agy-btn-action" id="agy-action-refresh">刷新</button>
                <button class="agy-btn-action" id="agy-action-clear">清除</button>
              </div>
            </div>

            <!-- 3. 轮播列表控制行 -->
            <div class="agy-playlist-box">
              <div class="agy-playlist-row">
                <div class="agy-playlist-select-wrap">
                  <select class="agy-playlist-select" id="agy-playlist-select">
                    <option value="none">—— 暂无轮播列表 ——</option>
                    <option value="all">全部壁纸循环</option>
                    <option value="video">仅视频壁纸</option>
                  </select>
                </div>
                <button class="agy-btn-action" id="agy-action-next">下一张</button>
              </div>
              <div class="agy-autorotate-row">
                <div>
                  <div class="agy-autorotate-title">自动轮播</div>
                  <div class="agy-autorotate-hint">先到设置页新建一个轮播列表</div>
                </div>
                <div class="agy-toggle" id="agy-autorotate-toggle">
                  <div class="agy-toggle-thumb"></div>
                </div>
              </div>
            </div>

            <!-- 4. 三段式主导航 [壁纸] [外观] [播放] -->
            <div class="agy-main-tabs">
              <div class="agy-tab-item active" data-tab="wallpapers">壁纸</div>
              <div class="agy-tab-item" data-tab="appearance">外观</div>
              <div class="agy-tab-item" data-tab="playback">播放</div>
            </div>
            <div class="agy-sub-btn" id="agy-we-btn-props">壁纸属性</div>

            <!-- 5. 标签页 1: 壁纸库 (Image 2) -->
            <div class="agy-tab-panel active" id="agy-panel-wallpapers">
              <div class="agy-search-filter-row">
                <div class="agy-search-input-wrap">
                  <input type="text" class="agy-search-input" id="agy-search-input" placeholder="搜索壁纸标题..." />
                </div>
                <div class="agy-filter-dropdowns">
                  <select class="agy-dropdown-select" id="agy-filter-rating">
                    <option value="all">内容分级</option>
                    <option value="everyone">普遍适用</option>
                    <option value="mature">高敏限制</option>
                  </select>
                  <select class="agy-dropdown-select" id="agy-filter-type">
                    <option value="all">类型</option>
                    <option value="scene">场景</option>
                    <option value="video">视频</option>
                    <option value="web">网页</option>
                  </select>
                  <select class="agy-dropdown-select" id="agy-filter-sort">
                    <option value="default">壁纸...</option>
                    <option value="title">按名称排序</option>
                    <option value="mtime">最新添加</option>
                  </select>
                </div>
              </div>

              <div class="agy-view-mode-row">
                <div class="agy-view-toggle">
                  <div class="agy-view-btn" data-mode="list">列表</div>
                  <div class="agy-view-btn active" data-mode="card">卡片</div>
                </div>
              </div>

              <!-- 四列壁纸卡片网格 -->
              <div class="agy-cards-grid" id="agy-cards-grid"></div>

              <!-- 声音控制面板 -->
              <div class="agy-sound-section">
                <div class="agy-section-title">声音</div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">音量</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-volume" min="0" max="100" value="0" />
                  <span class="agy-value-badge" id="agy-badge-volume">0 %</span>
                </div>
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">壁纸音轨</div>
                    <div class="agy-track-hint">关闭=静音 (保留音量数值) · 开启时音量 0 自动 50%</div>
                  </div>
                  <div class="agy-toggle active" id="agy-track-toggle">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>
              </div>

              <div class="agy-footer-action-wrap">
                <button class="agy-btn-footer" id="agy-btn-adv-settings">壁纸高级设置 ›</button>
              </div>
            </div>

            <!-- 6. 标签页 2: 外观 - 玻璃 UI 与主题设置 (Image 5 & Image 4) -->
            <div class="agy-tab-panel" id="agy-panel-appearance">
              <div class="agy-theme-section">
                <!-- 主题 -->
                <div class="agy-sec-header">
                  <div class="agy-sec-title">主题</div>
                  <button class="agy-icon-btn" id="agy-btn-reset-theme" title="重置主题">↺</button>
                </div>
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">主题随壁纸</div>
                    <div class="agy-track-hint">试验性功能 · 关 = 不按壁纸自动改深浅主题 (默认关)</div>
                  </div>
                  <div class="agy-toggle" id="agy-toggle-theme-wp">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 细节 -->
                <div class="agy-sec-header">
                  <div class="agy-sec-title">细节</div>
                  <div class="agy-sec-icons">
                    <button class="agy-icon-btn">^</button>
                    <button class="agy-icon-btn" id="agy-btn-reset-details" title="重置细节">↺</button>
                  </div>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">边框</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-border" min="0" max="100" value="35" />
                  <span class="agy-value-badge" id="agy-badge-border">35 %</span>
                </div>

                <!-- 玻璃 UI -->
                <div class="agy-sec-header">
                  <div class="agy-sec-title">玻璃 UI</div>
                  <div class="agy-sec-icons">
                    <button class="agy-icon-btn">^</button>
                    <button class="agy-icon-btn" id="agy-btn-reset-glass" title="重置玻璃 UI">↺</button>
                  </div>
                </div>

                <!-- 玻璃颜色 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">玻璃颜色</span>
                  <div class="agy-color-swatches-row" id="agy-glass-color-swatches">
                    <div class="agy-color-circle" style="background: #ffffff;" data-color="#ffffff"></div>
                    <div class="agy-color-circle active" style="background: #0f2936;" data-color="#0f2936"></div>
                    <div class="agy-color-circle" style="background: #38bdf8;" data-color="#38bdf8"></div>
                    <div class="agy-color-circle" style="background: #f472b6;" data-color="#f472b6"></div>
                    <div class="agy-color-circle" style="background: #fb923c;" data-color="#fb923c"></div>
                    <div class="agy-color-circle" style="background: #fb7185;" data-color="#fb7185"></div>
                    <div class="agy-color-circle" style="background: #0f172a;" data-color="#0f172a"></div>
                    <span class="agy-link-custom">自定义</span>
                  </div>
                </div>

                <!-- 玻璃透明度 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">玻璃透明度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-glass-opacity" min="0" max="100" value="40" />
                  <span class="agy-value-badge" id="agy-badge-glass-opacity">40 %</span>
                </div>

                <!-- 雾化 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">雾化</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-glass-blur" min="0" max="30" value="9" />
                  <span class="agy-value-badge" id="agy-badge-glass-blur">9 px</span>
                </div>

                <!-- 额外补雾化的选择器 -->
                <div class="agy-segmented-block">
                  <div class="agy-track-title">额外补雾化的选择器</div>
                  <div class="agy-track-hint">给第三方插件自己的面板补上毛玻璃（它们自身没有模糊，全局「雾化」对它们无效）</div>
                  <input type="text" class="agy-text-input" id="agy-input-extra-selectors" placeholder="例如 .dsh-mobile-control_panel, .dir..." />
                </div>

                <!-- 玻璃保真度 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">玻璃保真度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-glass-fidelity" min="0" max="100" value="20" />
                  <span class="agy-value-badge" id="agy-badge-glass-fidelity">20 %</span>
                </div>

                <!-- 思考块液态玻璃 -->
                <div class="agy-segmented-block">
                  <div class="agy-track-title">思考块液态玻璃</div>
                  <div class="agy-track-hint">对话内容的三挡：关（半透明）/ 液态玻璃 / 原生（正文实色、输入框保持玻璃）</div>
                  <div class="agy-segmented-group" id="agy-seg-thought">
                    <div class="agy-seg-btn" data-val="off">关</div>
                    <div class="agy-seg-btn active" data-val="liquid">液态玻璃</div>
                    <div class="agy-seg-btn" data-val="native">原生</div>
                  </div>
                </div>

                <!-- 左侧栏液态玻璃 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">左侧栏液态玻璃</div>
                    <div class="agy-track-hint">左侧栏也跟随玻璃配方（配色 / 玻璃颜色 / 透明度 / 雾化 / 边框）</div>
                  </div>
                  <div class="agy-toggle active" id="agy-toggle-left-bar">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 标题栏液态玻璃 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">标题栏液态玻璃</div>
                    <div class="agy-track-hint">标题栏也跟随玻璃配方（配色 / 玻璃颜色 / 透明度 / 雾化 / 边框）</div>
                  </div>
                  <div class="agy-toggle active" id="agy-toggle-title-bar">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 第三方弹窗不透明底 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">第三方弹窗不透明底</div>
                    <div class="agy-track-hint">给第三方插件的弹窗补实底</div>
                  </div>
                  <div class="agy-toggle active" id="agy-toggle-thirdparty-opaque">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 市场吸顶条裁掉下层内容 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">市场吸顶条裁掉下层内容</div>
                    <div class="agy-track-hint">吸顶的搜索/分类条下面不再透出卡片</div>
                  </div>
                  <div class="agy-toggle active" id="agy-toggle-sticky-clip">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 市场吸顶条·渐隐宽度 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">市场吸顶条·渐隐宽度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-sticky-fade" min="0" max="60" value="26" />
                  <span class="agy-value-badge" id="agy-badge-sticky-fade">26 px</span>
                </div>

                <!-- 详细玻璃调节 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">详细玻璃调节</div>
                    <div class="agy-track-hint">各面独立配置、放置细纲等进阶旋钮（默认收起）</div>
                  </div>
                  <div class="agy-toggle" id="agy-toggle-detail-glass">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 内容面玻璃·独立配置 -->
                <div class="agy-track-row">
                  <div>
                    <div class="agy-track-title">内容面玻璃·独立配置</div>
                    <div class="agy-track-hint">阅读文件页 / 编辑器 / 终端的底色</div>
                  </div>
                  <div class="agy-toggle active" id="agy-toggle-content-glass">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 内容面透明度 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">内容面透明度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-content-opacity" min="0" max="100" value="20" />
                  <span class="agy-value-badge" id="agy-badge-content-opacity">20 %</span>
                </div>

                <!-- 内容面底色 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">内容面底色</span>
                  <div class="agy-color-swatches-row" id="agy-content-color-swatches">
                    <div class="agy-color-circle agy-color-none" data-color="transparent" title="无底色"></div>
                    <div class="agy-color-circle" style="background: #ffffff;" data-color="#ffffff"></div>
                    <div class="agy-color-circle active" style="background: #0f2936;" data-color="#0f2936"></div>
                    <div class="agy-color-circle" style="background: #38bdf8;" data-color="#38bdf8"></div>
                    <div class="agy-color-circle" style="background: #f472b6;" data-color="#f472b6"></div>
                    <div class="agy-color-circle" style="background: #fb923c;" data-color="#fb923c"></div>
                    <div class="agy-color-circle" style="background: #fb7185;" data-color="#fb7185"></div>
                    <div class="agy-color-circle" style="background: #0f172a;" data-color="#0f172a"></div>
                    <span class="agy-link-custom">自定义</span>
                  </div>
                </div>

                <!-- 侧边栏圆角 -->
                <div class="agy-slider-row">
                  <span class="agy-slider-label">侧边栏圆角</span>
                  <select class="agy-dropdown-select" id="agy-select-sidebar-radius" style="flex: 1;">
                    <option value="0px">0px</option>
                    <option value="8px">8px</option>
                    <option value="12px" selected>12px</option>
                    <option value="16px">16px</option>
                    <option value="24px">24px</option>
                  </select>
                  <button class="agy-icon-btn" id="agy-btn-reset-radius" title="重置圆角">↺</button>
                </div>

                <div class="agy-footer-action-wrap">
                  <button class="agy-btn-footer" id="agy-btn-more-appearance">更多外观设置 ›</button>
                </div>
              </div>
            </div>

            <!-- 7. 壁纸属性微调视图 (Image 3) -->
            <div class="agy-tab-panel" id="agy-panel-props">
              <div class="agy-appearance-section">
                <div class="agy-section-title">画面</div>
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
                  <input type="range" class="agy-cyan-slider" id="agy-slider-saturation" min="0" max="250" value="150" />
                  <span class="agy-value-badge" id="agy-badge-saturation">150 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">水平</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-posx" min="0" max="100" value="50" />
                  <span class="agy-value-badge" id="agy-badge-posx">50 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">垂直</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-posy" min="0" max="100" value="50" />
                  <span class="agy-value-badge" id="agy-badge-posy">50 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">缩放</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-scale" min="50" max="200" value="100" />
                  <span class="agy-value-badge" id="agy-badge-scale">100 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">壁纸透明度</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-opacity" min="0" max="100" value="0" />
                  <span class="agy-value-badge" id="agy-badge-opacity">0 %</span>
                </div>
                <div class="agy-slider-row">
                  <span class="agy-slider-label">暗化</span>
                  <input type="range" class="agy-cyan-slider" id="agy-slider-darkness" min="0" max="100" value="50" />
                  <span class="agy-value-badge" id="agy-badge-darkness">50 %</span>
                </div>

                <!-- 场景实时渲染开关 -->
                <div class="agy-track-row" style="margin-top: 10px;">
                  <div>
                    <div class="agy-track-title">场景实时渲染</div>
                    <div class="agy-track-hint">WebGL 实时渲染 · 失败自动降级</div>
                  </div>
                  <div class="agy-toggle active" id="agy-webgl-toggle">
                    <div class="agy-toggle-thumb"></div>
                  </div>
                </div>

                <!-- 启动最长等待时间 -->
                <div class="agy-segmented-block" style="margin-top: 10px;">
                  <div class="agy-seg-title">启动最长等待时间</div>
                  <div class="agy-segmented-group" id="agy-seg-waittime">
                    <div class="agy-seg-btn" data-val="立即">立即</div>
                    <div class="agy-seg-btn active" data-val="≤3s">≤3s</div>
                    <div class="agy-seg-btn" data-val="≤5s">≤5s</div>
                    <div class="agy-seg-btn" data-val="≤10s">≤10s</div>
                  </div>
                </div>

                <!-- 实时渲染帧率 -->
                <div class="agy-segmented-block" style="margin-top: 10px;">
                  <div class="agy-seg-title">实时渲染帧率</div>
                  <div class="agy-seg-hint">渲染 fps - 越低越省电</div>
                  <div class="agy-segmented-group" id="agy-seg-fps">
                    <div class="agy-seg-btn" data-val="15fps">15fps</div>
                    <div class="agy-seg-btn active" data-val="30fps">30fps</div>
                    <div class="agy-seg-btn" data-val="60fps">60fps</div>
                  </div>
                </div>

                <div class="agy-footer-action-wrap">
                  <button class="agy-btn-footer" id="agy-btn-more-play">更多播放设置 ›</button>
                </div>
              </div>
            </div>

            <!-- 8. 标签页 3: 播放配置 -->
            <div class="agy-tab-panel" id="agy-panel-playback">
              <div class="agy-theme-section">
                <div class="agy-section-title">播放与节能</div>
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
                  <div class="agy-seg-title">轮播间隔</div>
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
      `;
      document.body.appendChild(modal);

      bindModalEvents();
    }

    return true;
  }

  // 3. 模态开关
  function toggleModal() {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;
    state.modalOpen = !state.modalOpen;
    if (state.modalOpen) {
      modal.classList.add('visible');
      renderCards();
    } else {
      modal.classList.remove('visible');
    }
  }

  // 4. 标签页与壁纸属性视图切换
  function switchTab(tabKey) {
    state.currentTab = tabKey;
    state.isPropsView = false;
    const propsBtn = document.getElementById('agy-we-btn-props');
    if (propsBtn) propsBtn.classList.remove('active');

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
    if (propsBtn) propsBtn.classList.toggle('active', state.isPropsView);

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

    const filters = `blur(${state.config.blur}px) brightness(${state.config.brightness}%) contrast(${state.config.contrast}%) saturate(${state.config.saturation}%)`;
    bgContainer.style.filter = filters;
    bgContainer.style.opacity = (1 - (state.config.opacity / 100));
    bgContainer.style.transform = `scale(${state.config.scale / 100}) translate(${state.config.posX - 50}%, ${state.config.posY - 50}%)`;
    
    // 清理子图层上可能残留的历史内联 opacity / filter
    const layers = bgContainer.querySelectorAll('.agy-we-layer');
    layers.forEach(l => {
      l.style.filter = '';
      l.style.opacity = '';
      l.style.transform = '';
    });
  }

  // 5. 事件绑定
  function bindModalEvents() {
    const modal = document.getElementById('agy-we-modal');
    if (!modal) return;

    document.getElementById('agy-btn-modal-close').addEventListener('click', toggleModal);
    document.getElementById('agy-btn-close-tab').addEventListener('click', toggleModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) toggleModal();
    });

    // 标签页点击
    modal.querySelectorAll('.agy-main-tabs .agy-tab-item').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // 壁纸属性切换
    document.getElementById('agy-we-btn-props').addEventListener('click', togglePropsView);

    // 搜索与过滤
    document.getElementById('agy-search-input').addEventListener('input', (e) => {
      state.searchKeyword = e.target.value.trim().toLowerCase();
      renderCards();
    });

    document.getElementById('agy-filter-type').addEventListener('change', (e) => {
      state.filterType = e.target.value;
      renderCards();
    });

    // 动作按钮
    document.getElementById('agy-action-refresh').addEventListener('click', fetchInventory);
    document.getElementById('agy-action-clear').addEventListener('click', () => {
      applyWallpaperById('3225111901', true);
    });

    // 滑块联动
    const sliders = [
      { id: 'agy-slider-volume', badge: 'agy-badge-volume', unit: ' %', key: 'volume' },
      { id: 'agy-slider-blur', badge: 'agy-badge-blur', unit: ' px', key: 'blur' },
      { id: 'agy-slider-brightness', badge: 'agy-badge-brightness', unit: ' %', key: 'brightness' },
      { id: 'agy-slider-contrast', badge: 'agy-badge-contrast', unit: ' %', key: 'contrast' },
      { id: 'agy-slider-saturation', badge: 'agy-badge-saturation', unit: ' %', key: 'saturation' },
      { id: 'agy-slider-posx', badge: 'agy-badge-posx', unit: ' %', key: 'posX' },
      { id: 'agy-slider-posy', badge: 'agy-badge-posy', unit: ' %', key: 'posY' },
      { id: 'agy-slider-scale', badge: 'agy-badge-scale', unit: ' %', key: 'scale' },
      { id: 'agy-slider-opacity', badge: 'agy-badge-opacity', unit: ' %', key: 'opacity' },
      { id: 'agy-slider-darkness', badge: 'agy-badge-darkness', unit: ' %', key: 'darkness' },
      { id: 'agy-slider-border', badge: 'agy-badge-border', unit: ' %' },
      { id: 'agy-slider-glass-opacity', badge: 'agy-badge-glass-opacity', unit: ' %' },
      { id: 'agy-slider-glass-blur', badge: 'agy-badge-glass-blur', unit: ' px' },
      { id: 'agy-slider-glass-fidelity', badge: 'agy-badge-glass-fidelity', unit: ' %' },
      { id: 'agy-slider-sticky-fade', badge: 'agy-badge-sticky-fade', unit: ' px' },
      { id: 'agy-slider-content-opacity', badge: 'agy-badge-content-opacity', unit: ' %' }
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
            applyFilters();
          }
        });
      }
    });

    // Toggles
    modal.querySelectorAll('.agy-toggle').forEach(t => {
      t.addEventListener('click', () => {
        t.classList.toggle('active');
        if (t.id === 'agy-track-toggle') {
          state.config.muted = !t.classList.contains('active');
          const vid = state.activeSlot === 'a' ? document.getElementById('agy-we-video-a') : document.getElementById('agy-we-video-b');
          if (vid) vid.muted = state.config.muted;
        }
      });
    });

    // Segmented buttons
    modal.querySelectorAll('.agy-segmented-group').forEach(grp => {
      grp.querySelectorAll('.agy-seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          grp.querySelectorAll('.agy-seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
        });
      });
    });

    // Swatches
    modal.querySelectorAll('.agy-color-swatches-row').forEach(row => {
      row.querySelectorAll('.agy-color-circle').forEach(sw => {
        sw.addEventListener('click', () => {
          row.querySelectorAll('.agy-color-circle').forEach(s => s.classList.remove('active'));
          sw.classList.add('active');
        });
      });
    });

    // 全局快捷键 Alt+W 唤醒
    window.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'w' || e.key === 'W')) {
        toggleModal();
      }
    });
  }

  // 6. 拉取壁纸清单
  async function fetchInventory() {
    try {
      const resp = await fetch(`${SERVER_URL}/api/inventory`);
      const data = await resp.json();
      state.connected = true;
      state.wallpapers = data.wallpapers || [];
      renderCards();
      let targetId = null;
      try { targetId = localStorage.getItem('agy_we_active_id'); } catch(_) {}
      if (!targetId) targetId = state.config.activeId || (state.wallpapers[0] ? state.wallpapers[0].id : null);
      if (!state.currentPlayingId || state.currentPlayingId !== String(targetId)) {
        if (targetId) applyWallpaperById(targetId, false);
      }
    } catch (e) {
      console.warn('[AGY-WE] Media server reconnecting...', e);
      setTimeout(fetchInventory, 3000);
    }
  }

  // 7. 渲染 4 列卡片网格
  function renderCards() {
    const grid = document.getElementById('agy-cards-grid');
    if (!grid) return;

    let filtered = state.wallpapers;
    if (state.filterType !== 'all') {
      filtered = filtered.filter(w => w.type === state.filterType);
    }
    if (state.searchKeyword) {
      filtered = filtered.filter(w => (w.title || '').toLowerCase().includes(state.searchKeyword));
    }

    grid.innerHTML = filtered.map(w => {
      const isAct = String(w.id) === String(state.config.activeId);
      const isVid = w.hasVideo;
      return `
        <div class="agy-wp-card ${isAct ? 'active' : ''}" data-id="${w.id}" title="${w.title}">
          <img class="agy-wp-thumb" src="${SERVER_URL}${w.previewUrl}" alt="${w.title}" loading="lazy" />
          <div class="agy-wp-badge ${isVid ? 'badge-video' : ''}">${isVid ? '视频' : '场景'}</div>
          <div class="agy-wp-overlay">
            <span class="agy-wp-title">${w.title}</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.agy-wp-card').forEach(card => {
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const id = card.getAttribute('data-id');
        // 0ms 触感瞬时反馈：点击瞬间高亮并响应，无需等待图片加载
        grid.querySelectorAll('.agy-wp-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        applyWallpaperById(id, true);
      });
    });
  }

  // 跨图层平滑双缓冲 Crossfade 调度器 (全程 0 黑屏、0 撕裂、0 阻塞)
  let switchGeneration = 0;
  let transitionTimer = null;

  function fadeToLayer(targetLayer, oldLayers, onDone) {
    if (transitionTimer) {
      clearTimeout(transitionTimer);
      transitionTimer = null;
    }
    if (!targetLayer) return;

    // 1. 目标图层立即置顶并淡入 (0 -> 1)
    targetLayer.style.display = 'block';
    targetLayer.offsetWidth; // 触发样式重排以确保过渡生效
    targetLayer.classList.add('active');

    // 2. 旧图层保持渲染并淡出 (1 -> 0)
    oldLayers.forEach(l => {
      if (l && l !== targetLayer) {
        l.classList.remove('active');
      }
    });

    // 3. 过渡时间(240ms)结束后彻底隐藏旧图层，彻底消除黑屏真空期
    transitionTimer = setTimeout(() => {
      oldLayers.forEach(l => {
        if (l && l !== targetLayer) {
          l.style.display = 'none';
          if (l.tagName === 'VIDEO') {
            try { l.pause(); } catch(_) {}
          } else if (l.tagName === 'IFRAME') {
            try { l.contentWindow.postMessage({ __weLive: 1, op: 'pause' }, '*'); } catch(_) {}
          }
        }
      });
      if (onDone) onDone();
    }, 240);
  }

  // 监听 WebWallGL 场景首帧就绪通知
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'WE_SCENE_READY') {
      const iframe = document.getElementById('agy-we-iframe');
      if (iframe && iframe.style.display !== 'none') {
        const videoA = document.getElementById('agy-we-video-a');
        const videoB = document.getElementById('agy-we-video-b');
        const imgLayer = document.getElementById('agy-we-image');
        fadeToLayer(iframe, [videoA, videoB, imgLayer]);
      }
    }
  });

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
    if (avatarEl) avatarEl.src = `${SERVER_URL}${target.previewUrl}`;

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

      nextVideo.removeAttribute('crossorigin');
      nextVideo.loop = true;
      nextVideo.playsInline = true;
      nextVideo.muted = state.config.muted;
      nextVideo.volume = state.config.volume / 100;
      nextVideo.playbackRate = state.config.playbackRate || 1.0;
      nextVideo.preload = 'auto';

      let transitioned = false;
      const startCrossfade = () => {
        if (transitioned || thisGen !== switchGeneration) return;
        transitioned = true;
        nextVideo.play().catch(() => {});
        state.activeSlot = nextSlot;
        fadeToLayer(nextVideo, [curVideo, iframe, imgLayer]);
      };

      nextVideo.oncanplay = startCrossfade;
      nextVideo.onloadeddata = startCrossfade;
      nextVideo.onplaying = startCrossfade;

      const mediaUrl = `${SERVER_URL}${target.videoUrl}`;
      if (nextVideo.src !== mediaUrl) {
        nextVideo.src = mediaUrl;
      }
      nextVideo.play().catch(() => {});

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
        }
      };
      setTimeout(() => {
        if (thisGen === switchGeneration) fadeToLayer(iframe, [videoA, videoB, imgLayer]);
      }, 400);
    } else {
      // 场景 / WebGL 实时动态渲染 或 纯原画超清呈现
      if (target.hasScenePkg && iframe) {
        const liveSrc = `${SERVER_URL}/scene-live/index.html?type=scene&src=${target.id}&mediaBase=${SERVER_URL}/scene-files`;
        
        let hotSwapped = false;
        if (iframe.dataset.loaded === '1') {
          try {
            iframe.style.display = 'block';
            iframe.contentWindow.postMessage({ __weLive: 1, op: 'resume' }, '*');
            iframe.contentWindow.postMessage({
              __weLive: 1,
              op: 'setWallpaper',
              payload: { type: 'scene', src: target.id, mediaBase: `${SERVER_URL}/scene-files` }
            }, '*');
            hotSwapped = true;
          } catch (_) {}
        }

        if (hotSwapped) {
          fadeToLayer(iframe, [videoA, videoB, imgLayer]);
        } else {
          iframe.style.display = 'block';
          iframe.dataset.loaded = '1';
          if (iframe.src !== liveSrc) {
            iframe.src = liveSrc;
          }
          let sceneDone = false;
          const onReady = () => {
            if (sceneDone || thisGen !== switchGeneration) return;
            sceneDone = true;
            fadeToLayer(iframe, [videoA, videoB, imgLayer]);
          };
          iframe.onload = onReady;
          setTimeout(onReady, 600);
        }
      } else {
        // 纯静态原画壁纸
        if (imgLayer) {
          const frameUrl = `${SERVER_URL}/media/frame/${target.id}`;
          const previewUrl = `${SERVER_URL}/media/preview/${target.id}`;
          const preloader = new Image();
          preloader.onload = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = preloader.src;
            fadeToLayer(imgLayer, [videoA, videoB, iframe]);
          };
          preloader.onerror = () => {
            if (thisGen !== switchGeneration) return;
            imgLayer.src = previewUrl;
            fadeToLayer(imgLayer, [videoA, videoB, iframe]);
          };
          preloader.src = frameUrl;
        }
      }
    }

    applyFilters();

    if (syncServer) {
      try {
        await fetch(`${SERVER_URL}/api/set-active`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        });
      } catch (e) {}
    }
  }


  // 10. 智能节能与失焦休眠守卫 (Auto Pause & Thermal Throttle Guard)
  let isWindowFocused = document.hasFocus();
  function updateThermalState() {
    const shouldPlay = isWindowFocused && !document.hidden;
    const videoA = document.getElementById('agy-we-video-a');
    const videoB = document.getElementById('agy-we-video-b');
    const activeVid = state.activeSlot === 'a' ? videoA : videoB;
    const inactiveVid = state.activeSlot === 'a' ? videoB : videoA;
    if (inactiveVid && !inactiveVid.paused) inactiveVid.pause();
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
  }
  window.addEventListener('blur', () => { isWindowFocused = false; updateThermalState(); });
  window.addEventListener('focus', () => { isWindowFocused = true; updateThermalState(); });
  document.addEventListener('visibilitychange', updateThermalState);

  // 9. 自启动保证
  function ensureMounted() {
    if (!document.body) {
      setTimeout(ensureMounted, 50);
      return;
    }
    injectStyles();
    mountDOM();
    fetchInventory();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureMounted);
  } else {
    ensureMounted();
  }
  setTimeout(ensureMounted, 300);
})();
