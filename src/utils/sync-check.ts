/**
 * Version comparison utilities for Flutter version strings.
 *
 * Flutter version format: "X.Y.Z+buildNum" (e.g. "1.2.5+10")
 *
 * Comparison is a two-step process:
 *   1. Compare the semver part (X.Y.Z) using semver.compare()
 *   2. If semver parts are equal, fall back to comparing build numbers as integers
 *
 * This correctly handles cases like "1.2.5+10" vs "1.2.5+8" where
 * semver.compare() alone would return 0 (equal) but the build number differs.
 */

import semver from 'semver';
import type { SyncState } from '../types/config.js';

export type SyncCheckResult =
  | { kind: 'no-sync-data' }
  | { kind: 'partial-data'; knownPlatform: 'ios' | 'android'; knownVersion: string }
  | { kind: 'versions-match'; suggestedVersion: string }
  | { kind: 'versions-differ'; suggestedVersion: string; iosVersion: string; androidVersion: string };

/**
 * Compare two Flutter version strings (e.g. "1.2.5+10" vs "1.2.5+8").
 *
 * Returns:
 *   - positive number if a > b
 *   - negative number if a < b
 *   - 0 if equal
 *
 * Step 1: compare the semver (X.Y.Z) part — if non-zero, return that result.
 * Step 2: if semver parts are equal, compare build numbers as integers.
 *
 * Malformed strings default to semver "0.0.0" and build number 0.
 */
export function compareFlutterVersions(a: string, b: string): number {
  const [aSemverRaw = '0.0.0', aBuildStr = '0'] = a.split('+');
  const [bSemverRaw = '0.0.0', bBuildStr = '0'] = b.split('+');

  const aSemver = semver.valid(semver.coerce(aSemverRaw)) ?? '0.0.0';
  const bSemver = semver.valid(semver.coerce(bSemverRaw)) ?? '0.0.0';

  const cmpSemver = semver.compare(aSemver, bSemver);
  if (cmpSemver !== 0) {
    return cmpSemver;
  }

  // Semver parts are equal — break tie by build number
  const aBuild = parseInt(aBuildStr, 10) || 0;
  const bBuild = parseInt(bBuildStr, 10) || 0;
  return aBuild - bBuild;
}

/**
 * Determine the sync state between iOS and Android deployed versions.
 *
 * Returns one of four variants:
 *  - no-sync-data:   no sync tracking at all (first deploy ever)
 *  - partial-data:   one platform has data but the current platform doesn't
 *  - versions-match: both platforms have data and their versions are identical
 *  - versions-differ: both platforms have data but versions differ;
 *                     suggestedVersion is the higher of the two
 */
export function checkSyncState(
  sync: SyncState | undefined,
  currentPlatform: 'ios' | 'android',
): SyncCheckResult {
  if (!sync || (!sync.ios && !sync.android)) {
    return { kind: 'no-sync-data' };
  }

  const hasIos = Boolean(sync.ios);
  const hasAndroid = Boolean(sync.android);

  // Partial data: exactly one platform has a recorded version
  if (hasIos !== hasAndroid) {
    const knownPlatform: 'ios' | 'android' = hasIos ? 'ios' : 'android';
    const otherPlatform: 'ios' | 'android' = hasIos ? 'android' : 'ios';

    // Only return partial-data when deploying the platform with NO recorded data
    if (currentPlatform === otherPlatform) {
      const knownVersion = (knownPlatform === 'ios' ? sync.ios : sync.android) as string;
      return { kind: 'partial-data', knownPlatform, knownVersion };
    }

    // Re-deploying the platform that already has data — no cross-platform comparison possible
    return { kind: 'no-sync-data' };
  }

  // Both platforms have data
  const iosVersion = sync.ios as string;
  const androidVersion = sync.android as string;

  const cmp = compareFlutterVersions(iosVersion, androidVersion);

  if (cmp === 0) {
    return { kind: 'versions-match', suggestedVersion: iosVersion };
  }

  // Higher version is the suggested one
  const suggestedVersion = cmp > 0 ? iosVersion : androidVersion;
  return { kind: 'versions-differ', suggestedVersion, iosVersion, androidVersion };
}
