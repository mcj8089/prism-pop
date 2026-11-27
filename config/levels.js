// config/levels.js — Prism Pop 关卡设计表（一关一行，显式声明全部设计字段）
// 硬规则：newMechanic / focus 全表互异、difficulty 非递减且相邻增幅 ≤ 1.0、
//         reuse 只复用更早关卡、组合复杂度只升不降、hintKey 双语齐备且互异、
//         机制名在 src/game/mechanics.js 的 MECHANIC_HOOKS 有真实实现。
export const LEVELS = [
  { id: 1, tutorial: true, focus: "Drag drop and match three", newMechanic: "colorLine3", reuse: [], mechanics: ["colorLine3"], difficulty: 1.0, hintKey: "hint.l1", target: 300, colors: 3, maxCells: 4, specialChance: 0, stoneCount: 0 },
  { id: 2, focus: "Filled rows and columns clear too", newMechanic: "fullLineClear", reuse: ["colorLine3"], mechanics: ["colorLine3", "fullLineClear"], difficulty: 1.6, hintKey: "hint.l2", target: 700, colors: 4, maxCells: 4, specialChance: 0, stoneCount: 0 },
  { id: 3, focus: "Consecutive clears build a streak", newMechanic: "chainCombo", reuse: ["colorLine3", "fullLineClear"], mechanics: ["colorLine3", "fullLineClear", "chainCombo"], difficulty: 2.2, hintKey: "hint.l3", target: 1200, colors: 4, maxCells: 5, specialChance: 0, stoneCount: 0 },
  { id: 4, focus: "Rainbow prism matches any color", newMechanic: "wildPrism", reuse: ["colorLine3", "fullLineClear", "chainCombo"], mechanics: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism"], difficulty: 2.8, hintKey: "hint.l4", target: 1800, colors: 5, maxCells: 5, specialChance: 0.12, stoneCount: 0 },
  { id: 5, focus: "Stone cells crack beside a clear", newMechanic: "stoneCell", reuse: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism"], mechanics: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell"], difficulty: 3.4, hintKey: "hint.l5", target: 2500, colors: 5, maxCells: 5, specialChance: 0.1, stoneCount: 3 },
  { id: 6, focus: "Frozen prisms thaw from adjacent clears", newMechanic: "frozenCell", reuse: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell"], mechanics: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell", "frozenCell"], difficulty: 4.0, hintKey: "hint.l6", target: 3300, colors: 6, maxCells: 5, specialChance: 0.12, stoneCount: 3 },
  { id: 7, focus: "Golden center doubles clear scores", newMechanic: "doubleZone", reuse: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell", "frozenCell"], mechanics: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell", "frozenCell", "doubleZone"], difficulty: 4.6, hintKey: "hint.l7", target: 4200, colors: 6, maxCells: 5, specialChance: 0.12, stoneCount: 3 },
  { id: 8, focus: "Bomb prisms detonate nearby colors", newMechanic: "colorBomb", reuse: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell", "frozenCell", "doubleZone"], mechanics: ["colorLine3", "fullLineClear", "chainCombo", "wildPrism", "stoneCell", "frozenCell", "doubleZone", "colorBomb"], difficulty: 5.2, hintKey: "hint.l8", target: 5200, colors: 6, maxCells: 5, specialChance: 0.16, stoneCount: 3 }
];

// 无尽模式：全部机制叠加，无目标分，死局才结束（不在关卡设计表内计数）
export const ENDLESS = {
  id: 9, endless: true, focus: "Endless high score", mechanics: LEVELS[7].mechanics,
  difficulty: 5.2, target: Infinity, colors: 6, maxCells: 5, specialChance: 0.16, stoneCount: 3,
  hintKey: "hint.endless"
};
