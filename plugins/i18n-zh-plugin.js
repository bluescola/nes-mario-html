(() => {
  const dict = {
    "page.title": "NES 马里奥模拟器（HTML）",
    "head.title": "NES 模拟器 - 马里奥",
    "head.desc": "本地 HTML 版 NES 模拟器。ROM 不内置，请加载你合法持有的 .nes 文件。",
    "controls.loadRom": "加载 ROM (.nes)",
    "controls.run": "运行",
    "controls.pause": "暂停",
    "controls.reset": "重置",
    "screen.ariaLabel": "NES 游戏画面",
    "status.waiting": "等待加载 ROM...",
    "help.title": "键位（双人）",
    "help.p1": "玩家1: 方向键 + K(B)/L(A) + Shift(Select)/Enter(Start)",
    "help.p2": "玩家2: W/A/S/D + G(B)/H(A) + U(Select)/I(Start)",
    "help.pause": "全局: P 暂停/继续",
    "status.reset": "已重置 ROM。",
    "status.pauseHotkey": "已暂停。按 P 继续。",
    "status.resume": "继续运行。",
    "status.coreMissing": "未加载到 jsnes 核心，请检查网络/CDN。",
    "status.invalidFile": "请选择 .nes ROM 文件。",
    "status.romLoaded": "ROM 已加载: {name}。点“运行”开始。",
    "status.romLoadFailed": "ROM 加载失败: {error}",
    "status.running": "运行中。P1 用方向键+KL，P2 用 WASD+GH。",
    "status.paused": "已暂停。",
    "status.coreInitFailed": "jsnes 核心加载失败。请联网后刷新页面。",
  };

  function format(template, params = {}) {
    return String(template).replace(/\{(\w+)\}/g, (match, key) => {
      if (Object.prototype.hasOwnProperty.call(params, key)) {
        return String(params[key]);
      }
      return match;
    });
  }

  function t(key, params) {
    if (!Object.prototype.hasOwnProperty.call(dict, key)) {
      return key;
    }
    return format(dict[key], params);
  }

  function has(key) {
    return Object.prototype.hasOwnProperty.call(dict, key);
  }

  function apply(root = document) {
    const nodes = root.querySelectorAll("[data-i18n]");
    for (const node of nodes) {
      const key = node.getAttribute("data-i18n");
      const attr = node.getAttribute("data-i18n-attr");
      if (!has(key)) {
        continue;
      }
      const value = t(key);
      if (attr) {
        node.setAttribute(attr, value);
      } else {
        node.textContent = value;
      }
    }
  }

  function applyWhenReady() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => apply(document), { once: true });
      return;
    }
    apply(document);
  }

  window.NESI18n = {
    language: "zh-CN",
    t,
    has,
    apply,
  };

  applyWhenReady();
})();
