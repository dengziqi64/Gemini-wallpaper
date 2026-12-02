"use strict";
const path = require("node:path");
const fs = require("node:fs");
const { app, BrowserWindow, Menu, session } = require("electron");

if (!app.commandLine.hasSwitch("remote-debugging-port")) {
  app.commandLine.appendSwitch("remote-debugging-port", "0");
}

// 1. Force Titlebar Overlay transparent hook
if (BrowserWindow && BrowserWindow.prototype) {
  const origSetTitleBarOverlay = BrowserWindow.prototype.setTitleBarOverlay;
  if (typeof origSetTitleBarOverlay === "function") {
    BrowserWindow.prototype.setTitleBarOverlay = function(options) {
      if (options && typeof options === "object") {
        options.color = "#00000000";
        options.symbolColor = "#f8fafc";
        options.height = 30;
      }
      return origSetTitleBarOverlay.call(this, options);
    };
  }
}

// 1.5 Liquid Glass dialog.showMessageBox interceptor
try {
  const { dialog } = require("electron");
  if (dialog && typeof dialog.showMessageBox === "function" && !dialog.__agyGlassWrapped) {
    dialog.__agyGlassWrapped = true;
    const origShowMessageBox = dialog.showMessageBox.bind(dialog);

    function __agyRenderHostDialog(cfg) {
      return new Promise(function(resolve) {
        try {
          var old = document.getElementById("agy-host-dialog-overlay");
          if (old) old.remove();

          if (!document.getElementById("agy-host-dialog-style")) {
            var st = document.createElement("style");
            st.id = "agy-host-dialog-style";
            st.textContent = [
              "@keyframes agyHostFadeIn { from { opacity: 0; } to { opacity: 1; } }",
              "@keyframes agyHostPopIn { from { opacity: 0; transform: scale(0.96) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }",
              "#agy-host-dialog-overlay { position: fixed; inset: 0; z-index: 2147483646; display: flex; align-items: center; justify-content: center; background: rgba(4, 7, 16, 0.56); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); animation: agyHostFadeIn 0.16s ease; }",
              "#agy-host-dialog-card { width: min(420px, 90vw); background: rgba(12, 20, 36, 0.94); backdrop-filter: blur(16px) saturate(135%); -webkit-backdrop-filter: blur(16px) saturate(135%); border: 1px solid rgba(103, 220, 231, 0.28); border-radius: 16px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.78), 0 0 28px rgba(103, 220, 231, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.1); color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif; padding: 18px 20px 18px; box-sizing: border-box; animation: agyHostPopIn 0.18s cubic-bezier(0.16, 1, 0.3, 1); }",
              "#agy-host-dialog-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }",
              "#agy-host-dialog-title-wrap { display: flex; align-items: center; gap: 9px; min-width: 0; }",
              "#agy-host-dialog-badge { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }",
              "#agy-host-dialog-title { font-size: 13px; font-weight: 600; color: rgba(203, 213, 225, 0.92); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
              "#agy-host-dialog-close { background: transparent; border: none; color: #94a3b8; width: 24px; height: 24px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 13px; transition: background 0.15s ease, color 0.15s ease; }",
              "#agy-host-dialog-close:hover { background: rgba(103, 220, 231, 0.14); color: #ffffff; }",
              "#agy-host-dialog-message { font-size: 15px; font-weight: 600; color: #f8fafc; line-height: 1.5; word-break: break-word; }",
              "#agy-host-dialog-detail { margin-top: 8px; font-size: 13px; color: #cbd5e1; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }",
              "#agy-host-dialog-check-row { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 12px; color: #cbd5e1; cursor: pointer; user-select: none; }",
              "#agy-host-dialog-check-row input { accent-color: #22d3ee; cursor: pointer; }",
              "#agy-host-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }",
              ".agy-host-btn { padding: 6px 16px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; outline: none; transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease; }",
              ".agy-host-btn-secondary { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.14); color: #cbd5e1; }",
              ".agy-host-btn-secondary:hover { background: rgba(103, 220, 231, 0.14); border-color: rgba(103, 220, 231, 0.4); color: #ffffff; }",
              ".agy-host-btn-primary { background: rgba(34, 211, 238, 0.22); border: 1px solid rgba(103, 220, 231, 0.65); color: #ffffff; box-shadow: 0 2px 12px rgba(34, 211, 238, 0.2); }",
              ".agy-host-btn-primary:hover { background: rgba(34, 211, 238, 0.36); border-color: #67dce7; box-shadow: 0 4px 16px rgba(34, 211, 238, 0.35); }"
            ].join("\n");
            (document.head || document.documentElement).appendChild(st);
          }

          var overlay = document.createElement("div");
          overlay.id = "agy-host-dialog-overlay";
          overlay.setAttribute("role", "alertdialog");
          overlay.setAttribute("aria-modal", "true");

          var card = document.createElement("div");
          card.id = "agy-host-dialog-card";

          var header = document.createElement("div");
          header.id = "agy-host-dialog-header";
          var titleWrap = document.createElement("div");
          titleWrap.id = "agy-host-dialog-title-wrap";

          var badge = document.createElement("div");
          badge.id = "agy-host-dialog-badge";
          var toneMap = {
            info: { text: "i", color: "#67dce7", bg: "rgba(34, 211, 238, 0.16)", border: "rgba(103, 220, 231, 0.45)" },
            warning: { text: "!", color: "#fbbf24", bg: "rgba(251, 191, 36, 0.16)", border: "rgba(251, 191, 36, 0.45)" },
            error: { text: "\u2715", color: "#f87171", bg: "rgba(248, 113, 113, 0.16)", border: "rgba(248, 113, 113, 0.45)" },
            question: { text: "?", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.16)", border: "rgba(56, 189, 248, 0.45)" }
          };
          var tone = toneMap[cfg.type] || toneMap.info;
          badge.textContent = tone.text;
          badge.style.color = tone.color;
          badge.style.background = tone.bg;
          badge.style.border = "1px solid " + tone.border;

          var titleEl = document.createElement("div");
          titleEl.id = "agy-host-dialog-title";
          titleEl.textContent = cfg.title;
          titleWrap.appendChild(badge);
          titleWrap.appendChild(titleEl);

          var closeBtn = document.createElement("button");
          closeBtn.id = "agy-host-dialog-close";
          closeBtn.type = "button";
          closeBtn.textContent = "\u2715";

          header.appendChild(titleWrap);
          header.appendChild(closeBtn);
          card.appendChild(header);

          var msgEl = document.createElement("div");
          msgEl.id = "agy-host-dialog-message";
          msgEl.textContent = cfg.message;
          card.appendChild(msgEl);

          if (cfg.detail) {
            var detailEl = document.createElement("div");
            detailEl.id = "agy-host-dialog-detail";
            detailEl.textContent = cfg.detail;
            card.appendChild(detailEl);
          }

          var checkboxInput = null;
          if (cfg.checkboxLabel) {
            var checkRow = document.createElement("label");
            checkRow.id = "agy-host-dialog-check-row";
            checkboxInput = document.createElement("input");
            checkboxInput.type = "checkbox";
            checkboxInput.checked = Boolean(cfg.checkboxChecked);
            var checkText = document.createElement("span");
            checkText.textContent = cfg.checkboxLabel;
            checkRow.appendChild(checkboxInput);
            checkRow.appendChild(checkText);
            card.appendChild(checkRow);
          }

          var actions = document.createElement("div");
          actions.id = "agy-host-dialog-actions";

          var settled = false;
          var prevFocus = document.activeElement;
          function finish(idx) {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeyDown, true);
            var checked = checkboxInput ? Boolean(checkboxInput.checked) : false;
            overlay.remove();
            try { if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus(); } catch (_) {}
            resolve({ response: idx, checkboxChecked: checked });
          }

          function onKeyDown(ev) {
            if (ev.key === "Escape") {
              ev.preventDefault();
              ev.stopPropagation();
              finish(cfg.cancelId);
            }
          }
          document.addEventListener("keydown", onKeyDown, true);

          var defaultBtnEl = null;
          cfg.buttons.forEach(function(label, idx) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "agy-host-btn " + (idx === cfg.defaultId ? "agy-host-btn-primary" : "agy-host-btn-secondary");
            btn.textContent = label;
            btn.addEventListener("click", function() { finish(idx); });
            if (idx === cfg.defaultId) defaultBtnEl = btn;
            actions.appendChild(btn);
          });

          closeBtn.addEventListener("click", function() { finish(cfg.cancelId); });
          overlay.addEventListener("click", function(ev) {
            if (ev.target === overlay) finish(cfg.cancelId);
          });

          card.appendChild(actions);
          overlay.appendChild(card);
          (document.body || document.documentElement).appendChild(overlay);
          if (defaultBtnEl) setTimeout(function() { try { defaultBtnEl.focus(); } catch (_) {} }, 10);
        } catch (err) {
          resolve(null);
        }
      });
    }

    dialog.showMessageBox = async function(winOrOpts, maybeOpts) {
      let parentWin = null;
      let opts = {};
      if (winOrOpts && typeof winOrOpts === "object" && typeof winOrOpts.webContents === "object") {
        parentWin = winOrOpts;
        opts = (maybeOpts && typeof maybeOpts === "object") ? maybeOpts : {};
      } else {
        opts = (winOrOpts && typeof winOrOpts === "object") ? winOrOpts : {};
        const wins = BrowserWindow.getAllWindows().filter((w) => {
          try {
            if (!w || w.isDestroyed() || !w.isVisible() || w.isMinimized()) return false;
            return true;
          } catch (_) { return false; }
        });
        const focused = BrowserWindow.getFocusedWindow();
        parentWin = (focused && wins.includes(focused)) ? focused : (wins[0] || null);
      }

      const canRenderInDom = Boolean(
        parentWin &&
        !parentWin.isDestroyed() &&
        parentWin.isVisible() &&
        !parentWin.isMinimized() &&
        parentWin.webContents &&
        !parentWin.webContents.isDestroyed() &&
        !parentWin.webContents.isLoading()
      );

      if (!canRenderInDom) {
        return origShowMessageBox(winOrOpts, maybeOpts);
      }

      const rawButtons = Array.isArray(opts.buttons) && opts.buttons.length > 0 ? opts.buttons : ["确定"];
      const buttons = rawButtons.map((b) => String(b).replace(/&([^&])/g, "$1").replace(/&&/g, "&"));
      const defaultId = Number.isInteger(opts.defaultId) && opts.defaultId >= 0 && opts.defaultId < buttons.length ? opts.defaultId : 0;
      const cancelId = Number.isInteger(opts.cancelId) && opts.cancelId >= 0 && opts.cancelId < buttons.length ? opts.cancelId : (buttons.length === 1 ? 0 : buttons.length - 1);

      const payload = {
        type: String(opts.type || "info"),
        title: String(opts.title || "Antigravity"),
        message: String(opts.message || ""),
        detail: String(opts.detail || ""),
        buttons,
        defaultId,
        cancelId,
        checkboxLabel: typeof opts.checkboxLabel === "string" ? opts.checkboxLabel : "",
        checkboxChecked: Boolean(opts.checkboxChecked)
      };

      const script = "(" + __agyRenderHostDialog.toString() + ")(" + JSON.stringify(payload) + ")";
      try {
        const res = await new Promise((resolve, reject) => {
          let done = false;
          const onClosed = () => {
            if (done) return;
            done = true;
            resolve({ response: cancelId, checkboxChecked: Boolean(opts.checkboxChecked) });
          };
          parentWin.once("closed", onClosed);
          parentWin.webContents.executeJavaScript(script, true).then((val) => {
            parentWin.removeListener("closed", onClosed);
            if (done) return;
            done = true;
            resolve(val);
          }).catch((err) => {
            parentWin.removeListener("closed", onClosed);
            if (done) return;
            done = true;
            reject(err);
          });
        });
        if (res && typeof res === "object" && typeof res.response === "number") {
          return { response: res.response, checkboxChecked: Boolean(res.checkboxChecked) };
        }
      } catch (_) {}

      return origShowMessageBox(winOrOpts, maybeOpts);
    };
  }
} catch (e) {
  console.error("[WallpaperEngine] Failed to hook dialog.showMessageBox:", e);
}
// === End Liquid Glass dialog.showMessageBox ===

