/**
 * Tiny UI preferences in localStorage (panel visibility, wheel behaviour,
 * language). Project data never goes here.
 */
import { create } from 'zustand';

/** Colour theme (accent family + high-contrast). Layered on top of the light/dark appearance. */
export type Palette = 'default' | 'spring' | 'summer' | 'autumn' | 'winter' | 'high-contrast';

export interface Prefs {
  wheel: 'zoom' | 'pan';
  language: string;
  showLeftPanel: boolean;
  showRightPanel: boolean;
  /** Light/dark appearance of the chrome. */
  theme: 'system' | 'light' | 'dark';
  /** Accent/high-contrast colour theme, independent of light/dark. */
  palette: Palette;
  /** Dark "night paper" drawing canvas (on-screen only; exports stay on light paper). */
  darkCanvas: boolean;
  /** Whether the first-run welcome tour has been shown. */
  tourSeen: boolean;
  /** Snap to corners detected in blueprint images. */
  snapToBlueprint: boolean;
  /** Your supplier's sizes, used by the materials estimates. */
  materials: MaterialPrefs;
}

export interface MaterialPrefs {
  bagLitres: number;
  boardWidthMm: number;
  boardLengthM: number;
  mulchDepthMm: number;
  dripSpacingMm: number;
}

export const MATERIAL_DEFAULTS: MaterialPrefs = { bagLitres: 50, boardWidthMm: 150, boardLengthM: 2.4, mulchDepthMm: 50, dripSpacingMm: 300 };

/** Keeps stored material sizes inside sane bounds; anything unusable falls back to the default. */
function cleanMaterials(m: unknown): MaterialPrefs {
  const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
  const num = (k: keyof MaterialPrefs, min: number, max: number) => {
    const v = o[k];
    return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : MATERIAL_DEFAULTS[k];
  };
  return { bagLitres: num('bagLitres', 1, 2000), boardWidthMm: num('boardWidthMm', 20, 1000), boardLengthM: num('boardLengthM', 0.3, 12), mulchDepthMm: num('mulchDepthMm', 5, 500), dripSpacingMm: num('dripSpacingMm', 50, 2000) };
}

const KEY = 'garden-toolkit:prefs';
/** First run: Finnish for a Finnish browser, otherwise English. The user can switch in settings. */
function defaultLanguage(): string {
  try {
    return typeof navigator !== 'undefined' && /^fi\b/i.test(navigator.language) ? 'fi' : 'en';
  } catch {
    return 'en';
  }
}

const DEFAULTS: Prefs = { wheel: 'zoom', language: defaultLanguage(), showLeftPanel: true, showRightPanel: true, theme: 'system', palette: 'default', darkCanvas: false, tourSeen: false, snapToBlueprint: true, materials: { ...MATERIAL_DEFAULTS } };

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, materials: { ...MATERIAL_DEFAULTS } };
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return { ...DEFAULTS, ...parsed, materials: cleanMaterials(parsed.materials) };
  } catch {
    return { ...DEFAULTS, materials: { ...MATERIAL_DEFAULTS } };
  }
}

function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full or disabled — preferences are optional */
  }
}

export const usePrefs = create<Prefs & { set(patch: Partial<Prefs>): void }>()((set, get) => ({
  ...loadPrefs(),
  set(patch) {
    set(patch);
    const { set: _s, ...rest } = get();
    savePrefs(rest);
  },
}));
