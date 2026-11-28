/**
 * Snap points detected in blueprint images (corners of buildings, beds and
 * paths drawn on a site plan). Each image is analysed once, downscaled, off the
 * interaction path, and cached in memory by asset id — nothing is persisted.
 * Points are stored normalised (0–1) so they map through the background's own
 * transform whatever its size, rotation, scale or crop.
 */
import { detectCorners, rgbaToGray } from '../engine/corners';
import { imagePxToWorld } from '../editor/commands';
import { getAsset } from '../persistence/projectRepo';
import type { Bounds, Vec } from '../domain/geometry';
import type { ProjectDoc } from '../domain/project';

/** Analysis resolution: enough for plan-scale features, cheap to compute. */
const MAX_SIDE = 640;

type Entry = { status: 'pending' } | { status: 'ready'; points: Vec[] } | { status: 'failed' };
const cache = new Map<string, Entry>();

/** Starts (once) the corner analysis of a blueprint image. Safe to call often. */
export function ensureBlueprintFeatures(assetId: string): void {
  if (cache.has(assetId)) return;
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return;
  cache.set(assetId, { status: 'pending' });
  void (async () => {
    try {
      const asset = await getAsset(assetId);
      if (!asset) throw new Error('missing asset');
      const bmp = await createImageBitmap(asset.blob);
      const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      const w = Math.max(8, Math.round(bmp.width * s));
      const h = Math.max(8, Math.round(bmp.height * s));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close?.();
      const { data } = ctx.getImageData(0, 0, w, h);
      const corners = detectCorners(rgbaToGray(data, w, h), w, h, { cell: 6, maxPoints: 800 });
      cache.set(assetId, { status: 'ready', points: corners.map((c) => ({ x: c.x / w, y: c.y / h })) });
    } catch {
      cache.set(assetId, { status: 'failed' });
    }
  })();
}

export function blueprintFeatureStatus(assetId: string): Entry['status'] | 'none' {
  return cache.get(assetId)?.status ?? 'none';
}

/** Test hook: seed normalised feature points for an asset. */
export function setBlueprintFeaturesForTest(assetId: string, points: Vec[] | null): void {
  if (points) cache.set(assetId, { status: 'ready', points });
  else cache.delete(assetId);
}

/** World-space snap points of visible blueprints, culled to `area` when given. */
export function blueprintSnapPoints(doc: ProjectDoc, area: Bounds | null): Vec[] {
  const layer = doc.layers.find((l) => l.role === 'background');
  if (layer && !layer.visible) return [];
  const out: Vec[] = [];
  for (const bg of doc.backgrounds) {
    if (!bg.visible) continue;
    const entry = cache.get(bg.assetId);
    if (entry?.status !== 'ready') continue;
    const c = bg.crop ?? { x: 0, y: 0, width: bg.naturalWidth, height: bg.naturalHeight };
    for (const n of entry.points) {
      const px = { x: n.x * bg.naturalWidth, y: n.y * bg.naturalHeight };
      if (px.x < c.x || px.y < c.y || px.x > c.x + c.width || px.y > c.y + c.height) continue;
      const p = imagePxToWorld(bg, px);
      if (area && (p.x < area.minX || p.x > area.maxX || p.y < area.minY || p.y > area.maxY)) continue;
      out.push(p);
    }
  }
  return out;
}
