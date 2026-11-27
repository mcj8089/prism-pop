// src/game/mechanics.js — 关卡机制注册表（每个 newMechanic 都在这里有真实实现入口）
import { GAME } from "config/game.config.js";

// 机制不是关卡表里的字符串：每个 hook 都改写 game.mech，由 src/game/main.js 的
// 放置 / 生成 / 消除 / 计分路径真实消费。
export const MECHANIC_HOOKS = {
  // 基础：横竖连续 3+ 同色清除
  colorLine3(g) {
    g.mech.line3 = true;
    g.mech.matchLen = GAME.play.matchLen;
  },
  // 整行 / 整列填满时额外清除整条
  fullLineClear(g) {
    g.mech.fullLine = true;
    g.mech.fullLineBonus = GAME.play.fullLineBonus;
  },
  // 连续落子都形成消除 → 递增倍率
  chainCombo(g) {
    g.mech.streak = true;
    g.mech.streakStep = GAME.play.streakStep;
  },
  // 生成形状时带彩虹棱镜（百搭）
  wildPrism(g, level) {
    g.mech.wild = true;
    g.mech.specialChance = Math.max(g.mech.specialChance, Number(level.specialChance) || 0);
  },
  // 开局布置石化格，相邻消除两次击碎
  stoneCell(g, level) {
    g.mech.stone = true;
    g.mech.stoneCount = Number(level.stoneCount) || 3;
  },
  // 新落下的糖砖有概率冰封，相邻消除解冻
  frozenCell(g) {
    g.mech.frozen = true;
    g.mech.freezeChance = 0.18;
  },
  // 中央 4×4 金色区，区内消除得分翻倍
  doubleZone(g) {
    g.mech.doubleZone = true;
    g.mech.zone = { c0: 3, c1: 6, r0: 3, r1: 6 };
  },
  // 形状有概率带炸弹格，落下后清除 3×3 内同色
  colorBomb(g) {
    g.mech.bomb = true;
    g.mech.bombChance = 0.1;
  }
};

export function applyMechanics(game, level) {
  game.mech = {
    line3: false, matchLen: GAME.play.matchLen,
    fullLine: false, fullLineBonus: 0,
    streak: false, streakStep: 0,
    wild: false, specialChance: 0,
    stone: false, stoneCount: 0,
    frozen: false, freezeChance: 0,
    doubleZone: false, zone: null,
    bomb: false, bombChance: 0
  };
  const list = (level.mechanics && level.mechanics.length)
    ? level.mechanics
    : [...(level.reuse || []), level.newMechanic].filter(Boolean);
  for (const name of list) {
    const hook = MECHANIC_HOOKS[name];
    if (hook) hook(game, level);
  }
  return game.mech;
}

export function inZone(mech, col, row) {
  const z = mech.zone;
  return !!z && col >= z.c0 && col <= z.c1 && row >= z.r0 && row <= z.r1;
}
