// src/core/assets.js — 图片预载 + 帧路径约定（开屏百分比由这里真实驱动）
// 帧命名：<名称>_<动作>_<两位序号>.<ext>，光效在 frames/fx/ 下。

/**
 * 资源加载事件总线：UI 只订阅 progress，不需要知道 loader 内部怎么排队。
 * 每解码完一张图就 emit 一次真实比例，开屏百分比因此不是定时假进度。
 */
const listeners = new Map();
export const load = {
  on(event, cb) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(cb);
    return () => load.off(event, cb);
  },
  off(event, cb) {
    const set = listeners.get(event);
    if (set) set.delete(cb);
  },
  emit(event, value) {
    for (const cb of listeners.get(event) || []) {
      try { cb(value); }
      catch (err) { console.warn("[load] progress listener failed", err); }
    }
  }
};

export function frameUrl(dir, name, action, index, ext = "webp") {
  return `${dir}${name}_${action}_${String(index).padStart(2, "0")}.${ext}`;
}

export function fxUrl(dir, name, index, ext = "webp") {
  return `${dir}fx/${name}_${String(index).padStart(2, "0")}.${ext}`;
}

export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve({ url, img, ok: true });
    img.onerror = () => resolve({ url, img: null, ok: false });
    img.src = url;
  });
}

/**
 * 收集本次交付需要的全部图片 → 逐张解码 → 回调真实进度。
 * @returns 一个对象：images 为 URL→HTMLImageElement 映射，missing 为加载失败的 URL 列表
 */
export async function preloadArt(GAME, manifest, onProgress) {
  const dir = manifest?.dir || GAME.frames.dir;
  const ext = manifest?.ext || GAME.frames.ext;
  const urls = [];

  for (const bg of GAME.images?.backgrounds || []) {
    urls.push(`${GAME.images.dir}${bg}`);
  }
  for (const [name, def] of Object.entries(manifest?.characters || {})) {
    if (def.reuseOf) continue;
    for (const [action, a] of Object.entries(def.actions || {})) {
      const n = Number(a.frames) || 0;
      for (let i = 1; i <= n; i += 1) urls.push(frameUrl(dir, name, action, i, ext));
    }
  }
  for (const [name, a] of Object.entries(manifest?.fx || {})) {
    const n = Number(a.frames) || 0;
    for (let i = 1; i <= n; i += 1) urls.push(fxUrl(dir, name, i, ext));
  }

  const images = new Map();
  const missing = [];
  let done = 0;
  const total = Math.max(urls.length, 1);
  const report = (p, url) => {
    load.emit("progress", p);
    if (onProgress) onProgress(p, url);   // 保留回调形参，兼容直接调用 loader 的场景
  };

  // 小并发：本地几百帧全并发会打满连接池，反而更慢
  const queue = urls.slice();
  const workers = Array.from({ length: Math.min(6, queue.length || 1) }, async () => {
    while (queue.length) {
      const url = queue.shift();
      const r = await loadImage(url);
      if (r.ok) images.set(url, r.img);
      else missing.push(url);
      done += 1;
      report(done / total, url);
    }
  });
  await Promise.all(workers);
  report(1, "");
  load.emit("complete", { images, missing });
  return { images, missing };
}
