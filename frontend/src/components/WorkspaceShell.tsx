import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, ArrowUpRight, ChevronRight, Command, Github, Info, Languages, Menu, Moon, MoveUpRight, Pause, Play, Search, Settings2, ShieldCheck, Sun, X } from 'lucide-react';
import { DEMO_NOTICE, isDemo } from '../config';
import { translateValue, useLanguage, useT } from '../i18n';
import { intelligenceNavigation, navigation, type Navigate, type View } from '../navigation';
import { CommandMenu } from './CommandMenu';
import { Modal } from './Modal';
import { PulseMark } from './Observatory';
import { WelcomeModal } from './WelcomeModal';

export function WorkspaceShell({ view, advancedName, onNavigate, onAccess, children }: { view: View; advancedName: string; onNavigate: Navigate; onAccess: () => void; children: ReactNode }) { const t = useT();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [paused, setPaused] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(isDemo);
  const { language, toggleLanguage } = useLanguage();
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const previousView = useRef(`${view}-${advancedName}`);
  const title = advancedName || navigation.find(item => item.id === view)?.label || 'Overview';
  const shownTitle = translateValue(title, language);
  const navigate: Navigate = (next, name) => {
    onNavigate(next, name);
    setMobileOpen(false);
  };

  useEffect(() => {
    document.title = `PULSE — ${shownTitle}`;
    const current = `${view}-${advancedName}`;
    if (previousView.current === current) return;
    previousView.current = current;
    window.scrollTo({ top: 0, behavior: 'instant' });
    const heading = document.querySelector<HTMLElement>('#workspace-content h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [view, advancedName, title, shownTitle]);
  // Theme, language, motion and introduction visibility stay in React memory.
  // A fresh visit shows the introduction again without touching browser storage.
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
    <a className="skip-link" href="#workspace-content">{t("Skip to content")}</a>
    <aside ref={sidebar} id="workspace-navigation" className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label={t("Workspace navigation")}>
      <div className="brand"><button className="brand-home" aria-label={t("PULSE home")} onClick={() => navigate('overview')}><span className="brand-mark"><PulseMark /></span><span><b>PULSE<span className="brand-period" aria-hidden="true">✳</span></b><small>{t("THE MODEL OBSERVATORY")}</small></span></button><button className="icon-button close-mobile" onClick={() => setMobileOpen(false)} aria-label={t("Close navigation")}><X size={19} /></button></div>
      <div className="workspace-switch"><span className="workspace-symbol"><Activity size={16} /></span><span><b>{isDemo ? t("The observatory") : t("Personal workspace")}</b><small>{isDemo ? t("Interactive preview") : t("Local · single workspace")}</small></span><span className="workspace-initial">01</span></div>
      <nav aria-label={t("Primary navigation")}>{['Workspace', 'Evaluate', 'Explore'].map(group => <div className="nav-group" key={group}><span className="nav-label">{t(group)}</span>{navigation.filter(item => item.group === group).map(item => {
        const Icon = item.icon; const active = view === item.id && !advancedName;
        return <button key={item.id} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.id)}><Icon size={18} /><span>{t(item.label)}</span>{active && <span className="nav-active-dot" aria-hidden="true" />}</button>;
      })}</div>)}
        <div className="nav-group intelligence-group"><span className="nav-label">{t("Intelligence")} <span className="nav-label-badge">{t("EXPLORING")}</span></span>{intelligenceNavigation.filter(item => item.name !== 'Settings').map(({ name, icon: Icon }) => <button key={name} className={`nav-item ${advancedName === name ? 'active' : ''}`} aria-current={advancedName === name ? 'page' : undefined} onClick={() => navigate('advanced', name)}><Icon size={17} /><span>{t(name)}</span></button>)}</div>
      </nav>
      <div className="sidebar-bottom"><button className="sidebar-manifesto" onClick={() => navigate('advanced', 'Methodology')}><span className="manifesto-mark"><PulseMark /></span><b>{t("Less noise.")}<br />{t("More signal.")}</b><span>{t("Built around evidence.")}<ArrowUpRight size={14} /></span></button><div className="sidebar-utilities"><button className={`nav-item ${advancedName === 'Settings' ? 'active' : ''}`} aria-current={advancedName === 'Settings' ? 'page' : undefined} onClick={() => navigate('advanced', 'Settings')}><Settings2 size={17} /><span>{t("Settings")}</span></button><a className="nav-item" href="https://github.com/FarhanDEV2010/PULSE" target="_blank" rel="noreferrer"><Github size={17} /><span>{t("Source code")}</span><MoveUpRight size={13} /></a></div><div className="version"><span><i />{isDemo ? t("STATIC PREVIEW") : t("LOCAL WORKSPACE")}</span><span>v0.1.0</span></div></div>
    </aside>
    {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label={t("Dismiss navigation overlay")} tabIndex={-1} />}
    <div className="main-shell" inert={mobileOpen}>
      <header className="topbar"><div className="topbar-left"><button ref={menuButton} className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label={t("Open navigation")} aria-expanded={mobileOpen} aria-controls="workspace-navigation"><Menu size={21} /></button><div className="crumb"><span className="crumb-home"><PulseMark /></span><span>{isDemo ? t("Observatory") : t("Workspace")}</span><ChevronRight size={13} /><strong>{shownTitle}</strong></div></div><div className="topbar-actions"><button className="search-trigger" onClick={() => setCommandOpen(true)} aria-label={t("Search navigation")}><Search size={16} /><span>{t("Jump to...")}</span><kbd><Command size={10} /> K</kbd></button>{!isDemo && <button className="text-button access-button" onClick={onAccess}><ShieldCheck size={14} />{t("Workspace access")}</button>}<span className={`live-dot ${isDemo ? 'demo-status' : ''}`}><i />{isDemo ? t("Preview mode") : t("Local workspace")}</span><div className="toolbar-divider" />        <button className="icon-button language-trigger" aria-label={language === 'en' ? 'تغییر زبان به فارسی' : t("Switch language to English")} onClick={toggleLanguage}><Languages size={16} /><span>{language === 'en' ? 'فا' : 'EN'}</span></button>
        <button className="icon-button motion-toggle" aria-label={paused ? t("Resume animations") : t("Pause animations")} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? <Play size={16} /> : <Pause size={16} />}</button><button className="icon-button theme-toggle" aria-label={theme === 'dark' ? t("Switch to light theme") : t("Switch to dark theme")} onClick={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><button className="avatar" aria-label={t("Open workspace settings")} onClick={() => navigate('advanced', 'Settings')}>P</button></div></header>
      <main className="page-wrap" id="workspace-content" tabIndex={-1}>
        {isDemo && <div className="demo-notice" role="note" aria-label={t("Demo limitations")}><span className="demo-label"><span className="demo-indicator" /> {t("INTERFACE PREVIEW")}</span><p><strong>{t("Backend is not deployed.")}</strong> {t("No API requests, saved data, or credentials.")}</p><button onClick={() => setDetailsOpen(true)} aria-label={t("About this demo")}><Info size={14} /><span>{t("What am I exploring?")}</span><ArrowUpRight size={13} /></button></div>}
        <div className="page-scene" key={`${view}-${advancedName}`}>{children}</div>
        <div className="footer-maker"><button className="maker-intro-button" onClick={() => setWelcomeOpen(true)}><Info size={13} />{t('About PULSE & the maker')}<ArrowUpRight size={13} /></button></div>
        <footer className="workspace-footer"><span><PulseMark />PULSE <span className="footer-dot">/</span> {t("An independent lens on AI.")}</span><span>{isDemo ? t("Frontend only. Evidence never fabricated.") : t("Measure carefully. Interpret honestly.")}<span className="footer-dot">✳</span><a className="font-license" href={`${import.meta.env.BASE_URL}licenses/manrope-OFL.txt`} target="_blank" rel="noreferrer">{t("Font license")}</a><a className="font-license" href={`${import.meta.env.BASE_URL}licenses/vazirmatn-OFL.txt`} target="_blank" rel="noreferrer">{t("Vazirmatn license")}</a></span></footer>
      </main>
    </div>
    {welcomeOpen && <WelcomeModal onClose={() => setWelcomeOpen(false)} />}{commandOpen && <CommandMenu onNavigate={navigate} onClose={() => setCommandOpen(false)} />}
    {isDemo && detailsOpen && <Modal title={t("A window into PULSE")} onClose={() => setDetailsOpen(false)}><div className="demo-details"><span className="detail-emblem"><Info size={28} /></span><h3>{t("A real interface.")}<br />{t("Not a live workspace.")}</h3><p>{t(DEMO_NOTICE)}</p><ul><li>{t("Explore the navigation, design, and measurement methodology.")}</li><li>{t("No inference providers, database, or Python API are connected.")}</li><li>{t("Visual illustrations are conceptual, not model performance data.")}</li><li>{t("Do not enter workspace tokens or provider keys here.")}</li></ul><button className="button primary" onClick={() => setDetailsOpen(false)}>{t("Got it. Let’s explore.")}<ArrowUpRight size={16} /></button></div></Modal>}
  </div>;
}
