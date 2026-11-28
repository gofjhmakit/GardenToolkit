import { useMemo } from 'react';
import { Download, PackagePlus, Sprout, Trash2 } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { usePlantLookup } from '../../app/lookup';
import { usePlantingRows } from '../../app/computed';
import { aggregateSeedList, compareStock, groupSeedListByCategory, stockKey, type SeedListInput } from '../../engine/shopping';
import { NumberInput, TextInput } from '../components/Fields';
import { newId } from '../../lib/ids';
import type { SeedStock } from '../../domain/project';
import { seedListCsv } from '../../reports/csv';
import { CATEGORY_LABELS } from '../plantColors';
import { plantDisplayName } from '../../plants/names';
import { formatRange } from '../../domain/range';
import { downloadText, safeFileName } from '../../lib/download';
import { language, t, tn } from '../../i18n';

const tAge = (years: number) => tn('{{count}} seasons old', years);

export function SeedShoppingView() {
  const doc = useEditor((s) => s.doc)!;
  const lookup = usePlantLookup();
  const rows = usePlantingRows();
  const season = String(doc.settings.activeSeason);
  const got = useMemo(() => new Set(doc.shoppingDone?.[season] ?? []), [doc.shoppingDone, season]);
  const stock = doc.seedStock ?? [];

  const items = useMemo(() => {
    const inputs: SeedListInput[] = rows.map((r) => ({
      plantId: r.planting.plantId,
      variety: r.planting.variety,
      name: r.plant ? plantDisplayName(r.plant) : r.planting.plantId,
      category: r.plant?.category ?? 'other',
      bed: r.host.code || r.host.name,
      plants: r.quantity ?? null,
      seeds: r.capacity.seeds ?? null,
      fromSeed: r.rules.method !== 'individual',
    }));
    return aggregateSeedList(inputs);
  }, [rows]);

  const groups = groupSeedListByCategory(items);
  const gotCount = items.reduce((n, i) => n + (got.has(i.key) ? 1 : 0), 0);
  const toggle = (key: string) =>
    useEditor.getState().commit('Tick shopping list', (d) => {
      const map = (d.shoppingDone ??= {});
      const list = map[season] ?? [];
      map[season] = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
    });
  const addStock = (plantId: string, variety: string) =>
    useEditor.getState().commit('Add seed stock', (d) => {
      (d.seedStock ??= []).push({ id: newId('stk'), plantId, variety, seeds: null, packedYear: doc.settings.activeSeason, note: '' });
    });
  const nameOf = (plantId: string) => {
    const p = lookup(plantId);
    return p ? plantDisplayName(p) : plantId;
  };

  return (
    <div className="view-inner">
      <div className="view-header">
        <div>
          <h1>{t('Seed & shopping list {{year}}', { year: doc.settings.activeSeason })}</h1>
          <p className="muted">{t('Everything to sow or buy for this season, gathered from your plantings. Counts come straight from the calculator — treat seed figures as a guide and add a margin.')}</p>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => downloadText(seedListCsv(doc, lookup, language()), `${safeFileName(doc.meta.name)}-seed-list.csv`, 'text/csv')}>
          <Download size={14} />{' '}{t('CSV')}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Sprout size={20} /></div>
          <p>{t('Add plants to your beds to build a seed and shopping list.')}</p>
          <button className="btn primary" onClick={() => useEditor.getState().setWorkspace('design')}>{t('Go to design')}</button>
        </div>
      ) : (
        <>
          <p className="small muted">{t('{{got}} of {{total}} ticked off', { got: gotCount, total: items.length })}</p>
          {[...groups.entries()].map(([cat, list]) => (
            <section key={cat} className="card flush" style={{ marginBottom: 12 }}>
              <table className="table">
                <thead>
                  <tr><th colSpan={6}>{cat === 'other' ? t('Other') : CATEGORY_LABELS[cat]}</th></tr>
                </thead>
                <tbody>
                  {list.map((it) => {
                    const st = compareStock(it, stock);
                    return (
                    <tr key={it.key} style={got.has(it.key) ? { opacity: 0.5 } : undefined}>
                      <td style={{ width: 28 }}>
                        <input type="checkbox" checked={got.has(it.key)} aria-label={t('Got {{name}}', { name: it.name })} onChange={() => toggle(it.key)} />
                      </td>
                      <td>
                        <strong>{it.name}</strong>{it.variety && <span className="muted"> ‘{it.variety}’</span>}
                        {it.beds.length > 0 && <div className="tiny muted">{t('Beds: {{beds}}', { beds: it.beds.join(', ') })}</div>}
                      </td>
                      <td className="r num" style={{ whiteSpace: 'nowrap' }}>
                        {it.plants != null ? `${it.plants.toLocaleString()}${it.plantsComplete ? '' : '+'}` : '—'}
                        <div className="tiny muted">{t('plants')}</div>
                      </td>
                      <td className="r num" style={{ whiteSpace: 'nowrap' }}>
                        {it.fromSeed ? (it.seeds ? formatRange(it.seeds) : t('n/a')) : '—'}
                        <div className="tiny muted">{it.fromSeed ? t('seeds') : t('buy plant')}</div>
                      </td>
                      <td className="r num" style={{ whiteSpace: 'nowrap' }}>
                        {st.entries === 0 ? '—' : st.inStock != null ? st.inStock.toLocaleString() : t('uncounted')}
                        <div className="tiny muted">{t('in stock')}</div>
                      </td>
                      <td className="r" style={{ whiteSpace: 'nowrap' }}>
                        {st.toBuy === 0 ? <span className="badge ok">{t('Covered')}</span> : st.toBuy != null ? <span className="num">{t('Buy ~{{n}}', { n: st.toBuy.toLocaleString() })}</span> : null}
                        {st.entries === 0 && it.fromSeed && (
                          <button className="icon-btn" aria-label={t('Add {{name}} to seed stock', { name: it.name })} title={t('Add to seed stock')} onClick={() => addStock(it.plantId, it.variety)}>
                            <PackagePlus size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
        </>
      )}

      <section className="card col" style={{ marginTop: 16 }}>
        <h2>{t('Seed stock')}</h2>
        <p className="small muted" style={{ margin: 0 }}>{t('Seeds you already have. Stock stays with this garden from year to year, and the list above subtracts it. Add a line with the box icon next to a plant.')}</p>
        {stock.length === 0 ? (
          <p className="small muted">{t('No seeds in stock yet.')}</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>{t('Plant')}</th><th>{t('Variety')}</th><th className="r">{t('Seeds')}</th><th className="r">{t('Packed for')}</th><th>{t('Note')}</th><th /></tr>
            </thead>
            <tbody>
              {[...stock].sort((a, b) => nameOf(a.plantId).localeCompare(nameOf(b.plantId)) || a.variety.localeCompare(b.variety)).map((st) => {
                const onList = items.some((i) => stockKey(i.plantId, i.variety) === stockKey(st.plantId, st.variety));
                const age = st.packedYear != null ? doc.settings.activeSeason - st.packedYear : null;
                const edit = (patch: Partial<SeedStock>, key: string) =>
                  useEditor.getState().commit('Edit seed stock', (d) => {
                    const e = (d.seedStock ?? []).find((x) => x.id === st.id);
                    if (e) Object.assign(e, patch);
                  }, { coalesceKey: `stock-${st.id}-${key}` });
                return (
                  <tr key={st.id}>
                    <td>
                      <strong>{nameOf(st.plantId)}</strong>
                      {!onList && <div className="tiny muted">{t('Not in this season’s plan')}</div>}
                    </td>
                    <td><TextInput value={st.variety} ariaLabel={t('Variety')} maxLength={200} onChange={(v) => edit({ variety: v }, 'variety')} /></td>
                    <td className="r" style={{ width: 110 }}><NumberInput value={st.seeds} ariaLabel={t('Seeds in stock')} integer min={0} max={10000000} allowEmpty onCommit={(v) => edit({ seeds: v == null ? null : Math.round(v) }, 'seeds')} /></td>
                    <td className="r" style={{ width: 110 }}>
                      <NumberInput value={st.packedYear} ariaLabel={t('Packed for year')} integer min={1900} max={2200} allowEmpty onCommit={(v) => edit({ packedYear: v == null ? null : Math.round(v) }, 'year')} />
                      {age != null && age > 0 && <div className="tiny muted">{tAge(age)}</div>}
                    </td>
                    <td><TextInput value={st.note} ariaLabel={t('Note')} maxLength={1000} onChange={(v) => edit({ note: v }, 'note')} /></td>
                    <td style={{ width: 40 }}>
                      <button className="icon-btn" aria-label={t('Remove {{name}} from stock', { name: nameOf(st.plantId) })} title={t('Remove')} onClick={() => useEditor.getState().commit('Remove seed stock', (d) => void (d.seedStock = (d.seedStock ?? []).filter((x) => x.id !== st.id)))}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="tiny muted" style={{ margin: 0 }}>{t('Seed keeps for different lengths of time depending on the crop and how it is stored — check older packets with a germination test before relying on them.')}</p>
      </section>
    </div>
  );
}