const resources = path.join(__dirname, "..");
const originalAsar = path.join(resources, "_app.asar");
const originalPackage = require(path.join(originalAsar, "package.json"));
const originalMain = path.join(originalAsar, originalPackage.main);

app.setName(originalPackage.productName || originalPackage.name);
app.setAppPath(originalAsar);

const runnerPath = path.join(resources, "i18n_runner.js");
const dataPath = path.join(resources, "i18n_data.json");
const weBaseDir = path.join(process.env.APPDATA || "", "AntigravityCustomCache", "wallpaper-engine");
const weServerPath = path.join(weBaseDir, "server.js");
const weClientPath = path.join(weBaseDir, "client_we.js");

function relaxCspValue(cspValue) {
  if (typeof cspValue !== "string" || !cspValue.trim()) return cspValue;
  const weOrigin = "http://127.0.0.1:43196";
  const targetDirectives = new Set([
    "default-src",
    "connect-src",
    "media-src",
    "img-src",
    "frame-src",
    "child-src"
  ]);
  return cspValue
    .split(";")
    .map((rawPart) => {
      const part = rawPart.trim();
      if (!part) return "";
      const tokens = part.split(/\s+/);
      const directive = tokens[0].toLowerCase();
      if (!targetDirectives.has(directive)) return part;
      const filtered = tokens.filter((t) => t !== "'none'");
      if (!filtered.includes(weOrigin)) {
        filtered.push(weOrigin);
      }
      return filtered.join(" ");
    })
    .filter(Boolean)
    .join("; ");
}

