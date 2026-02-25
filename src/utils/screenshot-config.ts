import type { ScreenConfig } from '../types/config.js';

/**
 * Migrates old string[] screenshotScreens to ScreenConfig[].
 * Called on config load in the screenshots command before session start.
 * Each string becomes { name: string, enabled: true, platform: ["ios","android"] }.
 */
export function migrateScreenshotScreens(raw: unknown): ScreenConfig[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item === 'string') {
      return { name: item, enabled: true, platform: ['ios', 'android'] };
    }
    // Already an object — return as-is (trust existing structure)
    return item as ScreenConfig;
  });
}

/**
 * Builds the output filename for a screenshot.
 * Uses screen.filename if set, otherwise {index:02d}_{name}.png
 * index is 1-based.
 */
export function buildScreenFilename(screen: ScreenConfig, index: number): string {
  if (screen.filename) return screen.filename;
  const paddedIndex = String(index).padStart(2, '0');
  const safeName = screen.name.replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]/g, '_');
  return `${paddedIndex}_${safeName}.png`;
}

/**
 * Builds the output directory path for a screenshot.
 * Pattern: {projectPath}/screenshots/{platform}/{lang}/
 */
export function buildScreenshotDir(
  projectPath: string,
  platform: 'ios' | 'android',
  lang: string
): string {
  return `${projectPath}/screenshots/${platform}/${lang}`;
}

/**
 * Returns true if a screen should be captured for the given platform.
 * Uses screen.platform array (defaults to ["ios","android"] if not set).
 * Also checks screen.enabled (defaults to true if not set).
 */
export function shouldCaptureScreen(
  screen: ScreenConfig,
  platform: 'ios' | 'android'
): boolean {
  if (screen.enabled === false) return false;
  const platforms = screen.platform ?? ['ios', 'android'];
  return platforms.includes(platform);
}
