import { describe, expect, it } from 'vitest';
import { aggregateSeedList, groupSeedListByCategory, type SeedListInput } from './shopping';
import { range } from '../domain/range';

const base: Omit<SeedListInput, 'plants' | 'seeds' | 'bed'> = { plantId: 'carrot', variety: '', name: 'Carrot', category: 'vegetable', fromSeed: true };

describe('aggregateSeedList', () => {
  it('merges plantings of the same plant+variety and sums plants and seeds', () => {
    const items = aggregateSeedList([
      { ...base, bed: 'B1', plants: 30, seeds: range(40, 60) },
      { ...base, bed: 'B2', plants: 20, seeds: range(25, 35) },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].plants).toBe(50);
    expect(items[0].seeds).toEqual(range(65, 95));
    expect(items[0].beds).toEqual(['B1', 'B2']);
    expect(items[0].plantsComplete).toBe(true);
    expect(items[0].seedsComplete).toBe(true);
    expect(items[0].count).toBe(2);
  });

  it('keeps different varieties separate', () => {
    const items = aggregateSeedList([
      { ...base, variety: 'Nantes', bed: 'B1', plants: 10, seeds: range(10, 10) },
      { ...base, variety: 'Danvers', bed: 'B1', plants: 10, seeds: range(10, 10) },
    ]);
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.variety).sort()).toEqual(['Danvers', 'Nantes']);
  });

  it('flags incomplete totals when a quantity or seed estimate is missing', () => {
    const items = aggregateSeedList([
      { ...base, bed: 'B1', plants: null, seeds: null },
      { ...base, bed: 'B2', plants: 12, seeds: range(15, 20) },
    ]);
    expect(items[0].plants).toBe(12); // the known one still counts
    expect(items[0].plantsComplete).toBe(false);
    expect(items[0].seedsComplete).toBe(false);
    expect(items[0].seeds).toEqual(range(15, 20));
  });

  it('does not accumulate seeds for bought specimens (fromSeed false)', () => {
    const items = aggregateSeedList([
      { ...base, plantId: 'apple', name: 'Apple', category: 'fruit-tree', fromSeed: false, bed: 'T1', plants: 1, seeds: null },
    ]);
    expect(items[0].fromSeed).toBe(false);
    expect(items[0].seeds).toBeNull();
    expect(items[0].seedsComplete).toBe(true); // not sown, so nothing is "missing"
    expect(items[0].plants).toBe(1);
  });

  it('sorts by category then name, and groups by category', () => {
    const items = aggregateSeedList([
      { ...base, plantId: 'tomato', name: 'Tomato', category: 'vegetable', bed: 'B2', plants: 4, seeds: range(6, 8) },
      { ...base, plantId: 'basil', name: 'Basil', category: 'herb', bed: 'B1', plants: 6, seeds: range(8, 10) },
      { ...base, plantId: 'carrot', name: 'Carrot', category: 'vegetable', bed: 'B1', plants: 30, seeds: range(40, 60) },
    ]);
    expect(items.map((i) => i.name)).toEqual(['Basil', 'Carrot', 'Tomato']);
    const groups = groupSeedListByCategory(items);
    expect([...groups.keys()]).toEqual(['herb', 'vegetable']);
    expect(groups.get('vegetable')!.map((i) => i.name)).toEqual(['Carrot', 'Tomato']);
  });

  it('sorts beds numerically', () => {
    const items = aggregateSeedList([
      { ...base, bed: 'B10', plants: 1, seeds: range(1, 1) },
      { ...base, bed: 'B2', plants: 1, seeds: range(1, 1) },
    ]);
    expect(items[0].beds).toEqual(['B2', 'B10']);
  });
});
