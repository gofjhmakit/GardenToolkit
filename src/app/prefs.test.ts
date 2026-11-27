import { beforeEach, describe, expect, it } from 'vitest';
import { loadPrefs } from './prefs';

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
});
