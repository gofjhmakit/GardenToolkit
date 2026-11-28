/**
 * Recurring-care helpers: a rule-of-thumb watering schedule derived from the
 * plants' water needs. Deliberately simple and explained in the UI — weather,
 * soil and mulch change real needs, so these are starting points to edit.
 */
import type { CareTask, ProjectDoc } from '../domain/project';
import { kindInfo } from '../domain/objectKinds';
import type { PlantLookup } from './plantings';

type WaterLevel = 'low' | 'medium' | 'high';
const RANK: Record<WaterLevel, number> = { low: 0, medium: 1, high: 2 };

/** Days between waterings for an in-ground bed by the thirstiest plant in it. */
export const IN_GROUND_DAYS: Record<WaterLevel, number> = { low: 7, medium: 4, high: 2 };
/** Raised beds and containers dry out faster. */
export const CONTAINER_DAYS: Record<WaterLevel, number> = { low: 4, medium: 2, high: 1 };

export function wateringInterval(level: WaterLevel, container: boolean): number {
  return (container ? CONTAINER_DAYS : IN_GROUND_DAYS)[level];
}

/**
 * Proposes watering tasks for the season's planted beds that no enabled watering
 * task covers yet. Beds sharing an interval are grouped into one task.
 */
export function suggestWateringTasks(doc: ProjectDoc, lookup: PlantLookup, newId: () => string, title: (days: number) => string): CareTask[] {
  const season = doc.settings.activeSeason;
  const existing = doc.careTasks ?? [];
  const covered = new Set(existing.filter((c) => c.enabled && c.kind === 'water').flatMap((c) => c.objectIds));
  const wholeGarden = existing.some((c) => c.enabled && c.kind === 'water' && c.objectIds.length === 0);
  if (wholeGarden) return [];
  const need = new Map<string, WaterLevel>();
  for (const p of Object.values(doc.plantings)) {
    if (p.season !== season || covered.has(p.objectId)) continue;
    const host = doc.objects[p.objectId];
    if (!host || !kindInfo(host.kind).plantable) continue;
    const level = (lookup(p.plantId)?.growing.water ?? 'medium') as WaterLevel;
    const prev = need.get(p.objectId);
    if (!prev || RANK[level] > RANK[prev]) need.set(p.objectId, level);
  }
  const byDays = new Map<number, string[]>();
  for (const [objectId, level] of need) {
    const kind = doc.objects[objectId].kind;
    const days = wateringInterval(level, kind === 'raised-bed' || kind === 'planter');
    byDays.set(days, [...(byDays.get(days) ?? []), objectId]);
  }
  return [...byDays.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([days, objectIds]) => ({
      id: newId(),
      title: title(days),
      kind: 'water' as const,
      everyDays: days,
      from: null,
      until: null,
      objectIds: objectIds.sort((a, b) => (doc.objects[a].code || '').localeCompare(doc.objects[b].code || '', undefined, { numeric: true })),
      enabled: true,
      notes: '',
    }));
}
