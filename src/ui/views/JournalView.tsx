import { useMemo, useState } from 'react';
import { Camera, ImagePlus, NotebookPen, Plus, Trash2, X } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { kindInfo } from '../../domain/objectKinds';
import type { JournalEntry } from '../../domain/project';
import { formatDate, isoDate, MONTH_NAMES } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { useAssetUrl } from '../../app/assets';
import { importJournalPhoto } from '../../app/projectActions';
import { Field, Select, TextInput } from '../components/Fields';
import { Dialog } from '../components/Dialog';
import { t } from '../../i18n';

const MAX_PHOTOS = 12;

function todayIso(): string {
  const d = new Date();
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Lets the user pick image files; on phones `capture` offers the camera directly. */
function pickImages(capture: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.multiple = !capture;
    if (capture) input.setAttribute('capture', 'environment');
    input.onchange = () => resolve(input.files ? [...input.files] : []);
    input.click();
  });
}

async function addPhotos(entryId: string, files: File[]): Promise<void> {
  const ids: string[] = [];
  for (const f of files) {
    const id = await importJournalPhoto(f);
    if (id) ids.push(id);
  }
  if (!ids.length) return;
  useEditor.getState().commit('Add journal photo', (d) => {
    const e = (d.journal ?? []).find((x) => x.id === entryId);
    if (e) e.photos = [...e.photos, ...ids].slice(0, MAX_PHOTOS);
  });
}

