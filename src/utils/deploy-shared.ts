// ---------------------------------------------------------------------------
// Deploy shared types and utility functions
//
// NOTE: formatElapsed and formatDeployDate are duplicated here (not imported
// from ios-build.ts / commands/version.ts) to avoid circular dependencies
// between utility modules — same pattern as ios-upload.ts and android-build.ts.
// ---------------------------------------------------------------------------

export type DeployMode = 'beta' | 'release';

export interface PlatformDeployResult {
  platform: 'ios' | 'android';
  buildStatus: 'success' | 'failed' | 'skipped';
  uploadStatus: 'success' | 'failed' | 'skipped' | 'not_reached';
  buildDurationMs: number;
  uploadDurationMs: number;
  error?: string;
}

export interface DeployTrackConfig {
  iosTarget: 'testflight';
  androidTrack: 'internal' | 'production';
}

/**
 * Format elapsed milliseconds as "M:SS" or "Xs" for < 60s.
 * Duplicated from ios-build.ts to avoid circular dependency.
 * Examples: 204000 -> "3:24", 45000 -> "45s"
 */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Format an ISO date string as "X days ago (Mon DD)" for deploy date display.
 * Duplicated from commands/version.ts to avoid circular dependency.
 */
export function formatDeployDate(isoDate: string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diff = now - then;

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  let relativePart: string;
  if (minutes < 60) {
    relativePart = 'just now';
  } else if (hours < 24) {
    relativePart = `${hours}h ago`;
  } else if (days === 1) {
    relativePart = '1 day ago';
  } else {
    relativePart = `${days} days ago`;
  }

  const absolutePart = new Date(isoDate).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  });

  return `${relativePart} (${absolutePart})`;
}
