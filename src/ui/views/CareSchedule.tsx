import { useState } from 'react';
import { Droplets, Plus, Repeat, Trash2, Wand2 } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { usePlantLookup } from '../../app/lookup';
import { CARE_KINDS, type CareTask } from '../../domain/project';
import { kindInfo } from '../../domain/objectKinds';
import { suggestWateringTasks } from '../../engine/care';
import { newId } from '../../lib/ids';
import { NumberInput, Select } from '../components/Fields';
import { toast } from '../components/feedback';
import { t } from '../../i18n';

export const CARE_KIND_LABELS: Record<CareTask['kind'], string> = {
  water: t('Water'),
  feed: t('Feed'),
  weed: t('Weed'),
  mulch: t('Mulch'),
  prune: t('Prune'),
  other: t('Other'),
};

const PRESETS: { kind: CareTask['kind']; title: () => string; everyDays: number }[] = [
  { kind: 'feed', title: () => t('Feed with liquid fertiliser'), everyDays: 14 },
  { kind: 'weed', title: () => t('Weed the beds'), everyDays: 7 },
  { kind: 'mulch', title: () => t('Top up mulch'), everyDays: 60 },
];

const YEAR = 2001; // any non-leap year: month-day inputs only

function MonthDay({ value, onChange, label, placeholder }: { value: string | null; onChange: (v: string | null) => void; label: string; placeholder: string }) {
  return (
    <div className="col" style={{ gap: 2 }}>
    <input
      className="input sm"
      type="date"
      aria-label={label}
      title={value ? label : placeholder}
      min={`${YEAR}-01-01`}
      max={`${YEAR}-12-31`}
      value={value ? `${YEAR}-${value}` : ''}
      onChange={(e) => onChange(e.target.value ? e.target.value.slice(5) : null)}
      style={{ width: 140 }}
    />
    {!value && <span className="tiny muted">{placeholder}</span>}
    </div>
  );
}

