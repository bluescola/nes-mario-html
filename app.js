const SCREEN_W = 256;
const SCREEN_H = 240;
const FRAME_PIXELS = SCREEN_W * SCREEN_H;
const FRAME_MS = 1000 / 60;

const romInput = document.getElementById("romInput");
const runBtn = document.getElementById("runBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");
const statusEl = document.getElementById("status");
const canvas = document.getElementById("screen");
const i18n = window.NESI18n || null;

if (!romInput || !runBtn || !pauseBtn || !resetBtn || !statusEl || !canvas) {
  throw new Error("NES emulator initialization failed: missing required DOM nodes.");
}

const ctx = canvas.getContext("2d", { alpha: false });
if (!ctx) {
  throw new Error("NES emulator initialization failed: canvas 2D context unavailable.");
}

let nes = null;
let romData = "";
let isRunning = false;
let isPaused = false;
let rafId = 0;
let lastFrameTs = 0;
let frameRemainder = 0;
const pressedButtons = new Map();

const KEY_BINDINGS = Object.freeze({
  ArrowUp: { player: 1, buttonName: "BUTTON_UP" },
  ArrowDown: { player: 1, buttonName: "BUTTON_DOWN" },
  ArrowLeft: { player: 1, buttonName: "BUTTON_LEFT" },
  ArrowRight: { player: 1, buttonName: "BUTTON_RIGHT" },
  KeyK: { player: 1, buttonName: "BUTTON_B" },
  KeyL: { player: 1, buttonName: "BUTTON_A" },
  Enter: { player: 1, buttonName: "BUTTON_START" },
  ShiftLeft: { player: 1, buttonName: "BUTTON_SELECT" },
  ShiftRight: { player: 1, buttonName: "BUTTON_SELECT" },
  KeyW: { player: 2, buttonName: "BUTTON_UP" },
  KeyS: { player: 2, buttonName: "BUTTON_DOWN" },
  KeyA: { player: 2, buttonName: "BUTTON_LEFT" },
  KeyD: { player: 2, buttonName: "BUTTON_RIGHT" },
  KeyG: { player: 2, buttonName: "BUTTON_B" },
  KeyH: { player: 2, buttonName: "BUTTON_A" },
  KeyU: { player: 2, buttonName: "BUTTON_SELECT" },
  KeyI: { player: 2, buttonName: "BUTTON_START" },
});

const I18N_FALLBACK = Object.freeze({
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
});

const frameImage = ctx.createImageData(SCREEN_W, SCREEN_H);
const frameData = frameImage.data;

function formatTemplate(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return match;
  });
}

function t(key, params = {}) {
  if (i18n && typeof i18n.t === "function") {
    const translated = i18n.t(key, params);
    if (translated !== key) {
      return translated;
    }
  }

  if (Object.prototype.hasOwnProperty.call(I18N_FALLBACK, key)) {
    return formatTemplate(I18N_FALLBACK[key], params);
  }

  return key;
}

