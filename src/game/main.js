// src/game/main.js — Prism Pop 玩法主体
// 骨架职责：生命周期 / 机制注册表接入 / 广告节点 / 引导推进 / 逻辑坐标渲染
import { GAME } from "config/game.config.js";
import { LEVELS, ENDLESS } from "config/levels.js";
import { t } from "core/i18n.js";
import { FxSprite } from "core/animator.js";
import { applyMechanics, inZone } from "game/mechanics.js";

const P = GAME.play;
const W = GAME.design.width;
const H = GAME.design.height;
const N = P.boardN;
const STEP = P.step;
const BX = P.boardX;
const BY = P.boardY;
const BEST_KEY = "pipy:prism-pop:best";
const at = (c, r) => r * N + c;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => clamp(Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt)), 0, 255);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 多格骨牌：每格独立着色；maxCells 由关卡控制
const SHAPES = [
  { w: 1, h: 1, c: [[0, 0]] },
  { w: 2, h: 1, c: [[0, 0], [1, 0]] },
  { w: 1, h: 2, c: [[0, 0], [0, 1]] },
  { w: 3, h: 1, c: [[0, 0], [1, 0], [2, 0]] },
  { w: 1, h: 3, c: [[0, 0], [0, 1], [0, 2]] },
  { w: 2, h: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { w: 3, h: 2, c: [[0, 0], [1, 0], [2, 0], [0, 1]] },
  { w: 2, h: 3, c: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { w: 3, h: 2, c: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { w: 3, h: 2, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  { w: 4, h: 1, c: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { w: 1, h: 4, c: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { w: 3, h: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] }
];

export class Game {
  constructor({ canvas, ui, audio, ads, animator, input, isTouch = false, viewport = null }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;
    this.audio = audio;
    this.ads = ads;
    this.animator = animator;
    this.input = input;
    this.viewport = viewport;
    this.isTouch = !!isTouch;

    this.state = "menu";           // menu | play | pause | over | clear | endlessIntro
    this.levelIndex = 0;
    this.endless = false;
    this.score = 0;
    this.total = 0;
    this.best = Number(localStorage.getItem(BEST_KEY) || 0);
    this.swaps = P.swaps;
    this.streak = 0;
    this.comboCount = 0;
    this.board = new Array(N * N).fill(null);
    this.tray = [null, null, null];
    this.drag = null;
    this.kb = { slot: 0, col: 3, row: 3 };
    this.fx = [];
    this.particles = [];
    this.floaters = [];
    this.guide = { stage: 0, placed: false, cleared: false, timer: 0 };
    this.reviveUsed = false;
    this.doubleUsed = false;
    this.time = 0;
    this.shake = 0;
    this.mech = {};
    this.level = LEVELS[0];

    this.resize();
    if (!this.viewport) window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const vp = this.viewport;
    const px = vp ? vp.pixelRatio : (window.devicePixelRatio || 1);
    const vw = vp ? vp.state.vw : W;
    const vh = vp ? vp.state.vh : H;
    const bw = Math.round(vw * px);
    const bh = Math.round(vh * px);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    this.px = px;
    this.vw = vw;
    this.vh = vh;
  }

  // ---------------------------------------------------------------- 生命周期
  startRun() {
    this.total = 0;
    this.endless = false;
    this.reviveUsed = false;
    this.doubleUsed = false;
    this.ads.newRun();                       // 重置按局频控
    this.ui.hideAll();
    this.ui.showHud(true);
    this.startLevel(0);
  }

  startLevel(index) {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    this.endless = false;
    this.score = 0;
    this.swaps = P.swaps;
    this.streak = 0;
    this.comboCount = 0;
    this.board.fill(null);
    this.tray = [null, null, null];
    this.drag = null;
    this.fx = [];
    this.particles = [];
    this.floaters = [];
    this.kb = { slot: 0, col: 3, row: 3 };
    this.reviveUsed = false;
    this.doubleUsed = false;
    applyMechanics(this, this.level);
    this.placeStones();
    this.refillTray();
    this.state = "play";
    this.audio.play("click");
    this.ui.hideAll();
    this.ui.showHud(true);
    this.syncHud();
    this.ui.banner(`${t("banner.level", { n: this.level.id })} · ${t(this.level.hintKey)}`, 2400);

    this.guide = { stage: 0, placed: false, cleared: false, timer: 0 };
    if (this.level.tutorial) {
      this.guide.stage = 1;
      if (this.isTouch) {
        this.ui.keybar(false);
        this.ui.hint(true, t("hint.drag"), { x: W / 2, y: 540 });
      } else {
        this.ui.hint(false);
        this.ui.keybar(true);
      }
    } else {
      this.ui.keybar(false);
      this.ui.hint(false);
    }
    this.checkEnd();
  }

  startEndless() {
    this.level = ENDLESS;
    this.endless = true;
    this.score = 0;
    this.total = 0;
    this.swaps = P.swaps;
    this.streak = 0;
    this.board.fill(null);
    this.tray = [null, null, null];
    this.drag = null;
    this.fx = [];
    this.particles = [];
    this.floaters = [];
    this.reviveUsed = false;
    this.doubleUsed = false;
    applyMechanics(this, ENDLESS);
    this.placeStones();
    this.refillTray();
    this.state = "play";
    this.ads.newRun();
    this.ui.hideAll();
    this.ui.showHud(true);
    this.syncHud();
    this.ui.banner(t("banner.endless") + " · " + t(ENDLESS.hintKey), 2600);
    this.guide = { stage: 4, placed: false, cleared: false, timer: 0 };
    this.ui.keybar(false);
    this.ui.hint(false);
    this.checkEnd();
  }

  placeStones() {
    if (!this.mech.stone) return;
    let n = this.mech.stoneCount;
    let guard = 0;
    while (n > 0 && guard++ < 200) {
      const c = Math.floor(Math.random() * N);
      const r = Math.floor(Math.random() * N);
      if (inZone(this.mech, c, r) || this.board[at(c, r)]) continue;
      this.board[at(c, r)] = { color: -1, kind: "stone", hp: 2, frozen: false };
      n -= 1;
    }
  }

  // ---------------------------------------------------------------- 形状生成
  makePiece() {
    const lv = this.level;
    const pool = SHAPES.filter((s) => s.c.length <= (lv.maxCells || 5));
    const s = pick(pool);
    const nColors = lv.colors || 6;
    const uniform = Math.random() < 0.4;
    const baseColor = Math.floor(Math.random() * nColors);
    const cells = s.c.map(([dx, dy]) => ({
      dx, dy,
      color: uniform ? baseColor : Math.floor(Math.random() * nColors),
      kind: "normal"
    }));

    // 特殊格只占一格，保证形状仍可判定
    if (this.mech.bomb && Math.random() < this.mech.bombChance) {
      const k = Math.floor(Math.random() * cells.length);
      cells[k].kind = "bomb";
    } else if (this.mech.wild && Math.random() < this.mech.specialChance) {
      const k = Math.floor(Math.random() * cells.length);
      cells[k].kind = "wild";
    }
    return { w: s.w, h: s.h, cells };
  }

  refillTray() {
    if (this.tray.some((p) => p)) return;   // 三个都放完才补
    for (let i = 0; i < 3; i += 1) this.tray[i] = this.makePiece();
  }

  swapPieces() {
    if (this.state !== "play") return;
    if (this.swaps <= 0) {
      this.audio.play("invalid");
      this.ui.toast(t("toast.noSwaps"), 1200);
      return;
    }
    this.swaps -= 1;
    this.tray = [this.makePiece(), this.makePiece(), this.makePiece()];
    this.drag = null;
    this.audio.play("swap");
    this.syncHud();
    this.checkEnd();
  }

  // ---------------------------------------------------------------- 放置与判定
  canPlace(piece, col, row) {
    if (!piece) return false;
    for (const cell of piece.cells) {
      const c = col + cell.dx;
      const r = row + cell.dy;
      if (c < 0 || c >= N || r < 0 || r >= N) return false;
      if (this.board[at(c, r)] !== null) return false;
    }
    return true;
  }

  hasAnyMove() {
    for (const piece of this.tray) {
      if (!piece) continue;
      for (let r = 0; r <= N - piece.h; r += 1) {
        for (let c = 0; c <= N - piece.w; c += 1) {
          if (this.canPlace(piece, c, r)) return true;
        }
      }
    }
    return false;
  }

  slotAt(x, y) {
    for (let i = 0; i < 3; i += 1) {
      const sy = P.trayY + i * (P.trayH + P.trayGap);
      if (x >= P.trayX && x <= P.trayX + P.trayW && y >= sy && y <= sy + P.trayH && this.tray[i]) return i;
    }
    return -1;
  }

  dragAnchor(d) {
    const piece = this.tray[d.slot];
    if (!piece) return { col: -1, row: -1 };
    const lift = this.isTouch ? 54 : 0;
    const left = d.x - (piece.w * STEP) / 2;
    const top = d.y - lift - (piece.h * STEP) / 2;
    return {
      col: Math.round((left - BX) / STEP),
      row: Math.round((top - BY) / STEP)
    };
  }

  placePiece(slot, col, row) {
    const piece = this.tray[slot];
    if (!this.canPlace(piece, col, row)) return false;
    const landed = [];
    for (const cell of piece.cells) {
      const c = col + cell.dx;
      const r = row + cell.dy;
      const entry = {
        color: cell.color,
        kind: cell.kind === "bomb" ? "bomb" : (cell.kind === "wild" ? "wild" : "normal"),
        frozen: this.mech.frozen && Math.random() < this.mech.freezeChance,
        hp: 0
      };
      this.board[at(c, r)] = entry;
      landed.push({ c, r, entry });
    }
    this.tray[slot] = null;
    this.audio.play("place");
    this.spawnFx("place", BX + (col + piece.w / 2) * STEP - P.gap, BY + (row + piece.h / 2) * STEP - P.gap, 96);

    // 炸弹：先炸再走常规消除
    let bombCleared = [];
    for (const l of landed) {
      if (l.entry.kind === "bomb") {
        this.spawnFx("bomb", BX + l.c * STEP + P.cell / 2, BY + l.r * STEP + P.cell / 2, 190);
        bombCleared = bombCleared.concat(this.bombArea(l.c, l.r, l.entry.color));
      }
    }

    const result = this.resolveClears(bombCleared);
    this.streak = result.cleared > 0 ? this.streak + 1 : 0;

    if (this.guide.stage === 1) this.guide.placed = true;
    if (result.cleared > 0 && this.guide.stage === 2) this.guide.cleared = true;

    this.refillTray();
    this.syncHud();
    this.checkEnd();
    return true;
  }

  bombArea(col, row, color) {
    const out = [];
    for (let r = row - 1; r <= row + 1; r += 1) {
      for (let c = col - 1; c <= col + 1; c += 1) {
        if (c < 0 || c >= N || r < 0 || r >= N) continue;
        const cell = this.board[at(c, r)];
        if (!cell || cell.kind === "stone") continue;
        if (cell.kind === "wild" || cell.color === color) out.push({ c, r });
      }
    }
    return out;
  }

  /** 扫描全盘：横 / 竖连续 ≥3 同色段；wild 可补任意色；stone / frozen 不参与 */
  findMatches() {
    const segs = [];
    const scan = (get, toIndex) => {
      let i = 0;
      while (i < N) {
        const first = get(i);
        if (!first || first.kind === "stone" || first.frozen) { i += 1; continue; }
        let base = first.kind === "wild" ? null : first.color;
        let j = i;
        const group = [];
        while (j < N) {
          const cur = get(j);
          if (!cur || cur.kind === "stone" || cur.frozen) break;
          if (cur.kind === "wild") { group.push(toIndex(j)); j += 1; continue; }
          if (base === null) base = cur.color;
          if (cur.color !== base) break;
          group.push(toIndex(j));
          j += 1;
        }
        if (base !== null && group.length >= (this.mech.matchLen || 3)) {
          segs.push({ group, color: base });
        }
        i = Math.max(j, i + 1);
      }
    };
    for (let r = 0; r < N; r += 1) scan((c) => this.board[at(c, r)], (c) => at(c, r));
    for (let c = 0; c < N; c += 1) scan((r) => this.board[at(c, r)], (r) => at(c, r));
    return segs;
  }

  /** 结算一次落子的全部清除（含满行、连锁、石头/冰封、计分、特效） */
  resolveClears(initial = []) {
    let totalCleared = 0;
    let chain = 0;
    let lastGain = 0;
    let bonusLines = 0;
    let seed = new Set(initial.map((p) => at(p.c, p.r)));

    for (let pass = 0; pass < 4; pass += 1) {
      const segs = this.findMatches();
      const cleared = new Set(seed);
      for (const seg of segs) for (const k of seg.group) cleared.add(k);

      // 满行 / 满列（与颜色无关）
      if (this.mech.fullLine) {
        for (let r = 0; r < N; r += 1) {
          let full = true;
          for (let c = 0; c < N; c += 1) if (!this.board[at(c, r)]) { full = false; break; }
          if (full) { for (let c = 0; c < N; c += 1) cleared.add(at(c, r)); bonusLines += 1; }
        }
        for (let c = 0; c < N; c += 1) {
          let full = true;
          for (let r = 0; r < N; r += 1) if (!this.board[at(c, r)]) { full = false; break; }
          if (full) { for (let r = 0; r < N; r += 1) cleared.add(at(c, r)); bonusLines += 1; }
        }
      }

      if (!cleared.size) break;
      chain += 1;
      const coords = [...cleared].map((k) => ({ c: k % N, r: Math.floor(k / N) }));
      const zoneHit = this.mech.doubleZone && coords.some((p) => inZone(this.mech, p.c, p.r));

      let gain = 0;
      for (const seg of segs) {
        gain += P.baseScore * seg.group.length + P.extraPerCell * Math.max(0, seg.group.length - (this.mech.matchLen || 3));
      }
      gain += (this.mech.fullLineBonus || 0) * bonusLines;
      const comboMult = 1 + P.comboStep * Math.max(0, segs.length - 1);
      const streakMult = this.mech.streak ? 1 + (this.mech.streakStep || 0) * Math.max(0, this.streak) : 1;
      const chainMult = 1 + 0.4 * (chain - 1);
      gain = Math.round(gain * comboMult * streakMult * chainMult * (zoneHit ? 2 : 1));
      if (gain <= 0) gain = P.baseScore * cleared.size;
      lastGain = gain;
      this.score += gain;
      totalCleared += cleared.size;

      // 特效 + 碎片 + 分数跳字
      for (const p of coords) {
        const x = BX + p.c * STEP + P.cell / 2;
        const y = BY + p.r * STEP + P.cell / 2;
        this.spawnFx("pop", x, y, 92);
        this.burst(x, y, P.colors[(p.c + p.r) % P.colors.length]);
      }
      if (segs.length > 1 || chain > 1) {
        const cx = BX + N * STEP / 2;
        const cy = BY + N * STEP / 2;
        this.spawnFx("cascade", cx, cy, 260);
        this.floaters.push({ x: cx, y: cy, text: t("combo.popup", { n: segs.length || chain }), life: 1.1, color: "#ffd948" });
      }
      this.floaters.push({ x: BX + N * STEP / 2, y: BY + N * STEP / 2 - 40, text: `+${gain}`, life: 0.9, color: "#ffffff" });

      // 邻格连锁反应：石化掉层、冰封解冻（在清除前收集）
      const neighbors = new Set();
      for (const p of coords) {
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = p.c + dc;
          const r = p.r + dr;
          if (c >= 0 && c < N && r >= 0 && r < N) neighbors.add(at(c, r));
        }
      }
      for (const k of cleared) this.board[k] = null;
      for (const k of neighbors) {
        const cell = this.board[k];
        if (!cell) continue;
        if (cell.kind === "stone") {
          cell.hp -= 1;
          if (cell.hp <= 0) { this.board[k] = null; this.spawnFx("place", BX + (k % N) * STEP + 25, BY + Math.floor(k / N) * STEP + 25, 80); }
        } else if (cell.frozen) {
          cell.frozen = false;
        }
      }
      seed = new Set();
      bonusLines = 0;
      this.audio.play(segs.length > 1 ? "combo" : "clear");
    }

    if (totalCleared > 0) this.shake = 0.35;
    return { cleared: totalCleared, gain: lastGain };
  }

  // ---------------------------------------------------------------- 状态推进
  checkEnd() {
    if (this.state !== "play") return;
    if (!this.endless && this.score >= this.level.target) { this.levelClear(); return; }
    if (!this.hasAnyMove()) this.gameOver();
  }

  levelClear() {
    if (this.state !== "play") return;
    this.state = "clear";
    this.saveBest();
    this.audio.play("win");
    this.ads.levelCleared({ level: this.level.id, score: this.score });
    for (let i = 0; i < 5; i += 1) {
      this.spawnFx("star", rnd(380, 900), rnd(120, 420), 120);
    }
    this.ui.keybar(false);
    this.ui.hint(false);
    const last = this.levelIndex >= LEVELS.length - 1;
    this.ui.showClear({
      score: this.score, best: this.best, isLast: last,
      canDouble: !this.doubleUsed && this.ads.canShow(GAME.ads.doubleCoins)
    });
    // 插屏：频控不满足时 SDK 内部跳过，不阻塞面板
    this.ads.interstitial(GAME.ads.stageClear);
  }

  nextLevel() {
    this.total += this.score;               // 结算本关后累加，避免复活 / 翻倍重复计入
    if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1);
    else this.ui.showEndlessUnlock({ score: this.total, best: this.best });
  }

  gameOver() {
    if (this.state === "over") return;
    this.state = "over";
    this.saveBest();
    this.audio.play("lose");
    this.ads.gameOver({ level: this.level.id, score: this.score });
    this.ui.keybar(false);
    this.ui.hint(false);
    this.ui.showOver({
      score: this.score,
      best: this.best,
      canRevive: !this.reviveUsed && this.ads.canShow(GAME.ads.revive),
      canDouble: !this.doubleUsed && this.ads.canShow(GAME.ads.doubleCoins)
    });
  }

  saveBest() {
    this.best = Math.max(this.best, this.total + this.score);
    try { localStorage.setItem(BEST_KEY, String(this.best)); } catch (_) { /* 隐私模式忽略 */ }
  }

  // ---------------------------------------------------------------- 广告奖励（true 才发）
  async revive() {
    const ok = await this.ads.rewarded(GAME.ads.revive);
    if (!ok) { this.ui.toast(t("toast.adFail")); return; }
    this.reviveUsed = true;
    // 清掉中央 4×4，让棋盘重新有空间
    for (let r = 3; r <= 6; r += 1) {
      for (let c = 3; c <= 6; c += 1) this.board[at(c, r)] = null;
    }
    if (!this.tray.some((p) => p)) this.refillTray();
    if (!this.hasAnyMove()) this.tray = [this.makePiece(), this.makePiece(), this.makePiece()];
    this.state = "play";
    this.ui.hideOver();
    this.ui.toast(t("toast.revived"), 1600);
    this.audio.play("win");
    this.syncHud();
  }

  async doubleCoins() {
    const ok = await this.ads.rewarded(GAME.ads.doubleCoins);
    if (!ok) { this.ui.toast(t("toast.adFail")); return; }
    this.doubleUsed = true;
    this.score *= 2;
    this.saveBest();
    this.ui.toast(t("toast.doubled"), 1500);
    this.ui.refreshPanels({ score: this.score, best: this.best, canDouble: false });
    this.syncHud();
  }

  async extraSwap() {
    const ok = await this.ads.rewarded(GAME.ads.extraSwap);
    if (!ok) { this.ui.toast(t("toast.adFail")); return; }
    this.swaps += P.extraSwaps;
    this.ui.toast(t("toast.swapsAdded"), 1500);
    this.audio.play("swap");
    this.syncHud();
  }

  pause() {
    if (this.state !== "play") return;
    this.state = "pause";
    this.ui.showPause(true);
  }

  resume() {
    if (this.state !== "pause") return;
    this.state = "play";
    this.ui.showPause(false);
  }

  togglePause() {
    if (this.state === "play") this.pause();
    else if (this.state === "pause") this.resume();
  }

  // ---------------------------------------------------------------- 输入 / 主循环
  handleInput() {
    if (this.state !== "play") return;
    const p = this.input.pointer;

    if (p.justDown) {
      const slot = this.slotAt(p.x, p.y);
      if (slot >= 0) {
        this.drag = { slot, x: p.x, y: p.y };
        this.kb.slot = slot;
        this.audio.play("pick");
      }
    }
    if (this.drag && p.down) {
      this.drag.x = p.x;
      this.drag.y = p.y;
    }
    if (this.drag && p.justUp) {
      const { col, row } = this.dragAnchor(this.drag);
      const ok = this.placePiece(this.drag.slot, col, row);
      if (!ok) {
        this.audio.play("invalid");
        this.ui.toast(t("toast.invalid"), 900);
      }
      this.drag = null;
    }

    for (const a of this.input.actions) {
      if (a === "pause") { this.togglePause(); continue; }
      if (a === "swap") { this.swapPieces(); continue; }
      if (a === "slot0" || a === "slot1" || a === "slot2") {
        this.kb.slot = Number(a.slice(4));
        continue;
      }
      if (a === "nextSlot") {
        for (let i = 1; i <= 3; i += 1) {
          const s = (this.kb.slot + i) % 3;
          if (this.tray[s]) { this.kb.slot = s; break; }
        }
        continue;
      }
      const piece = this.tray[this.kb.slot];
      if (!piece) continue;
      if (a === "left") this.kb.col = clamp(this.kb.col - 1, 0, N - piece.w);
      else if (a === "right") this.kb.col = clamp(this.kb.col + 1, 0, N - piece.w);
      else if (a === "up") this.kb.row = clamp(this.kb.row - 1, 0, N - piece.h);
      else if (a === "down") this.kb.row = clamp(this.kb.row + 1, 0, N - piece.h);
      else if (a === "place") {
        if (this.canPlace(piece, this.kb.col, this.kb.row)) this.placePiece(this.kb.slot, this.kb.col, this.kb.row);
        else this.audio.play("invalid");
      }
    }
  }

  updateGuide(dt) {
    const g = this.guide;
    if (!this.level.tutorial || this.state !== "play" || g.stage >= 4) return;
    if (g.stage === 1 && g.placed) {
      g.stage = 2;
      this.ui.hint(true, t("hint.match"), { x: W / 2, y: 540 });
      if (!this.isTouch) this.ui.keybar(true, { dim: true });
    } else if (g.stage === 2 && g.cleared) {
      g.stage = 3;
      g.timer = 2.2;
      this.ui.hint(true, t("hint.combo"), { x: W / 2, y: 540 });
    } else if (g.stage === 3) {
      g.timer -= dt;
      if (g.timer <= 0) {
        g.stage = 4;
        this.ui.hint(false);
        this.ui.keybar(false);
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.state === "play") {
      this.handleInput();
      this.updateGuide(dt);
    }
    this.input.consume();

    for (let i = this.fx.length - 1; i >= 0; i -= 1) {
      this.fx[i].update(dt);
      if (this.fx[i].done) this.fx.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 620 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      const f = this.floaters[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
  }

  spawnFx(name, x, y, size) {
    const fx = new FxSprite(this.animator, name, x, y, size);
    if (!fx.done) this.fx.push(fx);
  }

  burst(x, y, color) {
    for (let i = 0; i < 7; i += 1) {
      const a = rnd(0, Math.PI * 2);
      const s = rnd(60, 230);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rnd(0.3, 0.65), r: rnd(2, 5), color });
    }
  }

  syncHud() {
    this.ui.setHud({
      level: this.level.id,
      endless: this.endless,
      score: this.score,
      best: Math.max(this.best, this.total + this.score),
      target: this.endless ? 0 : this.level.target,
      swaps: this.swaps,
      canExtraSwap: this.swaps <= 0 && this.ads.canShow(GAME.ads.extraSwap)
    });
  }

  // ---------------------------------------------------------------- 渲染
  render() {
    const ctx = this.ctx;
    const px = this.px || 1;
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.clearRect(0, 0, this.vw || W, this.vh || H);
    ctx.save();
    if (this.viewport) ctx.translate(this.viewport.state.ox, this.viewport.state.oy);
    const s = this.viewport ? this.viewport.scale : 1;
    ctx.scale(s, s);

    this.drawBackground(ctx);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    if (this.shake > 0) ctx.translate(rnd(-3, 3) * this.shake, rnd(-3, 3) * this.shake);

    this.drawBoard(ctx);
    this.drawTiles(ctx);
    this.drawGhost(ctx);
    this.drawTray(ctx);
    this.drawDragPiece(ctx);
    for (const f of this.fx) f.draw(ctx);
    this.drawParticles(ctx);
    this.drawFloaters(ctx);
    ctx.restore();
    ctx.restore();
  }

  drawBackground(ctx) {
    const v = (this.viewport && this.viewport.vis) || { x0: 0, y0: 0, x1: W, y1: H };
    const bw = v.x1 - v.x0;
    const bh = v.y1 - v.y0;
    const file = (this.levelIndex >= 5 || this.endless) ? GAME.images.backgrounds[1] : GAME.images.backgrounds[0];
    const img = this.animator.images.get(GAME.images.dir + file);
    if (img && img.naturalWidth) {
      // cover：铺满出血矩形，不留黑边
      const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
      const w = img.naturalWidth * k;
      const h = img.naturalHeight * k;
      ctx.drawImage(img, v.x0 + (bw - w) / 2, v.y0 + (bh - h) / 2, w, h);
    } else {
      const g = ctx.createLinearGradient(0, v.y0, 0, v.y1);
      g.addColorStop(0, "#fff1e0");
      g.addColorStop(1, "#e4d6ff");
      ctx.fillStyle = g;
      ctx.fillRect(v.x0, v.y0, bw, bh);
    }
    // 柔和压暗，让前景糖砖更清楚（背景不是纯色）
    ctx.fillStyle = "rgba(42,31,61,.10)";
    ctx.fillRect(v.x0, v.y0, bw, bh);
  }

  drawBoard(ctx) {
    const size = N * STEP - P.gap;
    ctx.save();
    roundRect(ctx, BX - 16, BY - 16, size + 32, size + 32, 28);
    ctx.fillStyle = "rgba(255,253,247,.72)";
    ctx.shadowColor = "rgba(42,31,61,.28)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(42,31,61,.35)";
    ctx.stroke();

    for (let r = 0; r < N; r += 1) {
      for (let c = 0; c < N; c += 1) {
        const x = BX + c * STEP;
        const y = BY + r * STEP;
        const gold = this.mech.doubleZone && inZone(this.mech, c, r);
        roundRect(ctx, x, y, P.cell, P.cell, 11);
        ctx.fillStyle = gold ? "rgba(255,201,60,.30)" : "rgba(42,31,61,.10)";
        ctx.fill();
        ctx.lineWidth = gold ? 2.5 : 1.5;
        ctx.strokeStyle = gold ? "rgba(255,180,40,.85)" : "rgba(255,255,255,.65)";
        ctx.stroke();
      }
    }
    if (this.mech.doubleZone) {
      const z = this.mech.zone;
      roundRect(ctx, BX + z.c0 * STEP - 5, BY + z.r0 * STEP - 5,
        (z.c1 - z.c0 + 1) * STEP - P.gap + 10, (z.r1 - z.r0 + 1) * STEP - P.gap + 10, 16);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,193,60,.95)";
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTiles(ctx) {
    for (let r = 0; r < N; r += 1) {
      for (let c = 0; c < N; c += 1) {
        const cell = this.board[at(c, r)];
        if (!cell) continue;
        const x = BX + c * STEP;
        const y = BY + r * STEP;
        if (cell.kind === "stone") this.drawStone(ctx, x, y);
        else if (cell.kind === "wild") this.drawWild(ctx, x, y);
        else this.drawTile(ctx, x, y, P.cell, P.colors[cell.color % P.colors.length], cell.kind === "bomb");
        if (cell.frozen) this.drawIce(ctx, x, y);
      }
    }
  }

  drawTile(ctx, x, y, s, color, bomb = false, alpha = 1) {
    const r = s * 0.22;
    ctx.save();
    ctx.globalAlpha = alpha;
    // 硬底边阴影
    roundRect(ctx, x + 2, y + 5, s, s, r);
    ctx.fillStyle = "rgba(42,31,61,.38)";
    ctx.fill();
    // 3D 果冻渐变
    const g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, shade(color, 0.45));
    g.addColorStop(0.52, color);
    g.addColorStop(1, shade(color, -0.25));
    roundRect(ctx, x, y, s, s, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(2, s * 0.055);
    ctx.strokeStyle = shade(color, -0.5);
    ctx.stroke();
    // 顶部高光 + 侧棱
    roundRect(ctx, x + s * 0.14, y + s * 0.1, s * 0.72, s * 0.2, s * 0.09);
    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + s * 0.78, y + s * 0.76, s * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.fill();
    if (bomb) {
      ctx.fillStyle = "rgba(255,255,255,.92)";
      ctx.font = `900 ${Math.round(s * 0.5)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("*", x + s / 2, y + s / 2 + 1);
    }
    ctx.restore();
  }

  drawWild(ctx, x, y) {
    const s = P.cell;
    ctx.save();
    roundRect(ctx, x + 2, y + 5, s, s, s * 0.22);
    ctx.fillStyle = "rgba(42,31,61,.38)";
    ctx.fill();
    const g = ctx.createLinearGradient(x, y, x + s, y + s);
    P.colors.forEach((c, i) => g.addColorStop(i / (P.colors.length - 1), c));
    roundRect(ctx, x, y, s, s, s * 0.22);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(42,31,61,.65)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s / 2, s * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.fill();
    ctx.restore();
  }

  drawStone(ctx, x, y) {
    const s = P.cell;
    ctx.save();
    roundRect(ctx, x + 2, y + 5, s, s, s * 0.18);
    ctx.fillStyle = "rgba(42,31,61,.4)";
    ctx.fill();
    const g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, "#b6aec2");
    g.addColorStop(1, "#6f667c");
    roundRect(ctx, x, y, s, s, s * 0.18);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#4b4358";
    ctx.stroke();
    ctx.strokeStyle = "rgba(42,31,61,.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.28, y + s * 0.22);
    ctx.lineTo(x + s * 0.55, y + s * 0.52);
    ctx.lineTo(x + s * 0.34, y + s * 0.8);
    ctx.moveTo(x + s * 0.55, y + s * 0.52);
    ctx.lineTo(x + s * 0.8, y + s * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  drawIce(ctx, x, y) {
    const s = P.cell;
    ctx.save();
    roundRect(ctx, x, y, s, s, s * 0.22);
    ctx.fillStyle = "rgba(180,235,255,.55)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.stroke();
    ctx.strokeStyle = "rgba(90,170,220,.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.2, y + s * 0.2);
    ctx.lineTo(x + s * 0.8, y + s * 0.8);
    ctx.moveTo(x + s * 0.8, y + s * 0.2);
    ctx.lineTo(x + s * 0.2, y + s * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  drawGhost(ctx) {
    if (this.state !== "play") return;
    let col, row, slot;
    if (this.drag) {
      const a = this.dragAnchor(this.drag);
      col = a.col; row = a.row; slot = this.drag.slot;
    } else if (!this.isTouch && this.tray[this.kb.slot]) {
      // 键盘光标提示（触屏不显示，避免误导）
      col = this.kb.col; row = this.kb.row; slot = this.kb.slot;
    } else return;
    const piece = this.tray[slot];
    if (!piece) return;
    const ok = this.canPlace(piece, col, row);
    ctx.save();
    for (const cell of piece.cells) {
      const c = col + cell.dx;
      const r = row + cell.dy;
      if (c < 0 || c >= N || r < 0 || r >= N) continue;
      const x = BX + c * STEP;
      const y = BY + r * STEP;
      roundRect(ctx, x, y, P.cell, P.cell, 11);
      ctx.fillStyle = ok ? "rgba(255,255,255,.42)" : "rgba(239,71,111,.35)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = ok ? "rgba(255,255,255,.95)" : "rgba(239,71,111,.9)";
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTray(ctx) {
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const sy = P.trayY + i * (P.trayH + P.trayGap);
      roundRect(ctx, P.trayX, sy, P.trayW, P.trayH, 22);
      ctx.fillStyle = "rgba(255,253,247,.76)";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(42,31,61,.32)";
      ctx.shadowColor = "rgba(42,31,61,.22)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      const piece = this.tray[i];
      if (!piece) continue;
      if (this.drag && this.drag.slot === i) continue;   // 拿起后槽位留空
      const cs = P.trayCell;
      const pw = piece.w * cs + (piece.w - 1) * 4;
      const ph = piece.h * cs + (piece.h - 1) * 4;
      const ox = P.trayX + (P.trayW - pw) / 2;
      const oy = sy + (P.trayH - ph) / 2;
      for (const cell of piece.cells) {
        const x = ox + cell.dx * (cs + 4);
        const y = oy + cell.dy * (cs + 4);
        if (cell.kind === "wild") {
          roundRect(ctx, x, y, cs, cs, cs * 0.22);
          ctx.fillStyle = P.wildColor;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "rgba(42,31,61,.5)";
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + cs / 2, y + cs / 2, cs * 0.22, 0, Math.PI * 2);
          ctx.fillStyle = P.colors[(cell.dx + cell.dy) % P.colors.length];
          ctx.fill();
        } else {
          this.drawTile(ctx, x, y, cs, P.colors[cell.color % P.colors.length], cell.kind === "bomb");
        }
      }
    }
    ctx.restore();
  }

  drawDragPiece(ctx) {
    if (!this.drag || this.state !== "play") return;
    const piece = this.tray[this.drag.slot];
    if (!piece) return;
    const lift = this.isTouch ? 54 : 0;
    const ox = this.drag.x - (piece.w * STEP) / 2;
    const oy = this.drag.y - lift - (piece.h * STEP) / 2;
    ctx.save();
    for (const cell of piece.cells) {
      const x = ox + cell.dx * STEP;
      const y = oy + cell.dy * STEP;
      if (cell.kind === "wild") {
        roundRect(ctx, x, y, P.cell, P.cell, 11);
        ctx.fillStyle = "rgba(255,255,255,.95)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(42,31,61,.5)";
        ctx.stroke();
      } else {
        this.drawTile(ctx, x, y, P.cell, P.colors[cell.color % P.colors.length], cell.kind === "bomb", 0.94);
      }
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawFloaters(ctx) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 34px Baloo 2, Nunito, system-ui, sans-serif";
    for (const f of this.floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(42,31,61,.65)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
