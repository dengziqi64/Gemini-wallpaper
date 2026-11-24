# Gemini Wallpaper (Antigravity Live Wallpaper Engine)

Gemini Wallpaper 是专为 Google Antigravity 打造的高性能全景动态壁纸与液态毛玻璃渲染扩展系统。

## ✨ 核心特性

- 🚀 **极速无缝切换 (A/B Crossfade)**：采用双缓冲淡入淡出调度，新壁纸未解码就绪前旧画面保持播放，杜绝黑屏与卡顿，触感反馈时间降至 8ms 内。
- 🎞️ **硬件级流媒体分发**：支持 HTTP 206 分段断点续传与视频流硬件级直接解码。
- 🎨 **WebGL 实时场景原地热更**：通过跨源指令桥实现 WebGL 材质与着色器原地替换，无需反复重载页面。
- 🧊 **iOS 液态毛玻璃美学**：透明悬浮会话框与通透侧边栏，兼顾高对比度文字可读性与精美背景展现。
- 🔋 **失焦自动休眠守卫**：窗口最小化或失去焦点时自动休眠视频与渲染管线，实现 0% GPU 待机开销。

## 📁 目录架构

```text
Gemini-wallpaper/
├── server.js               # 本地资源与分段流分发网桥服务 (Node.js)
├── index.js                # Antigravity 插件入口与图层管理器
├── client_we.js            # 客户端实时渲染与控制中心
├── config.json             # 初始配置
├── daemon.vbs              # 后台静默启动脚本
├── start_we_server.ps1     # 快速启动服务脚本
├── plugin.json             # 插件清单规范
├── webwallgl/              # WebGL 场景渲染适配子系统
└── console/                # 独立桌面控制台
```

## 🛠️ 快速启动

1. **启动本地服务**：
   ```bash
   node server.js
   ```
2. **在 Antigravity 中加载插件**：
   将本目录注册为 BetterGravity / Antigravity 自定义插件，或直接注入 `client_we.js` 即可生效。

## 📜 许可证

本项目基于 MIT 协议开源。
