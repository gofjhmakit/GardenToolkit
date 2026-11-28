# Status & roadmap

## Implemented

**Project & storage**
- Local-first storage in IndexedDB: projects, images as Blobs, version snapshots, "My plants", favourites/recent plants.
- Autosave on every change, never mid-gesture. It flushes when the tab is hidden or closed, and the status bar shows the save state (including failures).
- Automatic snapshots (on open, every 15 minutes while editing, latest 20 kept) and manual versions (Ctrl/⌘+S), with restore.
- If a stored project can't be read, it can be recovered from a snapshot.
- Warning when the same project is open in another tab, and a reload prompt when the other tab saves.
- Project management: create (with a climate preset), rename, duplicate, Save as, delete.
- Import and export: `.gtkproject` package and single JSON file, with a versioned public format, migrations and hardened import validation.

**Offline**
- Installable PWA. The app shell and plant data are precached, so the app works offline, and updates are offered with a reload prompt.

**Design canvas**
- Blueprint import (PNG/JPEG/WebP/PDF) with move, rotate, resize, crop, opacity, lock, hide, remove, and two-point scale calibration that can optionally rescale existing objects.
- Drawing tools: rectangle, ellipse/circle, polygon, freehand, line/path with width, tree, shrub, text, dimension, measure and calibrate.
- 23 garden object kinds with sensible defaults, patterns and properties.
- Editing: click/Shift/Ctrl selection, marquee, move, resize (Shift keeps aspect, Alt resizes from the centre), rotate (Shift snaps to 15°), Alt-drag duplicate, arrow-key nudge, group/ungroup, lock, hide, z-order, align/distribute, point editing (add, move, Alt-click to delete), copy/cut/paste (including across projects via the system clipboard; pasting an image imports a blueprint), duplicate and delete.
- Undo/redo with labelled history, grid/object/guide snapping with a toggle and Ctrl/⌘ bypass, platform-aware shortcuts and a context menu.
- Layers panel with visibility, locking, reordering, renaming, a filter, and add/delete layer.
- View: pan, zoom (wheel, pinch, buttons, 100 %), fit to screen, zoom to selection, rulers, grid, scale bar, and cursor coordinates in real units.

**Planting**
- Inspector for every object kind, with growing conditions, a materials estimate (soil/compost bags, edging boards and mulch for raised beds; mulch for in-ground beds), and tree details.
- Plant database of 3,126 plants: 498 curated records focused on what grows outdoors in Finland, with Finnish names and winter-hardiness zones, pest, disease and watering notes for every plant, and usage notes (food, traditional use, cautions) for 129 herbs: search (fuzzy, accent-insensitive, Finnish names), filters (category, light, water, lifecycle, edibility, sowing/harvest month, spacing data), favourites, recent plants, a virtualised list, full details with provenance, and custom plants. A further 2,628 species from Wikidata (CC0) add names and taxonomy — 1,319 with Finnish names — clearly marked as names-only and ranked below curated plants.
- Assign a plant to many areas at once, with a quantity preview per area.
- Calculator: shape-aware capacity for rows, spaced plants, square/triangular grids, broadcast sowing and single plants. Handles shared beds, explicit shares, spacing/margin/pattern overrides and quantity overrides, gives seed estimates, and explains every result.
- Harvest ranges with basis, confidence and assumptions, plus your own yield overrides. "Unavailable" is shown when there's no data.
- Calendar: generated from your frost dates, with editable dates, done/hidden states, custom tasks and a timeline, exportable as iCal/CSV. Per-planting succession sowings (automatic, single, or your own interval and count).
- Recurring care: watering, feeding, weeding and other repeating jobs on the calendar, with a suggested watering schedule from each bed's thirstiest plant (raised beds and planters more often).
- Season overview (what needs doing now, overdue, coming up), a seed & shopping list with CSV, and a harvest log comparing what you picked against the estimate.
- Crop rotation analysis with suggestions and recorded history. Companion notes labelled by evidence level. Warnings for sun, Finnish/USDA hardiness and container suitability.

**Documents**
- PDFs: planting plan, garden design, care guide, calendar, harvest plan and a complete report, with the scaled plan embedded as vectors.
- Plan as SVG/PNG, data as CSV, and HTML previews of every document.

**Platform**
- Light and dark themes, plus a high-contrast colour theme, four seasonal accent palettes (Blossom, Sea, Harvest, Frost) and an optional dark "night-paper" drawing canvas — all chosen in Settings and verified for WCAG contrast. Accessibility (semantic controls, focus rings, keyboard access, axe checks in CI).
- Command palette (⌘/Ctrl-K), home-screen search and sort, and a first-run welcome tour.
- Touch: finger-sized handles and a docked selection bar (duplicate, rotate 90°, add plants, delete) on touch screens.
- Full Finnish translation (UI, reports, number and date formats, plant names and plant texts) with a language switch in Settings.

## Known limitations / next steps

1. **Plant data depth.** The 498 curated records are compiled from general guidance, not cited per field (see PLANT_DATA.md); the Wikidata species carry names only. Next: cited, per-field sources for the curated records, and growing data for the most-wanted names-only species. **Finnish frost dates:** the zone presets are still rounded approximations. No official per-zone frost-date normals were found (November 2026); FMI publishes thermal-growing-season statistics, which are a different quantity, and a research grid of thermal-season dates exists ([Zenodo 15797041](https://zenodo.org/records/15797041)). Replace the presets only with a properly cited source.
2. **Canvas:**
   - blueprint snapping uses detected *corners* only (not straight edges or line midpoints);
   - multi-selection resize with arbitrarily rotated objects keeps the aspect ratio;
   - no two-finger rotation of objects on touch screens (use the selection bar's Rotate 90° or the inspector).
3. **Garden journal and inventory.** Harvest logging, recurring care and the shopping list are in place. Not yet: a dated photo journal, seed inventory that carries stock from year to year (the shopping list's ticks are per session), and weather-aware watering.
4. **Material calculator.** Soil/compost, edging boards and mulch are estimated with stated assumptions (50 L bags, 15 cm × 2.4 m boards, 5 cm mulch). Not yet: user-adjustable assumptions and irrigation (drip line, fittings).
5. **Optional sync or sharing.** Not planned by default. If added, reference data and personal data must stay clearly separated (datasets already carry origin metadata).
