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

export interface StreamEvent {
  event: string;
  data: any;
  timestamp?: string;
}
