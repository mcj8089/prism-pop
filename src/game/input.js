// src/game/input.js — 鼠标 / 触屏 / 键盘统一输入（玩法只读设计坐标与动作队列）
// Pointer Events 保证桌面与触屏同一套状态；stage 已由 viewport 缩放，用 rect 反算逻辑坐标。
import { GAME } from "config/game.config.js";

const KEY_ACTIONS = {
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  " ": "place", Enter: "place",
  "1": "slot0", "2": "slot1", "3": "slot2", Tab: "nextSlot",
  Escape: "pause", p: "pause", P: "pause",
  x: "swap", X: "swap", r: "swap", R: "swap"
};

export class Input {
  constructor(stageEl, { onPause, onFirstAction } = {}) {
    this.stage = stageEl;
    this.onPause = onPause;
    this.onFirstAction = onFirstAction;
    this.pointer = { x: 0, y: 0, down: false, justDown: false, justUp: false, isTouch: false };
    this.actions = [];
    this.used = false;
    this._bind();
  }

  _markUsed() {
    if (this.used) return;
    this.used = true;
    if (this.onFirstAction) this.onFirstAction();
  }

  toDesign(clientX, clientY) {
    const r = this.stage.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * GAME.design.width,
      y: ((clientY - r.top) / Math.max(1, r.height)) * GAME.design.height
    };
  }

  _bind() {
    this._onDown = (e) => {
      if (e.target && e.target.closest && e.target.closest("button")) return;
      if (e.target && e.target.closest && e.target.closest(".overlay.is-open")) return;
      const d = this.toDesign(e.clientX, e.clientY);
      this.pointer.x = d.x;
      this.pointer.y = d.y;
      this.pointer.down = true;
      this.pointer.justDown = true;
      this.pointer.isTouch = e.pointerType === "touch";
      this._markUsed();
    };
    this._onMove = (e) => {
      const d = this.toDesign(e.clientX, e.clientY);
      this.pointer.x = d.x;
      this.pointer.y = d.y;
    };
    this._onUp = () => {
      if (this.pointer.down) this.pointer.justUp = true;
      this.pointer.down = false;
    };
    this._onKeyDown = (e) => {
      const act = KEY_ACTIONS[e.key];
      if (!act) return;
      if (act === "pause" && typeof e.repeat === "boolean" && e.repeat) return;
      e.preventDefault();
      this.actions.push(act);
      this._markUsed();
    };
    this._onBlur = () => {
      this.pointer.down = false;
      this.pointer.justDown = false;
      this.pointer.justUp = false;
    };

    this.stage.addEventListener("pointerdown", this._onDown);
    window.addEventListener("pointermove", this._onMove, { passive: true });
    window.addEventListener("pointerup", this._onUp);
    window.addEventListener("pointercancel", this._onUp);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("blur", this._onBlur);
  }

  /** 每帧末清空一次性事件，避免同一次按下被重复消费 */
  consume() {
    this.pointer.justDown = false;
    this.pointer.justUp = false;
    this.actions.length = 0;
  }

  destroy() {
    this.stage.removeEventListener("pointerdown", this._onDown);
    window.removeEventListener("pointermove", this._onMove);
    window.removeEventListener("pointerup", this._onUp);
    window.removeEventListener("pointercancel", this._onUp);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("blur", this._onBlur);
  }
}

export function isTouchDevice() {
  return (navigator.maxTouchPoints || 0) > 0 || "ontouchstart" in window;
}
