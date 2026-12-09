import { Activity, ArrowDown, ArrowUpRight, Fingerprint, FlaskConical, Layers3, Radio, ScanLine } from 'lucide-react';
import type { Navigate } from '../navigation';

export function PulseMark({ className = '' }: { className?: string }) {
  return <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 22h8l5-12 6 22 5-15 3 5h5" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

// A procedural brand illustration, never a graph of measured or simulated model results.
export function SignalCore({ compact = false }: { compact?: boolean }) {
  return <div className={`signal-core ${compact ? 'compact' : ''}`} aria-hidden="true">
    <div className="core-grid" />
    <div className="core-halo" />
    <div className="core-orbit orbit-one"><span /></div>
    <div className="core-orbit orbit-two"><span /></div>
    <div className="core-orbit orbit-three" />
    <div className="core-ring ring-one" /><div className="core-ring ring-two" /><div className="core-ring ring-three" />
    <svg className="core-contours" viewBox="0 0 400 400" fill="none">
      <defs><linearGradient id={compact ? 'signal-gradient-small' : 'signal-gradient'} x1="60" y1="90" x2="340" y2="310" gradientUnits="userSpaceOnUse"><stop stopColor="#c6f77d" stopOpacity=".1" /><stop offset=".48" stopColor="#d3ff9b" /><stop offset="1" stopColor="#65d6bd" stopOpacity=".2" /></linearGradient></defs>
      <g stroke={`url(#${compact ? 'signal-gradient-small' : 'signal-gradient'})`} strokeWidth=".8">
        {Array.from({ length: 13 }, (_, i) => <ellipse key={i} cx="200" cy="200" rx={42 + i * 7.6} ry={112 - i * 4.7} transform={`rotate(${i * 14} 200 200)`} />)}
      </g>
      <circle cx="200" cy="200" r="5" fill="#d2ff9f" />
      <path className="core-wave" d="M80 200h71l17-29 22 62 21-86 21 75 16-22h72" stroke="#d6ffa4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <div className="core-coordinate coordinate-top">PULSE / SIGNAL SYSTEM</div>
    <div className="core-coordinate coordinate-bottom">ABSTRACT VISUAL · NOT RUN DATA</div>
    {!compact && <><div className="core-label core-label-top"><span className="glyph"><ScanLine size={14} /></span><span>Observable<br /><b>by design.</b></span></div><div className="core-label core-label-bottom"><Fingerprint size={18} /><span>Every model.<br /><b>A different signature.</b></span></div></>}
  </div>;
}

export function ObservatoryHero({ onNavigate, demo }: { onNavigate: Navigate; demo: boolean }) {
  return <section className="observatory-hero" aria-label="Welcome to the PULSE observatory">
    <div className="hero-copy">
      <div className="hero-kicker"><span className="signal-dot" /> THE MODEL OBSERVATORY <span className="edition-label">/ 01</span></div>
      <h2>Beyond the hype.<br />Into the <span>evidence.</span></h2>
      <p>A clearer lens on AI. Explore model behavior, design deliberate benchmarks, and find the signal in every response.</p>
      <div className="hero-actions"><button className="button primary" onClick={() => onNavigate('benchmarks')}>{demo ? 'Explore the lab' : 'Open Benchmark Lab'}<ArrowUpRight size={17} /></button><button className="button ghost" onClick={() => onNavigate('advanced', 'Methodology')}>How PULSE thinks <ArrowDown size={15} /></button></div>
      <div className="hero-footnote"><Radio size={13} />{demo ? 'Interactive interface preview · no model calls' : 'Evidence comes from your configured workspace'}</div>
    </div>
    <SignalCore />
    <div className="hero-rail"><span><Layers3 size={13} /> ONE WORKSPACE</span><span><FlaskConical size={13} /> REPRODUCIBLE CONDITIONS</span><span><Activity size={13} /> OBSERVABLE BEHAVIOR</span><b>LESS ASSUMPTION. MORE SIGNAL.<ArrowUpRight size={13} /></b></div>
  </section>;
}
