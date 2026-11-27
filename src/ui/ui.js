// src/ui/ui.js — 全部 UI 行为（HUD / 开屏 / 覆盖层 / 引导 / 提示）
// 结构在 index.html，文字全部走 t()，样式全在 styles.css；动态文字只用 textContent。
import { t, applyStatic } from "core/i18n.js";

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      boot: $("boot"), bootFill: $("boot-fill"), bootPct: $("boot-pct"), bootTip: $("boot-tip"),
      hud: $("hud"),
      level: $("hud-level"), score: $("hud-score"), best: $("hud-best"),
      goal: $("hud-goal"), barFill: $("hud-bar-fill"), swaps: $("hud-swaps"),
      keybar: $("keybar"), keyMove: $("keybar-move"), keyPause: $("keybar-pause"),
      hint: $("hint"), hintText: $("hint-text"),
      touch: $("touch"), toast: $("toast"), banner: $("banner"),
      menu: $("ov-menu"), pause: $("ov-pause"), over: $("ov-over"),
      clear: $("ov-clear"), endless: $("ov-endless"),
      overScore: $("over-score"), overBest: $("over-best"),
      clearScore: $("clear-score"), clearBest: $("clear-best"),
      endlessScore: $("endless-score"), endlessBest: $("endless-best"),
      btnPlay: $("btn-play"), btnResume: $("btn-resume"), btnRetry: $("btn-retry"),
      btnHome: $("btn-home"), btnHomeClear: $("btn-home-clear"), btnHomeEndless: $("btn-home-endless"),
      btnRevive: $("btn-revive"), btnDouble: $("btn-double"),
      btnDoubleClear: $("btn-double-clear"), btnNext: $("btn-next"),
      btnEndless: $("btn-endless"), btnSwap: $("btn-swap"), btnExtraSwap: $("btn-extra-swap"),
      btnPause: $("btn-pause"), btnSound: $("btn-sound"), menuTitle: $("menu-title")
    };
    this._handlers = new Map();
    this._bannerTimer = 0;
    this._toastTimer = 0;
    applyStatic(document);
    this._bind();
  }

  on(name, fn) {
    if (!this._handlers.has(name)) this._handlers.set(name, []);
    this._handlers.get(name).push(fn);
  }

  _emit(name) {
    for (const fn of this._handlers.get(name) || []) fn();
  }

  _bind() {
    const click = (el, name) => {
      if (!el) return;
      el.addEventListener("click", (e) => { e.preventDefault(); this._emit(name); });
    };
    click(this.el.btnPlay, "play");
    click(this.el.btnResume, "resume");
    click(this.el.btnRetry, "retry");
    click(this.el.btnHome, "home");
    click(this.el.btnHomeClear, "home");
    click(this.el.btnHomeEndless, "home");
    click(this.el.btnRevive, "revive");
    click(this.el.btnDouble, "double");
    click(this.el.btnDoubleClear, "double");
    click(this.el.btnNext, "next");
    click(this.el.btnEndless, "endless");
    click(this.el.btnSwap, "swap");
    click(this.el.btnExtraSwap, "extraSwap");
    click(this.el.btnPause, "pause");
    click(this.el.btnSound, "sound");
  }

  // ---------------------------------------------------------------- 开屏
  /** 真实进度：0..1 → 数字百分比（由 preloadArt 驱动，禁止静态假进度） */
  setBoot(p) {
    const pct = Math.max(0, Math.min(1, Number(p) || 0));
    const n = Math.round(pct * 100);
    if (this.el.bootPct) this.el.bootPct.textContent = String(n);
    if (this.el.bootFill) this.el.bootFill.style.width = `${n}%`;
  }

  bootDone() {
    if (!this.el.boot) return;
    this.el.boot.classList.add("is-done");
    setTimeout(() => { this.el.boot.hidden = true; }, 500);
  }

  // ---------------------------------------------------------------- HUD
  showHud(on = true) { if (this.el.hud) this.el.hud.hidden = !on; }

  setHud({ level = 1, endless = false, score = 0, best = 0, target = 0, swaps = 0, canExtraSwap = false } = {}) {
    if (this.el.level) this.el.level.textContent = endless ? t("hud.endless") : String(level);
    if (this.el.score) this.el.score.textContent = String(score);
    if (this.el.best) this.el.best.textContent = String(best);
    if (this.el.goal) this.el.goal.textContent = target > 0 ? `${Math.min(score, target)}/${target}` : "∞";
    if (this.el.barFill) {
      const p = target > 0 ? Math.max(0, Math.min(1, score / target)) : 1;
      this.el.barFill.style.width = `${p * 100}%`;
    }
    if (this.el.swaps) this.el.swaps.textContent = `x${swaps}`;
    if (this.el.btnSwap) this.el.btnSwap.classList.toggle("is-spent", swaps <= 0);
    if (this.el.btnExtraSwap) this.el.btnExtraSwap.hidden = !(canExtraSwap && swaps <= 0);
  }

  // ---------------------------------------------------------------- 覆盖层
  _open(el, on) { if (el) el.classList.toggle("is-open", !!on); }
  showMenu(on) { this._open(this.el.menu, on); }
  showPause(on) { this._open(this.el.pause, on); }
  hideOver() { this._open(this.el.over, false); }

  hideAll() {
    this.showMenu(false);
    this.showPause(false);
    this.hideOver();
    this._open(this.el.clear, false);
    this._open(this.el.endless, false);
  }

  showOver({ score = 0, best = 0, canRevive = false, canDouble = false } = {}) {
    if (this.el.overScore) this.el.overScore.textContent = String(score);
    if (this.el.overBest) this.el.overBest.textContent = String(best);
    if (this.el.btnRevive) this.el.btnRevive.hidden = !canRevive;
    if (this.el.btnDouble) this.el.btnDouble.hidden = !canDouble;
    this._open(this.el.over, true);
  }

  showClear({ score = 0, best = 0, isLast = false, canDouble = false } = {}) {
    if (this.el.clearScore) this.el.clearScore.textContent = String(score);
    if (this.el.clearBest) this.el.clearBest.textContent = String(best);
    if (this.el.btnDoubleClear) this.el.btnDoubleClear.hidden = !canDouble;
    if (this.el.btnNext) this.el.btnNext.textContent = t("btn.next");
    this._open(this.el.clear, true);
    this._lastClear = isLast;
  }

  showEndlessUnlock({ score = 0, best = 0 } = {}) {
    this.hideAll();
    if (this.el.endlessScore) this.el.endlessScore.textContent = String(score);
    if (this.el.endlessBest) this.el.endlessBest.textContent = String(best);
    this._open(this.el.endless, true);
  }

  /** 广告翻倍后刷新当前打开面板的数字，隐藏已用过的按钮 */
  refreshPanels({ score = 0, best = 0, canDouble = false } = {}) {
    if (this.el.overScore) this.el.overScore.textContent = String(score);
    if (this.el.clearScore) this.el.clearScore.textContent = String(score);
    if (this.el.overBest) this.el.overBest.textContent = String(best);
    if (this.el.clearBest) this.el.clearBest.textContent = String(best);
    if (this.el.btnDouble) this.el.btnDouble.hidden = !canDouble;
    if (this.el.btnDoubleClear) this.el.btnDoubleClear.hidden = !canDouble;
  }

  setAdButtons(canRevive, canDouble) {
    if (this.el.btnRevive) this.el.btnRevive.hidden = !canRevive;
    if (this.el.btnDouble) this.el.btnDouble.hidden = !canDouble;
    if (this.el.btnDoubleClear) this.el.btnDoubleClear.hidden = !canDouble;
  }

  // ---------------------------------------------------------------- 提示
  banner(text, ms = 1500) {
    if (!this.el.banner) return;
    this.el.banner.textContent = text;
    this.el.banner.classList.add("is-open");
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => this.el.banner.classList.remove("is-open"), ms);
  }

  toast(text, ms = 1800) {
    if (!this.el.toast) return;
    this.el.toast.textContent = text;
    this.el.toast.classList.add("is-open");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove("is-open"), ms);
  }

  // ---------------------------------------------------------------- 新手引导
  keybar(on, { dim = false } = {}) {
    if (!this.el.keybar) return;
    this.el.keybar.classList.toggle("is-open", !!on);
    this.el.keybar.classList.toggle("is-dim", !!dim);
    if (this.el.keyMove) this.el.keyMove.textContent = t("key.right");
    if (this.el.keyPause) this.el.keyPause.textContent = t("key.pause");
  }

  hint(on, text = "", { x = 640, y = 470 } = {}) {
    if (!this.el.hint) return;
    if (text && this.el.hintText) this.el.hintText.textContent = text;
    this.el.hint.style.left = `${x}px`;
    this.el.hint.style.top = `${y}px`;
    this.el.hint.classList.toggle("is-open", !!on);
  }

  setTouch(on) { if (this.el.touch) this.el.touch.classList.toggle("is-on", !!on); }

  setMuted(muted) {
    document.body.classList.toggle("is-muted", !!muted);
    if (this.el.btnSound) {
      this.el.btnSound.setAttribute("aria-label", muted ? t("btn.soundOn") : t("btn.soundOff"));
    }
  }

  setTitle(text) { if (this.el.menuTitle) this.el.menuTitle.textContent = text; }
}
