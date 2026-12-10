import { useLanguage, useT } from '../i18n';
import { useId, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Braces, ChevronRight, CircleDashed, FileSearch, GitCompareArrows, Globe2, Layers3, LockKeyhole, Scale, ShieldCheck, Sparkles, Swords, Wallet } from 'lucide-react';
import { intelligenceNavigation, type Navigate } from '../navigation';

export function intelligenceDescription(name: string) {
  return intelligenceNavigation.find(item => item.name === name)?.description || 'Seven different lenses. Choose the question before the analysis.';
}

type Props = { name: string; onNavigate: Navigate; preview: boolean };
type GuideOption = { label: string; title: string; content: ReactNode };

// These controls browse methodology only. They never read workspace records,
// call an API, generate results, or persist a visitor's choices.
function GuideTabs({ label, options }: { label: string; options: GuideOption[] }) { const t = useT();
  const { language } = useLanguage();
  const id = useId();
  const [active, setActive] = useState(0);
  return <div className="analysis-guide">
    <div className="analysis-guide-tabs" role="tablist" aria-label={t(label)}>
      {options.map((option, index) => <button key={option.label} id={`${id}-tab-${index}`} role="tab" aria-selected={active === index} aria-controls={`${id}-panel`} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (active + ((event.key === 'ArrowRight') !== (language === 'fa') ? 1 : -1) + options.length) % options.length;
        setActive(next);
        document.getElementById(`${id}-tab-${next}`)?.focus();
      }}>{t(option.label)}</button>)}
    </div>
    <div className="analysis-guide-panel" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} tabIndex={0}>
      <h3>{t(options[active].title)}</h3>{options[active].content}
    </div>
  </div>;
}

function Availability({ name, preview, children }: { name: string; preview: boolean; children: ReactNode }) { const t = useT();
  return <aside className="analysis-availability" aria-label={t('{name} availability', { name: t(name) })}>
    <LockKeyhole size={18} /><div><b>{preview ? t("Static preview · no backend") : t("UI preview · not connected to analysis APIs")}</b><p>{children}</p></div>
  </aside>;
}

function NextStep({ onNavigate, view = 'experiments', children }: { onNavigate: Navigate; view?: 'experiments' | 'benchmarks'; children: ReactNode }) {
  return <button className="text-button" onClick={() => onNavigate(view)}>{children}<ArrowUpRight size={15} /></button>;
}

