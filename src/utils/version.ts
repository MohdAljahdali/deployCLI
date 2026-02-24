import semver from 'semver';

export type BumpType = 'build' | 'patch' | 'minor' | 'major';

/**
 * Compute the resulting full version string (X.Y.Z+build) after applying a bump.
 *
 * Build number protection: ALL bump types use max(currentBuild, lastPublishedBuildNumber) + 1.
 * The build number always advances — it does NOT reset to 1 on semver bumps.
 * Example: patch 1.2.3+5 with lastPublished=0 → 1.2.4+6 (max(5,0)+1=6)
 */
export function computeBumpResult(
  currentFullVersion: string,       // e.g. "1.2.3+5"
  bumpType: BumpType,
  lastPublishedBuildNumber: number  // 0 if never published
): string {
  const [semverPart, buildStr = '1'] = currentFullVersion.split('+');
  const currentBuild = parseInt(buildStr, 10);
  const nextBuild = Math.max(currentBuild, lastPublishedBuildNumber) + 1;

  if (bumpType === 'build') {
    return `${semverPart}+${nextBuild}`;
  }

  const newSemver = semver.inc(semverPart!, bumpType)!;
  return `${newSemver}+${nextBuild}`;
}

/**
 * Compute the protected build number using platform-specific last-published values.
 * Returns the conflict status and the protected (safe) build number.
 */
export function getProtectedBuildNumber(
  currentBuild: number,
  lastPublishedIosBuild: number,
  lastPublishedAndroidBuild: number
): { protectedBuild: number; hasConflict: boolean; maxPublished: number } {
  const maxPublished = Math.max(lastPublishedIosBuild, lastPublishedAndroidBuild);
  const hasConflict = currentBuild <= maxPublished;
  const protectedBuild = Math.max(currentBuild, maxPublished) + 1;
  return { protectedBuild, hasConflict, maxPublished };
}

/**
 * Validate a custom version string entered by the user.
 * Returns true if valid, or an error message string if invalid.
 */
export function validateCustomVersion(
  input: string,
  currentSemver: string
): true | string {
  if (!semver.valid(input)) {
    return 'Enter a full version in X.Y.Z format (e.g. 2.0.0)';
  }
  if (!semver.gt(input, currentSemver)) {
    return `Version must be greater than current (${currentSemver})`;
  }
  return true;
}
