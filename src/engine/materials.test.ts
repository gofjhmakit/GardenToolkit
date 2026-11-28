import { describe, expect, it } from 'vitest';
import { bedMaterials, dripLineEstimate, fillLitres, mulchEstimate } from './materials';

// A 2 m × 1 m raised bed, 30 cm high. Area 2e6 mm², perimeter 6 m.
const AREA = 2000 * 1000; // mm²
const PERIM = 6000; // mm

describe('materials', () => {
  it('fillLitres converts area×depth to litres (1 L = 1e6 mm³)', () => {
    expect(fillLitres(1e6, 1000)).toBe(1000); // 1 m² × 1 m = 1 m³ = 1000 L
    expect(fillLitres(2e6, 300)).toBe(600); // 2 m² × 0.3 m = 600 L
  });

  it('estimates soil, edging courses, boards and mulch for a raised bed', () => {
    const m = bedMaterials(AREA, PERIM, 300);
    expect(m.soilLitres).toBe(600); // 2 m² × 0.30 m
    expect(m.soilBags).toBe(12); // 600 / 50
    expect(m.edgingLinearM).toBe(6);
    expect(m.edgingCourses).toBe(2); // 300 mm / 150 mm board
    expect(m.edgingBoards).toBe(5); // 6 m × 2 courses = 12 m / 2.4 m = 5
    expect(m.mulchLitres).toBe(100); // 2 m² × 0.05 m
    expect(m.mulchBags).toBe(2);
  });

  it('always uses at least one edging course', () => {
    expect(bedMaterials(AREA, PERIM, 100).edgingCourses).toBe(1);
  });

  it('respects custom board and bag options', () => {
    const m = bedMaterials(AREA, PERIM, 300, { boardWidthMm: 300, boardLengthM: 3, bagLitres: 60 });
    expect(m.edgingCourses).toBe(1);
    expect(m.edgingBoards).toBe(2); // 6 m / 3 m
    expect(m.soilBags).toBe(10); // 600 / 60
  });

  it('mulchEstimate matches the mulch part of bedMaterials', () => {
    expect(mulchEstimate(AREA)).toEqual({ mulchLitres: 100, mulchBags: 2 });
  });
});

describe('drip line', () => {
  it('lays runs across the bed at the given spacing', () => {
    // 3 m × 1.2 m bed, runs 30 cm apart → 4 runs of 3 m = 12 m.
    expect(dripLineEstimate(3000 * 1200, 300).lineM).toBe(12);
    // Rounded up to whole metres.
    expect(dripLineEstimate(1000 * 1000, 300).lineM).toBe(4);
    expect(dripLineEstimate(0, 300).lineM).toBe(0);
  });
});