function PersianBenchmark({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="panel persian-workbench" aria-label={t("Persian evaluation design")}>
      <div className="persian-editorial">
        <span className="eyebrow">{t("LANGUAGE / CONTEXT / REFERENCE")}</span>
        <h2>{t("Language is")}<br />{t("part of the test.")}</h2>
        <p>{t("Persian evaluation needs more than a translated prompt. Keep orthography, cultural context, and the scoring contract explicit.")}</p>
        <NextStep onNavigate={onNavigate} view="benchmarks">{t("Explore suite authoring")}</NextStep>
        <div className="persian-specimen" lang="fa" dir="rtl"><span>فارسی</span><p>پرسش روشن، مرجع مشخص، ارزیابی منصفانه.</p><small>نمونهٔ نوشتاری — نه پاسخ مدل</small></div>
      </div>
      <div className="persian-rubric">
        <span className="outline-badge">{t("RUBRIC GUIDE · NOT A TEST RUN")}</span>
        <h3>{t("Design the evaluation contract.")}</h3>
        <GuideTabs label={t("Persian evaluation topics")} options={[
          { label: 'Orthography', title: 'Make normalization an explicit choice.', content: <><p>{t("Decide how Arabic/Persian letter variants, whitespace, and half-spaces affect a reference match. Do not silently treat a formatting difference as a reasoning failure.")}</p><div className="orthography-pair"><span lang="fa" dir="rtl">می‌روم</span><span aria-hidden="true">≠</span><span lang="fa" dir="rtl">میروم</span></div><small>{t("Authored spelling examples, not model outputs. No normalization is executed here.")}</small></> },
          { label: 'Instructions', title: 'Separate following directions from knowing facts.', content: <><p>{t("Specify the required response language, format, and constraints in each case. An English answer to a Persian-only request and an incorrect factual answer are different observations.")}</p><ul><li>{t("Record the exact Persian prompt.")}</li><li>{t("Preserve the response without rewriting it.")}</li><li>{t("Use human review for claims without a deterministic reference.")}</li></ul></> },
          { label: 'References', title: 'A reference is a scoring contract, not a universal truth.', content: <><p>{t("Exact-match and contains-reference checks measure compliance with an authored reference. They do not establish broad fluency or cultural competence.")}</p><ul><li>{t("Declare acceptable variants before execution.")}</li><li>{t("Leave open-ended tasks unscored without an appropriate rubric.")}</li><li>{t("Keep category coverage and corpus limitations visible.")}</li></ul></> },
        ]} />
      </div>
    </section>
    <div className="language-scope"><Globe2 size={19} /><div><h3>{t("No validated Persian corpus is loaded.")}</h3><p>{t("This is a language-specific design guide, not a benchmark leaderboard. Multi-case and language metadata are available through the workspace API; the suite-authoring form does not load a validated Persian corpus.")}</p></div></div>
    <Availability name="Persian Benchmark" preview={preview}>{t("No Persian benchmark is executed and no language score is measured. A representative corpus and dedicated benchmark runner are not implemented by this page.")}</Availability>
  </>;
}

function ResponseDiff({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="diff-workbench" aria-label={t("Response comparison workbench")}>
      <div className="analysis-section-heading"><div><span className="eyebrow">{t("COMPARE THE SAME QUESTION")}</span><h2>{t("Two responses.")}<br />{t("One shared starting point.")}</h2></div><GitCompareArrows size={40} strokeWidth={1.2} /></div>
      <div className="diff-context"><span><Layers3 size={15} />{t("Shared case")}</span><b>{t("No persisted pair selected")}</b><span>{t("Case + repetition must match")}</span></div>
      <div className="diff-panes">{['A', 'B'].map(letter => <section className="panel response-pane" key={letter} aria-label={t('Response {letter}', { letter })}><div className="response-pane-head"><span>{letter}</span><h3>{t("Response")} {letter}</h3><span className="outline-badge">{t("NOT LOADED")}</span></div><dl><div><dt>{t("Model identity")}</dt><dd>—</dd></div><div><dt>{t("Stored run")}</dt><dd>—</dd></div></dl><div className="response-empty"><Braces size={29} strokeWidth={1.2} /><b>{t("No response selected")}</b><p>{t("Original response text belongs here, unchanged. This preview does not invent a pair.")}</p></div></section>)}</div>
      <GuideTabs label={t("Comparison methods")} options={[
        { label: 'Literal text', title: 'Inspect exact additions and removals.', content: <p>{t("A literal diff shows how stored text differs. Punctuation, whitespace, and phrasing can change without establishing which answer is correct. There is no diff until two real responses are selected.")}</p> },
        { label: 'Text overlap', title: 'Lexical overlap is not semantic equivalence.', content: <p>{t("Word overlap can describe shared vocabulary. It is not a factuality check, a semantic judge, or proof that two responses mean the same thing.")}</p> },
        { label: 'JSON structure', title: 'Compare parsed values only when parsing succeeds.', content: <p>{t("For valid JSON, compare keys, types, and values separately from formatting. Invalid JSON must remain a visible parse failure, not a silently repaired response.")}</p> },
      ]} />
      <div className="analysis-actions"><button className="button secondary" disabled><GitCompareArrows size={15} />{t("Compare stored responses")}</button><NextStep onNavigate={onNavigate}>{t("Explore experiment history")}</NextStep></div>
    </section>
    <Availability name="Response Diff" preview={preview}>{t("The comparison API exists in the local backend, but this workbench has no connected run selector. No responses are fetched, compared, or judged here.")}</Availability>
  </>;
}

const arenaProtocol = [
  { label: 'Pair', title: 'Begin with two eligible stored runs.', text: 'A backend session pairs two selected run IDs and randomizes their A/B placement. Comparable prompts and execution conditions are the operator’s responsibility.' },
  { label: 'Review', title: 'Read first. Keep identities hidden.', text: 'The session payload withholds model identity before a vote. Judge only the visible responses against a stated criterion; preference is not an objective task score.' },
  { label: 'Reveal', title: 'Reveal only after a recorded vote.', text: 'The backend records one vote per session and then reveals identities. Aggregated preferences describe those sessions, not a universal model ranking.' },
];

function BlindArena({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  const [step, setStep] = useState(0);
  return <>
    <section className="arena-workbench" aria-label={t("Blind review protocol")}>
      <section className="panel arena-stage"><span className="eyebrow">{t("IDENTITY OUT. JUDGMENT IN CONTEXT.")}</span><h2>{t("Read without")}<br />{t("the reputation.")}</h2><p className="arena-stage-note">{t("Layout preview only · no session has been created")}</p><div className="arena-pair">{['A', 'B'].map(letter => <div className="arena-contender" key={letter}><span className="arena-letter">{letter}</span><span><LockKeyhole size={12} />{t("Identity withheld")}</span><p>{t("No response loaded")}</p></div>)}</div><div className="arena-votes" aria-label={t("Voting unavailable")}><button disabled>{t("Prefer A")}</button><button disabled>{t("Tie")}</button><button disabled>{t("Prefer B")}</button></div><p className="arena-no-vote">{t("No vote can be cast on this page.")}</p></section>
      <section className="arena-protocol"><Swords size={28} strokeWidth={1.3} /><span className="eyebrow">{t("THE REVEAL PROTOCOL")}</span><h3>{t("Explore the process,")}<br />{t("not a pretend contest.")}</h3><div className="protocol-steps" role="group" aria-label={t("Arena protocol steps")}>{arenaProtocol.map((item, index) => <button key={item.label} aria-pressed={step === index} onClick={() => setStep(index)}><span>0{index + 1}</span>{t(item.label)}<ChevronRight size={15} /></button>)}</div><div className="protocol-explanation" aria-live="polite"><h4>{t(arenaProtocol[step].title)}</h4><p>{t(arenaProtocol[step].text)}</p></div><NextStep onNavigate={onNavigate}>{t("Find the evidence path")}</NextStep></section>
    </section>
    <Availability name="Blind Arena" preview={preview}>{t("The local API supports session/vote/reveal, but this page is a protocol guide, not a connected arena client. There are no participants, identities, votes, or results to reveal.")}</Availability>
  </>;
}

function Autopsy({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="panel autopsy-dossier" aria-label={t("Failure evidence dossier")}>
      <div className="dossier-header"><div><span className="eyebrow">{t("EVIDENCE FILE / NO RUN SELECTED")}</span><h2>{t("Read the record.")}<br /><span>{t("Withhold the verdict.")}</span></h2></div><span className="dossier-seal"><FileSearch size={32} strokeWidth={1.2} /><small>{t("UNEXAMINED")}</small></span></div>
      <div className="dossier-body"><div className="evidence-ledger"><h3>{t("What a record can establish")}</h3><ol><li><span>01</span><div><b>{t("The exact request")}</b><p>{t("Stored prompt, model identifier, and execution parameters.")}</p></div></li><li><span>02</span><div><b>{t("The observed outcome")}</b><p>{t("Returned text, request error, timing, and reported usage.")}</p></div></li><li><span>03</span><div><b>{t("The evaluation rule")}</b><p>{t("Reference, scoring method, and deterministic failure evidence.")}</p></div></li></ol><div className="dossier-missing"><CircleDashed size={16} />{t("No run evidence has been loaded.")}</div></div>
        <div className="autopsy-questions"><span className="eyebrow">{t("HOW TO INTERPRET A FAILURE")}</span><details open><summary>{t("A request error is not a task score.")}</summary><p>{t("A timeout, provider rejection, or transport error tells you about that request’s outcome. It does not establish the model’s ability to answer the question.")}</p></details><details><summary>{t("A reference mismatch is not a root cause.")}</summary><p>{t("A deterministic mismatch records disagreement with the declared reference. Ambiguity, formatting, or a bad reference remain possibilities to investigate, not verified diagnoses.")}</p></details><details><summary>{t("Missing evidence must stay missing.")}</summary><p>{t("No reference means no deterministic score. Possible explanations must be labeled unverified. Stored outputs cannot expose hidden reasoning or prove why a model failed.")}</p></details></div>
      </div>
      <div className="dossier-footer"><ShieldCheck size={17} /><span>{t("Observed fact ≠ possible explanation ≠ verified cause.")}</span><NextStep onNavigate={onNavigate}>{t("Inspect the history surface")}</NextStep></div>
    </section>
    <Availability name="AI Autopsy" preview={preview}>{t("The local autopsy endpoint exposes stored evidence and unverified possible explanations. This page does not select a run, perform a diagnosis, or generate a root-cause report.")}</Availability>
  </>;
}

function CostOptimizer({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="optimizer-workbench" aria-label={t("Cost and quality decision guide")}>
      <div className="optimizer-intro"><div><span className="eyebrow">{t("A DECISION, NOT A DISCOUNT")}</span><h2>{t("Cheaper is not")}<br />{t("the same as better.")}</h2><p>{t("Choose a decision policy, then ask whether the recorded evidence and verified prices can support it. These controls explain policies; they do not rank models.")}</p></div><div className="optimizer-equation" aria-label={t("Quality, latency, and cost are separate constraints")}><span>Q<small>{t("QUALITY")}</small></span><i>∩</i><span>L<small>{t("LATENCY")}</small></span><i>∩</i><span>$<small>{t("COST")}</small></span></div></div>
      <div className="optimizer-policy-grid"><section className="panel optimizer-policies"><span className="eyebrow">{t("EXPLORE A POLICY")}</span><GuideTabs label={t("Optimization policies")} options={[
        { label: 'Quality first', title: 'Set the quality floor before considering price.', content: <p>{t("Use comparable category scores to define an acceptable quality threshold. Candidates without relevant scored evidence cannot be declared equivalent simply because they cost less.")}</p> },
        { label: 'Latency first', title: 'Keep response time and task evidence separate.', content: <p>{t("Compare measured latency under recorded conditions after defining acceptable task performance. A faster failed request is not a better answer.")}</p> },
        { label: 'Cost first', title: 'Unknown pricing is not zero cost.', content: <p>{t("Cost estimates need explicitly configured input/output prices and reported usage. The optimizer cannot claim savings from missing prices, absent token counts, or an unverified provider tariff.")}</p> },
      ]} /></section><section className="panel optimizer-inputs"><Wallet size={25} strokeWidth={1.3} /><h3>{t("Before a recommendation")}</h3><dl><div><dt>{t("Experiment evidence")}</dt><dd>{t("Not selected")}</dd></div><div><dt>{t("Pricing assumptions")}</dt><dd>{t("Not loaded")}</dd></div><div><dt>{t("Budget & weights")}</dt><dd>{t("Not configured")}</dd></div></dl><p>{t("No candidates ranked.")}<br />{t("No savings estimated.")}</p></section></div>
      <div className="optimizer-conclusion"><Scale size={20} /><p>{t("Category-specific observations support a bounded decision. They do not identify the universally “best” model.")}</p><NextStep onNavigate={onNavigate}>{t("Explore measured runs")}</NextStep></div>
    </section>
    <Availability name="Cost Optimizer" preview={preview}>{t("The local optimizer API can rank observed candidates with explicit conditions. This guide does not send a ranking request, configure a budget, or alter spending controls.")}</Availability>
  </>;
}

function RegressionMonitor({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="regression-workbench" aria-label={t("Snapshot compatibility guide")}>
      <div className="analysis-section-heading"><div><span className="eyebrow">{t("CHANGE NEEDS A BASELINE")}</span><h2>{t("Same conditions.")}<br />{t("Then ask what changed.")}</h2></div><span className="regression-status"><CircleDashed size={14} />{t("No monitor is running")}</span></div>
      <ol className="snapshot-track"><li><span>{t("01 / BASELINE")}</span><h3>{t("Earlier snapshot")}</h3><p>{t("No baseline selected")}</p></li><li><span>{t("02 / CANDIDATE")}</span><h3>{t("Later snapshot")}</h3><p>{t("No candidate selected")}</p></li><li><span>{t("03 / COMPATIBILITY")}</span><h3>{t("Evidence gate")}</h3><p>{t("Not evaluated")}</p></li></ol>
      <section className="panel compatibility-matrix"><div className="panel-head"><div><span className="eyebrow">{t("COMPARE CONDITIONS BEFORE METRICS")}</span><h3>{t("The compatibility contract")}</h3></div><span className="outline-badge">{t("REQUIREMENTS · NOT OBSERVATIONS")}</span></div><dl>{[
        ['Case set & prompts', 'Use matching questions, references, and prompt variants.'],
        ['Model & request settings', 'Track exact identity and comparable generation parameters.'],
        ['Evaluator & repetitions', 'Keep scoring versions and sample coverage in view.'],
      ].map(([title, text]) => <div key={title}><dt>{t(title)}</dt><dd>{t(text)}</dd><dd className="snapshot-absence"><LockKeyhole size={12} />{t("No snapshots")}</dd></div>)}</dl></section>
      <details className="regression-caveat"><summary>{t("What would a regression flag actually mean?")}</summary><p>{t("The backend exposes descriptive changes between compatible snapshots with fixed thresholds and minimum-sample rules. These are not significance-tested conclusions, proof of provider changes, or an automated notification service. This page starts no polling or monitoring task.")}</p></details>
      <div className="analysis-actions"><button className="button secondary" disabled>{t("Check persisted history")}</button><NextStep onNavigate={onNavigate}>{t("Explore snapshot-producing runs")}</NextStep></div>
    </section>
    <Availability name="Regression Monitor" preview={preview}>{t("No snapshots are fetched, no trend is plotted, and no alerts are created. The backend history endpoint and an implemented monitoring/notification workflow are different things.")}</Availability>
  </>;
}

function Community({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="community-workbench" aria-label={t("Report publication boundaries")}>
      <section className="community-manifesto"><span className="eyebrow">{t("SHARING IS A SEPARATE DECISION")}</span><h2>{t("Your workspace")}<br />{t("is not a public feed.")}</h2><p>{t("A reproducible observation can be worth sharing. Prompts, outputs, provider configuration, and private context still need an explicit publication review.")}</p><div className="publication-path"><span><LockKeyhole size={19} />{t("PRIVATE")}</span><ArrowRight size={18} /><span><FileSearch size={19} />{t("REVIEW")}</span><ArrowRight size={18} /><span><Globe2 size={19} />{t("PUBLIC")}</span></div><small>{t("Conceptual publication path · not an implemented pipeline")}</small><NextStep onNavigate={onNavigate}>{t("Start with your evidence")}</NextStep></section>
      <section className="panel publication-review"><span className="eyebrow">{t("BEFORE ANY FUTURE PUBLICATION")}</span><h3>{t("The release checklist")}</h3><details><summary>{t("Remove credentials and private identifiers.")}</summary><p>{t("Workspace tokens, provider keys, internal endpoints, and personal information must not enter a public report. This preview does not inspect or redact any files.")}</p></details><details><summary>{t("Review prompt and response privacy.")}</summary><p>{t("Model inputs and outputs may contain confidential material. Consent, licensing, and an explicit review are required; a stored experiment is not automatically publishable.")}</p></details><details><summary>{t("Keep the measurement context.")}</summary><p>{t("Preserve the case definitions, scoring methods, exact model identities, limitations, and relevant conditions. Publishing a number without its context makes the evidence weaker.")}</p></details></section>
    </section>
    <section className="panel community-empty"><div><Layers3 size={25} strokeWidth={1.3} /><h3>{t("No public reports are hosted.")}</h3><p>{t("No public gallery, leaderboard, accounts, moderation, or report-publishing workflow is available in PULSE.")}</p></div><button className="button secondary" disabled>{t("Publish report")}</button></section>
    <Availability name="Community" preview={preview}>{t("Nothing can be uploaded or published from this page. A public source repository does not make private workspace records public.")}</Availability>
  </>;
}

function IntelligenceHub({ onNavigate, preview }: Omit<Props, 'name'>) { const t = useT();
  return <>
    <section className="intelligence-intro"><div><span className="eyebrow">{t("CHOOSE A QUESTION")}</span><h2>{t("Different questions.")}<br /><span>{t("Different ways to look.")}</span></h2><p>{t("Language, response differences, blind preference, failure evidence, trade-offs, change, and publication each need their own workflow. Explore the seven guides below; none executes analysis.")}</p></div><span className="intelligence-art" aria-hidden="true"><Sparkles size={80} strokeWidth={.8} /><i /><i /></span></section>
    <div className="intelligence-grid">{intelligenceNavigation.filter(item => item.name !== 'Settings').map(({ name, icon: Icon, description }, index) => <button className="intelligence-card" key={name} aria-label={t('Explore {name}', { name: t(name) })} onClick={() => onNavigate('advanced', name)}><span className="intelligence-card-top"><Icon size={24} strokeWidth={1.3} /><span className="intelligence-card-index">0{index + 1}</span><ArrowUpRight size={18} /></span><h3>{t(name)}</h3><p>{t(description)}</p><span className="planned-label"><CircleDashed size={12} />{t("Dedicated guide · not an analysis client")}</span></button>)}</div>
    <Availability name="Intelligence surfaces" preview={preview}>{t("These are distinct, interactive methodology guides. Real analysis still needs persisted evidence and a connected, implemented client; the guides do not manufacture findings.")}</Availability>
  </>;
}

export function IntelligenceSurface({ name, onNavigate, preview }: Props) {
  const pages: Record<string, { id: string; component: typeof PersianBenchmark }> = {
    'Persian Benchmark': { id: 'persian', component: PersianBenchmark },
    'Response Diff': { id: 'diff', component: ResponseDiff },
    'Blind Arena': { id: 'arena', component: BlindArena },
    'AI Autopsy': { id: 'autopsy', component: Autopsy },
    'Cost Optimizer': { id: 'optimizer', component: CostOptimizer },
    'Regression Monitor': { id: 'regression', component: RegressionMonitor },
    'Community': { id: 'community', component: Community },
  };
  const page = pages[name];
  const Component = page?.component || IntelligenceHub;
  return <div className={`intelligence-surface intelligence-${page?.id || 'hub'}`} data-intelligence-surface={page?.id || 'hub'}>
    <Component onNavigate={onNavigate} preview={preview} />
  </div>;
}
