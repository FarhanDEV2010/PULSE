import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, ArrowUpRight, ChevronRight, Command, Github, Info, Menu, Moon, MoveUpRight, Pause, Play, Search, Settings2, ShieldCheck, Sun, X } from 'lucide-react';
import { DEMO_NOTICE, isDemo } from '../config';
import { intelligenceNavigation, navigation, type Navigate, type View } from '../navigation';
import { CommandMenu } from './CommandMenu';
import { Modal } from './Modal';
import { PulseMark } from './Observatory';

export function WorkspaceShell({ view, advancedName, onNavigate, onAccess, children }: { view: View; advancedName: string; onNavigate: Navigate; onAccess: () => void; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [paused, setPaused] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const previousView = useRef(`${view}-${advancedName}`);
  const title = advancedName || navigation.find(item => item.id === view)?.label || 'Overview';
  const navigate: Navigate = (next, name) => {
    onNavigate(next, name);
    setMobileOpen(false);
  };

  useEffect(() => {
    document.title = `PULSE — ${title}`;
    const current = `${view}-${advancedName}`;
    if (previousView.current === current) return;
    previousView.current = current;
    window.scrollTo({ top: 0, behavior: 'instant' });
    const heading = document.querySelector<HTMLElement>('#workspace-content h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [view, advancedName, title]);
  useEffect(() => { document.documentElement.dataset.theme = theme; return () => { delete document.documentElement.dataset.theme; }; }, [theme]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        // Do not stack a command dialog over a form or the mobile focus trap.
        if (mobileOpen || (document.querySelector('dialog[open]') && !commandOpen)) return;
        setCommandOpen(value => !value);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [mobileOpen, commandOpen]);
  useEffect(() => {
    // A resize must not leave a desktop workspace inert behind an invisible drawer.
    if (!window.matchMedia) return;
    const media = window.matchMedia('(min-width: 781px)');
    const closeOnDesktop = () => { if (media.matches) setMobileOpen(false); };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const element = sidebar.current;
    const focusables = () => Array.from(element?.querySelectorAll<HTMLElement>('button, a[href]') || []).filter(item => item.getClientRects().length > 0);
    focusables()[0]?.focus();
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileOpen(false); }
      if (event.key !== 'Tab') return;
      const items = focusables(); const first = items[0]; const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', handler);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handler); menuButton.current?.focus(); };
  }, [mobileOpen]);

  return <div className={`app-shell ${paused ? 'motion-paused' : ''}`}>
    <a className="skip-link" href="#workspace-content">Skip to content</a>
    <aside ref={sidebar} id="workspace-navigation" className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Workspace navigation">
      <div className="brand"><button className="brand-home" aria-label="PULSE home" onClick={() => navigate('overview')}><span className="brand-mark"><PulseMark /></span><span><b>PULSE<span className="brand-period" aria-hidden="true">✳</span></b><small>THE MODEL OBSERVATORY</small></span></button><button className="icon-button close-mobile" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={19} /></button></div>
      <div className="workspace-switch"><span className="workspace-symbol"><Activity size={16} /></span><span><b>{isDemo ? 'The observatory' : 'Personal workspace'}</b><small>{isDemo ? 'Interactive preview' : 'Local · single workspace'}</small></span><span className="workspace-initial">01</span></div>
      <nav aria-label="Primary navigation">{['Workspace', 'Evaluate', 'Explore'].map(group => <div className="nav-group" key={group}><span className="nav-label">{group}</span>{navigation.filter(item => item.group === group).map(item => {
        const Icon = item.icon; const active = view === item.id && !advancedName;
        return <button key={item.id} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.id)}><Icon size={18} /><span>{item.label}</span>{active && <span className="nav-active-dot" aria-hidden="true" />}</button>;
      })}</div>)}
        <div className="nav-group intelligence-group"><span className="nav-label">Intelligence <span className="nav-label-badge">EXPLORING</span></span>{intelligenceNavigation.filter(item => item.name !== 'Settings').map(({ name, icon: Icon }) => <button key={name} className={`nav-item ${advancedName === name ? 'active' : ''}`} aria-current={advancedName === name ? 'page' : undefined} onClick={() => navigate('advanced', name)}><Icon size={17} /><span>{name}</span></button>)}</div>
      </nav>
      <div className="sidebar-bottom"><button className="sidebar-manifesto" onClick={() => navigate('advanced', 'Methodology')}><span className="manifesto-mark"><PulseMark /></span><b>Less noise.<br />More signal.</b><span>Built around evidence.<ArrowUpRight size={14} /></span></button><div className="sidebar-utilities"><button className={`nav-item ${advancedName === 'Settings' ? 'active' : ''}`} aria-current={advancedName === 'Settings' ? 'page' : undefined} onClick={() => navigate('advanced', 'Settings')}><Settings2 size={17} /><span>Settings</span></button><a className="nav-item" href="https://github.com/FarhanDEV2010/PULSE" target="_blank" rel="noreferrer"><Github size={17} /><span>Source code</span><MoveUpRight size={13} /></a></div><div className="version"><span><i />{isDemo ? 'STATIC PREVIEW' : 'LOCAL WORKSPACE'}</span><span>v0.1.0</span></div></div>
    </aside>
    {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Dismiss navigation overlay" tabIndex={-1} />}
    <div className="main-shell" inert={mobileOpen}>
      <header className="topbar"><div className="topbar-left"><button ref={menuButton} className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="workspace-navigation"><Menu size={21} /></button><div className="crumb"><span className="crumb-home"><PulseMark /></span><span>{isDemo ? 'Observatory' : 'Workspace'}</span><ChevronRight size={13} /><strong>{title}</strong></div></div><div className="topbar-actions"><button className="search-trigger" onClick={() => setCommandOpen(true)} aria-label="Search navigation"><Search size={16} /><span>Jump to...</span><kbd><Command size={10} /> K</kbd></button>{!isDemo && <button className="text-button access-button" onClick={onAccess}><ShieldCheck size={14} />Workspace access</button>}<span className={`live-dot ${isDemo ? 'demo-status' : ''}`}><i />{isDemo ? 'Preview mode' : 'Local workspace'}</span><div className="toolbar-divider" /><button className="icon-button motion-toggle" aria-label={paused ? 'Resume animations' : 'Pause animations'} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? <Play size={16} /> : <Pause size={16} />}</button><button className="icon-button" aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><button className="avatar" aria-label="Open workspace settings" onClick={() => navigate('advanced', 'Settings')}>P</button></div></header>
      <main className="page-wrap" id="workspace-content" tabIndex={-1}>
        {isDemo && <div className="demo-notice" role="note" aria-label="Demo limitations"><span className="demo-label"><span className="demo-indicator" /> INTERFACE PREVIEW</span><p><strong>Backend is not deployed.</strong> No API requests, saved data, or credentials.</p><button onClick={() => setDetailsOpen(true)} aria-label="About this demo"><Info size={14} /><span>What am I exploring?</span><ArrowUpRight size={13} /></button></div>}
        <div className="page-scene" key={`${view}-${advancedName}`}>{children}</div>
        <footer className="workspace-footer"><span><PulseMark />PULSE <span className="footer-dot">/</span> An independent lens on AI.</span><span>{isDemo ? 'Frontend only. Evidence never fabricated.' : 'Measure carefully. Interpret honestly.'}<span className="footer-dot">✳</span><a className="font-license" href={`${import.meta.env.BASE_URL}licenses/manrope-OFL.txt`} target="_blank" rel="noreferrer">Font license</a></span></footer>
      </main>
    </div>
    {commandOpen && <CommandMenu onNavigate={navigate} onClose={() => setCommandOpen(false)} />}
    {detailsOpen && <Modal title="A window into PULSE" onClose={() => setDetailsOpen(false)}><div className="demo-details"><span className="detail-emblem"><Info size={28} /></span><h3>A real interface.<br />Not a live workspace.</h3><p>{DEMO_NOTICE}</p><ul><li>Explore the navigation, design, and measurement methodology.</li><li>No inference providers, database, or Python API are connected.</li><li>Visual illustrations are conceptual, not model performance data.</li><li>Do not enter workspace tokens or provider keys here.</li></ul><button className="button primary" onClick={() => setDetailsOpen(false)}>Got it. Let’s explore.<ArrowUpRight size={16} /></button></div></Modal>}
  </div>;
}
