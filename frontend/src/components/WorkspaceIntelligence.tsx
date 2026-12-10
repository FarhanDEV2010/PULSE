import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowUpRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { useLanguage, useT } from '../i18n';
import { api } from '../services/api';
import type { Experiment, Run } from '../types/api';
import type { ArenaSession, ComparisonPair, OptimizerInput, Summary } from '../types/analysis';
import { intelligenceNavigation, type Navigate } from '../navigation';
import { IntelligenceSurface } from './IntelligenceSurface';

// Analysis reads only persisted workspace evidence. No inference, automatic mutations,
// background monitor, browser storage, HTML rendering or external service is used here.
const observed = { retry: false, refetchInterval: false as const, refetchOnWindowFocus: false, refetchOnReconnect: false, refetchOnMount: false };
const terminal = (exp: Experiment) => ['completed', 'completed_with_errors', 'failed', 'cancelled'].includes(exp.status);
const suiteName = (exp: Experiment) => typeof exp.execution_parameters.suite_name === 'string' ? exp.execution_parameters.suite_name : '';
function useNumbers() {
  const { language } = useLanguage();
  return (value: number | null | undefined, suffix = '') => value == null ? '—' : value.toLocaleString(language === 'fa' ? 'fa-IR' : 'en-US', { maximumSignificantDigits: 6 }) + suffix;
}
function Note({ children }: { children: ReactNode }) { return <p className="evidence-note"><ShieldCheck size={16} aria-hidden="true" />{children}</p>; }
function ErrorMessage({ error }: { error: Error | null }) { const t = useT(); return error ? <div className="error-box" role="alert"><AlertTriangle size={17} /><div><b>{t('Could not load this surface')}</b><p>{t(error.message)}</p></div></div> : null; }
function Empty({ children }: { children: ReactNode }) { return <p className="evidence-empty" role="status">{children}</p>; }
function Text({ text }: { text: string | null | undefined }) { const t = useT(); return <pre className="evidence-text" dir="auto">{text ?? t('No stored text')}</pre>; }
function Metrics({ summary }: { summary: Summary }) { const t = useT(); const number = useNumbers(); return <dl className="evidence-metrics">
  <div><dt>{t('Observed runs')}</dt><dd>{number(summary.observed_runs)}</dd></div>
  <div><dt>{t('Mean score')}</dt><dd>{number(summary.mean_score)}</dd></div>
  <div><dt>{t('Success rate')}</dt><dd>{number(summary.success_rate == null ? null : summary.success_rate * 100, '%')}</dd></div>
  <div><dt>{t('Mean latency')}</dt><dd>{number(summary.mean_latency_ms, t(' ms'))}</dd></div>
  <div><dt>{t('Estimated cost (USD)')}</dt><dd>{number(summary.total_estimated_cost)}</dd></div>
</dl>; }
function ExperimentPicker({ value, onChange, children }: { value: string; onChange: (value: string) => void; children?: ReactNode }) {
  const t = useT();
  const q = useQuery({ queryKey: ['experiments'], queryFn: api.experiments, ...observed });
  return <section className="panel evidence-controls"><label className="field"><span>{t('Stored experiment')}</span><select value={value} onChange={e => onChange(e.target.value)}>
    <option value="">{t('Select experiment…')}</option>{q.data?.filter(terminal).map(exp => <option key={exp.id} value={exp.id}>{exp.id.slice(0, 12)} · {suiteName(exp)} · {t(exp.status.replaceAll('_', ' '))}</option>)}
  </select></label><button className="button secondary" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCw size={14} />{t('Refresh experiments')}</button>
    {q.isLoading && <p role="status">{t('Loading evidence…')}</p>}<ErrorMessage error={q.error} />
    {q.data && !q.data.filter(terminal).length && <Empty>{t('No finished experiments. Run a small benchmark first.')}</Empty>}{children}
  </section>;
}
function useExperiment(id: string) { return useQuery({ queryKey: ['experiment', id], queryFn: () => api.experiment(id), enabled: !!id, ...observed }); }
function ModelPicker({ experiment, value, label, onChange }: { experiment: Experiment; value: string; label: string; onChange: (id: string) => void }) {
  const t = useT(); const models = [...new Map(experiment.runs.map(run => [run.model_id, run.model_name])).entries()];
  return <label className="field"><span>{label}</span><select value={value} onChange={e => onChange(e.target.value)}><option value="">{t('Select model…')}</option>{models.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>;
}

function ComparisonView() {
  const t = useT(); const number = useNumbers();
  const [id, setId] = useState(''); const [a, setA] = useState(''); const [b, setB] = useState(''); const [pairIndex, setPairIndex] = useState('0');
  const detail = useExperiment(id);
  const comparison = useQuery({ queryKey: ['comparison', id, a, b], queryFn: () => api.compare(id, [Number(a), Number(b)]), enabled: false, ...observed });
  const pair = comparison.data?.comparisons[Number(pairIndex)];
  return <div className="evidence-workbench" data-connected-surface="diff">
    <Note>{t('Uses stored responses only. Comparing does not send prompts to a provider.')}</Note>
    <ExperimentPicker value={id} onChange={value => { setId(value); setA(''); setB(''); setPairIndex('0'); }} />
    {detail.isFetching && <Empty>{t('Loading evidence…')}</Empty>}<ErrorMessage error={detail.error} />
    {detail.data && <form className="panel evidence-controls" onSubmit={e => { e.preventDefault(); setPairIndex('0'); comparison.refetch(); }}>
      <ModelPicker label={t('Model A')} experiment={detail.data} value={a} onChange={value => { setA(value); setPairIndex('0'); }} />
      <ModelPicker label={t('Model B')} experiment={detail.data} value={b} onChange={value => { setB(value); setPairIndex('0'); }} />
      <button className="button primary" disabled={!a || !b || a === b || comparison.isFetching}>{t('Compare stored responses')}</button>
      {a && a === b && <p role="status">{t('Choose two different models.')}</p>}
    </form>}
    {comparison.isFetching && <Empty>{t('Loading evidence…')}</Empty>}<ErrorMessage error={comparison.error} />
    {comparison.data && <>
      {!comparison.data.comparisons.length ? <Empty>{t('No matched response pairs. Both models need the same case, variant, and repetition.')}</Empty> : <label className="field evidence-pair-picker"><span>{t('Matched case and repetition')}</span><select value={pairIndex} onChange={e => setPairIndex(e.target.value)}>{comparison.data.comparisons.map((item, i) => <option key={i} value={i}>{item.case_name} · {item.variant} · {item.repetition}</option>)}</select></label>}
      {pair && <><section className="panel evidence-section"><h2>{t('Stored prompt')}</h2><Text text={pair.prompt} /></section>
        <div className="evidence-columns">{(['a', 'b'] as const).map(side => <section className="panel evidence-section" key={side} aria-label={t(side === 'a' ? 'Response A' : 'Response B')}>
          <h2><bdi>{side === 'a' ? pair.model_a : pair.model_b}</bdi></h2>
          <p>{t('Stored run')} #{side === 'a' ? pair.run_a_id : pair.run_b_id} · {t((side === 'a' ? pair.status_a : pair.status_b).replaceAll('_', ' '))} · {t('Task score')}: {number(side === 'a' ? pair.score_a : pair.score_b)}</p>
          {(side === 'a' ? pair.error_a : pair.error_b) && <p className="form-error">{t((side === 'a' ? pair.error_a : pair.error_b)!)}</p>}
          <Text text={side === 'a' ? pair.response_a : pair.response_b} />
        </section>)}</div><DiffMetrics pair={pair} />
      </>}
      <Note>{t('Literal equality and word overlap do not judge meaning, factual correctness, or which model is better.')}</Note>
    </>}
  </div>;
}
function DiffMetrics({ pair }: { pair: ComparisonPair }) { const t = useT(); const number = useNumbers(); const d = pair.diff; return <section className="panel evidence-section"><h2>{t('Measured text differences')}</h2>{!d ? <Empty>{t('A response is missing; no text difference is calculated.')}</Empty> : <>
  <dl className="evidence-metrics"><div><dt>{t('Literal equality')}</dt><dd>{t(d.identical ? 'Identical' : 'Different')}</dd></div><div><dt>{t('Word overlap')}</dt><dd>{number(d.lexical_similarity * 100, '%')}</dd></div><div><dt>{t('JSON value equality')}</dt><dd>{t(d.canonical_json_equal == null ? 'Not comparable as JSON' : d.canonical_json_equal ? 'Identical' : 'Different')}</dd></div><div><dt>{t('Line count A / B')}</dt><dd>{number(d.line_count_a)} / {number(d.line_count_b)}</dd></div></dl>
  <div className="evidence-columns"><div><h3>{t('Words only in A')}</h3><Text text={d.only_in_a.join(' · ') || '—'} /></div><div><h3>{t('Words only in B')}</h3><Text text={d.only_in_b.join(' · ') || '—'} /></div></div>
</>}</section>; }

function ArenaView() {
  const t = useT(); const number = useNumbers(); const client = useQueryClient();
  const [id, setId] = useState(''); const [sessionId, setSessionId] = useState(''); const [resume, setResume] = useState(''); const [confidence, setConfidence] = useState(3);
  const experiments = useQuery({ queryKey: ['arena-experiments'], queryFn: api.arenaExperiments, ...observed });
  const sessions = useQuery({ queryKey: ['arena-sessions', id], queryFn: () => api.arenaSessions(id), enabled: !!id, ...observed });
  const session = useQuery({ queryKey: ['arena-session', sessionId], queryFn: () => api.arenaSession(sessionId), enabled: !!sessionId, ...observed });
  const stats = useQuery({ queryKey: ['arena-statistics', id], queryFn: () => api.arenaStatistics(id), enabled: !!id, ...observed });
  const save = (result: ArenaSession) => { client.setQueryData(['arena-session', result.id], result); setSessionId(result.id); client.invalidateQueries({ queryKey: ['arena-sessions', id] }); client.invalidateQueries({ queryKey: ['arena-statistics', id] }); };
  const start = useMutation({ mutationFn: () => api.startArena(id), retry: false, onSuccess: save });
  const vote = useMutation({ mutationFn: (choice: 'a' | 'b' | 'tie' | 'skip') => api.voteArena(sessionId, choice, confidence), retry: false, onSuccess: save });
  return <div className="evidence-workbench" data-connected-surface="arena">
    <Note>{t('Creates a local review session from a server-selected matched pair. No new model request is sent. One vote per session; skip records no preference.')}</Note>
    <section className="panel evidence-controls"><label className="field"><span>{t('Stored experiment')}</span><select value={id} disabled={start.isPending || vote.isPending} onChange={e => { setId(e.target.value); setSessionId(''); setResume(''); start.reset(); vote.reset(); }}><option value="">{t('Select experiment…')}</option>{experiments.data?.map(exp => <option key={exp.id} value={exp.id}>{exp.id.slice(0, 12)} · {exp.suite_name}</option>)}</select></label>
      <button className="button secondary" disabled={experiments.isFetching} onClick={() => experiments.refetch()}>{t('Refresh experiments')}</button>
      <button className="button primary" disabled={!id || start.isPending || vote.isPending || session.isFetching || (!!session.data && !session.data.voted)} onClick={() => { vote.reset(); start.mutate(); }}>{t('Start blind review')}</button>
      {experiments.data?.length === 0 && <Empty>{t('No finished multi-model experiment is available.')}</Empty>}
      <ErrorMessage error={experiments.error || start.error} />
    </section>
    {experiments.isFetching && <Empty>{t('Loading evidence…')}</Empty>}
    {id && <section className="panel evidence-controls"><label className="field"><span>{t('Saved review session')}</span><select value={resume} onChange={e => setResume(e.target.value)}><option value="">{t('Select session…')}</option>{sessions.data?.map(item => <option key={item.id} value={item.id}>{item.id.slice(0, 12)} · {t(item.voted ? 'Vote recorded' : 'Awaiting vote')}</option>)}</select></label><button className="button secondary" disabled={!resume || vote.isPending || start.isPending} onClick={() => { if (resume === sessionId) session.refetch(); else setSessionId(resume); vote.reset(); start.reset(); }}>{t('Open saved review')}</button><ErrorMessage error={sessions.error} /></section>}
    <ErrorMessage error={session.error || vote.error} />
    {(start.isPending || session.isFetching || vote.isPending) && <Empty>{t('Loading evidence…')}</Empty>}
    {!!sessionId && <button className="button secondary" disabled={vote.isPending || session.isFetching} onClick={() => session.refetch()}>{t('Reload review')}</button>}
    {session.data && <section className="panel evidence-section" aria-label={t('Blind review responses')}>
      <h2>{t(session.data.voted ? 'Vote recorded' : 'Review before revealing identities')}</h2><Text text={session.data.case.prompt} />
      {session.data.case.expected_answer != null && <details><summary>{t('Reference answer (optional)')}</summary><Text text={session.data.case.expected_answer} /></details>}
      <div className="evidence-columns">{(['A', 'B'] as const).map(letter => <section key={letter} className="evidence-contender" aria-label={t('Response {letter}', { letter })}><h3>{t('Response')} {letter}</h3>{session.data?.reveal ? <p><bdi>{session.data.reveal[letter].model_name}</bdi> · <bdi>{session.data.reveal[letter].model_identifier}</bdi></p> : <p>{t('Identity withheld')}</p>}<Text text={session.data![letter].response} /></section>)}</div>
      {!session.data.voted ? <><label className="field"><span>{t('Confidence (1–5)')}</span><select value={confidence} onChange={e => setConfidence(Number(e.target.value))}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label><div className="evidence-actions">{(['a', 'tie', 'b', 'skip'] as const).map(choice => <button className="button secondary" key={choice} disabled={vote.isPending} onClick={() => vote.mutate(choice)}>{t({ a: 'Prefer A', tie: 'Tie', b: 'Prefer B', skip: 'Skip without preference' }[choice])}</button>)}</div></> : <p role="status">{t('Recorded choice')}: {t({ a: 'Prefer A', b: 'Prefer B', tie: 'Tie', skip: 'Skip without preference' }[session.data.choice!])}</p>}
      <Note>{t('This is presentation-level blinding, not evaluator isolation. Output or earlier workspace access can reveal identity. Preference is not an objective task score.')}</Note>
    </section>}
    {stats.data && <section className="panel evidence-section"><h2>{t('Recorded review statistics')}</h2><p>{t('Sessions')}: {number(stats.data.total_sessions)} · {t('Prefer A')}: {number(stats.data.votes.a)} · {t('Prefer B')}: {number(stats.data.votes.b)} · {t('Tie')}: {number(stats.data.votes.tie)} · {t('Skipped')}: {number(stats.data.votes.skip)}</p><Note>{t('A and B are randomized per session. These totals are display-position votes, not model rankings.')}</Note></section>}<ErrorMessage error={stats.error} />
  </div>;
}

function AutopsyView() {
  const t = useT(); const [id, setId] = useState(''); const [runId, setRunId] = useState(''); const detail = useExperiment(id);
  const report = useQuery({ queryKey: ['autopsy', runId], queryFn: () => api.autopsy(Number(runId)), enabled: !!runId, ...observed });
  const suggestions = useQuery({ queryKey: ['suggestions', id], queryFn: () => api.suggestions(id), enabled: !!id, ...observed });
  return <div className="evidence-workbench" data-connected-surface="autopsy"><Note>{t('Stored failure evidence, not an AI diagnosis. Follow-up suggestions never execute automatically.')}</Note>
    <ExperimentPicker value={id} onChange={value => { setId(value); setRunId(''); }} /><ErrorMessage error={detail.error} />
    {detail.data && <label className="field"><span>{t('Stored run')}</span><select value={runId} onChange={e => setRunId(e.target.value)}><option value="">{t('Select run…')}</option>{detail.data.runs.map(run => <option key={run.id} value={run.id}>#{run.id} · {run.model_name} · {run.case_name} · {run.prompt_variant} · {run.repetition} · {t(run.status)}</option>)}</select></label>}
    <ErrorMessage error={report.error} />{report.data && <>
      <section className="panel evidence-section"><p><bdi>{report.data.model_identifier}</bdi> · {t(report.data.status)} · {t('Stored run')} #{report.data.run_id}</p>{report.data.error && <p className="form-error">{t(report.data.error)}</p>}<h2>{t('Stored prompt')}</h2><Text text={report.data.test_case.prompt} /><h3>{t('Expected behavior')}</h3><Text text={report.data.test_case.expected_behavior} /><h3>{t('Stored response')}</h3><Text text={report.data.response} /></section>
      <section className="panel evidence-section"><h2>{t('Observed failure evidence')}</h2>{report.data.supporting_evidence.length ? report.data.supporting_evidence.map((item, i) => <div className="evidence-record" key={i}><b>{t(item.category.replaceAll('_', ' '))}</b><p>{t(item.evidence)}</p><small>{t(item.confidence)}</small></div>) : <Empty>{t('No deterministic failure evidence was recorded for this run.')}</Empty>}
        {report.data.possible_explanations.length > 0 && <><h3>{t('Unverified possible explanations')}</h3>{report.data.possible_explanations.map((item, i) => <p key={i}>{t(item.text)}</p>)}</>}
      <p>{t(report.data.recommended_follow_up)}</p></section></>}
    <ErrorMessage error={suggestions.error} />{suggestions.data && <section className="panel evidence-section"><h2>{t('Recommendation-only follow-up')}</h2>{suggestions.data.suggestions.length ? suggestions.data.suggestions.map(item => <div className="evidence-record" key={item.trigger}><b>{t(item.trigger.replaceAll('_', ' '))} · {item.observed_count}</b><p>{t(item.rationale)}</p></div>) : <Empty>{t('No follow-up suggestions for the recorded failure labels.')}</Empty>}</section>}
  </div>;
}

function OptimizerView() {
  const t = useT(); const number = useNumbers(); const [id, setId] = useState(''); const [category, setCategory] = useState('');
  const [quality, setQuality] = useState(''); const [budget, setBudget] = useState('');
  const [weights, setWeights] = useState({ quality: 1, latency: 0, reliability: 0, cost: 0 }); const [submitted, setSubmitted] = useState<OptimizerInput | null>(null);
  const detail = useExperiment(id);
  const result = useQuery({ queryKey: ['optimization', id, submitted], queryFn: () => api.optimize(id, submitted!), enabled: !!id && !!submitted, ...observed });
  const categories = [...new Set(detail.data?.runs.map(run => run.category) || [])];
  return <div className="evidence-workbench" data-connected-surface="optimizer"><Note>{t('Ranks recorded matched cases only. Budget is mean measured USD per run, not a spending control. Unknown streaming cost is never zero.')}</Note>
    <ExperimentPicker value={id} onChange={value => { setId(value); setCategory(''); setSubmitted(null); }} /><ErrorMessage error={detail.error} />
    {detail.data && <form className="panel evidence-section evidence-form" onSubmit={e => { e.preventDefault(); const input = { category, min_quality: quality ? Number(quality) : null, max_cost: budget ? Number(budget) : null, priorities: { ...weights } }; if (JSON.stringify(input) === JSON.stringify(submitted)) result.refetch(); else setSubmitted(input); }}>
      <label className="field"><span>{t('Measured category')}</span><select required value={category} onChange={e => { setCategory(e.target.value); setSubmitted(null); }}><option value="">{t('Select category…')}</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <div className="evidence-columns"><label className="field"><span>{t('Minimum quality (optional)')}</span><input type="number" min="0" max="100" value={quality} onChange={e => { setQuality(e.target.value); setSubmitted(null); }} /></label><label className="field"><span>{t('Maximum mean USD per run (optional)')}</span><input type="number" min="0" step="any" value={budget} onChange={e => { setBudget(e.target.value); setSubmitted(null); }} /></label></div>
      <fieldset className="evidence-weights"><legend>{t('Decision weights')}</legend>{(['quality', 'latency', 'reliability', 'cost'] as const).map(key => <label className="field" key={key}><span>{t({ quality: 'Quality weight', latency: 'Latency weight', reliability: 'Reliability weight', cost: 'Cost weight' }[key])}</span><input type="number" min="0" max="100" step="any" required value={weights[key]} onChange={e => { setWeights(old => ({ ...old, [key]: Number(e.target.value) })); setSubmitted(null); }} /></label>)}</fieldset>
      <button className="button primary" disabled={!category || !Object.values(weights).some(n => n > 0) || result.isFetching}>{t('Rank stored candidates')}</button>
    </form>}
    <ErrorMessage error={result.error} />{result.data && <section className="panel evidence-section"><h2>{t('Eligible candidates')}</h2>{!result.data.recommendations.length && <Empty>{t('No eligible candidates under these conditions.')}</Empty>}{result.data.recommendations.map(item => <section key={item.model_id} className="evidence-record"><h3><bdi>{item.model_name}</bdi></h3><p>{t('Relative decision score')}: {number(item.priority_score)}</p><p>{t('Estimated cost (USD)')}: {number(item.mean_cost_per_run)} · {t('Mean cost per run')}</p><Metrics summary={item} /></section>)}
      {result.data.excluded.length > 0 && <h3>{t('Excluded candidates')}</h3>}{result.data.excluded.map(item => <div className="evidence-record" key={item.model_id}><b><bdi>{item.model_name}</bdi></b><p>{t(item.reason || 'Unknown')}</p></div>)}<Note>{t(result.data.notice)}</Note>
    </section>}
  </div>;
}

function RegressionView() {
  const t = useT(); const number = useNumbers(); const [minimum, setMinimum] = useState(3); const [requested, setRequested] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['regressions', requested], queryFn: () => api.regressions(requested!), enabled: requested !== null, ...observed });
  return <div className="evidence-workbench" data-connected-surface="regression"><Note>{t('One-time read of persisted history. No background monitoring, notifications, provider calls, or statistically significant diagnosis.')}</Note>
    <form className="panel evidence-controls" onSubmit={e => { e.preventDefault(); if (minimum === requested) q.refetch(); else setRequested(minimum); }}><label className="field"><span>{t('Minimum samples per window')}</span><input type="number" min="2" max="10000" required value={minimum} onChange={e => setMinimum(Number(e.target.value))} /></label><button className="button primary" disabled={q.isFetching}>{t('Check persisted history')}</button></form>
    <ErrorMessage error={q.error} />{q.data && <section className="panel evidence-section"><h2>{t('Comparable history windows')}</h2><p>{t('Descriptive flags')}: {number(q.data.alerts.length)}</p>{!q.data.comparisons.length && <Empty>{t('No compatible history windows meet the sample minimum. Need two experiments with identical cases, model settings, response mode, parameters, repetitions, and enough matched runs. No trend can be inferred yet.')}</Empty>}
      {q.data.comparisons.map(item => <section className="evidence-record" key={item.model_id + item.experiment_id}><h3><bdi>{item.model_name}</bdi></h3><p>{t('Baseline')} <bdi>{item.baseline_id.slice(0, 12)}</bdi> → <bdi>{item.experiment_id.slice(0, 12)}</bdi></p><div className="evidence-columns"><Metrics summary={item.previous} /><Metrics summary={item.current} /></div>{item.changes.length ? item.changes.map(change => <p key={change.metric}>{t(change.metric)}: {number(change.previous)} → {number(change.current)} · {t(change.threshold)}</p>) : <p>{t('No threshold crossed in this matched window.')}</p>}</section>)}
      <Note>{t('Fixed descriptive thresholds: quality −10 points, latency or cost +25%, reliability −10 percentage points. These are not significance tests or proof of a provider change.')}</Note>
    </section>}
  </div>;
}

function PersianView({ onNavigate }: { onNavigate: Navigate }) {
  const t = useT(); const [id, setId] = useState(''); const detail = useExperiment(id);
  const suites = useQuery({ queryKey: ['suites'], queryFn: api.suites, ...observed });
  const persian = suites.data?.filter(suite => suite.cases.some(c => c.language.toLowerCase().split('-')[0] === 'fa')) || [];
  const cases = detail.data?.execution_parameters.cases as { id: number; language: string; prompt: string; name: string }[] | undefined;
  const rows = detail.data?.runs.filter(run => cases?.some(c => c.id === run.case_id && c.language?.toLowerCase().split('-')[0] === 'fa')) || [];
  return <div className="evidence-workbench" data-connected-surface="persian"><Note>{t('Persian case metadata and stored outcomes, not a validated corpus or a universal language score. Authored text is never translated.')}</Note>
    <section className="panel evidence-section"><h2>{t('Your Persian suites')}</h2><ErrorMessage error={suites.error} />{persian.length ? persian.map(suite => <div className="evidence-record" key={suite.id}><h3><bdi>{suite.name}</bdi></h3><p>{suite.cases.filter(c => c.language.toLowerCase().split('-')[0] === 'fa').length} {t('Persian cases')}</p></div>) : !suites.isLoading && <Empty>{t('No suite declares Persian case metadata yet. Choose Persian when authoring a case; changing interface language does not change the case.')}</Empty>}<button className="button secondary" onClick={() => onNavigate('benchmarks')}>{t('Explore suite authoring')}<ArrowUpRight size={15} /></button></section>
    <ExperimentPicker value={id} onChange={setId} /><ErrorMessage error={detail.error} />{detail.data && <section className="panel evidence-section"><h2>{t('Stored Persian outcomes')}</h2>{rows.length ? rows.map(run => <RunEvidence key={run.id} run={run} />) : <Empty>{t('This experiment has no stored Persian-language cases.')}</Empty>}</section>}
  </div>;
}
function RunEvidence({ run }: { run: Run }) { const t = useT(); const number = useNumbers(); return <details className="evidence-record"><summary><bdi>{run.model_name}</bdi> · <bdi>{run.case_name}</bdi> · {run.repetition} · {t(run.status)}</summary><p>{t('Task score')}: {number(run.score)} · {t('Latency')}: {number(run.latency_ms, t(' ms'))}</p>{run.error && <p className="form-error">{t(run.error)}</p>}<Text text={run.response} /></details>; }

export function WorkspaceIntelligence({ name, onNavigate }: { name: string; onNavigate: Navigate }) {
  const t = useT();
  if (name === 'Response Diff') return <ComparisonView />;
  if (name === 'Blind Arena') return <ArenaView />;
  if (name === 'AI Autopsy') return <AutopsyView />;
  if (name === 'Cost Optimizer') return <OptimizerView />;
  if (name === 'Regression Monitor') return <RegressionView />;
  if (name === 'Persian Benchmark') return <PersianView onNavigate={onNavigate} />;
  if (name === 'Community') return <IntelligenceSurface name={name} onNavigate={onNavigate} preview={false} />;
  return <div className="evidence-workbench" data-connected-surface="hub"><Note>{t('Connected tools use saved workspace evidence. Opening a tool never launches model inference. Community publication remains unavailable.')}</Note><div className="intelligence-grid">{intelligenceNavigation.filter(item => item.name !== 'Settings').map(({ name: title, icon: Icon, description }) => <button className="intelligence-card" key={title} onClick={() => onNavigate('advanced', title)}><Icon size={24} /><h2>{t(title)}</h2><p>{t(description)}</p><span>{t(title === 'Community' ? 'Publication guide only' : 'Open connected tool')}</span></button>)}</div></div>;
}
