import { useMemo } from 'react';
import { AlertTriangle, CalendarDays, Repeat, Sprout } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { usePlantLookup } from '../../app/lookup';
import { usePlantingRows } from '../../app/computed';
import { generatePlantingCalendar, type CalendarEvent } from '../../engine/calendar';
import { EVENT_COLORS, TYPE_LABELS } from './CalendarView';
import { Stat } from './PlantingsView';
import { sumHarvest } from '../../engine/harvest';
import { formatRange } from '../../domain/range';
import { diffDays, formatDate, formatDateRange, isoDate } from '../../lib/dates';
import { t } from '../../i18n';

/** How far ahead "do this soon" reaches, and how far back a missed task still shows. */
const SOON_DAYS = 14;
const OVERDUE_DAYS = 21;
const COMING_DAYS = 90;

export function DashboardView() {
  const doc = useEditor((s) => s.doc)!;
  const lookup = usePlantLookup();
  const rows = usePlantingRows();
  const cal = useMemo(() => generatePlantingCalendar(doc, lookup), [doc, lookup]);

  const season = doc.settings.activeSeason;
  const now = new Date();
  // Compare by position in the year, mapping today onto the planning season, so the
  // overview is meaningful whether you are planning the current year or the next one.
  const todayInSeason = isoDate(season, now.getMonth() + 1, now.getDate());

  const buckets = useMemo(() => {
    const now: CalendarEvent[] = [];
    const overdue: CalendarEvent[] = [];
    const coming: CalendarEvent[] = [];
    let doneRecently = 0;
    // Recurring care repeats often: show only its next open occurrence, never as overdue.
    const careSeen = new Set<string>();
    for (const e of cal.events) {
      const startIn = diffDays(todayInSeason, e.start);
      const endIn = e.end ? diffDays(todayInSeason, e.end) : startIn;
      if (e.type === 'care') {
        const taskId = e.id.slice(0, e.id.lastIndexOf(':'));
        if (e.done || startIn < 0 || startIn > SOON_DAYS || careSeen.has(taskId)) continue;
        careSeen.add(taskId);
        now.push(e);
        continue;
      }
      const active = startIn <= 0 && endIn >= 0;
      if (e.done) {
        if (endIn <= 0 && endIn >= -OVERDUE_DAYS) doneRecently++;
        continue;
      }
      if (active || (startIn > 0 && startIn <= SOON_DAYS)) now.push(e);
      else if (endIn < 0 && endIn >= -OVERDUE_DAYS) overdue.push(e);
      else if (startIn > SOON_DAYS && startIn <= COMING_DAYS) coming.push(e);
    }
    const byStart = (a: CalendarEvent, b: CalendarEvent) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    now.sort(byStart);
    overdue.sort(byStart);
    coming.sort(byStart);
    return { now, overdue, coming: coming.slice(0, 10), doneRecently };
  }, [cal.events, todayInSeason]);

  const attention = useMemo(() => {
    const seen = new Set<string>();
    for (const e of cal.events) for (const w of e.warnings) seen.add(w);
    return [...seen];
  }, [cal.events]);

  const markDone = (e: CalendarEvent, done: boolean) =>
    useEditor.getState().commit(done ? 'Mark done' : 'Mark not done', (d) => {
      const custom = d.customTasks.find((c) => c.id === e.id);
      if (custom) { custom.done = done; return; }
      d.calendarOverrides[e.id] = { ...d.calendarOverrides[e.id], done };
    });

  const go = (w: 'calendar' | 'rotation') => useEditor.getState().setWorkspace(w);

  const species = new Set(rows.map((r) => r.planting.plantId)).size;
  const bedsPlanted = new Set(rows.map((r) => r.planting.objectId)).size;
  const harvest = sumHarvest(rows.map((r) => r.harvest));

  return (
    <div className="view-inner">
      <div className="view-header">
        <div>
          <h1>{t('Season overview {{year}}', { year: season })}</h1>
          <p className="muted">{t('Today {{date}} · last frost {{last}} · first frost {{first}}', { date: formatDate(todayInSeason), last: formatDate(cal.lastFrost), first: formatDate(cal.firstFrost) })}</p>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => go('calendar')}><CalendarDays size={14} />{' '}{t('Full calendar')}</button>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Sprout size={20} /></div>
          <h2>{t('Season overview {{year}}', { year: season })}</h2>
          <p>{t('Add plants to your beds to see what to do and when.')}</p>
          <button className="btn primary" onClick={() => useEditor.getState().setWorkspace('design')}>{t('Go to design')}</button>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <Stat label={t('Beds & areas')} value={String(bedsPlanted)} />
            <Stat label={t('Plantings')} value={String(rows.length)} />
            <Stat label={t('Species')} value={String(species)} />
            <Stat label={t('Estimated harvest')} value={harvest.total ? `${formatRange(harvest.total)} kg` : '—'} sub={t('range, not a guarantee')} />
          </div>

          {cal.warnings.map((w, i) => (
            <div key={i} className="callout warn">
              <AlertTriangle size={14} />
              <span>{w}{' '}<button className="btn sm" onClick={() => useEditor.getState().setWorkspace('settings')}>{t('Set location')}</button></span>
            </div>
          ))}

          <section>
            <h2>{t('What needs doing')}</h2>
            {buckets.now.length === 0 ? (
              <p className="muted">{t('Nothing is due in the next two weeks.')}</p>
            ) : (
              <div className="card flush"><EventList events={buckets.now} badge="now" onDone={markDone} todayInSeason={todayInSeason} /></div>
            )}
            {buckets.doneRecently > 0 && <p className="tiny muted" style={{ marginTop: 6 }}>{t('Recently marked done: {{count}}', { count: buckets.doneRecently })}</p>}
          </section>

          {buckets.overdue.length > 0 && (
            <section>
              <h2>{t('Overdue')}</h2>
              <div className="card flush"><EventList events={buckets.overdue} badge="overdue" onDone={markDone} todayInSeason={todayInSeason} /></div>
            </section>
          )}

          <section>
            <h2>{t('Coming up')}</h2>
            {buckets.coming.length === 0 ? (
              <p className="muted">{t('Nothing else is scheduled this season.')}</p>
            ) : (
              <div className="card flush"><EventList events={buckets.coming} badge="soon" onDone={markDone} todayInSeason={todayInSeason} /></div>
            )}
          </section>

          {attention.length > 0 && (
            <section>
              <h2>{t('Needs attention')}</h2>
              <div className="callout warn col" style={{ alignItems: 'stretch', gap: 4 }}>
                {attention.slice(0, 6).map((w, i) => (
                  <div key={i} className="row" style={{ gap: 6 }}><AlertTriangle size={13} /><span className="small">{w}</span></div>
                ))}
                <div className="row" style={{ gap: 8, marginTop: 4 }}>
                  <button className="btn sm" onClick={() => go('rotation')}><Repeat size={13} />{' '}{t('Open crop rotation')}</button>
                  <button className="btn sm" onClick={() => go('calendar')}><CalendarDays size={13} />{' '}{t('Open calendar')}</button>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function EventList({ events, badge, onDone, todayInSeason }: { events: CalendarEvent[]; badge: 'now' | 'soon' | 'overdue'; onDone: (e: CalendarEvent, done: boolean) => void; todayInSeason: string }) {
  const badgeLabel = badge === 'now' ? t('Now') : badge === 'soon' ? t('Soon') : t('Overdue');
  const badgeClass = badge === 'overdue' ? 'badge warn' : badge === 'now' ? 'badge accent' : 'badge';
  return (
    <div>
      {events.map((e) => {
        const startIn = diffDays(todayInSeason, e.start);
        const active = startIn <= 0 && (e.end ? diffDays(todayInSeason, e.end) >= 0 : true);
        return (
          <div key={e.id} className="event">
            <input type="checkbox" checked={e.done} aria-label={t('Mark "{{title}}" done', { title: e.title })} onChange={(ev) => onDone(e, ev.target.checked)} />
            <span className="event-type" style={{ background: EVENT_COLORS[e.type] }} title={TYPE_LABELS[e.type]} />
            <div style={{ flex: 1 }}>
              <div className="event-title">
                <strong>{e.title}</strong>{' '}
                <span className="muted small">{formatDateRange(e.start, e.end)}</span>{' '}
                {badge === 'now' && !active ? <span className="badge">{t('Soon')}</span> : <span className={badgeClass}>{badgeLabel}</span>}
              </div>
              <div className="tiny muted">{TYPE_LABELS[e.type]} · {e.basis}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
