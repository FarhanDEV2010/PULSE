import { ArrowUpRight, Github, Heart, MessageCircle, Star, Languages } from 'lucide-react';
import { isDemo } from '../config';
import { useLanguage } from '../i18n';
import { Modal } from './Modal';
import { PulseMark } from './Observatory';

export function WelcomeModal({ onClose }: { onClose: () => void }) {
  const { language, toggleLanguage, t } = useLanguage();
  return <Modal title={t('Meet PULSE. Meet the maker.')} eyebrow={t('AN INDEPENDENT, OPEN-SOURCE PROJECT')} onClose={onClose} className="welcome-modal" wide headerAction={<button className="language-switch" onClick={toggleLanguage} aria-label={language === 'en' ? 'تغییر زبان به فارسی' : 'Switch language to English'}><Languages size={15} /><span lang={language === 'en' ? 'fa' : 'en'}>{language === 'en' ? 'فارسی' : 'English'}</span></button>}>
    <div className="welcome-panel">
      <section className="welcome-intro">
        <div className="welcome-kicker"><PulseMark /><span>{t('A LITTLE CONTEXT BEFORE YOU EXPLORE')}</span></div>
        <h3 tabIndex={-1} data-autofocus>{t('Built with curiosity.')}<br /><span>{t('Better with you.')}</span></h3>
        <p>{t('An independent model observatory. Ask better questions about AI. Keep the evidence in view.')}</p>
        <div className="welcome-boundary"><span className="outline-badge">{t(isDemo ? 'FRONTEND PREVIEW' : 'LOCAL WORKSPACE')}</span><b>{t(isDemo ? 'A real interface. Not a connected backend.' : 'Your workspace. Your backend.')}</b><p>{t(isDemo ? 'Explore the interface, not a live analysis service. No model calls, saved data, or credentials.' : 'This edition uses your configured backend. Provider requests happen only when you launch an experiment or explicitly check a connection.')}</p></div>
        <button className="button primary welcome-enter" onClick={onClose}>{t('Explore PULSE')}<ArrowUpRight size={17} /></button>
        <span className="welcome-no-gate">{t('No sign-up. No follow required. Just explore.')}</span>
      </section>
      <section className="welcome-maker" aria-label={t('About the maker')}>
        <div className="maker-cover" aria-hidden="true"><div className="maker-orbits"><i /><i /><i /><span>F<span>✳</span></span></div><span className="maker-cover-label">FARHAN / INDEPENDENT BUILDER</span></div>
        <div className="maker-copy"><span className="eyebrow">{t('BEHIND THE PROJECT')}</span><h3 dir="ltr">Farhan<span>DEV</span>2010<ArrowUpRight size={18} /></h3><p>{t('The maker behind PULSE. Building in the open, one thoughtful iteration at a time.')}</p><a className="maker-profile" href="https://github.com/FarhanDEV2010" target="_blank" rel="noopener noreferrer"><Github size={16} /><span dir="ltr">github.com/FarhanDEV2010</span><ArrowUpRight size={14} /><span className="sr-only">{t('(opens in a new tab)')}</span></a></div>
        <div className="maker-support">
          <span className="eyebrow">{t('HELP SHAPE WHAT COMES NEXT')}</span>
          <p>{t('If PULSE is useful, a star helps others find it. Follow the build or share an idea.')}</p>
          <a className="button support-cta star-support" href="https://github.com/FarhanDEV2010/PULSE" target="_blank" rel="noopener noreferrer">
            <span className="support-icon" aria-hidden="true"><Star size={19} /></span>
            <span className="support-cta-copy"><strong>{t('Star PULSE on GitHub')}</strong><small>{t('A little star. A real boost.')}</small></span>
            <ArrowUpRight className="support-arrow" size={17} aria-hidden="true" /><span className="sr-only">{t('(opens in a new tab)')}</span>
          </a>
          <a className="button support-cta x-follow" href="https://x.com/Farhan_8947" target="_blank" rel="noopener noreferrer">
            <span className="support-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l7.7-8.8L.8 2h6.5l4.5 6.8L18.9 2ZM17.8 20h1.7L6.2 3.9H4.4L17.8 20Z" /></svg></span>
            <span className="support-cta-copy"><strong>{t('Follow on X')} <bdi>@Farhan_8947</bdi></strong><small>{t('Builds, ideas & behind the scenes.')}</small></span>
            <ArrowUpRight className="support-arrow" size={17} aria-hidden="true" /><span className="sr-only">{t('(opens in a new tab)')}</span>
          </a>
          <a className="text-button maker-feedback" href="https://github.com/FarhanDEV2010/PULSE/issues" target="_blank" rel="noopener noreferrer"><MessageCircle size={14} />{t('Ideas, feedback & constructive critique')}<ArrowUpRight size={13} /><span className="sr-only">{t('(opens in a new tab)')}</span></a>
        </div>
      </section>
    </div>
    <div className="welcome-foot"><span><Heart size={13} />{t('Independent by design. Open by choice.')}</span><bdi>PULSE / 01</bdi></div>
  </Modal>;
}
