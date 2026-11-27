import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { t } from '../../i18n';

export interface Command {
  id: string;
  label: string;
  group: string;
  icon?: React.ReactNode;
  /** Right-aligned hint, e.g. a keyboard shortcut. */
  hint?: string;
  /** Extra search terms. */
  keywords?: string;
  run: () => void;
}

/** ⌘/Ctrl-K command palette: fuzzy-free substring search over grouped commands. */
export function CommandPalette({ open, onClose, commands }: { open: boolean; onClose: () => void; commands: Command[] }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.group} ${c.keywords ?? ''}`.toLowerCase().includes(q));
  }, [query, commands]);

  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="true"]') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, filtered]);

  if (!open) return null;

  const run = (c?: Command) => {
    if (!c) return;
    onClose();
    c.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(filtered[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(filtered.length - 1); }
  };

  let lastGroup = '';
  return (
    <div className="cmdk-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label={t('Command palette')} onKeyDown={onKeyDown}>
        <label className="cmdk-search">
          <Search size={16} />
          <input ref={inputRef} type="text" value={query} placeholder={t('Type a command or search…')} aria-label={t('Command palette')} aria-controls="cmdk-list" onChange={(e) => { setQuery(e.target.value); setActive(0); }} />
        </label>
        <div className="cmdk-list" id="cmdk-list" ref={listRef} role="listbox" aria-label={t('Commands')}>
          {filtered.length === 0 && <div className="cmdk-empty muted">{t('No matching commands')}</div>}
          {filtered.map((c, i) => {
            const header = c.group !== lastGroup ? ((lastGroup = c.group), c.group) : null;
            return (
              <div key={c.id}>
                {header && <div className="cmdk-group">{header}</div>}
                <div
                  className="cmdk-item"
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active}
                  onMouseMove={() => setActive(i)}
                  onMouseDown={(e) => { e.preventDefault(); run(c); }}
                >
                  {c.icon && <span className="cmdk-icon">{c.icon}</span>}
                  <span className="cmdk-label">{c.label}</span>
                  {c.hint && <kbd className="cmdk-hint">{c.hint}</kbd>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
