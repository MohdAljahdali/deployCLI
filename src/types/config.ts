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
  screenshotScreens: string[];
  lastBumpPreference?: 'build' | 'patch' | 'minor' | 'major';
  lastDeployedCommitSha?: string;
  lastDeployedAt?: string;
  iosUploader: 'altool' | 'fastlane';
  appStoreKeyId?: string;
  appStoreIssuerId?: string;
  googlePlayKeyPath?: string;
}

export interface GlobalConfig {
  language: 'en' | 'ar';
}
