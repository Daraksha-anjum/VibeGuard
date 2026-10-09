export interface FindingExplanation {
  plain_summary: string;
  technical_cause: string;
  business_impact: string;
  recommended_fix: string;
  is_ai_enriched?: boolean;
  source_evidence_grounding?: string;
}

export interface FindingEvidence {
  source_tool?: string;
  rule_id?: string;
  line_start?: number;
  line_end?: number;
  snippet?: string;
  raw_severity?: string;
  package?: string;
  installed_version?: string;
  advisory_id?: string;
  checked_header?: string;
  observed_headers?: Record<string, string>;
  observed_value?: string;
  data_source?: string;
  endpoint_candidate?: string;
  metadata?: Record<string, any>;
  [key: string]: any;
}

export interface Finding {
  id: number;
  scan_id: number;
  scanner: string;
  rule_id: string;
  title: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  confidence: 'confirmed' | 'likely' | 'needs_review';
  location: string;
  evidence_json: string;
  status: 'open' | 'fixed' | 'regressed';
  explanation_json?: string | null;
  cwe?: string | null;
  fix_json?: string | null;
  is_exploit_proven?: boolean;
}

export interface ToolCoverageItem {
  status: 'completed' | 'skipped' | 'failed' | 'timeout' | 'running';
  findings_count: number;
  duration_ms: number;
  error?: string | null;
}

export interface Scan {
  id: number;
  target_url: string;
  repo_ref: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at: string;
  finished_at: string | null;
  commit_hash: string | null;
  ownership_verified: boolean;
  demo_mode: boolean;
  config_json: string;
}

export interface ScoreBreakdown {
  score: number;
  base_score: number;
  deductions: Record<string, number>;
  counts_by_severity: Record<string, number>;
  counts_by_confidence: {
    confirmed: number;
    likely: number;
    needs_review: number;
    fixed: number;
  };
  checks_total: number;
  checks_run: number;
}

export interface HealthStatus {
  status: string;
  backend: string;
  database: string;
  demo_target: string;
  llm_available: boolean;
  cache_mode: boolean;
  timestamp: string;
}
