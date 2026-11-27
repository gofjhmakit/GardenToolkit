import { useState } from 'react';
import { CalendarDays, Map as MapIcon, ShieldCheck, Sprout } from 'lucide-react';
import { Dialog } from '../components/Dialog';
import { t } from '../../i18n';

interface Step {
  icon: React.ReactNode;
  title: string;
  body: string;
}

function steps(): Step[] {
  return [
    { icon: <Sprout size={22} />, title: t('Welcome to Garden Toolkit'), body: t('Plan a real garden on a scaled plan, with honest plant counts and a calendar built from your own frost dates. Nothing is uploaded — your plans live in this browser.') },
    { icon: <MapIcon size={22} />, title: t('Draw your garden'), body: t('Pick a tool in the toolbar and drag on the canvas to draw beds, paths and trees. Import a site plan or aerial photo and calibrate its scale so everything is measured in real units.') },
    { icon: <Sprout size={22} />, title: t('Add plants'), body: t('Select a bed and choose “Add plants”. The quantity for each bed’s real shape is calculated and explained, and you can override any number.') },
    { icon: <CalendarDays size={22} />, title: t('See what to do and when'), body: t('The Overview, Calendar, Harvest and Shopping tabs turn your plan into sowing and harvest dates, a seed list and a harvest log — all from your frost dates.') },
    { icon: <ShieldCheck size={22} />, title: t('Private, offline, portable'), body: t('Everything is saved automatically and works offline. Export a backup to move it to another device, and press ⌘/Ctrl-K anytime for the command palette.') },
  ];
}

export function WelcomeTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const all = steps();
  const [i, setI] = useState(0);
  if (!open) return null;
  const step = all[Math.min(i, all.length - 1)];
  const last = i >= all.length - 1;
  const close = () => { setI(0); onClose(); };
  return (
    <Dialog
      open
      title={t('Getting started')}
      onClose={close}
      initialFocus="tour-next"
      footer={
        <>
          <button className="btn ghost" onClick={close}>{t('Skip')}</button>
          <span className="spacer" />
          <button className="btn" disabled={i === 0} onClick={() => setI((n) => Math.max(0, n - 1))}>{t('Back')}</button>
          <button id="tour-next" className="btn primary" onClick={() => (last ? close() : setI((n) => n + 1))}>{last ? t('Get started') : t('Next')}</button>
        </>
      }
    >
      <div className="col" style={{ alignItems: 'center', textAlign: 'center', gap: 10, padding: '4px 8px 8px' }}>
        <div className="empty-state-icon">{step.icon}</div>
        <h2 style={{ margin: 0 }}>{step.title}</h2>
        <p className="muted" style={{ maxWidth: '46ch', margin: 0 }}>{step.body}</p>
        <div className="row" style={{ gap: 6, marginTop: 6 }} aria-hidden="true">
          {all.map((_, k) => (
            <span key={k} style={{ width: 7, height: 7, borderRadius: 999, background: k === i ? 'var(--accent)' : 'var(--border-strong)' }} />
          ))}
        </div>
      </div>
    </Dialog>
  );
}