export function JournalView() {
  const doc = useEditor((s) => s.doc)!;
  const journal = doc.journal ?? [];
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayIso());
  const [bed, setBed] = useState('');
  const [filterBed, setFilterBed] = useState('');
  const [year, setYear] = useState<string>('all');
  const [viewing, setViewing] = useState<string | null>(null);

  const beds = doc.layers
    .flatMap((l) => l.objectIds)
    .map((id) => doc.objects[id])
    .filter((o) => o && kindInfo(o.kind).plantable);
  const bedLabel = (id: string) => {
    const o = doc.objects[id];
    return o ? `${o.code ? `${o.code} · ` : ''}${o.name}` : '';
  };
  const bedOptions = beds.map((o) => ({ value: o.id, label: bedLabel(o.id) }));
  const years = [...new Set(journal.map((e) => e.date.slice(0, 4)))].sort().reverse();

  const shown = useMemo(
    () =>
      [...journal]
        .filter((e) => (year === 'all' || e.date.startsWith(year)) && (!filterBed || e.objectIds.includes(filterBed)))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [journal, year, filterBed],
  );
  const byMonth = new Map<string, JournalEntry[]>();
  for (const e of shown) {
    const k = e.date.slice(0, 7);
    const list = byMonth.get(k);
    if (list) list.push(e);
    else byMonth.set(k, [e]);
  }

  const create = (withPhotos: File[] = []) => {
    const id = newId('jnl');
    useEditor.getState().commit('Add journal entry', (d) => {
      (d.journal ??= []).push({ id, date, text: text.trim(), objectIds: bed ? [bed] : [], photos: [] });
    });
    setText('');
    if (withPhotos.length) void addPhotos(id, withPhotos);
  };

  return (
    <div className="view-inner" style={{ maxWidth: 900 }}>
      <div className="view-header">
        <div>
          <h1>{t('Garden journal')}</h1>
          <p className="muted">{t('Dated notes and photos: what you sowed, how the beds look, what worked. Photos are stored on this device with the garden and travel with exports.')}</p>
        </div>
      </div>

      <form
        className="card col"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) create();
        }}
      >
        <TextInput id="journal-new" multiline rows={3} value={text} maxLength={10000} ariaLabel={t('New journal entry')} placeholder={t('What happened in the garden today?')} onChange={setText} />
        <div className="row wrap" style={{ alignItems: 'flex-end', gap: 8 }}>
          <Field label={t('Date')}>{(id) => <input id={id} className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 150 }} />}</Field>
          <Field label={t('Bed (optional)')} className="grow">{(id) => <Select<string> id={id} value={bed} options={[{ value: '', label: t('Whole garden') }, ...bedOptions]} onChange={(v) => setBed(v ?? '')} />}</Field>
          <button type="button" className="btn" onClick={() => void pickImages(false).then((f) => { if (f.length) create(f); })}>
            <ImagePlus size={14} />{' '}{t('Add with photos')}
          </button>
          <button type="button" className="btn coarse-only" onClick={() => void pickImages(true).then((f) => { if (f.length) create(f); })}>
            <Camera size={14} />{' '}{t('Take photo')}
          </button>
          <button type="submit" className="btn primary" disabled={!text.trim()}>
            <Plus size={14} />{' '}{t('Add entry')}
          </button>
        </div>
      </form>

      {journal.length > 0 && (
        <div className="row wrap" style={{ gap: 8, margin: '12px 0' }}>
          <div style={{ width: 140 }}>
            <Select<string> ariaLabel={t('Year')} value={year} options={[{ value: 'all', label: t('All years') }, ...years.map((y) => ({ value: y, label: y }))]} onChange={(v) => setYear(v ?? 'all')} />
          </div>
          <div style={{ width: 220 }}>
            <Select<string> ariaLabel={t('Filter by bed')} value={filterBed} options={[{ value: '', label: t('All beds') }, ...bedOptions]} onChange={(v) => setFilterBed(v ?? '')} />
          </div>
          <span className="small muted">{t('{{count}} entries', { count: shown.length })}</span>
        </div>
      )}

      {journal.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><NotebookPen size={20} /></div>
          <p>{t('No journal entries yet. Write a first note — and add a photo to see how the garden changes over the seasons.')}</p>
          <button className="btn" onClick={() => document.getElementById('journal-new')?.focus()}>{t('Write an entry')}</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted">{t('No entries match the filter.')}</p>
      ) : (
        [...byMonth.entries()].map(([month, list]) => {
          const [y, m] = month.split('-').map(Number);
          return (
            <section key={month} style={{ marginBottom: 16 }}>
              <h2 className="journal-month">{m >= 1 && m <= 12 ? `${MONTH_NAMES[m - 1]} ${y}` : month}</h2>
              {list.map((e) => (
                <JournalCard key={e.id} entry={e} bedOptions={bedOptions} bedLabel={bedLabel} onView={setViewing} />
              ))}
            </section>
          );
        })
      )}

      <PhotoViewer assetId={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

function JournalCard({ entry, bedOptions, bedLabel, onView }: { entry: JournalEntry; bedOptions: { value: string; label: string }[]; bedLabel: (id: string) => string; onView: (id: string) => void }) {
  const commit = useEditor.getState().commit;
  const edit = (patch: Partial<JournalEntry>, label = 'Edit journal entry', key?: string) =>
    commit(label, (d) => {
      const e = (d.journal ?? []).find((x) => x.id === entry.id);
      if (e) Object.assign(e, patch);
    }, key ? { coalesceKey: `jnl-${entry.id}-${key}` } : undefined);
  const unlinked = bedOptions.filter((o) => !entry.objectIds.includes(o.value));
  return (
    <article className="card col journal-entry" aria-label={t('Journal entry {{date}}', { date: formatDate(entry.date) })}>
      <div className="row" style={{ gap: 8 }}>
        <input className="input" type="date" aria-label={t('Date')} value={entry.date} onChange={(e) => e.target.value && edit({ date: e.target.value }, 'Edit journal entry', 'date')} style={{ width: 150 }} />
        <span className="spacer" />
        <button className="icon-btn sm" aria-label={t('Delete journal entry')} title={t('Delete journal entry')} onClick={() => commit('Delete journal entry', (d) => void (d.journal = (d.journal ?? []).filter((x) => x.id !== entry.id)))}>
          <Trash2 size={14} />
        </button>
      </div>
      <TextInput multiline rows={2} value={entry.text} maxLength={10000} ariaLabel={t('Entry text')} onChange={(v) => edit({ text: v }, 'Edit journal entry', 'text')} />
      {entry.photos.length > 0 && (
        <div className="journal-photos">
          {entry.photos.map((id) => (
            <Thumb key={id} assetId={id} onView={() => onView(id)} onRemove={() => edit({ photos: entry.photos.filter((p) => p !== id) }, 'Remove journal photo')} />
          ))}
        </div>
      )}
      <div className="row wrap" style={{ gap: 6 }}>
        {entry.objectIds.map((id) => (
          <span key={id} className="chip static">
            {bedLabel(id) || id}
            <button className="icon-btn chip-x" aria-label={t('Unlink {{bed}}', { bed: bedLabel(id) })} onClick={() => edit({ objectIds: entry.objectIds.filter((x) => x !== id) }, 'Edit journal entry')}>
              <X size={11} />
            </button>
          </span>
        ))}
        {unlinked.length > 0 && (
          <div style={{ width: 170 }}>
            <Select<string> className="sm" ariaLabel={t('Link a bed')} value="" options={[{ value: '', label: t('+ Link a bed') }, ...unlinked]} onChange={(v) => v && edit({ objectIds: [...entry.objectIds, v] }, 'Edit journal entry')} />
          </div>
        )}
        <span className="spacer" />
        {entry.photos.length < MAX_PHOTOS && (
          <button className="btn sm" onClick={() => void pickImages(false).then((f) => { if (f.length) void addPhotos(entry.id, f); })}>
            <ImagePlus size={13} />{' '}{t('Add photo')}
          </button>
        )}
      </div>
    </article>
  );
}

function Thumb({ assetId, onView, onRemove }: { assetId: string; onView: () => void; onRemove: () => void }) {
  const url = useAssetUrl(assetId);
  return (
    <div className="journal-thumb">
      <button className="journal-thumb-img" onClick={onView} aria-label={t('Open photo')}>
        {url ? <img src={url} alt="" loading="lazy" /> : <span className="tiny muted">{t('Loading…')}</span>}
      </button>
      <button className="icon-btn journal-thumb-remove" aria-label={t('Remove photo')} title={t('Remove photo')} onClick={onRemove}>
        <X size={12} />
      </button>
    </div>
  );
}

function PhotoViewer({ assetId, onClose }: { assetId: string | null; onClose: () => void }) {
  const url = useAssetUrl(assetId);
  return (
    <Dialog open={!!assetId} title={t('Photo')} onClose={onClose} wide>
      {url && <img src={url} alt="" style={{ maxWidth: '100%', maxHeight: '75vh', display: 'block', margin: '0 auto', borderRadius: 6 }} />}
    </Dialog>
  );
}
