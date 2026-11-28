/**
 * Corner detection for snapping to blueprint contents (building corners,
 * fence posts, path edges on a site plan). Classic Harris response over Sobel
 * gradients, then local-maximum and per-cell suppression so the result is a
 * sparse, evenly spread set of the strongest corners. Pure: works on a
 * grayscale buffer, returns points in that buffer's pixel-edge coordinates
 * (0 = left/top edge), so they map straight through imagePxToWorld.
 */
export interface CornerOptions {
  /** Harris sensitivity (typ. 0.04–0.06). */
  k?: number;
  /** Structure-tensor window radius in pixels. */
  radius?: number;
  /** Suppression cell size in pixels: at most one corner per cell. */
  cell?: number;
  /** Keep at most this many corners. */
  maxPoints?: number;
  /** Minimum response as a fraction of the strongest response. */
  relThreshold?: number;
}

export interface Corner {
  x: number;
  y: number;
  score: number;
}

export function detectCorners(gray: ArrayLike<number>, w: number, h: number, opts: CornerOptions = {}): Corner[] {
  const k = opts.k ?? 0.05;
  const r = opts.radius ?? 1;
  const cell = Math.max(2, opts.cell ?? 8);
  const maxPoints = opts.maxPoints ?? 400;
  const rel = opts.relThreshold ?? 0.02;
  if (w < 3 + 2 * r || h < 3 + 2 * r || gray.length < w * h) return [];

  const n = w * h;
  const ixx = new Float32Array(n);
  const iyy = new Float32Array(n);
  const ixy = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1] - (gray[i - w - 1] + 2 * gray[i - 1] + gray[i + w - 1]);
      const gy = gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1] - (gray[i - w - 1] + 2 * gray[i - w] + gray[i - w + 1]);
      ixx[i] = gx * gx;
      iyy[i] = gy * gy;
      ixy[i] = gx * gy;
    }
  }

  const resp = new Float32Array(n);
  let max = 0;
  const lo = r + 1;
  for (let y = lo; y < h - lo; y++) {
    for (let x = lo; x < w - lo; x++) {
      let sxx = 0, syy = 0, sxy = 0;
      for (let dy = -r; dy <= r; dy++) {
        const row = (y + dy) * w;
        for (let dx = -r; dx <= r; dx++) {
          const j = row + x + dx;
          sxx += ixx[j];
          syy += iyy[j];
          sxy += ixy[j];
        }
      }
      const tr = sxx + syy;
      const v = sxx * syy - sxy * sxy - k * tr * tr;
      resp[y * w + x] = v;
      if (v > max) max = v;
    }
  }
  if (max <= 0) return [];
  const thr = max * rel;

  const cols = Math.ceil(w / cell);
  const best = new Map<number, Corner>();
  for (let y = lo; y < h - lo; y++) {
    for (let x = lo; x < w - lo; x++) {
      const i = y * w + x;
      const v = resp[i];
      if (v <= thr) continue;
      // 3×3 local maximum (ties broken towards the first pixel scanned).
      let isMax = true;
      for (let dy = -1; dy <= 1 && isMax; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const u = resp[i + dy * w + dx];
          if (u > v || (u === v && (dy < 0 || (dy === 0 && dx < 0)))) { isMax = false; break; }
        }
      }
      if (!isMax) continue;
      const key = Math.floor(y / cell) * cols + Math.floor(x / cell);
      const prev = best.get(key);
      if (!prev || v > prev.score) best.set(key, { x: x + 0.5, y: y + 0.5, score: v });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, maxPoints);
}

/** Converts RGBA pixels to luminance (0–255). */
export function rgbaToGray(rgba: ArrayLike<number>, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 4) {
    const a = rgba[j + 3] / 255;
    // Transparent areas read as white paper.
    out[i] = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) * a + 255 * (1 - a);
  }
  return out;
}
