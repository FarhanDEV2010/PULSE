import { translateValue, useT } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CornerDownLeft, Search } from 'lucide-react';
import { intelligenceNavigation, navigation, type Navigate } from '../navigation';
import { Modal } from './Modal';

export function CommandMenu({ onNavigate, onClose }: { onNavigate: Navigate; onClose: () => void }) { const t = useT();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const entries = [
    ...navigation.map(item => ({ ...item, name: undefined as string | undefined })),
    ...intelligenceNavigation.map(item => ({ id: 'advanced' as const, label: item.name, name: item.name, icon: item.icon, group: 'Intelligence', description: item.description })),
    { id: 'advanced' as const, label: 'Methodology', name: 'Methodology', icon: Search, group: 'About', description: 'How PULSE handles evidence' },
  ].filter(item => `${item.label} ${item.description} ${translateValue(item.label, 'fa')} ${translateValue(item.description, 'fa')}`.toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').includes(query.toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').trim()));
  const go = (index: number) => {
    const entry = entries[index];
    if (!entry) return;
    onNavigate(entry.id, entry.name);
    onClose();
  };
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { document.getElementById(`command-result-${selected}`)?.scrollIntoView?.({ block: 'nearest' }); }, [selected, query]);
  return <Modal title={t("Jump to a surface")} onClose={onClose}>
    <div className="command-search"><Search size={19} /><input ref={input} role="combobox" aria-expanded="true" aria-controls="command-results" aria-autocomplete="list" aria-activedescendant={entries[selected] ? `command-result-${selected}` : undefined} aria-label={t("Find a page")} autoComplete="off" placeholder={t("Where do you want to go?")} value={query} onChange={event => { setQuery(event.target.value); setSelected(0); }} onKeyDown={event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); setSelected(value => Math.max(0, Math.min(value + 1, entries.length - 1))); }
      if (event.key === 'ArrowUp') { event.preventDefault(); setSelected(value => Math.max(value - 1, 0)); }
      if (event.key === 'Enter') { event.preventDefault(); go(selected); }
    }} /></div>
    <div className="command-results" id="command-results" role="listbox" aria-label={t("Navigation results")}>{entries.length ? entries.map((entry, index) => {
      const Icon = entry.icon;
      return <button id={`command-result-${index}`} role="option" aria-selected={selected === index} tabIndex={-1} className={`command-result ${selected === index ? 'selected' : ''}`} key={entry.label} onClick={() => go(index)} onMouseEnter={() => setSelected(index)}><span className="command-icon"><Icon size={18} /></span><span><b>{t(entry.label)}</b><small>{t(entry.description)}</small></span><ArrowUpRight size={16} /></button>;
    }) : <div className="command-empty">{t("No surfaces found. Try “models” or “lab”.")}</div>}</div>
    <div className="command-footer"><span>{t("↑ ↓ to navigate")}</span><span><CornerDownLeft size={12} /> {t("to open")}</span><kbd>esc</kbd><span>{t("to close")}</span><span className="command-private">{t("Navigation only · nothing is sent")}</span></div>
  </Modal>;
}
