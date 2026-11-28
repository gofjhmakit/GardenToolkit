/**
 * Material estimates for beds: soil/compost to fill a raised bed or container,
 * edging lumber, and a mulch top-dressing. Pure and assumption-explicit — the
 * UI states the board size, bag size and mulch depth it used.
 */
export interface MaterialOptions {
  /** Edging board face width, mm (default 150 ≈ a 6" board). */
  boardWidthMm?: number;
  /** Standard edging board length, m (default 2.4). */
  boardLengthM?: number;
  /** Mulch top-dressing depth, mm (default 50). */
  mulchDepthMm?: number;
  /** Bagged-material size, litres (default 50). */
  bagLitres?: number;
}

export interface BedMaterials {
  /** Volume to fill the bed to its height. */
  soilLitres: number;
  soilBags: number;
  /** Edging run = the perimeter, in metres. */
  edgingLinearM: number;
  /** How many board courses stack to the bed height. */
  edgingCourses: number;
  /** Boards needed at the standard length, all courses. */
  edgingBoards: number;
  /** Mulch to top-dress the surface. */
  mulchLitres: number;
  mulchBags: number;
}

const DEFAULTS = { boardWidthMm: 150, boardLengthM: 2.4, mulchDepthMm: 50, bagLitres: 50 };

/** litres of material to cover `areaMm2` to `depthMm`. 1 L = 1e6 mm³. */
export function fillLitres(areaMm2: number, depthMm: number): number {
  return (areaMm2 * depthMm) / 1e6;
}

export function bedMaterials(areaMm2: number, perimeterMm: number, heightMm: number, opts: MaterialOptions = {}): BedMaterials {
  const o = { ...DEFAULTS, ...opts };
  const soilLitres = fillLitres(areaMm2, heightMm);
  const edgingLinearM = perimeterMm / 1000;
  const edgingCourses = Math.max(1, Math.ceil(heightMm / o.boardWidthMm));
  const mulchLitres = fillLitres(areaMm2, o.mulchDepthMm);
  return {
    soilLitres,
    soilBags: Math.ceil(soilLitres / o.bagLitres),
    edgingLinearM,
    edgingCourses,
    edgingBoards: Math.ceil((edgingLinearM * edgingCourses) / o.boardLengthM),
    mulchLitres,
    mulchBags: Math.ceil(mulchLitres / o.bagLitres),
  };
}

/** Mulch top-dressing only, for an in-ground bed. */
export function mulchEstimate(areaMm2: number, opts: MaterialOptions = {}): { mulchLitres: number; mulchBags: number } {
  const o = { ...DEFAULTS, ...opts };
  const mulchLitres = fillLitres(areaMm2, o.mulchDepthMm);
  return { mulchLitres, mulchBags: Math.ceil(mulchLitres / o.bagLitres) };
}

/**
 * Drip or soaker line to cover a bed with parallel runs `spacingMm` apart.
 * Shape-independent: total run ≈ area ÷ spacing (exact for a rectangle whose
 * runs go along its length). The feeder line from the tap is not included.
 */
export function dripLineEstimate(areaMm2: number, spacingMm = 300): { lineM: number } {
  if (!(areaMm2 > 0) || !(spacingMm > 0)) return { lineM: 0 };
  return { lineM: Math.ceil(areaMm2 / spacingMm / 1000) };
}