export function CareSchedule() {
  const doc = useEditor((s) => s.doc)!;
  const lookup = usePlantLookup();
  const tasks = doc.careTasks ?? [];
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<CareTask['kind']>('water');
  const [every, setEvery] = useState<number>(3);
  const areas = doc.layers.flatMap((l) => l.objectIds).map((id) => doc.objects[id]).filter((o) => o && kindInfo(o.kind).plantable && o.kind !== 'tree' && o.kind !== 'shrub');
  const areaOptions = [{ value: '', label: t('Whole garden') }, ...areas.map((o) => ({ value: o.id, label: `${o.code ? `${o.code} · ` : ''}${o.name}` }))];

  const commit = useEditor.getState().commit;
  const update = (id: string, patch: Partial<CareTask>, label = 'Edit care task', key?: string) =>
    commit(label, (d) => {
      const c = (d.careTasks ??= []).find((x) => x.id === id);
      if (c) Object.assign(c, patch);
    }, key ? { coalesceKey: `${key}:${id}` } : undefined);
  const add = (task: Omit<CareTask, 'id'>) => commit('Add care task', (d) => void (d.careTasks ??= []).push({ id: newId('care'), ...task }));

  const suggest = () => {
    const suggested = suggestWateringTasks(doc, lookup, () => newId('care'), (days) => (days === 1 ? t('Water daily') : t('Water every {{days}} days', { days })));
    if (!suggested.length) {
      toast('info', tasks.some((c) => c.kind === 'water' && c.enabled) ? t('Every planted bed already has a watering schedule.') : t('Add plants to your beds first.'));
      return;
    }
    commit('Suggest watering schedule', (d) => void (d.careTasks ??= []).push(...suggested));
    toast('ok', t('Added {{count}} watering schedules', { count: suggested.length }));
  };

  return (
    <section className="card col" aria-labelledby="care-title">
      <div className="row wrap">
        <h2 id="care-title" style={{ flex: 1 }}><Repeat size={16} style={{ verticalAlign: -2 }} />{' '}{t('Recurring care')}</h2>
        <button className="btn sm" onClick={suggest} title={t('Proposes watering intervals from each bed’s thirstiest plant; raised beds and planters are watered more often.')}>
          <Wand2 size={13} />{' '}{t('Suggest watering')}
        </button>
      </div>
      <p className="small muted">{t('Watering, feeding and other jobs that repeat. They appear on the calendar and the Overview; tick an occurrence off there. Without dates they run from the last spring frost to the first autumn frost. Intervals are rules of thumb — adjust for weather, soil and mulch.')}</p>

      {tasks.length > 0 && (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 28 }} aria-label={t('On')} />
                <th>{t('Task')}</th>
                <th>{t('Every (days)')}</th>
                <th>{t('From')}</th>
                <th>{t('Until')}</th>
                <th>{t('Applies to')}</th>
                <th aria-label={t('Actions')} />
              </tr>
            </thead>
            <tbody>
              {tasks.map((c) => (
                <tr key={c.id} style={c.enabled ? undefined : { opacity: 0.55 }}>
                  <td><input type="checkbox" checked={c.enabled} aria-label={t('Enable “{{title}}”', { title: c.title })} onChange={(e) => update(c.id, { enabled: e.target.checked }, 'Toggle care task')} /></td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <Select<CareTask['kind']> className="sm" ariaLabel={t('Kind')} value={c.kind} options={CARE_KINDS.map((k) => ({ value: k, label: CARE_KIND_LABELS[k] }))} onChange={(v) => v && update(c.id, { kind: v })} />
                      <input className="input sm" aria-label={t('Task title')} value={c.title} maxLength={300} onChange={(e) => update(c.id, { title: e.target.value }, 'Edit care task', 'care-title')} style={{ minWidth: 140 }} />
                    </div>
                  </td>
                  <td style={{ width: 90 }}><NumberInput integer min={1} max={365} value={c.everyDays} ariaLabel={t('Every (days)')} onCommit={(v) => v && update(c.id, { everyDays: v })} /></td>
                  <td><MonthDay value={c.from} label={t('First date')} placeholder={t('Last spring frost')} onChange={(v) => update(c.id, { from: v })} /></td>
                  <td><MonthDay value={c.until} label={t('Last date')} placeholder={t('First autumn frost')} onChange={(v) => update(c.id, { until: v })} /></td>
                  <td>
                    {c.objectIds.length > 1 ? (
                      <span className="small">{c.objectIds.map((id) => doc.objects[id]?.code || doc.objects[id]?.name).filter(Boolean).join(', ')}</span>
                    ) : (
                      <Select<string> className="sm" ariaLabel={t('Applies to')} value={c.objectIds[0] ?? ''} options={areaOptions} onChange={(v) => update(c.id, { objectIds: v ? [v] : [] })} />
                    )}
                  </td>
                  <td className="r">
                    <button className="icon-btn sm" aria-label={t('Delete care task')} onClick={() => commit('Delete care task', (d) => void (d.careTasks = (d.careTasks ?? []).filter((x) => x.id !== c.id)))}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="row wrap"
        style={{ gap: 8, alignItems: 'center' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !every) return;
          add({ title: title.trim(), kind, everyDays: every, from: null, until: null, objectIds: [], enabled: true, notes: '' });
          setTitle('');
        }}
      >
        <Droplets size={16} />
        <div style={{ width: 130 }}><Select<CareTask['kind']> ariaLabel={t('Kind')} value={kind} options={CARE_KINDS.map((k) => ({ value: k, label: CARE_KIND_LABELS[k] }))} onChange={(v) => v && setKind(v)} /></div>
        <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder={t('e.g. Water the greenhouse')} aria-label={t('New care task')} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
        <span className="small muted">{t('every')}</span>
        <div style={{ width: 80 }}><NumberInput integer min={1} max={365} value={every} ariaLabel={t('Every (days)')} onCommit={(v) => v && setEvery(v)} /></div>
        <span className="small muted">{t('days')}</span>
        <button className="btn primary" type="submit" disabled={!title.trim()}><Plus size={14} />{' '}{t('Add')}</button>
      </form>
      <div className="row wrap" style={{ gap: 6 }}>
        <span className="tiny muted">{t('Quick add:')}</span>
        {PRESETS.map((p) => (
          <button key={p.kind} type="button" className="btn ghost sm" onClick={() => add({ title: p.title(), kind: p.kind, everyDays: p.everyDays, from: null, until: null, objectIds: [], enabled: true, notes: '' })}>
            {p.title()} · {t('every {{days}} d', { days: p.everyDays })}
          </button>
        ))}
      </div>
    </section>
  );
}
