import { beforeEach, describe, expect, it } from 'vitest';
import { loadPrefs, MATERIAL_DEFAULTS } from './prefs';

const KEY = 'garden-toolkit:prefs';

describe('prefs', () => {
  beforeEach(() => localStorage.clear());

  it('defaults include the theme fields', () => {
    const p = loadPrefs();
    expect(p.palette).toBe('default');
    expect(p.darkCanvas).toBe(false);
    expect(p.theme).toBe('system');
  });

  it('fills missing fields from older stored prefs (forward migration)', () => {
    // A prefs object saved before palette/darkCanvas existed.
    localStorage.setItem(KEY, JSON.stringify({ wheel: 'pan', language: 'fi', theme: 'dark', showLeftPanel: false, showRightPanel: true }));
    const p = loadPrefs();
    expect(p.theme).toBe('dark'); // preserved
    expect(p.language).toBe('fi'); // preserved
    expect(p.palette).toBe('default'); // defaulted
    expect(p.darkCanvas).toBe(false); // defaulted
  });

  it('round-trips a chosen palette and night canvas', () => {
    localStorage.setItem(KEY, JSON.stringify({ palette: 'winter', darkCanvas: true }));
    const p = loadPrefs();
    expect(p.palette).toBe('winter');
    expect(p.darkCanvas).toBe(true);
  });

  it('falls back to defaults on corrupt storage', () => {
    localStorage.setItem(KEY, '{not json');
    const p = loadPrefs();
    expect(p.palette).toBe('default');
  });

  it('defaults material sizes and repairs bad stored values', () => {
    expect(loadPrefs().materials).toEqual(MATERIAL_DEFAULTS);
    localStorage.setItem(KEY, JSON.stringify({ materials: { bagLitres: 40, boardWidthMm: -1, boardLengthM: 'x', mulchDepthMm: 70 } }));
    const m = loadPrefs().materials;
    expect(m.bagLitres).toBe(40);
    expect(m.mulchDepthMm).toBe(70);
    expect(m.boardWidthMm).toBe(MATERIAL_DEFAULTS.boardWidthMm);
    expect(m.boardLengthM).toBe(MATERIAL_DEFAULTS.boardLengthM);
  });
});
