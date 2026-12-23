# Gemini Wallpaper (Antigravity Live Wallpaper Engine)

Gemini Wallpaper 是专为 Google Antigravity 打造的高性能独立全景动态壁纸与液态毛玻璃渲染扩展系统（零第三方框架依赖，原生引导直连运行）。

## ✨ 核心特性

- 🚀 **极速无缝切换 (A/B Crossfade) 与显存自动回收**：双缓冲淡入淡出调度并在过渡完成后彻底销毁闲置 4K 解码器与 WebGL 上下文，杜绝黑屏与显存泄漏。
- 🎞️ **4K 低功耗硬件直通与零滤镜加速**：支持 HTTP 206 分段大缓冲传输（防 `EMFILE` 句柄泄漏）、默认零 CSS 滤镜直通硬件 Video Overlay、纯色遮罩亮度旁路，以及视频断流自动续播。
- ⚡ **极速静态首帧缩略图与侧边栏懒加载**：`/media/thumb/:id` 内置纯 JS GIF 首帧裁剪与 LRU 路径内存缓存（体积直降 95%+），抽屉关闭态零卡片 DOM、展开时分批增量渲染与事件委托。
- 🎨 **WebGL 实时场景原地热更与帧率档位**：通过跨源指令桥实现 WebGL 场景热更，支持 `30 FPS 省电 / 60 FPS 高刷` 帧率上限与低 DPR 核显友好渲染。
- 🧊 **iOS 液态毛玻璃美学与 Antigravity v2.43+ 适配**：全面适配 v2.43+ 顶栏、窗口控制按钮与新面板布局，提供透明悬浮会话框、液态玻璃原生弹窗与左右 1:1 同步配方的通透侧边栏（颜色 / 透明度 / 雾化 / 边框 / 圆角 / 亮色壁纸自动压暗实时联动，兼容中英文 `aria-label`）。
- 🗂️ **推挤式右侧停靠壁纸侧边栏**：展开时平滑收缩主对话区实现零遮挡并排浏览，支持左边缘拖拽调宽、对半宽栏 / 全屏壁纸库切换、全局快捷键 `Ctrl + Alt + B`（兼容 `Alt + W`）与开关状态记忆。
- 🔒 **内置浏览器与 MCP App 视图隔离**：采用本地 URL（仅放行 `127.0.0.1` / `localhost` 且排除 `:43196`）+ 页面内 `window.electronNative` 双重门禁，杜绝透明 CSS、壁纸与汉化误注入外部网页、内置浏览器标签页或 MCP App 视图。
- 🧠 **引导层内存缓存与 MD5 轻量探针**：主进程按 `(mtimeMs, size)` 缓存 `i18n_data.json` / `i18n_runner.js` / `client_we.js`，`dom-ready` 使用 ~150 B 状态探针按需注入与热合并字典（同步刷新 `regex_rules` 与菜单 `&` 助记符），`did-finish-load` / `did-navigate-in-page` 走 `WeakMap` 快路径。
- 🔋 **失焦自动休眠守卫**：窗口最小化或失去焦点时自动休眠视频与渲染管线，实现低功耗待机。
- 🛡️ **完全独立引导、防误覆互通标记与零耗电更新自愈监听**：通过轻量 `app.asar` 引导直连原生 `_app.asar`，打包写入 `.custom_bootstrap.json` 标记（与 `Gemini-zh-CN` 防误覆检测互通）并采用 `.tmp` 回读校验 + 短锁重试原子替换；内置便携独立 `node.exe` 探测（自动避开 `Antigravity\bin\node.exe` 垫片）、`127.0.0.1:43196` 最小化 CSP 放行，以及基于 `fs.watch` 的更新自愈预检（`/api/patch-status`，子进程默认 `PYTHONUTF8=1`）。

## 📁 目录架构

```text
Gemini-wallpaper/
├── server.js               # 本地资源与分段流分发网桥服务 (Node.js)
├── client_we.js            # 客户端实时渲染、液态玻璃与外观控制中心
├── config.json             # 默认初始配置
├── standalone-bootstrap.js # Antigravity v2.43+ 独立引导入口（双重门禁 / 内存缓存 / MD5 探针）
├── standalone-patch.ps1    # 独立引导包安装与还原脚本（.custom_bootstrap.json 互通 + 原子替换）
├── deploy.ps1              # 运行目录同步部署、SHA-256 校验与服务重启脚本
├── daemon.vbs              # 后台静默启动脚本
├── start_we_server.ps1     # 快速启动服务脚本
├── webwallgl/              # WebGL 场景渲染适配子系统
└── console/                # 独立桌面控制台
```

## 🛠️ 安装与部署

### 1. 同步渲染与服务端脚本
```powershell
# 仅校验语法并同步到 %APPDATA%\AntigravityCustomCache\wallpaper-engine（默认保留已有用户 config.json）
.\deploy.ps1

# 同步并重启后台 server.js 守护进程
.\deploy.ps1 -RestartServer

# 如需重置运行目录的 config.json 为仓库默认值
.\deploy.ps1 -ResetConfig
```

### 2. 安装独立引导版 `app.asar`（首次部署或 Antigravity 自动更新后）
```powershell
.\standalone-patch.ps1 -Install
```
安装完成后重启 Antigravity 客户端即可自动拉起 `server.js` 并注入 `client_we.js`。

### 3. 一键还原官方客户端
```powershell
.\standalone-patch.ps1 -Restore
```

## 📜 许可证

本项目基于 MIT 协议开源。
