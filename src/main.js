// src/main.js — 启动编排：域名锁 → 主题 → 词条 → 预载（真实百分比）→ SDK → 游戏 → 输入/UI 绑定
import { GAME } from "config/game.config.js";
import { applyTheme } from "art/theme.js";
import { enforceDomainLock } from "core/domainlock.js";
import { applyStatic, t } from "core/i18n.js";
import { load, preloadArt } from "core/assets.js";
import { createViewport } from "core/viewport.js";
import { Animator } from "core/animator.js";
import { GameAudio } from "core/audio.js";
import { Ads } from "core/ads.js";
import { UI } from "ui/ui.js";
import { Game } from "game/main.js";
import { Input, isTouchDevice } from "game/input.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let viewport = null;
function fitStage() {
  viewport = createViewport(GAME.design, {
    fit: GAME.design.fit,
    safe: GAME.design.safe,
    maxPixelRatio: GAME.design.maxPixelRatio
  });
  return viewport;
}

async function loadManifest() {
  try {
    const res = await fetch(GAME.frames.manifest, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } catch (err) {
    console.warn("[boot] frame manifest unavailable, starting with an empty one:", err?.message || err);
    return { dir: GAME.frames.dir, ext: GAME.frames.ext, characters: {}, fx: {} };
  }
}

async function boot() {
  fitStage();
  applyTheme(GAME.theme);
  applyStatic(document);

  const ui = new UI();
  ui.setBoot(0);
  ui.setTitle(t("brand.name"));

  // 域名锁：未授权域名 3 秒后跳 pipygames.com，期间只给可见提示
  enforceDomainLock(() => ui.toast(t("toast.redirect"), 3200));

  const started = performance.now();
  // 开屏百分比绑定真实资源进度事件：每解码完一张图由 loader emit 一次
  load.on("progress", (p) => ui.setBoot(p));
  const manifest = await loadManifest();
  const { images, missing } = await preloadArt(GAME, manifest);
  if (missing.length) console.info(`[boot] ${missing.length} art files not ready (lazy-loaded on demand)`);

  const audio = new GameAudio(GAME.audio).build();
  const ads = new Ads(GAME.ads);
  const sdkOk = await ads.init();
  if (!sdkOk) console.info("[boot] pipysdk not ready; reward buttons stay hidden");

  const animator = new Animator({ images, manifest });
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", GAME.name);
  document.getElementById("game-root").appendChild(canvas);

  const touch = isTouchDevice();
  const game = new Game({ canvas, ui, audio, ads, animator, input: null, isTouch: touch, viewport });
  viewport.onChange(() => game.resize());
  const input = new Input(document.getElementById("stage"), {
    onFirstAction: () => audio.unlock()
  });
  game.input = input;
  if (touch) ui.setTouch(true);

  // 浏览器自动播放策略：首次交互解锁音频，不排在图片预载后面
  const unlock = () => {
    audio.unlock();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  // 广告期间暂停 + 静音，结束后恢复
  ads.onStart(() => {
    audio.suspend();
    if (game.state === "play") { game.pause(); game._resumeAfterAd = true; }
  });
  ads.onEnd(() => {
    audio.restore();
    if (game._resumeAfterAd) { game._resumeAfterAd = false; game.resume(); }
  });

  // UI → 游戏指令
  ui.on("play", () => { audio.play("click"); game.startRun(); });
  ui.on("resume", () => { audio.play("click"); game.resume(); });
  ui.on("pause", () => { audio.play("click"); game.togglePause(); });
  ui.on("home", () => {
    audio.play("click");
    ui.hideAll();
    ui.showHud(false);
    ui.keybar(false);
    ui.hint(false);
    game.state = "menu";
    ui.showMenu(true);
  });
  ui.on("retry", () => { audio.play("click"); game.startRun(); });
  ui.on("next", () => { audio.play("click"); game.nextLevel(); });
  ui.on("endless", () => { audio.play("click"); game.startEndless(); });
  ui.on("swap", () => game.swapPieces());
  ui.on("extraSwap", () => game.extraSwap());
  ui.on("revive", () => { audio.play("click"); game.revive(); });
  ui.on("double", () => { audio.play("click"); game.doubleCoins(); });
  ui.on("sound", () => {
    const muted = audio.toggleMute();
    ui.setMuted(muted);
    ui.toast(muted ? t("toast.audioOff") : t("toast.audioOn"), 1200);
    if (!muted) audio.play("click");
  });
  ui.setMuted(audio.muted);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.state === "play") game.pause();
  });

  // 主循环：performance.now 驱动，帧间隔夹紧
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  await sleep(Math.max(0, 600 - (performance.now() - started)));
  ui.setBoot(1);
  ui.bootDone();
  ui.showHud(false);
  ui.showMenu(true);

  window.PipyGame = { game, ui, audio, ads, manifest, viewport };
}

boot().catch((err) => {
  console.error("[boot] startup failed", err);
  const tip = document.getElementById("boot-tip");
  if (tip) tip.textContent = "Load failed";
});
