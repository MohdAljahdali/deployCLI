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
  lastPublishedVersion?: string;              // e.g. "1.2.2+4"
  lastPublishedIosBuildNumber?: number;       // e.g. 7
  lastPublishedAndroidBuildNumber?: number;   // e.g. 5
  iosUploader: 'altool' | 'fastlane';
  appStoreKeyId?: string;
  appStoreIssuerId?: string;
  googlePlayKeyPath?: string;
}

export interface GlobalConfig {
  language: 'en' | 'ar';
}
