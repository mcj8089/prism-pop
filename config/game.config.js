// config/game.config.js — Prism Pop 全局配置（数值 / 文案 / 资产表的唯一来源）
export const GAME = {
  id: "prism-pop",
  name: "Prism Pop",
  nameZh: "棱镜方块",
  slug: "prism-pop",
  version: "1.0.0",

  // 横屏逻辑坐标系（1280×720），真实视口由 src/core/viewport.js 做 bleed 映射
  design: {
    width: 1280,
    height: 720,
    fit: "bleed",
    safe: 0.05,
    maxPixelRatio: 3
  },

  // 3D 卡通果冻棱镜：逐帧 fx 条带，方块本体由 Canvas 程序化绘制（非真 3D 场景）
  art: {
    style: "3d-cartoon",
    framing: "strip",
    styleLock: "consistent 3D render, single unified warm studio light rig, glossy translucent candy-prism blocks with beveled edges, cream-and-lavender workshop background, soft shadows, toy-like rounded geometry, no text"
  },

  theme: { world: "toy", hue: 275, primary: "#a46bff", accent: "#4fd68c" },

  frames: {
    dir: "assets/images/frames/",
    manifest: "assets/images/frame-manifest.json",
    canvas: 256,
    baseline: 20,
    ext: "webp"
  },

  images: {
    dir: "assets/images/",
    backgrounds: ["bg_workshop.webp", "bg_dusk.webp"]
  },

  audio: {
    dir: "assets/audio/",
    master: 0.8,
    bgm: "bgm_main.wav",
    files: {
      click: "sfx_click.wav",
      pick: "sfx_pick.wav",
      place: "sfx_place.wav",
      clear: "sfx_clear.wav",
      combo: "sfx_combo.wav",
      invalid: "sfx_invalid.wav",
      swap: "sfx_swap.wav",
      win: "sfx_win.wav",
      lose: "sfx_lose.wav"
    }
  },

  // SDK 广告位：复活 / 结算翻倍 / 过关插屏 / 补换块次数
  ads: {
    revive: "revive",
    doubleCoins: "doubleCoins",
    stageClear: "stageClear",
    extraSwap: "extraSwap"
  },

  // 玩法数值与几何（全部逻辑像素；棋盘 / 托盘 / 判定都读这里）
  play: {
    boardN: 10,
    cell: 50,
    gap: 5,
    step: 55,
    boardX: 368,
    boardY: 90,
    trayX: 940,
    trayY: 118,
    trayW: 302,
    trayH: 158,
    trayGap: 24,
    trayCell: 30,
    matchLen: 3,
    baseScore: 10,
    extraPerCell: 5,
    fullLineBonus: 100,
    comboStep: 0.5,
    streakStep: 0.4,
    swaps: 2,
    extraSwaps: 3,
    colors: ["#ff5c7a", "#ffa534", "#ffd948", "#4fd68c", "#48b8f5", "#a46bff"],
    wildColor: "#ffffff",
    stoneColor: "#8d8299",
    bombColor: "#ff3d6e",
    goldColor: "#ffc93c"
  }
};