function installWallpaperCspRelaxation() {
  try {
    if (!session || !session.defaultSession || !session.defaultSession.webRequest) return;
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      try {
        const url = typeof details.url === "string" ? details.url : "";
        const isHostLocal =
          (url.startsWith("https://127.0.0.1:") || url.startsWith("http://127.0.0.1:")) &&
          !url.startsWith("http://127.0.0.1:43196");
        if (!isHostLocal || !details.responseHeaders) {
          return callback({});
        }
        const headers = Object.assign({}, details.responseHeaders);
        let modified = false;
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === "content-security-policy") {
            const val = headers[key];
            if (Array.isArray(val)) {
              headers[key] = val.map((item) => relaxCspValue(item));
            } else if (typeof val === "string") {
              headers[key] = relaxCspValue(val);
            }
            modified = true;
          }
        }
        return callback(modified ? { responseHeaders: headers } : {});
      } catch (_) {
        return callback({});
      }
    });
  } catch (e) {
    console.error("[WallpaperEngine] Failed to install minimal CSP relaxation:", e);
  }
}

app.whenReady().then(installWallpaperCspRelaxation);

function ensureWallpaperEngineServer() {
  try {
    if (!fs.existsSync(weServerPath)) return;
    const http = require("node:http");
    const req = http.get("http://127.0.0.1:43196/api/status", { timeout: 800 }, (res) => {
      res.resume();
    });
    req.on("error", () => {
      try {
        const { spawn } = require("node:child_process");
        const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: "1" });
        const child = spawn(process.execPath, [weServerPath], {
          cwd: weBaseDir,
          env: env,
          detached: true,
          windowsHide: true,
          stdio: "ignore"
        });
        child.unref();
      } catch (_) {}
    });
    req.on("timeout", () => { req.destroy(); });
  } catch (_) {}
}
ensureWallpaperEngineServer();

