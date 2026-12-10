export type Summary = {
  observed_runs: number; successful_runs: number; scored_samples: number;
  success_rate: number | null; mean_score: number | null; mean_latency_ms: number | null;
  mean_ttft_ms: number | null; total_estimated_cost: number | null; cost_coverage: number;
};
export type ComparisonPair = {
  case_id: number; case_name: string; prompt: string; repetition: number; variant: string;
  run_a_id: number; run_b_id: number; model_a_id: number; model_b_id: number;
  model_a: string; model_b: string; response_a: string | null; response_b: string | null;
  score_a: number | null; score_b: number | null; status_a: string; status_b: string;
  error_a: string | null; error_b: string | null;
  diff: { lexical_similarity: number; only_in_a: string[]; only_in_b: string[]; identical: boolean;
    canonical_json_equal: boolean | null; line_count_a: number; line_count_b: number; methodology: string } | null;
};
export type Comparison = { experiment_id: string; comparisons: ComparisonPair[]; model_summaries: (Summary & { model_id: number; model_name: string })[]; methodology: string };
export type ArenaExperiment = { id: string; status: string; created_at: string; suite_name: string; case_count: number };
export type ArenaSession = {
  id: string; choice: 'a' | 'b' | 'tie' | 'skip' | null; confidence: number | null; voted: boolean;
  case: { category: string; prompt: string; expected_answer: string | null };
  A: { response: string }; B: { response: string }; methodology: string;
  reveal?: { A: { model_name: string; model_identifier: string }; B: { model_name: string; model_identifier: string } };
};
export type ArenaSessionSummary = { id: string; voted: boolean; choice: string | null; created_at: string };
export type ArenaStatistics = { total_sessions: number; votes: Record<'a' | 'b' | 'tie' | 'skip', number>; confidence_mean: number | null; limitations: string };
export type Autopsy = {
  run_id: number; experiment_id: string; model_identifier: string;
  test_case: { id: number; name: string; category: string; prompt: string; expected_behavior: string | null };
  response: string | null; status: string; error: string | null; failure_categories: string[];
  supporting_evidence: { category: string; evidence: string; confidence: string }[];
  possible_explanations: { text: string; confidence: string }[];
  recommended_follow_up: string; methodology: string;
};
export type Suggestions = { suggestions: { trigger: string; observed_count: number; suggested_category: string; rationale: string; status: string }[]; methodology: string };
export type OptimizerInput = { category: string; min_quality: number | null; max_cost: number | null; priorities: Record<'quality' | 'latency' | 'cost' | 'reliability', number> };
export type OptimizerCandidate = Summary & { model_id: number; model_name: string; mean_cost_per_run: number | null; priority_score?: number | null; reason?: string };
export type Optimization = { experiment_id?: string; category?: string; recommendations: OptimizerCandidate[]; excluded: OptimizerCandidate[]; notice: string };
export type RegressionRecord = { model_id: number; model_name: string; baseline_id: string; experiment_id: string; baseline_samples: number; current_samples: number; date: string; previous: Summary; current: Summary; conditions_hash: string; changes: { metric: string; previous: number; current: number; threshold: string }[] };
export type Regressions = { alerts: RegressionRecord[]; comparisons: RegressionRecord[]; methodology: string };
