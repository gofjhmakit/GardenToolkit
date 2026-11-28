import { afterEach, describe, expect, it } from 'vitest';
import { createProject } from '../domain/projectFactory';
import type { BackgroundImage, ProjectDoc } from '../domain/project';
import { blueprintSnapPoints, setBlueprintFeaturesForTest } from './blueprintFeatures';
import { backgroundCenterWorld, bgRotateHandleScreen, normalizeDegrees } from '../ui/canvas/interaction';

function withBlueprint(patch: Partial<BackgroundImage> = {}): ProjectDoc {
  const doc = createProject('BP');
  doc.backgrounds.push({
    id: 'bg', assetId: 'asset-1', name: 'plan', transform: { x: 0, y: 0, rotation: 0 }, mmPerPx: 10,
    naturalWidth: 200, naturalHeight: 100, crop: null, opacity: 1, visible: true, locked: false, calibration: null, ...patch,
  });
  return doc;
}

afterEach(() => setBlueprintFeaturesForTest('asset-1', null));

describe('blueprintSnapPoints', () => {
  it('maps normalised corners through the image transform (centre-origin, mm per px)', () => {
    setBlueprintFeaturesForTest('asset-1', [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0.5, y: 0.5 }]);
    const pts = blueprintSnapPoints(withBlueprint(), null);
    // 200×100 px at 10 mm/px centred on the origin spans ±1000 × ±500 mm.
    expect(pts).toEqual([{ x: -1000, y: -500 }, { x: 1000, y: 500 }, { x: 0, y: 0 }]);
  });

  it('follows rotation and position', () => {
    setBlueprintFeaturesForTest('asset-1', [{ x: 1, y: 0.5 }]); // right-edge middle
    const [p] = blueprintSnapPoints(withBlueprint({ transform: { x: 100, y: 200, rotation: 90 } }), null);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(1200);
  });

  it('drops corners outside the crop and outside the viewport area', () => {
    setBlueprintFeaturesForTest('asset-1', [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9 }]);
    const cropped = withBlueprint({ crop: { x: 0, y: 0, width: 100, height: 50 } });
    expect(blueprintSnapPoints(cropped, null)).toHaveLength(1);
    const area = { minX: 0, minY: 0, maxX: 5000, maxY: 5000 };
    expect(blueprintSnapPoints(withBlueprint(), area)).toEqual([{ x: 800, y: 400 }]);
  });

  it('ignores hidden blueprints, hidden background layers and unanalysed images', () => {
    setBlueprintFeaturesForTest('asset-1', [{ x: 0.5, y: 0.5 }]);
    expect(blueprintSnapPoints(withBlueprint({ visible: false }), null)).toEqual([]);
    const doc = withBlueprint();
    doc.layers.find((l) => l.role === 'background')!.visible = false;
    expect(blueprintSnapPoints(doc, null)).toEqual([]);
    setBlueprintFeaturesForTest('asset-1', null);
    expect(blueprintSnapPoints(withBlueprint(), null)).toEqual([]);
  });
});

describe('blueprint rotate helpers', () => {
  it('pivots about the centre of the visible (cropped) area', () => {
    const bg = withBlueprint({ crop: { x: 100, y: 0, width: 100, height: 100 } }).backgrounds[0];
    expect(backgroundCenterWorld(bg)).toEqual({ x: 500, y: 0 });
  });

  it('places the handle above the top edge, rotated with the image', () => {
    const view = { scale: 0.1, x: 0, y: 0 };
    const up = bgRotateHandleScreen(withBlueprint().backgrounds[0], view);
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeLessThan(-50); // top edge is at -500 mm → -50 px, the handle is above it
    const turned = bgRotateHandleScreen(withBlueprint({ transform: { x: 0, y: 0, rotation: 90 } }).backgrounds[0], view);
    expect(turned.x).toBeGreaterThan(50); // the image's "top" now faces +x
    expect(turned.y).toBeCloseTo(0);
  });

  it('normalises angles into (-180, 180]', () => {
    expect(normalizeDegrees(190)).toBe(-170);
    expect(normalizeDegrees(-190)).toBe(170);
    expect(normalizeDegrees(180)).toBe(180);
    expect(normalizeDegrees(-180)).toBe(180);
    expect(normalizeDegrees(725)).toBe(5);
  });
});