function injectWallpaperEngine(wc) {
  try {
    if (!wc || wc.isDestroyed() || typeof wc.executeJavaScript !== "function") return;
    const u = typeof wc.getURL === "function" ? wc.getURL() : "";
    if (!u || u.startsWith("data:") || u.startsWith("devtools:")) return;
    if (fs.existsSync(weClientPath)) {
      const weCode = fs.readFileSync(weClientPath, "utf-8");
      const wrapped = "if (!window.__AGY_WE_LOADED__) { window.__AGY_WE_LOADED__ = true; " + weCode + "\n}";
      wc.executeJavaScript(wrapped).catch(() => {});
    }
  } catch (_) {}
}

function injectTransparentBaseCss(wc) {
  try {
    if (!wc || wc.isDestroyed() || typeof wc.insertCSS !== "function") return;
    const u = typeof wc.getURL === "function" ? wc.getURL() : "";
    if (!u || u.startsWith("data:") || u.startsWith("devtools:")) return;
    wc.insertCSS("html, body, #root, #app { background: transparent !important; background-color: transparent !important; }").catch(() => {});
  } catch (_) {}
}

function injectAntigravityI18n(wc) {
  try {
    if (!wc || wc.isDestroyed() || typeof wc.executeJavaScript !== "function") return;
    if (fs.existsSync(runnerPath) && fs.existsSync(dataPath)) {
      const dataStr = fs.readFileSync(dataPath, "utf-8");
      const runnerCode = fs.readFileSync(runnerPath, "utf-8");
      const script = `
        (function(){
          try {
            window.__ANTIGRAVITY_I18N_DATA__ = ${JSON.stringify(JSON.parse(dataStr))};
            ${runnerCode}
            if (typeof window.__antigravity_translateWholePage === 'function') {
              window.__antigravity_translateWholePage();
            }
          } catch(e) {}
        })();
      `;
      wc.executeJavaScript(script).catch(() => {});
    }
    injectWallpaperEngine(wc);
  } catch (_) {}
}

