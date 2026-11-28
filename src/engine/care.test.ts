import { describe, expect, it } from 'vitest';
import { createProject, makeObject } from '../domain/projectFactory';
import { addObjects, assignPlant } from '../editor/commands';
import type { CareTask } from '../domain/project';
import { loadCoreCatalog } from '../test/fixtures';
import { generatePlantingCalendar, MAX_CARE_OCCURRENCES } from './calendar';
import { suggestWateringTasks, wateringInterval } from './care';

const catalog = loadCoreCatalog();
const lookup = (id: string) => catalog.get(id);

function garden() {
  const doc = createProject('Care', { now: new Date('2026-01-10'), location: { lastFrost: '05-20', firstFrost: '09-25' } });
  const bed = makeObject(doc, 'bed', { x: 0, y: 0, rotation: 0 }, { type: 'rect', width: 3000, height: 1200 });
  const raised = makeObject(doc, 'raised-bed', { x: 4000, y: 0, rotation: 0 }, { type: 'rect', width: 2000, height: 1000 });
  addObjects(doc, [bed, raised]);
  return { doc, bed, raised };
}

const task = (patch: Partial<CareTask>): CareTask => ({ id: 'c1', title: 'Water', kind: 'water', everyDays: 7, from: null, until: null, objectIds: [], enabled: true, notes: '', ...patch });

describe('recurring care', () => {
  it('expands a task between the frost dates by default', () => {
    const { doc } = garden();
    doc.careTasks.push(task({ everyDays: 7 }));
    const care = generatePlantingCalendar(doc, lookup).events.filter((e) => e.type === 'care');
    expect(care[0].start).toBe('2026-05-20');
    expect(care.at(-1)!.start <= '2026-09-25').toBe(true);
    expect(care).toHaveLength(Math.floor((128) / 7) + 1); // 20 May → 25 Sep is 128 days
  });

  it('honours explicit month-day bounds and skips disabled tasks', () => {
    const { doc } = garden();
    doc.careTasks.push(task({ id: 'a', everyDays: 14, from: '06-01', until: '06-30' }), task({ id: 'b', enabled: false }));
    const care = generatePlantingCalendar(doc, lookup).events.filter((e) => e.type === 'care');
    expect(care.map((e) => e.start)).toEqual(['2026-06-01', '2026-06-15', '2026-06-29']);
  });

  it('keeps done marks on an occurrence through regeneration', () => {
    const { doc } = garden();
    doc.careTasks.push(task({ everyDays: 7 }));
    doc.calendarOverrides['c1:2026-05-27'] = { done: true };
    const care = generatePlantingCalendar(doc, lookup).events.filter((e) => e.type === 'care');
    expect(care.find((e) => e.start === '2026-05-27')!.done).toBe(true);
    expect(care.find((e) => e.start === '2026-05-20')!.done).toBe(false);
  });

  it('caps occurrences for daily year-round tasks', () => {
    const { doc } = garden();
    doc.careTasks.push(task({ everyDays: 1, from: '01-01', until: '12-31' }));
    expect(generatePlantingCalendar(doc, lookup).events.filter((e) => e.type === 'care')).toHaveLength(MAX_CARE_OCCURRENCES);
  });

  it('names the target beds in the event title', () => {
    const { doc, bed } = garden();
    doc.careTasks.push(task({ objectIds: [bed.id] }));
    expect(generatePlantingCalendar(doc, lookup).events.find((e) => e.type === 'care')!.title).toContain(bed.code);
  });
});

describe('suggestWateringTasks', () => {
  let n = 0;
  const id = () => `w${n++}`;
  const title = (d: number) => `Water every ${d} days`;

  it('waters containers more often than in-ground beds', () => {
    expect(wateringInterval('high', true)).toBeLessThan(wateringInterval('high', false));
    expect(wateringInterval('low', false)).toBeGreaterThan(wateringInterval('high', false));
  });

  it('suggests one task per interval for planted beds', () => {
    const { doc, bed, raised } = garden();
    assignPlant(doc, [bed.id], 'daucus-carota-sativus');
    assignPlant(doc, [raised.id], 'solanum-lycopersicum');
    const s = suggestWateringTasks(doc, lookup, id, title);
    expect(s.length).toBeGreaterThan(0);
    const all = s.flatMap((t) => t.objectIds).sort();
    expect(all).toEqual([bed.id, raised.id].sort());
    expect(s.every((t) => t.kind === 'water' && t.enabled)).toBe(true);
    const raisedTask = s.find((t) => t.objectIds.includes(raised.id))!;
    const bedTask = s.find((t) => t.objectIds.includes(bed.id))!;
    expect(raisedTask.everyDays).toBeLessThanOrEqual(bedTask.everyDays);
  });

  it('skips beds an existing watering task already covers', () => {
    const { doc, bed, raised } = garden();
    assignPlant(doc, [bed.id, raised.id], 'lactuca-sativa');
    doc.careTasks.push(task({ objectIds: [bed.id] }));
    const s = suggestWateringTasks(doc, lookup, id, title);
    expect(s.flatMap((t) => t.objectIds)).toEqual([raised.id]);
    doc.careTasks.push(task({ id: 'all', objectIds: [] }));
    expect(suggestWateringTasks(doc, lookup, id, title)).toEqual([]);
  });
});