function applyUiTranslations(root = document) {
  const nodes = root.querySelectorAll("[data-i18n]");
  for (const node of nodes) {
    const key = node.getAttribute("data-i18n");
    const attr = node.getAttribute("data-i18n-attr");
    const value = t(key);
    if (value === key) {
      continue;
    }
    if (attr) {
      node.setAttribute(attr, value);
    } else {
      node.textContent = value;
    }
  }
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

function hasCore() {
  return typeof window.jsnes !== "undefined" && typeof window.jsnes.NES === "function";
}

function frameToCanvas(frameBuffer32) {
  for (let i = 0; i < FRAME_PIXELS; i += 1) {
    const px = frameBuffer32[i];
    const p = i * 4;
    frameData[p] = px & 0xff;
    frameData[p + 1] = (px >> 8) & 0xff;
    frameData[p + 2] = (px >> 16) & 0xff;
    frameData[p + 3] = 0xff;
  }
  ctx.putImageData(frameImage, 0, 0);
}

function initNes() {
  nes = new window.jsnes.NES({
    onFrame: frameToCanvas,
    onStatusUpdate: () => {},
  });
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  lastFrameTs = 0;
  frameRemainder = 0;
}

function emuLoop(ts) {
  if (!isRunning || isPaused || !nes) {
    return;
  }

  if (!lastFrameTs) {
    lastFrameTs = ts;
  }

  let delta = ts - lastFrameTs;
  lastFrameTs = ts;
  if (delta > 100) {
    delta = FRAME_MS;
  }
  frameRemainder += delta;

  let executed = 0;
  while (frameRemainder >= FRAME_MS && executed < 3) {
    nes.frame();
    frameRemainder -= FRAME_MS;
    executed += 1;
  }

  if (executed === 0) {
    nes.frame();
  }

  rafId = requestAnimationFrame(emuLoop);
}

function startLoop() {
  stopLoop();
  if (isRunning && !isPaused) {
    rafId = requestAnimationFrame(emuLoop);
  }
}

function resetNes() {
  if (!nes || !romData) {
    return;
  }
  releaseAllButtons();
  nes.loadROM(romData);
  setStatus(t("status.reset"));
}

function setButtonsEnabled(ready) {
  runBtn.disabled = !ready;
  pauseBtn.disabled = !ready;
  resetBtn.disabled = !ready;
}

function bytesToBinaryString(bytes) {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return binary;
}

function mapKeyToButton(code) {
  if (!window.jsnes || !window.jsnes.Controller) {
    return null;
  }

  const binding = KEY_BINDINGS[code];
  if (!binding) {
    return null;
  }

  const button = window.jsnes.Controller[binding.buttonName];
  if (typeof button !== "number") {
    return null;
  }

  return { player: binding.player, button };
}

function releaseAllButtons() {
  if (!nes || pressedButtons.size === 0) {
    pressedButtons.clear();
    return;
  }

  for (const mapping of pressedButtons.values()) {
    nes.buttonUp(mapping.player, mapping.button);
  }
  pressedButtons.clear();
}

function errorToMessage(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error);
}

function onKey(event, pressed) {
  if (!nes || !isRunning) {
    return;
  }

  if (event.code === "KeyP" && pressed && !event.repeat) {
    isPaused = !isPaused;
    if (isPaused) {
      releaseAllButtons();
      setStatus(t("status.pauseHotkey"));
      stopLoop();
    } else {
      setStatus(t("status.resume"));
      startLoop();
    }
    event.preventDefault();
    return;
  }

  const mapping = mapKeyToButton(event.code);
  if (mapping === null) {
    return;
  }

  if (pressed) {
    if (event.repeat || pressedButtons.has(event.code)) {
      event.preventDefault();
      return;
    }
    pressedButtons.set(event.code, mapping);
    nes.buttonDown(mapping.player, mapping.button);
  } else {
    const activeMapping = pressedButtons.get(event.code);
    if (activeMapping) {
      nes.buttonUp(activeMapping.player, activeMapping.button);
      pressedButtons.delete(event.code);
    }
  }
  event.preventDefault();
}

romInput.addEventListener("change", async () => {
  const file = romInput.files && romInput.files[0];
  if (!file) {
    return;
  }

  if (!hasCore()) {
    setStatus(t("status.coreMissing"), true);
    return;
  }

  if (!/\.nes$/i.test(file.name)) {
    setStatus(t("status.invalidFile"), true);
    return;
  }

  try {
    stopLoop();
    releaseAllButtons();
    isRunning = false;
    isPaused = false;

    const buffer = await file.arrayBuffer();
    romData = bytesToBinaryString(new Uint8Array(buffer));
    initNes();
    nes.loadROM(romData);
    setButtonsEnabled(true);
    setStatus(t("status.romLoaded", { name: file.name }));
  } catch (error) {
    setStatus(t("status.romLoadFailed", { error: errorToMessage(error) }), true);
  }
});

runBtn.addEventListener("click", () => {
  if (!nes || !romData) {
    return;
  }
  isRunning = true;
  isPaused = false;
  setStatus(t("status.running"), false);
  startLoop();
});

pauseBtn.addEventListener("click", () => {
  if (!nes || !isRunning) {
    return;
  }
  isPaused = !isPaused;
  if (isPaused) {
    releaseAllButtons();
    setStatus(t("status.paused"), false);
    stopLoop();
  } else {
    setStatus(t("status.resume"), false);
    startLoop();
  }
});

resetBtn.addEventListener("click", () => {
  if (!nes || !romData) {
    return;
  }
  isPaused = false;
  resetNes();
  startLoop();
});

document.addEventListener("keydown", (event) => onKey(event, true));
document.addEventListener("keyup", (event) => onKey(event, false));
window.addEventListener("blur", releaseAllButtons);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    releaseAllButtons();
  }
});

applyUiTranslations(document);

if (!hasCore()) {
  setStatus(t("status.coreInitFailed"), true);
}
