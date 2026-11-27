// src/art/theme.js — 世界观主题注入：canvas 配色 + CSS UI token 同源
const WORLDS = {
  toy:       { primary: "#a46bff", accent: "#4fd68c", cream: "#fff8ec", ink: "#2a1f3d" },
  pixel:     { primary: "#f25f5c", accent: "#9ef01a", cream: "#f7f7f2", ink: "#14121f" },
  fantasy:   { primary: "#8e6cff", accent: "#ffd166", cream: "#f4eeff", ink: "#241b3a" },
  scifi:     { primary: "#00d1ff", accent: "#ff2e88", cream: "#eef7ff", ink: "#0b1522" },
  wasteland: { primary: "#d98324", accent: "#8ea604", cream: "#f6ede0", ink: "#2b2118" }
};

export function palette(theme = {}) {
  const p = WORLDS[theme.world] || WORLDS.toy;
  return {
    primary: theme.primary || p.primary,
    accent: theme.accent || p.accent,
    cream: p.cream,
    ink: p.ink
  };
}

export function applyTheme(theme = {}) {
  const world = WORLDS[theme.world] ? theme.world : "toy";
  const p = palette(theme);
  // dataset.world 供脚本读取；dataset.uiTheme 驱动 styles.css 的世界观材质分支
  document.body.dataset.world = world;
  document.body.dataset.uiTheme = world;

  const root = document.documentElement.style;
  root.setProperty("--ui-primary", p.primary);
  root.setProperty("--ui-accent", p.accent);
  root.setProperty("--ui-cream", p.cream);
  root.setProperty("--ui-ink", p.ink);
  if (Number(theme.hue)) root.setProperty("--ui-hue", String(Number(theme.hue)));

  return p;
}
