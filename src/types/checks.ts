export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

export interface CheckResult {
  tool: string;
  status: CheckStatus;
  version?: string;
  message?: string;
  installHint?: string;
}
