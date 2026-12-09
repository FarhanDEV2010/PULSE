# Measurement methodology

## Observations, not universal intelligence

PULSE records responses to specified prompts under specified request conditions. Its deterministic scores, latency, token usage and preference votes are not measurements of hidden reasoning, general intelligence, factual truth, or a universal best model. User-authored cases and small samples can introduce substantial bias.

An experiment snapshots cases/references/evaluator version, model/provider configuration and prices, request parameters, prompt variants and streaming mode. The conditions hash covers case/evaluator/request/variant/stream content; regression eligibility additionally checks model configuration and repetition count. A provider can silently change model revisions or defaults, and an accepted seed does not guarantee reproducible output. Use immutable provider revisions where supported and review reported metadata separately.

## Metric definitions

| Metric | Definition / missing-data rule |
| --- | --- |
| Run status | `success` means provider output was collected, not that it passed a reference or JSON check; transport/execution errors are `error` |
| Latency (`latency_ms`) | Wall-clock elapsed time around per-call preparation and provider request/collection, including local credential/adapter preparation; excludes queue wait and later scoring/persistence. Failed calls can have latency, but mean latency summaries use successful runs |
| TTFT (`ttft_ms`) | Streaming only: elapsed time from collection start to first **non-empty text delta**. Includes connection/provider/network delay; not a provider-internal first-token timestamp. Non-streaming calls have `null` TTFT |
| Token counts | Non-negative integer usage reported by the provider, not locally inferred counts. Missing/malformed usage is `null` |
| Streaming usage | The current streaming adapter collects text only; usage-only events are not counted. Input/output tokens and estimated cost stay `null` even if an endpoint emits usage events |
| Estimated cost | `(input_tokens × input_USD_per_million + output_tokens × output_USD_per_million) / 1,000,000` only if all four values are known from usage/snapshot. Not a verified bill; cache/reasoning discounts, tier changes, hidden charges and failure billing are not modeled |
| Output rate | `mean_end_to_end_output_tokens_per_second` averages reported output tokens divided by full successful run time. It is **not** generation-only throughput. The legacy `mean_output_tokens_per_second` DNA field remains `null` |
| Success rate | Successful provider outcomes / all recorded runs. Unrecorded cancelled/in-flight work does not appear as a failed sample |
| Mean score | Average of available deterministic reference scores among successful runs; unscored cases are excluded, not zeroed |
| Exact response consistency | For a model within an experiment/case/prompt-variant group with at least two successful outputs, modal exact-response frequency divided by sample count; averaged across eligible groups. Not semantic consistency |
| JSON validity rate | Fraction of checked responses accepted by the strict JSON parser; not schema compliance or correct contents |

`model_summary` returns `scored_samples`, cost coverage and known-cost subtotals alongside missing-data-aware totals. A model total requires cost for **all** its recorded runs. The overview's cost total considers **successful** runs only and is `null` if those costs are incomplete or absent; it is not a workspace billing ledger. DNA aggregates can mix categories/methods/conditions, so inspect category sample counts and per-experiment history before comparing values.

## Deterministic evaluation

- Normalization: Unicode NFC, case folding and whitespace collapsing. It does not unify Persian/Arabic letter variants, remove diacritics or normalize all punctuation.
- `exact_match`: normalized output equals the supplied reference -> 100, otherwise 0.
- `contains`: normalized reference is a substring of normalized output -> 100, otherwise 0. A passing answer may contain unsupported or contradictory extra text; this is not a semantic check.
- `none` or no reference: `score = null`, method `unscored`. Free-text evaluation criteria are descriptive only; they are not an LLM judge prompt.
- JSON check: when criteria equal `json` or category is `json`/`structured_output`, parse the **entire** response. No markdown-fence stripping; NaN/Infinity constants are rejected. Syntax validity does not check required keys, schemas, extraction correctness or factual content. JSON failure evidence does not manufacture a semantic score.

Failure labels such as `reference_mismatch`, `invalid_structured_output`, `timeout` and `provider_error` record configured-check or transport signals. Confidence strings (`verified_check_failure`, `observed_transport_failure`, etc.) identify evidence class, not a numerical probability. Autopsy explanations are explicitly possible explanations, not confirmed causes. Adaptive suggestions are deterministic follow-up templates requiring operator approval; they do not create or launch new cases automatically.

## Comparisons and recommendations

Response comparisons match case ID, repetition and prompt variant within an experiment. They provide literal equality, Unicode word-set Jaccard overlap, token-set differences, line counts and parsed-JSON equality where parseable. These do **not** detect semantic agreement, contradictions, hallucinations or factual correctness. JSON comparison canonical equality is separate from the strict structured-output evaluator.

The optimizer groups category evidence within one experiment and requires matched recorded case/repetition/variant signatures across present model groups. It filters missing scores, quality floors, budgets and cost-priority requirements. Eligible candidates are ranked with user-weighted min-max normalization of quality, mean cost/run, latency and reliability. It is a relative descriptive ranking, not a statistically robust recommendation. Prefer completed, fully recorded experiments and inspect sample coverage: a wholly absent model has no group to compare, and incomplete evidence must not be interpreted as superiority. A budget here is **mean recorded USD/run**, not a provider spend cap.

## Regression policy

`GET /regressions` compares sequential completed/completed-with-errors experiment groups only when condition hash, full model snapshot, repetitions and matched run signatures agree. Default minimum is three recorded samples per window. It emits descriptive changes for:

- Quality decline of at least 10 absolute score points.
- Mean successful latency increase greater than 25%.
- Success-rate decline of at least 10 percentage points.
- Known total estimated cost increase greater than 25%.

These are fixed **descriptive thresholds, not hypothesis tests, confidence intervals, significance levels or causal attribution**. The overview currently returns an empty `recent_alerts`; consult `/regressions` directly. No scheduler, webhook or notification-delivery workflow is implemented.

## Blind preference sessions

Arena chooses a randomized A/B ordering for two responses from different model configurations in the same experiment, case and prompt variant. The implementation does not require matching repetition. It stores one vote (`a`, `b`, `tie`, `skip`) and 1–5 self-reported confidence per session, then reveals identities. Statistics aggregate sessions/run-pair preferences, not a general model leaderboard. There are no independent user identities, population sampling, inter-rater reliability, or evaluator isolation; response content and other workspace endpoints can reveal identities.

## Persian starter and reporting

`datasets/Persian/starter.yaml` contains **six illustrative human-authored cases**: explicit fact comprehension, JSON instruction following, translation in both directions, short summarization and information extraction. Translation/summarization remain unscored for human review. JSON checks only assess syntax, even when a reference object exists. The dataset has no representativeness, difficulty calibration or statistical-validation claim.

CSV/JSON preserve measured evidence. The PDF endpoint creates a minimal truncated-line summary using basic fonts; it does not provide full prompts/responses, advanced charts, reliable Unicode/Persian shaping or polished publication layout. Prefer UTF-8 JSON/CSV for detailed Persian evidence. No hidden chain-of-thought or AI-based judging is collected by these workflows.
