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

const DEFAULTS: Prefs = { wheel: 'zoom', language: defaultLanguage(), showLeftPanel: true, showRightPanel: true, theme: 'system', palette: 'default', darkCanvas: false, tourSeen: false, snapToBlueprint: true };

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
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
