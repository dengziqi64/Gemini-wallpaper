"use strict";
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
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

function isLocalAntigravityUrl(u) {
  if (!u || typeof u !== "string") return false;
  if (/^https?:\/\/(?:127\.0\.0\.1|localhost):43196(?:[/?#]|$)/i.test(u)) return false;
  return /^https?:\/\/(?:127\.0\.0\.1|localhost):\d+(?:[/?#]|$)/i.test(u);
}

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
        const isHostLocal = isLocalAntigravityUrl(url);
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

function findStandaloneNode() {
  const candidates = [];
  if (process.env.ProgramFiles) {
    candidates.push(path.join(process.env.ProgramFiles, "nodejs", "node.exe"));
  }
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, "Programs", "nodejs", "node.exe"));
  }
  if (typeof process.env.PATH === "string" && process.env.PATH) {
    const pathDirs = process.env.PATH.split(path.delimiter);
    for (const dir of pathDirs) {
      const cleaned = dir ? dir.trim().replace(/^"+|"+$/g, "") : "";
      if (cleaned) {
        candidates.push(path.join(cleaned, "node.exe"));
      }
    }
  }
  const seen = new Set();
  for (const rawCandidate of candidates) {
    if (!rawCandidate) continue;
    const normalized = path.normalize(rawCandidate);
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (/[\\/]Antigravity[\\/]bin[\\/]node\.exe$/i.test(normalized)) continue;
    try {
      const st = fs.statSync(normalized);
      if (st.isFile() && st.size > 100000) {
        return normalized;
      }
    } catch (_) {}
  }
  return null;
}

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
        const standaloneNode = findStandaloneNode();
        const env = Object.assign({}, process.env);
        let execBin;
        if (standaloneNode) {
          execBin = standaloneNode;
          delete env.ELECTRON_RUN_AS_NODE;
        } else {
          execBin = process.execPath;
          env.ELECTRON_RUN_AS_NODE = "1";
        }
        const child = spawn(execBin, [weServerPath], {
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

const fileCache = {
  data: { mtimeMs: 0, size: -1, hash: "", parsedJson: "", exact: {} },
  runner: { mtimeMs: 0, size: -1, code: "" },
  weClient: { mtimeMs: 0, size: -1, code: "" }
};
const wcInjectedDataHash = new WeakMap();
const wcInjectedWe = new WeakMap();
const wcInjectedCss = new WeakMap();

function getCachedData() {
  try {
    const st = fs.statSync(dataPath);
    if (st.mtimeMs !== fileCache.data.mtimeMs || st.size !== fileCache.data.size) {
      const buf = fs.readFileSync(dataPath);
      const hash = crypto.createHash("md5").update(buf).digest("hex");
      const obj = JSON.parse(buf.toString("utf-8"));
      fileCache.data = {
        mtimeMs: st.mtimeMs,
        size: st.size,
        hash,
        parsedJson: JSON.stringify(obj),
        exact: (obj && obj.exact) || {}
      };
    }
    return fileCache.data;
  } catch (_) {
    return null;
  }
}

function getCachedRunner() {
  try {
    const st = fs.statSync(runnerPath);
    if (st.mtimeMs !== fileCache.runner.mtimeMs || st.size !== fileCache.runner.size) {
      fileCache.runner = {
        mtimeMs: st.mtimeMs,
        size: st.size,
        code: fs.readFileSync(runnerPath, "utf-8")
      };
    }
    return fileCache.runner;
  } catch (_) {
    return null;
  }
}

function getCachedWeClient() {
  try {
    const st = fs.statSync(weClientPath);
    if (st.mtimeMs !== fileCache.weClient.mtimeMs || st.size !== fileCache.weClient.size) {
      fileCache.weClient = {
        mtimeMs: st.mtimeMs,
        size: st.size,
        code: fs.readFileSync(weClientPath, "utf-8")
      };
    }
    return fileCache.weClient;
  } catch (_) {
    return null;
  }
}

function injectTransparentBaseCss(wc) {
  try {
    if (!wc || wc.isDestroyed() || typeof wc.insertCSS !== "function") return;
    if (wcInjectedCss.get(wc)) return;
    const u = typeof wc.getURL === "function" ? wc.getURL() : "";
    if (!isLocalAntigravityUrl(u)) return;
    wcInjectedCss.set(wc, true);
    wc.insertCSS("html, body, #root, #app { background: transparent !important; background-color: transparent !important; }").catch(() => {
      wcInjectedCss.delete(wc);
    });
  } catch (_) {}
}

async function ensureHubInjected(wc, isInPage) {
  try {
    if (!wc || wc.isDestroyed() || typeof wc.executeJavaScript !== "function") return;
    const u = typeof wc.getURL === "function" ? wc.getURL() : "";
    if (!isLocalAntigravityUrl(u)) return;

    const dCache = getCachedData();
    const wantHash = dCache ? dCache.hash : "";

    if (isInPage && wcInjectedDataHash.get(wc) === wantHash && wcInjectedWe.get(wc)) {
      wc.executeJavaScript("if (typeof window.__antigravity_translateWholePage === 'function') window.__antigravity_translateWholePage();").catch(() => {});
      return;
    }

    const state = await wc.executeJavaScript(
      "(() => ({ n: !!window.electronNative, b: !!window.__ANTIGRAVITY_I18N_BOOTSTRAPPED__, h: window.__ANTIGRAVITY_I18N_DATA_HASH__ || '', w: !!window.__AGY_WE_LOADED__ }))()"
    ).catch(() => null);
    if (!state || !state.n) return;

    injectTransparentBaseCss(wc);

    if (dCache) {
      if (!state.b) {
        const rCache = getCachedRunner();
        if (rCache) {
          const fullScript = `
            (function(){
              try {
                if (!window.electronNative || window.__ANTIGRAVITY_I18N_BOOTSTRAPPED__) return;
                window.__ANTIGRAVITY_I18N_BOOTSTRAPPED__ = true;
                window.__ANTIGRAVITY_I18N_DATA_HASH__ = ${JSON.stringify(dCache.hash)};
                window.__ANTIGRAVITY_I18N_DATA__ = ${dCache.parsedJson};
                ${rCache.code}
              } catch(e) {}
            })();
          `;
          await wc.executeJavaScript(fullScript).catch(() => {});
        }
      } else if (state.h !== dCache.hash) {
        const mergeScript = `
          (function(){
            try {
              const d = ${dCache.parsedJson};
              window.__ANTIGRAVITY_I18N_DATA__ = d;
              window.__ANTIGRAVITY_I18N_DATA_HASH__ = ${JSON.stringify(dCache.hash)};
              if (d && d.exact) window.__ANTIGRAVITY_EXACT__ = Object.assign(window.__ANTIGRAVITY_EXACT__ || {}, d.exact);
              if (d && d.reverse_map) window.__ANTIGRAVITY_REVERSE_MAP__ = Object.assign(window.__ANTIGRAVITY_REVERSE_MAP__ || {}, d.reverse_map);
              if (d && Array.isArray(d.regex_rules)) {
                const rules = [];
                for (let i = 0; i < d.regex_rules.length; i++) {
                  try {
                    rules.push({ re: new RegExp(d.regex_rules[i].pattern), rep: d.regex_rules[i].replacement });
                  } catch (_) {}
                }
                window.__ANTIGRAVITY_REGEX_RULES__ = rules;
              }
              if (d && Array.isArray(d.exemptions)) window.__ANTIGRAVITY_EXEMPTIONS__ = d.exemptions;
              window.__ANTIGRAVITY_EXACT_LOWER__ = null;
              window.__ANTIGRAVITY_PREFIX_ENTRIES__ = null;
              if (typeof window.__antigravity_translateWholePage === 'function') window.__antigravity_translateWholePage();
            } catch(e) {}
          })();
        `;
        await wc.executeJavaScript(mergeScript).catch(() => {});
      } else {
        wc.executeJavaScript("if (typeof window.__antigravity_translateWholePage === 'function') window.__antigravity_translateWholePage();").catch(() => {});
      }
      wcInjectedDataHash.set(wc, dCache.hash);
    } else {
      wcInjectedDataHash.set(wc, "");
    }

    if (!state.w) {
      const weCache = getCachedWeClient();
      if (weCache) {
        const wrapped = "if (window.electronNative && !window.__AGY_WE_LOADED__) { window.__AGY_WE_LOADED__ = true; " + weCache.code + "\n}";
        await wc.executeJavaScript(wrapped).catch(() => {});
        wcInjectedWe.set(wc, true);
      }
    } else {
      wcInjectedWe.set(wc, true);
    }
  } catch (_) {}
}

if (Menu && typeof Menu.buildFromTemplate === "function") {
  const origBuildFromTemplate = Menu.buildFromTemplate.bind(Menu);
  function translateTemplate(items) {
    if (!Array.isArray(items)) return items;
    const dCache = getCachedData();
    const exactMap = (dCache && dCache.exact) || {};
    return items.map((item) => {
      if (!item) return item;
      const clone = Object.assign({}, item);
      if (typeof clone.label === "string") {
        const raw = clone.label.trim();
        const clean = raw.replace(/&/g, "").trim();
        if (exactMap[raw]) {
          clone.label = exactMap[raw];
        } else if (exactMap[clean]) {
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
  wc.on("did-start-navigation", (detailsOrEv, _url, isInPlace, isMainFrame) => {
    const main = typeof isMainFrame === "boolean"
      ? isMainFrame
      : Boolean(detailsOrEv && detailsOrEv.isMainFrame);
    const sameDoc = typeof isInPlace === "boolean"
      ? isInPlace
      : Boolean(detailsOrEv && detailsOrEv.isSameDocument);
    if (main && !sameDoc) {
      wcInjectedCss.delete(wc);
      wcInjectedDataHash.delete(wc);
      wcInjectedWe.delete(wc);
    }
  });
  wc.on("dom-ready", () => {
    wcInjectedDataHash.delete(wc);
    wcInjectedWe.delete(wc);
    ensureHubInjected(wc, false);
  });
  wc.on("did-finish-load", () => ensureHubInjected(wc, true));
  wc.on("did-navigate-in-page", () => ensureHubInjected(wc, true));
});

require.main.filename = originalMain;
require(originalMain);
