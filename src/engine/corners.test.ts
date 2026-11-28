import { describe, expect, it } from 'vitest';
import { detectCorners, rgbaToGray } from './corners';

function image(w: number, h: number, paint: (x: number, y: number) => number): Float32Array {
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = paint(x, y);
  return g;
}

const near = (pts: { x: number; y: number }[], x: number, y: number, tol = 2) => pts.some((p) => Math.hypot(p.x - x, p.y - y) <= tol);

describe('detectCorners', () => {
  it('finds the four corners of a filled square and little else', () => {
    // White square covering pixels 16..47 on black: edges at 16 and 48 in edge coordinates.
    const g = image(64, 64, (x, y) => (x >= 16 && x < 48 && y >= 16 && y < 48 ? 255 : 0));
    const pts = detectCorners(g, 64, 64);
    for (const [x, y] of [[16, 16], [48, 16], [48, 48], [16, 48]]) expect(near(pts, x, y)).toBe(true);
    expect(pts.length).toBeLessThanOrEqual(8);
  });

  it('does not report points along a straight edge', () => {
    // A vertical boundary only: no corners.
    const g = image(48, 48, (x) => (x < 24 ? 0 : 255));
    const pts = detectCorners(g, 48, 48);
    expect(pts.filter((p) => p.y > 6 && p.y < 42)).toEqual([]);
  });

  it('returns nothing for a flat image or a too-small buffer', () => {
    expect(detectCorners(image(32, 32, () => 128), 32, 32)).toEqual([]);
    expect(detectCorners(new Float32Array(4), 2, 2)).toEqual([]);
  });

  it('caps the number of points and orders by strength', () => {
    // Checkerboard of 8-px cells: many corners.
    const g = image(128, 128, (x, y) => ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? 255 : 0));
    const pts = detectCorners(g, 128, 128, { maxPoints: 20 });
    expect(pts).toHaveLength(20);
    for (let i = 1; i < pts.length; i++) expect(pts[i - 1].score).toBeGreaterThanOrEqual(pts[i].score);
  });

  it('rgbaToGray treats transparency as white paper', () => {
    const g = rgbaToGray([0, 0, 0, 255, 0, 0, 0, 0], 2, 1);
    expect(g[0]).toBe(0);
    expect(g[1]).toBe(255);
  });
});