if (Menu && typeof Menu.buildFromTemplate === "function") {
  const origBuildFromTemplate = Menu.buildFromTemplate.bind(Menu);
  function translateTemplate(items) {
    if (!Array.isArray(items)) return items;
    let exactMap = {};
    try {
      if (fs.existsSync(dataPath)) {
        exactMap = JSON.parse(fs.readFileSync(dataPath, "utf-8")).exact || {};
      }
    } catch (_) {}
    return items.map((item) => {
      if (!item) return item;
      const clone = Object.assign({}, item);
      if (typeof clone.label === "string") {
        const clean = clone.label.trim();
        if (exactMap[clean]) {
          clone.label = exactMap[clean];
        }
      }
      if (Array.isArray(clone.submenu)) {
        clone.submenu = translateTemplate(clone.submenu);
      }
      return clone;
    });
  }
  Menu.buildFromTemplate = function(template) {
    try {
      template = translateTemplate(template);
    } catch (e) {
      console.error("[Antigravity i18n] Menu translation error:", e);
    }
    return origBuildFromTemplate(template);
  };
}

app.on("web-contents-created", (_event, wc) => {
  wc.on("dom-ready", () => {
    injectTransparentBaseCss(wc);
    injectAntigravityI18n(wc);
  });
  wc.on("did-finish-load", () => injectAntigravityI18n(wc));
  wc.on("did-navigate-in-page", () => injectAntigravityI18n(wc));
});

require.main.filename = originalMain;
require(originalMain);
