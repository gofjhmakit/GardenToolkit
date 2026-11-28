import { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { usePlantingRows, type PlantingRow } from '../../app/computed';
import { usePlantLookup } from '../../app/lookup';
import { generatePlantingCalendar } from '../../engine/calendar';
import { sumHarvest } from '../../engine/harvest';
import { formatRange, midpoint, type Range } from '../../domain/range';
import { formatDate, formatDateRange, isoDate, MONTH_NAMES, parseIso } from '../../lib/dates';
import { plantDisplayName } from '../../plants/names';
import { newId } from '../../lib/ids';
import { harvestLogCsv } from '../../reports/csv';
import { downloadText, safeFileName } from '../../lib/download';
import { Field, NumberInput, Select, TextInput } from '../components/Fields';
import { Stat } from './PlantingsView';
import { ConfidenceBadge } from '../panels/PlantingCard';
import { plantColor } from '../plantColors';
import { language, t, tn } from '../../i18n';

function todayIso(): string {
  const d = new Date();
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function HarvestView() {
  const doc = useEditor((s) => s.doc)!;
  const rows = usePlantingRows();
  const lookup = usePlantLookup();
  const cal = useMemo(() => generatePlantingCalendar(doc, lookup), [doc, lookup]);
  const total = sumHarvest(rows.map((r) => r.harvest));
  const seasonPlantingIds = new Set(rows.map((r) => r.planting.id));
  const seasonLog = (doc.harvestLog ?? []).filter((h) => seasonPlantingIds.has(h.plantingId));
  const logged = seasonLog.reduce((s, h) => s + (h.amountKg ?? 0), 0);
  const byPlant = new Map<string, { name: string; qty: number; qtyUnknown: boolean; total: Range | null; excluded: number; windows: { start: string; end: string | null }[]; areas: string[]; confidence: string; color: string; assumptions: string[] }>();
  for (const r of rows) {
    const key = `${r.planting.plantId}|${r.planting.variety}`;
    const name = (r.plant ? plantDisplayName(r.plant) : r.planting.plantId) + (r.planting.variety ? ` ‘${r.planting.variety}’` : '');
    const e = byPlant.get(key) ?? { name, qty: 0, qtyUnknown: false, total: null, excluded: 0, windows: [], areas: [], confidence: r.harvest.confidence, color: plantColor(r.planting.plantId, r.plant?.category), assumptions: [] };
    e.qty += r.quantity ?? 0;
    e.qtyUnknown ||= r.quantity == null;
    if (r.harvest.total) e.total = e.total ? { min: e.total.min + r.harvest.total.min, max: e.total.max + r.harvest.total.max } : r.harvest.total;
    else e.excluded++;
    e.areas.push(r.host.code);
    e.assumptions.push(...r.harvest.assumptions);
    const h = cal.events.find((x) => x.plantingId === r.planting.id && x.type === 'harvest');
    if (h) e.windows.push({ start: h.start, end: h.end });
    byPlant.set(key, e);
  }
  const yStart = Date.UTC(doc.settings.activeSeason, 0, 1);
  const yEnd = Date.UTC(doc.settings.activeSeason + 1, 0, 1);
  const pos = (iso: string) => Math.max(0, Math.min(1, (parseIso(iso) - yStart) / (yEnd - yStart)));
  const list = [...byPlant.values()].sort((a, b) => (b.total?.max ?? -1) - (a.total?.max ?? -1));
  return (
    <div className="view-inner">
      <div className="view-header">
        <div>
          <h1>{t('Harvest plan {{year}}', { year: doc.settings.activeSeason })}</h1>
          <p className="muted">{t('Estimated ranges based on plant yield data and your quantities. Crops without reliable yield data are listed but not totalled.')}</p>
        </div>
      </div>
      <div className="stat-grid">
        <Stat label={t('Estimated total harvest')} value={total.total ? `${formatRange(total.total)} kg` : '—'} sub={t('a range, not a guarantee')} />
        <Stat label={t('Logged so far')} value={`${logged.toFixed(logged > 0 && logged < 10 ? 1 : 0)} kg`} sub={total.total && logged > 0 ? t('{{percent}}% of the estimate', { percent: Math.round((logged / midpoint(total.total)) * 100) }) : t('{{count}} entries', { count: seasonLog.length })} />
        <Stat label={t('Crops with yield data')} value={String(total.included)} />
        <Stat label={t('Without yield data')} value={String(total.excluded)} sub={t('excluded from the total')} />
      </div>
      {list.length === 0 ? (
        <div className="empty-state">{t('No plantings yet.')}</div>
      ) : (
        <div className="card flush">
          <table className="table" style={{ minWidth: 820 }}>
            <thead>
              <tr>
                <th>{t('Crop')}</th>
                <th>{t('Areas')}</th>
                <th className="r">{t('Plants')}</th>
                <th className="r">{t('Estimated yield')}</th>
                <th style={{ width: '38%' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)' }}>
                    {MONTH_NAMES.map((m) => (
                      <span key={m}>{m[0]}</span>
                    ))}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.name}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.total && <div><ConfidenceBadge c={p.confidence} /></div>}
                  </td>
                  <td>{p.areas.join(', ')}</td>
                  <td className="r num">{p.qty.toLocaleString()}{p.qtyUnknown ? '+' : ''}</td>
                  <td className="r num" title={[...new Set(p.assumptions)].join('\n')}>
                    {p.total ? `${formatRange(p.total, p.total.max < 10 ? 1 : 0)} kg` : <span className="muted tiny">{t('Yield estimate unavailable')}</span>}
                    {p.total && p.excluded > 0 && <div className="tiny muted">{tn('{{count}} plantings without data', p.excluded)}</div>}
                  </td>
                  <td>
                    <div className="timeline" title={p.windows.map((w) => formatDateRange(w.start, w.end)).join('; ')}>
                      {p.windows.map((w, i) => {
                        const a = pos(w.start);
                        const b = pos(w.end ?? w.start);
                        return <span key={i} className="bar" style={{ left: `${a * 100}%`, width: `max(4px, ${(b - a) * 100}%)`, background: p.color }} />;
                      })}
                    </div>
                    <div className="tiny muted">{p.windows.map((w) => formatDateRange(w.start, w.end)).join('; ') || t('No harvest window data')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <HarvestLogSection rows={rows} estimate={total.total} log={seasonLog} />

      <p className="small muted">
        {t('Tip: set “Your expected yield” on a planting in the Design inspector to override the estimate. Logged harvests above are your actuals and are kept with the project.')}
      </p>
    </div>
  );
}

function HarvestLogSection({ rows, estimate, log }: { rows: PlantingRow[]; estimate: Range | null; log: { id: string; plantingId: string; date: string; amountKg: number | null; note: string }[] }) {
  const doc = useEditor((s) => s.doc)!;
  const lookup = usePlantLookup();
  const options = rows.map((r) => ({
    value: r.planting.id,
    label: `${r.plant ? plantDisplayName(r.plant) : r.planting.plantId}${r.planting.variety ? ` ‘${r.planting.variety}’` : ''} — ${r.host.code}`,
  }));
  const labelFor = new Map(options.map((o) => [o.value, o.label]));
  const [pid, setPid] = useState(options[0]?.value ?? '');
  const [date, setDate] = useState(todayIso());
  const [amount, setAmount] = useState<number | undefined>(undefined);
  const [note, setNote] = useState('');

  const add = () => {
    if (!pid) return;
    useEditor.getState().commit('Log harvest', (d) => {
      (d.harvestLog ??= []).push({ id: newId('harvest'), plantingId: pid, date, amountKg: amount ?? null, note: note.trim() });
    });
    setAmount(undefined);
    setNote('');
  };
  const del = (id: string) =>
    useEditor.getState().commit('Delete harvest log entry', (d) => { d.harvestLog = (d.harvestLog ?? []).filter((h) => h.id !== id); });

  const sorted = [...log].sort((a, b) => b.date.localeCompare(a.date));
  const logged = log.reduce((s, h) => s + (h.amountKg ?? 0), 0);

  return (
    <section className="card col" style={{ marginTop: 16 }}>
      <div className="row">
        <h2 style={{ flex: 1 }}>{t('Harvest log')}</h2>
        {log.length > 0 && (
          <button className="btn sm" onClick={() => downloadText(harvestLogCsv(doc, lookup, language()), `${safeFileName(doc.meta.name)}-harvest-log.csv`, 'text/csv')}>
            <Download size={13} />{' '}{t('CSV')}
          </button>
        )}
      </div>
      <p className="small muted">{t('Record what you actually pick. Totals above compare your logged harvest against the estimate.')}</p>

      {options.length === 0 ? (
        <p className="muted small">{t('Add plants to your beds first, then log what you harvest.')}</p>
      ) : (
        <form className="row wrap" style={{ alignItems: 'flex-end', gap: 8 }} onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Field label={t('Crop')} className="grow">{(id) => <Select id={id} value={pid} options={options} onChange={(v) => v && setPid(v)} />}</Field>
          <Field label={t('Date')}>{(id) => <input id={id} className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 150 }} />}</Field>
          <Field label={t('Amount (kg)')}>{(id) => <NumberInput id={id} value={amount} min={0} digits={2} allowEmpty placeholder={t('optional')} onCommit={(v) => setAmount(v ?? undefined)} />}</Field>
          <Field label={t('Note')} className="grow">{(id) => <TextInput id={id} value={note} maxLength={2000} onChange={setNote} placeholder={t('e.g. first pick, slug damage')} />}</Field>
          <button className="btn primary" type="submit"><Plus size={14} />{' '}{t('Log harvest')}</button>
        </form>
      )}

      {sorted.length > 0 && (
        <div className="card flush" style={{ marginTop: 4 }}>
          <table className="table">
            <thead>
              <tr><th>{t('Date')}</th><th>{t('Crop')}</th><th className="r">{t('Amount')}</th><th>{t('Note')}</th><th aria-label={t('Actions')} /></tr>
            </thead>
            <tbody>
              {sorted.map((h) => (
                <tr key={h.id}>
                  <td className="num">{formatDate(h.date)}</td>
                  <td>{labelFor.get(h.plantingId) ?? h.plantingId}</td>
                  <td className="r num">{h.amountKg != null ? `${h.amountKg.toLocaleString()} kg` : '—'}</td>
                  <td className="small muted">{h.note}</td>
                  <td className="r">
                    <button className="icon-btn sm" aria-label={t('Delete harvest log entry')} onClick={() => del(h.id)}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={2} className="muted small">{t('{{count}} entries', { count: sorted.length })}</td><td className="r num"><strong>{logged.toFixed(logged > 0 && logged < 10 ? 1 : 0)} kg</strong></td><td colSpan={2} className="muted small">{estimate ? t('vs {{range}} kg estimated', { range: formatRange(estimate) }) : ''}</td></tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
