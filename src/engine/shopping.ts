/**
 * Seed & shopping list: aggregates a season's plantings into a buy/sow list,
 * one line per plant+variety, summing plant counts and seed estimates and
 * collecting the beds each goes in. Pure and derived — it stores nothing; the
 * numbers always match the plantings and the capacity calculator.
 */
import type { PlantCategory } from '../plants/schema';
import { addRanges, type Range } from '../domain/range';

export type SeedCategory = PlantCategory | 'other';

export interface SeedListInput {
  plantId: string;
  variety: string;
  name: string;
  category: SeedCategory;
  /** Bed code or name; '' if none. */
  bed: string;
  /** Final plant count for this planting (null = unknown). */
  plants: number | null;
  /** Seed estimate for this planting (null = none computed). */
  seeds: Range | null;
  /** True when this planting is grown from seed (not a single bought specimen). */
  fromSeed: boolean;
}

export interface SeedListItem {
  key: string;
  plantId: string;
  name: string;
  variety: string;
  category: SeedCategory;
  beds: string[];
  /** Total plants across plantings (null when none were known). */
  plants: number | null;
  /** False when a planting's quantity was unknown, so the total is a lower bound. */
  plantsComplete: boolean;
  /** Summed seed estimate (null when nothing was grown from seed or no data). */
  seeds: Range | null;
  /** False when a sown planting had no seed estimate. */
  seedsComplete: boolean;
  fromSeed: boolean;
  /** How many plantings fed this line. */
  count: number;
}

/** Aggregates plantings into one line per plant+variety, sorted by category then name. */
export function aggregateSeedList(inputs: SeedListInput[]): SeedListItem[] {
  const map = new Map<string, SeedListItem>();
  for (const i of inputs) {
    const key = `${i.plantId}|${i.variety}`;
    let item = map.get(key);
    if (!item) {
      item = { key, plantId: i.plantId, name: i.name, variety: i.variety, category: i.category, beds: [], plants: null, plantsComplete: true, seeds: null, seedsComplete: true, fromSeed: false, count: 0 };
      map.set(key, item);
    }
    item.count++;
    if (i.bed && !item.beds.includes(i.bed)) item.beds.push(i.bed);
    if (i.plants == null) item.plantsComplete = false;
    else item.plants = (item.plants ?? 0) + i.plants;
    if (i.fromSeed) {
      item.fromSeed = true;
      if (i.seeds) item.seeds = item.seeds ? addRanges(item.seeds, i.seeds) : i.seeds;
      else item.seedsComplete = false;
    }
  }
  const items = [...map.values()];
  for (const it of items) it.beds.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  items.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name) || a.variety.localeCompare(b.variety));
  return items;
}

/** Groups aggregated items by category, preserving the input order within each group. */
export function groupSeedListByCategory(items: SeedListItem[]): Map<SeedCategory, SeedListItem[]> {
  const m = new Map<SeedCategory, SeedListItem[]>();
  for (const it of items) {
    const list = m.get(it.category);
    if (list) list.push(it);
    else m.set(it.category, [it]);
  }
  return m;
}

/** Key for matching seed stock to list lines: plant + variety (variety compared case-insensitively). */
export function stockKey(plantId: string, variety: string): string {
  return `${plantId}|${variety.trim().toLowerCase()}`;
}

export interface StockLine {
  /** Seeds counted in stock for this plant+variety (null = nothing counted). */
  inStock: number | null;
  /** Stock entries matched (some may be uncounted). */
  entries: number;
  /** Seeds still to buy for the upper estimate; 0 = covered; null = unknown. */
  toBuy: number | null;
}

/**
 * Compares a line's seed estimate with what's on the shelf. Covered means the
 * stock reaches the *upper* estimate, so a "covered" line never leaves you short.
 */
export function compareStock(item: Pick<SeedListItem, 'plantId' | 'variety' | 'seeds' | 'fromSeed'>, stock: { plantId: string; variety: string; seeds: number | null }[]): StockLine {
  const key = stockKey(item.plantId, item.variety);
  let inStock: number | null = null;
  let entries = 0;
  for (const s of stock) {
    if (stockKey(s.plantId, s.variety) !== key) continue;
    entries++;
    if (s.seeds != null) inStock = (inStock ?? 0) + s.seeds;
  }
  const need = item.fromSeed && item.seeds ? Math.ceil(item.seeds.max) : null;
  const toBuy = need == null || inStock == null ? null : Math.max(0, need - inStock);
  return { inStock, entries, toBuy };
}
