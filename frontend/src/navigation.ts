import type { Activity } from 'lucide-react';
import { Activity as ActivityIcon, BrainCircuit, CircleGauge, FlaskConical, GitCompareArrows, Globe2, History, Layers3, ListChecks, Network, ScanLine, Settings2, ShieldCheck, Sparkles, Swords, Wallet, Workflow } from 'lucide-react';

export type View = 'overview' | 'providers' | 'models' | 'benchmarks' | 'dna' | 'experiments' | 'advanced';
export type Navigate = (view: View, name?: string) => void;
export type NavigationItem = { id: View; label: string; icon: typeof Activity; group: string; description: string };

export const navigation: NavigationItem[] = [
  { id: 'overview', label: 'Overview', icon: CircleGauge, group: 'Workspace', description: 'Your model observatory' },
  { id: 'providers', label: 'Providers', icon: Network, group: 'Workspace', description: 'The connections behind your models' },
  { id: 'models', label: 'Models', icon: BrainCircuit, group: 'Workspace', description: 'A registry built for comparison' },
  { id: 'benchmarks', label: 'Benchmark Lab', icon: FlaskConical, group: 'Evaluate', description: 'Turn questions into evidence' },
  { id: 'dna', label: 'Model DNA', icon: ActivityIcon, group: 'Evaluate', description: 'A profile of observable behavior' },
  { id: 'experiments', label: 'Experiment history', icon: ListChecks, group: 'Evaluate', description: 'Every run, in context' },
  { id: 'advanced', label: 'Intelligence surfaces', icon: Layers3, group: 'Explore', description: 'A closer look at your evidence' },
];

export const intelligenceNavigation = [
  { name: 'Persian Benchmark', icon: Globe2, description: 'Design Persian cases, normalization rules, and reference contracts.' },
  { name: 'Response Diff', icon: GitCompareArrows, description: 'Inspect paired responses through literal, lexical, and JSON differences.' },
  { name: 'Blind Arena', icon: Swords, description: 'Understand the blind A/B review, vote, and identity-reveal protocol.' },
  { name: 'AI Autopsy', icon: ScanLine, description: 'Separate stored failure evidence from unverified explanations.' },
  { name: 'Cost Optimizer', icon: Wallet, description: 'Explore quality, latency, and cost policies with explicit assumptions.' },
  { name: 'Regression Monitor', icon: History, description: 'Check snapshot compatibility before interpreting a change.' },
  { name: 'Community', icon: Workflow, description: 'Review privacy and reproducibility before any future publication.' },
  { name: 'Settings', icon: Settings2, description: 'Workspace access and appearance boundaries.' },
];

export const evidencePrinciples = [
  { icon: ScanLine, title: 'Observe', description: 'Look at what the model actually returned.' },
  { icon: ShieldCheck, title: 'Compare', description: 'Keep prompts and conditions in context.' },
  { icon: Sparkles, title: 'Understand', description: 'Let the evidence speak. Keep uncertainty visible.' },
];
