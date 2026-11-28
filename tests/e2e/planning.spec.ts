/**
 * Overview, shopping list, harvest log, recurring care, succession, materials,
 * command palette, welcome tour and blueprint snap/rotate — end to end.
 */
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { canvasBox, drag, drawRectMm, focusCanvas, mod, newGarden, objects, state, toPage } from './helpers';

async function plantIn(page: Page, x: number, y: number, query: string, name: RegExp) {
  const c = await toPage(page, x, y);
  await page.mouse.click(c.x, c.y);
  await page.getByRole('button', { name: /^Add plants/ }).first().click();
  await page.getByLabel('Search plants').fill(query);
  await page.getByRole('button', { name }).click();
}

test.describe('season planning', () => {
  test.beforeEach(async ({ page }) => {
    // Mid-June, so there is something to do "now".
    await page.clock.install({ time: new Date('2026-06-10T09:00:00') });
    await newGarden(page, 'Planner');
    await drawRectMm(page, 1000, 1000, 4000, 2200);
    await plantIn(page, 2500, 1600, 'carrot', /^Add Carrot to 1 area/);
  });

  test('overview lists what needs doing now and links to the calendar', async ({ page }) => {
    await page.getByRole('tab', { name: 'Overview' }).click();
    await expect(page.getByRole('heading', { name: 'Season overview 2026' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What needs doing' })).toBeVisible();
    await expect(page.getByText(/Carrot \(B1\)/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Full calendar' }).click();
    await expect(page.getByRole('tab', { name: 'Calendar' })).toHaveAttribute('aria-selected', 'true');
  });

  test('seed & shopping list aggregates plantings and exports CSV', async ({ page }) => {
    await page.getByRole('tab', { name: 'Shopping' }).click();
    await expect(page.getByRole('heading', { name: /Seed & shopping list/ })).toBeVisible();
    await expect(page.getByRole('cell', { name: /Carrot Beds: B1/ })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Got Carrot' }).check();
    await expect(page.getByText('1 of 1 ticked off')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV' }).click();
    const file = await (await download).path();
    const text = (await import('node:fs')).readFileSync(file!, 'utf8');
    expect(text).toMatch(/^plant,variety,category,beds,plants/);
    expect(text).toContain('Carrot');
  });

  test('seed stock carries over, ticks persist and the list shows what to buy', async ({ page }) => {
    await page.getByRole('tab', { name: 'Shopping' }).click();
    await page.getByRole('checkbox', { name: 'Got Carrot' }).check();
    await page.getByRole('button', { name: 'Add Carrot to seed stock' }).click();
    const seeds = page.getByRole('textbox', { name: 'Seeds in stock' });
    await seeds.fill('100000');
    await seeds.press('Enter');
    await expect(page.getByText('Covered')).toBeVisible();
    // Ticks and stock are saved with the garden: leave the view and come back.
    await page.getByRole('tab', { name: 'Overview' }).click();
    await page.getByRole('tab', { name: 'Shopping' }).click();
    await expect(page.getByRole('checkbox', { name: 'Got Carrot' })).toBeChecked();
    await expect(page.getByText('Covered')).toBeVisible();
    expect(await state<number>(page, '(s) => s.doc.seedStock[0].seeds')).toBe(100000);
    // A small stock leaves something to buy.
    await seeds.fill('1');
    await seeds.press('Enter');
    await expect(page.getByText(/^Buy ~/)).toBeVisible();
    // Next season has no plantings yet, but the stock is still on the shelf — a year older.
    await page.getByRole('tab', { name: 'Garden settings' }).click();
    await page.getByLabel('Planning season').fill('2027');
    await page.getByLabel('Planning season').press('Enter');
    await page.getByRole('tab', { name: 'Shopping' }).click();
    await expect(page.getByRole('checkbox', { name: 'Got Carrot' })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Seeds in stock' })).toHaveValue('1');
    await expect(page.getByText('Not in this season’s plan')).toBeVisible();
    await expect(page.getByText('1 season old')).toBeVisible();
  });

  test('garden journal: entry with a photo, linked to a bed, filterable', async ({ page }) => {
    await page.getByRole('tab', { name: 'Journal' }).click();
    await expect(page.getByRole('heading', { name: 'Garden journal' })).toBeVisible();
    await page.getByRole('textbox', { name: 'New journal entry' }).fill('Sowed the first carrots');
    await page.getByLabel('Bed (optional)').selectOption({ label: 'B1 · Garden bed 1' });
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add with photos' }).click();
    await (await chooser).setFiles(resolve(process.cwd(), 'tests/e2e/fixtures/house-plan.png'));
    const entry = page.getByRole('article', { name: /Journal entry/ });
    await expect(entry).toBeVisible();
    await expect(entry.getByRole('textbox', { name: 'Entry text' })).toHaveValue('Sowed the first carrots');
    await expect(entry.getByText('B1 · Garden bed 1')).toBeVisible();
    await expect(entry.getByRole('button', { name: 'Open photo' }).locator('img')).toBeVisible();
    const photo = await state<string[]>(page, '(s) => s.doc.journal[0].photos');
    expect(photo).toHaveLength(1);
    await entry.getByRole('button', { name: 'Open photo' }).click();
    await expect(page.getByRole('dialog', { name: 'Photo' }).locator('img')).toBeVisible();
    await page.keyboard.press('Escape');
    // Text-only entry for the whole garden, then filter by bed.
    await page.getByRole('textbox', { name: 'New journal entry' }).fill('Frost warning tonight');
    await page.getByLabel('Bed (optional)').selectOption({ label: 'Whole garden' });
    await page.getByRole('button', { name: 'Add entry' }).click();
    await expect(page.getByRole('article', { name: /Journal entry/ })).toHaveCount(2);
    await page.getByLabel('Filter by bed').selectOption({ label: 'B1 · Garden bed 1' });
    await expect(page.getByRole('article', { name: /Journal entry/ })).toHaveCount(1);
    // Undo removes the last entry.
    await page.getByLabel('Filter by bed').selectOption({ label: 'All beds' });
    await page.keyboard.press(`${mod}+z`);
    await expect(page.getByRole('article', { name: /Journal entry/ })).toHaveCount(1);
  });

  test('harvest log records actual harvests against the estimate', async ({ page }) => {
    await page.getByRole('tab', { name: 'Harvest' }).click();
    await page.getByLabel('Amount (kg)').fill('1.5');
    await page.getByLabel('Amount (kg)').press('Tab');
    await page.getByLabel('Note').fill('first pull');
    await page.getByRole('button', { name: 'Log harvest' }).click();
    await expect(page.getByRole('cell', { name: 'first pull' })).toBeVisible();
    await expect(page.getByText('1.5 kg').first()).toBeVisible();
    const log = await state<any[]>(page, '(s) => s.doc.harvestLog');
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ amountKg: 1.5, note: 'first pull', date: '2026-06-10' });
    await page.getByRole('button', { name: 'Delete harvest log entry' }).click();
    expect(await state<number>(page, '(s) => s.doc.harvestLog.length')).toBe(0);
  });

  test('recurring care: suggested watering appears on the calendar and the overview', async ({ page }) => {
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await page.getByRole('button', { name: 'Suggest watering' }).click();
    const tasks = await state<any[]>(page, '(s) => s.doc.careTasks');
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ kind: 'water', enabled: true });
    const careEvents = () => page.locator('.event-title', { hasText: /^Water every/ }).count();
    expect(await careEvents()).toBeGreaterThan(5);
    await page.getByRole('checkbox', { name: 'Show recurring care' }).uncheck();
    expect(await careEvents()).toBe(0);
    await page.getByRole('tab', { name: 'Overview' }).click();
    // Only the next occurrence is listed, not every one.
    await expect(page.locator('.event-title', { hasText: /^Water every/ })).toHaveCount(1);
    // Ticking it off records that occurrence; the next one then takes its place.
    const next = page.locator('.event-title', { hasText: /^Water every/ });
    const firstDate = await next.locator('.muted').textContent();
    await page.getByRole('checkbox', { name: /Mark "Water every/ }).click();
    expect(await state<number>(page, '(s) => Object.values(s.doc.calendarOverrides).filter((o) => o.done).length')).toBe(1);
    await expect(next).toHaveCount(1);
    await expect(next.locator('.muted')).not.toHaveText(firstDate!);
  });

  test('succession can be switched off for a planting', async ({ page }) => {
    const succession = () => state<string>(page, '(s) => Object.values(s.doc.plantings)[0].succession.mode');
    expect(await succession()).toBe('auto');
    await page.getByText('Variety, dates, yield & notes').click();
    await page.getByLabel('Succession sowings').selectOption('off');
    expect(await succession()).toBe('off');
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await expect(page.locator('.event-title', { hasText: 'Succession sow' })).toHaveCount(0);
  });
});

test('materials estimate for a raised bed lists soil bags, boards and mulch', async ({ page }) => {
  await newGarden(page, 'Raised');
  await page.evaluate(() => (window as any).__gtk.editor.getState().setTool('rect', 'raised-bed'));
  const a = await toPage(page, 1000, 1000);
  const b = await toPage(page, 3000, 2000);
  await drag(page, a, b);
  await page.keyboard.press('v');
  await page.getByLabel('Height').fill('30 cm');
  await page.getByLabel('Height').press('Enter');
  await expect(page.getByText('Materials estimate')).toBeVisible();
  await expect(page.getByText(/Soil\/compost to fill: 600 L \(~12 × 50 L bags\)/)).toBeVisible();
  await expect(page.getByText(/2 course\(s\) → ~5 boards/)).toBeVisible();
  // Supplier sizes are adjustable in Settings.
  await page.getByRole('tab', { name: 'Garden settings' }).click();
  await page.getByLabel('Bag size (L)').fill('40');
  await page.getByLabel('Bag size (L)').press('Enter');
  await page.getByRole('tab', { name: 'Design' }).click();
  await expect(page.getByText(/Soil\/compost to fill: 600 L \(~15 × 40 L bags\)/)).toBeVisible();
  await expect(page.getByText(/Assumes 40 L bags/)).toBeVisible();
});

test('command palette jumps to a view by typing', async ({ page }) => {
  await newGarden(page, 'Palette');
  await focusCanvas(page);
  await page.keyboard.press(`${mod}+k`);
  const dialog = page.getByRole('dialog', { name: 'Command palette' });
  await expect(dialog).toBeVisible();
  await page.getByRole('textbox', { name: 'Command palette' }).fill('shopping');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Shopping' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole('textbox', { name: 'Command palette' }).fill('rectangle');
  await page.keyboard.press('Enter');
  expect(await state<string>(page, '(s) => s.tool')).toBe('rect');
  expect(await state<string>(page, '(s) => s.workspace')).toBe('design');
});

test('home screen search and sort appear with three gardens', async ({ page }) => {
  for (const name of ['Allotment', 'Front yard', 'Greenhouse']) {
    await newGarden(page, name, '');
    await page.getByRole('button', { name: 'Back to all projects' }).click();
  }
  await page.getByLabel('Search gardens').fill('green');
  await expect(page.getByRole('button', { name: 'Open Greenhouse' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Allotment' })).toHaveCount(0);
  await page.getByLabel('Search gardens').fill('');
  await page.getByLabel('Sort gardens by').selectOption('name');
  const names = await page.locator('.project-card .name').allTextContents();
  expect(names).toEqual(['Allotment', 'Front yard', 'Greenhouse']);
});

test.describe('welcome tour', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('shows once for a new user and can be replayed from Help', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New garden' }).first().click();
    await page.locator('#new-name').fill('First');
    await page.getByRole('button', { name: 'Create garden' }).click();
    const tour = page.getByRole('dialog', { name: 'Getting started' });
    await expect(tour).toBeVisible();
    await expect(tour.getByRole('heading', { name: 'Welcome to Garden Toolkit' })).toBeVisible();
    await tour.getByRole('button', { name: 'Next' }).click();
    await expect(tour.getByRole('heading', { name: 'Draw your garden' })).toBeVisible();
    await tour.getByRole('button', { name: 'Skip' }).click();
    await expect(tour).toBeHidden();
    await page.reload();
    await expect(page.getByRole('application')).toBeVisible();
    await expect(tour).toBeHidden();
    await page.getByRole('button', { name: 'Help' }).click();
    await page.getByRole('menuitem', { name: 'Welcome tour' }).click();
    await expect(tour).toBeVisible();
  });
});

test.describe('blueprint snap & rotate', () => {
  test.beforeEach(async ({ page }) => {
    await newGarden(page, 'Plan');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import blueprint image or PDF' }).click();
    await (await chooser).setFiles(resolve(process.cwd(), 'tests/e2e/fixtures/house-plan.png'));
    await expect(page.getByText('Blueprint imported')).toBeVisible();
    await expect.poll(() => state<number>(page, '(s) => s.doc.backgrounds.length')).toBe(1);
    // Room around the image for the rotate handle.
    await page.evaluate(() => {
      const e = (window as any).__gtk.editor.getState();
      e.fitToContent();
      e.zoomAt(0.6, { x: 500, y: 400 });
    });
  });

  test('corners detected in the image become snap points', async ({ page }) => {
    const pts = () =>
      page.evaluate(() => {
        const g = (window as any).__gtk;
        return g.blueprint.snapPoints(g.editor.getState().doc, null) as { x: number; y: number }[];
      });
    await expect.poll(async () => (await pts()).length, { timeout: 10000 }).toBeGreaterThanOrEqual(8);
    // The house's outer top-left corner is at image pixel (80, 60).
    const target = await page.evaluate(() => {
      const bg = (window as any).__gtk.editor.getState().doc.backgrounds[0];
      const r = (bg.transform.rotation * Math.PI) / 180;
      const lx = (80 - bg.naturalWidth / 2) * bg.mmPerPx;
      const ly = (60 - bg.naturalHeight / 2) * bg.mmPerPx;
      return { x: lx * Math.cos(r) - ly * Math.sin(r) + bg.transform.x, y: lx * Math.sin(r) + ly * Math.cos(r) + bg.transform.y, mmPerPx: bg.mmPerPx };
    });
    const all = await pts();
    const corner = all.reduce((best, p) => (Math.hypot(p.x - target.x, p.y - target.y) < Math.hypot(best.x - target.x, best.y - target.y) ? p : best));
    expect(Math.hypot(corner.x - target.x, corner.y - target.y)).toBeLessThan(3 * target.mmPerPx);

    // Start a rectangle a few screen pixels off the corner: it snaps onto it.
    await page.evaluate(() => (window as any).__gtk.editor.getState().selectBackground(null));
    await page.evaluate(() => {
      const d = (window as any).__gtk.editor.getState();
      d.commit('Grid off', (doc: any) => void (doc.settings.snapToGrid = false));
    });
    const s = await toPage(page, corner.x, corner.y);
    await page.keyboard.press('r');
    await drag(page, { x: s.x + 4, y: s.y + 3 }, { x: s.x + 160, y: s.y + 120 });
    const [rect] = await objects(page);
    const minX = rect.transform.x - rect.shape.width / 2;
    const minY = rect.transform.y - rect.shape.height / 2;
    expect(Math.abs(minX - corner.x)).toBeLessThan(0.5);
    expect(Math.abs(minY - corner.y)).toBeLessThan(0.5);
  });

  test('the blueprint rotates with its on-canvas handle; Shift snaps to 15°', async ({ page }) => {
    expect(await state<string | null>(page, '(s) => s.selectedBackgroundId')).not.toBeNull();
    const geo = async () => {
      const box = await canvasBox(page);
      return page.evaluate((b) => {
        const s = (window as any).__gtk.editor.getState();
        const bg = s.doc.backgrounds[0];
        const v = s.view;
        const r = (bg.transform.rotation * Math.PI) / 180;
        const w2s = (lx: number, ly: number) => {
          const wx = lx * Math.cos(r) - ly * Math.sin(r) + bg.transform.x;
          const wy = lx * Math.sin(r) + ly * Math.cos(r) + bg.transform.y;
          return { x: b.x + wx * v.scale + v.x, y: b.y + wy * v.scale + v.y };
        };
        const top = w2s(0, (-bg.naturalHeight / 2) * bg.mmPerPx);
        const handle = { x: top.x + 26 * Math.sin(r), y: top.y - 26 * Math.cos(r) };
        return { handle, pivot: w2s(0, 0), rotation: bg.transform.rotation };
      }, box);
    };
    const turn = async (deg: number, shift = false) => {
      const g = await geo();
      const a = (deg * Math.PI) / 180;
      const dx = g.handle.x - g.pivot.x;
      const dy = g.handle.y - g.pivot.y;
      const to = { x: g.pivot.x + dx * Math.cos(a) - dy * Math.sin(a), y: g.pivot.y + dx * Math.sin(a) + dy * Math.cos(a) };
      if (shift) await page.keyboard.down('Shift');
      await drag(page, g.handle, to, 12);
      if (shift) await page.keyboard.up('Shift');
    };
    const pivot0 = (await geo()).pivot;
    await turn(30);
    const r1 = await state<number>(page, '(s) => s.doc.backgrounds[0].transform.rotation');
    expect(Math.abs(r1 - 30)).toBeLessThan(2);
    // Rotation pivots about the image centre, which stays put.
    const pivot1 = (await geo()).pivot;
    expect(Math.hypot(pivot1.x - pivot0.x, pivot1.y - pivot0.y)).toBeLessThan(1.5);
    await turn(20, true);
    expect(await state<number>(page, '(s) => s.doc.backgrounds[0].transform.rotation')).toBeCloseTo(45);
    await page.keyboard.press(`${mod}+z`);
    expect(Math.abs((await state<number>(page, '(s) => s.doc.backgrounds[0].transform.rotation')) - r1)).toBeLessThan(0.01);
  });
});
