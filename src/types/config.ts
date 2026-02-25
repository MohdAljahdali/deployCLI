export interface ScreenConfig {
  name: string;                           // required — display name and default filename basis
  delay?: number;                         // optional — ms to wait after capture before saving
  orientation?: 'portrait' | 'landscape'; // optional — informational; user prompted to switch manually
  description?: string;                   // optional — shown in session UI as context
  filename?: string;                      // optional — overrides default {index:02d}_{name}.png
  enabled?: boolean;                      // optional, default true — disabled screens are skipped
  platform?: string[];                    // optional, default ["ios","android"] — platform filter
}

export interface SyncState {
  ios?: string;
  android?: string;
}

export interface ProjectConfig {
  name: string;
  displayName: string;
  path: string;
  /** Optional per-project language override (PROJ-04 future path).
   *  Currently language is global per locked decision (GlobalConfig.language).
   *  This field exists for forward-compatibility if per-project override is needed later. */
  language?: 'en' | 'ar';
  appStoreUrl?: string;
  playConsoleUrl?: string;
  screenshotScreens: ScreenConfig[];
  iosSimulatorUdid?: string;      // mandatory at session start if iOS selected
  androidEmulatorSerial?: string; // mandatory at session start if Android selected
  lastBumpPreference?: 'build' | 'patch' | 'minor' | 'major';
  lastDeployedCommitSha?: string;
  lastDeployedAt?: string;
  lastPublishedVersion?: string;              // e.g. "1.2.2+4"
  lastPublishedIosBuildNumber?: number;       // e.g. 7
  lastPublishedAndroidBuildNumber?: number;   // e.g. 5
  /** نسخة آخر نشر ناجح لكل منصة — تُكتب بعد كل رفع ناجح (SYNC-03) */
  sync?: SyncState;
  iosUploader: 'altool' | 'fastlane';
  appStoreKeyId?: string;
  appStoreIssuerId?: string;
  googlePlayKeyPath?: string;
  /** Android package name (e.g., com.example.app) — required for Google Play upload */
  androidPackageName?: string;
  /** Numeric App Store Connect app ID (required for --upload-package) */
  appleId?: string;
  /** iOS bundle identifier (e.g., com.example.app) */
  bundleId?: string;
  /** Explicit file path to .p8 key (user-provided) */
  appStoreKeyPath?: string;
  /** App-Specific Password for alternative auth via xcrun altool */
  appleAppSpecificPassword?: string;
  /** Apple ID email address (used with App-Specific Password auth) */
  appleIdEmail?: string;
}

export interface GlobalConfig {
  language: 'en' | 'ar';
}
