import { useId } from 'react';
import { useT } from '../i18n';
import { Activity, ArrowDown, ArrowUpRight, Fingerprint, FlaskConical, Layers3, Radio, ScanLine } from 'lucide-react';
import type { Navigate } from '../navigation';

export function PulseMark({ className = '' }: { className?: string }) {
  return <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 22h8l5-12 6 22 5-15 3 5h5" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

// A procedural brand illustration, never a graph of measured or simulated model results.
export function SignalCore({ compact = false }: { compact?: boolean }) { const t = useT();
  const gradientId = useId();
  return <div className={`signal-core ${compact ? 'compact' : ''}`} aria-hidden="true">
    <div className="core-grid" />
    <div className="core-halo" />
    <div className="core-orbit orbit-one"><span /></div>
    <div className="core-orbit orbit-two"><span /></div>
    <div className="core-orbit orbit-three" />
    <div className="core-ring ring-one" /><div className="core-ring ring-two" /><div className="core-ring ring-three" />
    <svg className="core-contours" viewBox="0 0 400 400" fill="none">
      <defs><linearGradient id={gradientId} x1="60" y1="90" x2="340" y2="310" gradientUnits="userSpaceOnUse"><stop className="signal-gradient-edge" /><stop offset=".48" className="signal-gradient-center" /><stop offset="1" className="signal-gradient-end" /></linearGradient></defs>
      <g stroke={`url(#${gradientId})`} strokeWidth=".85">
        {Array.from({ length: 13 }, (_, i) => <ellipse key={i} cx="200" cy="200" rx={42 + i * 7.6} ry={112 - i * 4.7} transform={`rotate(${i * 14} 200 200)`} />)}
      </g>
      <circle className="core-center" cx="200" cy="200" r="4" />
    </svg>
    <svg className="core-signal" viewBox="0 0 400 400" fill="none">
      <path className="core-wave-track" d="M60 200h65l15-12 13 26 20-52 23 76 23-91 21 70 15-17h85" pathLength="100" />
      <path className="core-wave" d="M60 200h65l15-12 13 26 20-52 23 76 23-91 21 70 15-17h85" pathLength="100" />
    </svg>
    <div className="core-coordinate coordinate-top">{t("PULSE / SIGNAL SYSTEM")}</div>
    <div className="core-coordinate coordinate-bottom">{t("ABSTRACT VISUAL · NOT RUN DATA")}</div>
    {!compact && <><div className="core-label core-label-top"><span className="glyph"><ScanLine size={14} /></span><span>{t("Observable")}<br /><b>{t("by design.")}</b></span></div><div className="core-label core-label-bottom"><Fingerprint size={18} /><span>{t("Every model.")}<br /><b>{t("A different signature.")}</b></span></div></>}
  </div>;
}

export function ObservatoryHero({ onNavigate, demo }: { onNavigate: Navigate; demo: boolean }) { const t = useT();
  return <section className="observatory-hero" aria-label={t("Welcome to the PULSE observatory")}>
    <div className="hero-copy">
      <div className="hero-kicker"><span className="signal-dot" /> {t("THE MODEL OBSERVATORY")} <span className="edition-label">/ 01</span></div>
      <h2>{t("Beyond the hype.")}<br />{t("Into the")} <span>{t("evidence.")}</span></h2>
      <p>{t("A clearer lens on AI. Explore model behavior, design deliberate benchmarks, and find the signal in every response.")}</p>
      <div className="hero-actions"><button className="button primary" onClick={() => onNavigate('benchmarks')}>{demo ? t("Explore the lab") : t("Open Benchmark Lab")}<ArrowUpRight size={17} /></button><button className="button ghost" onClick={() => onNavigate('advanced', 'Methodology')}>{t("How PULSE thinks")} <ArrowDown size={15} /></button></div>
      <div className="hero-footnote"><Radio size={13} />{demo ? t("Interactive interface preview · no model calls") : t("Evidence comes from your configured workspace")}</div>
    </div>
    <SignalCore />
    <div className="hero-rail"><span><Layers3 size={13} /> {t("ONE WORKSPACE")}</span><span><FlaskConical size={13} /> {t("REPRODUCIBLE CONDITIONS")}</span><span><Activity size={13} /> {t("OBSERVABLE BEHAVIOR")}</span><b>{t("LESS ASSUMPTION. MORE SIGNAL.")}<ArrowUpRight size={13} /></b></div>
  </section>;
}
