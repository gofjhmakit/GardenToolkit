import { useMemo, useState } from 'react';
import { Download, Sprout } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { usePlantLookup } from '../../app/lookup';
import { usePlantingRows } from '../../app/computed';
import { aggregateSeedList, groupSeedListByCategory, type SeedListInput } from '../../engine/shopping';
import { seedListCsv } from '../../reports/csv';
import { CATEGORY_LABELS } from '../plantColors';
import { plantDisplayName } from '../../plants/names';
import { formatRange } from '../../domain/range';
import { downloadText, safeFileName } from '../../lib/download';
import { language, t } from '../../i18n';

export function SeedShoppingView() {
  const doc = useEditor((s) => s.doc)!;
  const lookup = usePlantLookup();
  const rows = usePlantingRows();
  const [got, setGot] = useState<Set<string>>(new Set());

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
    setGot((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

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
                  <tr><th colSpan={4}>{cat === 'other' ? t('Other') : CATEGORY_LABELS[cat]}</th></tr>
                </thead>
                <tbody>
                  {list.map((it) => (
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
