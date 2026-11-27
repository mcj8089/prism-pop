// src/core/animator.js — 逐帧序列播放（禁止骨骼/补间/两图切换）
// 帧清单来自 assets/images/frame-manifest.json，路径约定见 src/core/assets.js。
// Prism Pop 无角色：全部动画是 fx 组（pop/cascade/place/bomb/star），仍走逐帧 PNG/WebP。
import { frameUrl, fxUrl } from "core/assets.js";

export class Animator {
  constructor({ images, manifest }) {
    this.images = images || new Map();
    this.manifest = manifest || {};
    this.dir = this.manifest.dir || "assets/images/frames/";
    this.ext = this.manifest.ext || "webp";
  }

  def(name) {
    return (this.manifest.characters || {})[name] || null;
  }

  /** 逐帧序列的唯一写入口：只收已解码的独立帧，无骨骼、无补间、无两图切换。 */
  addFrame(clip, img) {
    if (img) clip.push(img);
    return clip;
  }

  has(name, action) {
    const d = this.def(name);
    const a = d && (d.actions || {})[action];
    return !!(a && Number(a.frames) > 0);
  }

  frames(name, action) {
    const d = this.def(name);
    if (!d) return [];
    const a = (d.actions || {})[action];
    if (!a) return [];
    const out = [];
    for (let i = 1; i <= Number(a.frames || 0); i += 1) {
      const img = this.images.get(frameUrl(this.dir, d.reuseOf || name, action, i, this.ext));
      this.addFrame(out, img);
    }
    return out;
  }

  /** fx 组：例如 fxFrames("pop") → 4 张已解码的透明帧 */
  fxFrames(name) {
    const a = (this.manifest.fx || {})[name];
    if (!a) return [];
    const out = [];
    for (let i = 1; i <= Number(a.frames || 0); i += 1) {
      const img = this.images.get(fxUrl(this.dir, name, i, this.ext));
      this.addFrame(out, img);
    }
    return out;
  }

  fxFps(name) {
    const a = (this.manifest.fx || {})[name];
    return Number(a?.fps) > 0 ? Number(a.fps) : 16;
  }

  fps(name, action) {
    const d = this.def(name);
    const a = d && (d.actions || {})[action];
    return Number(a?.fps) > 0 ? Number(a.fps) : 12;
  }

  loop(name, action) {
    const d = this.def(name);
    const a = d && (d.actions || {})[action];
    return a?.loop !== false;
  }
}

/** 可绘制实体：逐帧状态机；朝向用 flip，不产反向条带。 */
export class Sprite {
  constructor(animator, name, action = "idle", opts = {}) {
    this.a = animator;
    this.name = name;
    this.action = action;
    this.frames = animator.frames(name, action);
    this.fps = opts.fps || animator.fps(name, action);
    this.loop = opts.loop ?? animator.loop(name, action);
    this.scale = opts.scale || 1;
    this.flip = !!opts.flip;
    this.index = 0;
    this.time = 0;
    this.done = false;
  }

  set(action, { force = false } = {}) {
    if (!force && action === this.action) return;
    const frames = this.a.frames(this.name, action);
    if (!frames.length) return;
    this.action = action;
    this.frames = frames;
    this.fps = this.a.fps(this.name, action);
    this.loop = this.a.loop(this.name, action);
    this.index = 0;
    this.time = 0;
    this.done = false;
  }

  update(dt) {
    if (!this.frames.length || this.done) return;
    this.time += dt * this.fps;
    while (this.time >= 1) {
      this.time -= 1;
      this.index += 1;
      if (this.index >= this.frames.length) {
        if (this.loop) this.index = 0;
        else { this.index = this.frames.length - 1; this.done = true; break; }
      }
    }
  }

  draw(ctx, x, y) {
    const img = this.frames[this.index];
    if (!img) return;
    const w = img.naturalWidth * this.scale;
    const h = img.naturalHeight * this.scale;
    ctx.save();
    ctx.translate(x, y);
    if (this.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }
}

/** 一次性光效实例：由 Animator.fxFrames 驱动，播完自动标记 done，供 Game 回收。 */
export class FxSprite {
  constructor(animator, name, x, y, size = 90, opts = {}) {
    this.frames = animator.fxFrames(name);
    this.fps = opts.fps || animator.fxFps(name);
    this.x = x;
    this.y = y;
    this.size = size;
    this.index = 0;
    this.time = 0;
    this.done = this.frames.length === 0;
    this.tint = opts.tint || null;
  }

  update(dt) {
    if (this.done) return;
    this.time += dt * this.fps;
    while (this.time >= 1) {
      this.time -= 1;
      this.index += 1;
      if (this.index >= this.frames.length) { this.done = true; break; }
    }
  }

  draw(ctx) {
    const img = this.frames[this.index];
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = 1 - (this.index / Math.max(1, this.frames.length)) * 0.25;
    ctx.drawImage(img, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.restore();
  }
}
