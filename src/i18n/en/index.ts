import type { BaseTranslation } from '../i18n-types.js';

const en: BaseTranslation = {
  welcome: 'Welcome to Flutter Deploy!',
  selectLanguage: 'Select your language:',
  addFirstProject: 'Add your first project to get started.',
  selectProject: 'Select a project:',
  projectName: 'Project name:',
  projectPath: 'Flutter project path:',
  projectAdded: 'Project {name:string} added successfully.',
  projectDeleted: 'Project {name:string} deleted.',
  projectNotFound: "Project '{name:string}' not found.",
  noProjects: 'No projects registered.',
  addProjectHint: 'Run: flutter-deploy projects add',
  invalidPath: 'No pubspec.yaml found at {path:string}. Is this a Flutter project?',
  pathNotExists: 'Path does not exist: {path:string}',
  pathMoved: 'Project path no longer exists: {path:string}',
  updatePath: 'Enter the new path for {name:string}:',
  confirmDelete: "Delete project '{name:string}'? (config only, not the Flutter project)",
  editProject: 'Edit project: {name:string}',
  appStoreUrl: 'App Store Connect URL (optional):',
  playConsoleUrl: 'Google Play Console URL (optional):',
  appleIdEmail: 'Apple ID email:',
  appleAppSpecificPassword: 'App-Specific Password:',
  configSaved: 'Configuration saved.',
  languageSwitched: 'Language switched to {language:string}.',
  headerTitle: 'Flutter Deploy',
  noProjectSelected: 'No project selected',
  lastDeployed: 'last deployed: {time:string}',
  neverDeployed: 'never deployed',
  checks: {
    title: 'Environment Check',
    flutter: 'Flutter SDK',
    git: 'Git',
    xcrun: 'Xcode CLI Tools',
    adb: 'Android Debug Bridge',
    fastlane: 'fastlane',
    installed: 'installed',
    notInstalled: 'not installed',
    skipped: 'skipped',
    macOsOnly: 'macOS only',
    missing: '{tool:string} is not installed. Install: {installCmd:string}',
    mandatoryMissing: '{tool:string} is required and must be installed before continuing.',
    iosDisabled: 'iOS features are disabled (requires macOS).',
    allPassed: 'All required tools are available.',
  },
  firstRun: {
    welcome: "🚀 Welcome! Let's get your Flutter app ready to ship.",
    setupComplete: "Setup complete! You're ready to deploy.",
  },
  projects: {
    title: 'Projects',
    add: 'Add project',
    remove: 'Remove project',
    edit: 'Edit project',
    list: 'List projects',
    back: 'Back',
    nameExists: "A project with name '{name:string}' already exists.",
  },
  version: {
    title: 'Version Management',
    currentLabel: 'Current:',
    publishedLabel: 'Published:',
    commitsLabel: 'Commits:',
    lastDeployLabel: 'Last deploy:',
    fileLabel: 'File:',
    noPublished: '— (no published version)',
    publishedDetail: '{version:string} (iOS: {ios:string}, Android: {android:string})',
    commitsSince: '{count:number} since last deploy',
    commitsSinceVersion: '{count:number} commits since last version change',
    bumpQuestion: 'Bump version?',
    noBump: 'No version change.',
    bumpTitle: 'Select bump type:',
    lastUsed: '(last used)',
    suggested: '← suggested',
    confirmType: 'Type:',
    confirmCurrent: 'Current:',
    confirmNew: 'New:',
    confirmApply: 'Apply?',
    warningLower: '⚠ Commits suggest {suggested:string}',
    buildConflictWarning: 'Build number conflict detected',
    buildConflictDetail: 'Last published: {build:number} (iOS: {ios:number}, Android: {android:number})',
    buildConflictConfirm: 'Auto-correct build number?',
    buildNoProtection: 'ℹ No published build number stored — protection inactive',
    noConventional: 'ℹ No conventional commits found — suggestion unavailable',
    commitAnalysis: 'Commits: {feats:number} feat, {fixes:number} fix → suggested {suggested:string}',
    versionUpdated: '✓ Version updated: {from:string} → {to:string}',
    customPrompt: 'Enter version (X.Y.Z):',
    never: 'never',
  },
  ios: {
    // Pre-build confirmation
    confirmBuildTitle: 'iOS Build',
    confirmVersion: 'Version: {version:string}',
    confirmPlatform: 'Platform: iOS (TestFlight)',
    confirmTarget: 'Target: {target:string}',
    confirmProceed: 'Start build?',

    // Build stages
    buildStarting: 'Building iOS app...',
    stageCompiling: 'compiling',
    stageSigning: 'signing',
    stagePackaging: 'packaging',

    // Build success summary
    buildSuccess: 'Build complete',
    ipaPath: 'IPA: {path:string}',
    ipaSize: 'Size: {size:string}',
    buildTime: 'Time: {time:string}',

    // Build warnings
    warningsTitle: 'Warnings:',

    // Upload method selection
    uploadMethodTitle: 'Select upload method:',
    uploadMethodAltool: 'xcrun altool (Apple built-in)',
    uploadMethodFastlane: 'Fastlane pilot',

    // Pre-upload confirmation
    confirmUpload: 'Proceed to upload? (sends to App Store Connect)',

    // Upload stages
    uploadStarting: 'Uploading to TestFlight...',
    stageValidating: 'validating',
    stageUploading: 'uploading',
    stageConfirming: 'confirming',

    // Upload success summary
    uploadSuccess: 'Upload complete',
    uploadVersion: 'Version: {version:string}',
    uploadPlatform: 'Platform: iOS',
    uploadBuildTime: 'Build time: {time:string}',
    uploadUploadTime: 'Upload time: {time:string}',
    uploadIpaSize: 'IPA size: {size:string}',
    uploadTestFlight: 'TestFlight: build processing (check App Store Connect)',

    // Error messages
    buildFailed: 'Build failed',
    uploadFailed: 'Upload failed',
    retryOrCancel: 'Retry upload or cancel?',
    retryChoice: 'Retry',
    cancelChoice: 'Cancel',
    logSaved: 'Full output saved to: {path:string}',

    // Actionable error suggestions
    errorSigning: 'Check your provisioning profile and signing certificate in Xcode.',
    errorNetwork: 'Check your internet connection and try again.',
    errorAuth: 'Check your API key credentials (key ID, issuer ID, .p8 file).',
    errorAppPassword: 'Check your Apple ID email and App-Specific Password.',
    errorGeneric: 'See the log file above for details.',

    // Credential prompts
    credentialMissing: 'API key not found. To create one:',
    credentialInstructions: '1. Go to App Store Connect > Users and Access > Integrations > App Store Connect API\n2. Generate a new key with App Manager role\n3. Download the .p8 file',
    credentialPromptPath: 'Enter the .p8 key file path:',
    credentialInvalid: 'Credential validation failed: {error:string}',
    credentialValid: 'Credentials verified.',

    // Auth method
    authMethodTitle: 'Select authentication method:',
    authMethodApiKey: 'API Key (.p8)',
    authMethodAppPassword: 'App-Specific Password',
    appPasswordMissing: 'Apple ID email or App-Specific Password not configured.',
    appPasswordInstructions: '1. Go to appleid.apple.com > Sign-In and Security > App-Specific Passwords\n2. Generate a new password\n3. Set APPLE_ID_EMAIL and APPLE_APP_SPECIFIC_PASSWORD environment variables',

    // Missing config prompts
    promptAppleId: 'Enter numeric Apple ID (App Store Connect > App Information):',
    promptBundleId: 'Enter iOS bundle identifier (e.g., com.example.app):',

    // Fastlane errors
    fastlaneNotInstalled: 'Fastlane is not installed.',
    fastlaneInstallInstructions: 'Install with: gem install fastlane\nOr: brew install fastlane',

    // Dry-run
    dryRunPrefix: '[DRY-RUN]',
    dryRunBuild: '[DRY-RUN] flutter build ipa --release',
    dryRunUpload: '[DRY-RUN] xcrun altool --upload-package {path:string}',
    dryRunFastlane: '[DRY-RUN] fastlane pilot upload --ipa {path:string}',
    dryRunValidate: '[DRY-RUN] xcrun altool --list-providers',

    // Completion
    bellAlert: 'Done!',
  },
  android: {
    // Pre-build confirmation
    confirmBuildTitle: 'Android Build',
    confirmVersion: 'Version: {version:string}',
    confirmPlatform: 'Platform: Android (Google Play)',
    confirmTrack: 'Track: {track:string}',
    confirmProceed: 'Start build?',

    // Build stages
    buildStarting: 'Building Android app...',
    stageCompiling: 'compiling',
    stageBundling: 'bundling',
    stagePackaging: 'packaging',

    // Build success summary
    buildSuccess: 'Build complete',
    aabPath: 'AAB: {path:string}',
    aabSize: 'Size: {size:string}',
    buildTime: 'Time: {time:string}',

    // Build warnings
    warningsTitle: 'Warnings:',

    // Upload method selection
    uploadMethodTitle: 'Select upload method:',
    uploadMethodSupply: 'fastlane supply',
    uploadMethodApi: 'Google Play API (direct)',

    // Pre-upload confirmation
    confirmUpload: 'Proceed to upload? (sends to Google Play)',

    // Upload stages
    uploadStarting: 'Uploading to Google Play...',
    stageValidating: 'validating',
    stageUploading: 'uploading',
    stageProcessing: 'processing',

    // Upload success summary
    uploadSuccess: 'Upload complete',
    uploadVersion: 'Version: {version:string}',
    uploadVersionCode: 'versionCode: {code:string}',
    uploadPlatform: 'Platform: Android',
    uploadTrack: 'Track: {track:string}',
    uploadBuildTime: 'Build time: {time:string}',
    uploadUploadTime: 'Upload time: {time:string}',
    uploadAabSize: 'AAB size: {size:string}',

    // Error messages
    buildFailed: 'Build failed',
    uploadFailed: 'Upload failed',
    retryOrCancel: 'Retry upload or cancel?',
    retryChoice: 'Retry',
    cancelChoice: 'Cancel',
    logSaved: 'Full output saved to: {path:string}',

    // Actionable error suggestions
    errorKeystore: 'Check your Android keystore configuration in android/key.properties.',
    errorNetwork: 'Check your internet connection and try again.',
    errorAuth: 'Check your Service Account JSON key file and Play Console permissions.',
    errorVersion: 'Check versionCode — Google Play requires unique codes across all tracks.',
    errorGeneric: 'See the log file above for details.',

    // Credential prompts
    credentialMissing: 'Service Account JSON key not found. To create one:',
    credentialInstructions: '1. Go to Google Cloud Console > IAM & Admin > Service Accounts\n2. Create a service account or select an existing one\n3. Create a JSON key and download it\n4. In Play Console: Users and permissions > Invite the service account email\n5. Grant "Release to production" and "Release to testing tracks" permissions',
    credentialPromptPath: 'Enter the Service Account JSON key file path:',
    credentialInvalid: 'Credential validation failed: {error:string}',
    credentialValid: 'Credentials verified.',

    // First-time upload guidance
    firstUploadTitle: 'First Upload Required',
    firstUploadMessage: 'This app hasn\'t been published to Google Play yet.\nThe first upload must be done manually through the Play Console:',
    firstUploadSteps: '1. Go to https://play.google.com/console\n2. Click "Create app" and fill in the app details\n3. Navigate to: Release > Testing > Internal testing\n4. Click "Create new release"\n5. Upload your AAB file manually (build it first with: flutter build appbundle --release)\n   The AAB is at: build/app/outputs/bundle/release/app.aab\n6. Complete the release and submit\n7. After your first upload is approved, re-run this command to upload future versions',
    firstUploadServiceAccount: 'Note: Your Service Account must be granted access in Play Console:\n   Users and permissions > Invite new users > [service-account-email]\n   Permissions: Release to production, releases to testing',

    // versionCode validation
    versionCodeConflict: 'versionCode conflict: current {current:string} <= max across tracks {max:string} (in {track:string})',
    versionCodeSuggested: 'Suggested: {suggested:string}',
    versionCodeAccept: 'Continue with versionCode {code:string}?',
    versionCodeBlocked: 'Cannot verify versionCode — Google Play API is unreachable. Upload blocked.',

    // Track selection
    trackFlag: 'Upload track: internal|alpha|beta|production',

    // Missing config prompts
    promptPackageName: 'Enter Android package name (e.g., com.example.app):',

    // Fastlane errors
    fastlaneNotInstalled: 'Fastlane is not installed.',
    fastlaneInstallInstructions: 'Install with: gem install fastlane\nOr: brew install fastlane',

    // Dry-run
    dryRunPrefix: '[DRY-RUN]',
    dryRunBuild: '[DRY-RUN] flutter build appbundle --release',
    dryRunUploadApi: '[DRY-RUN] Google Play API: upload AAB to {track:string} track',
    dryRunUploadSupply: '[DRY-RUN] fastlane supply --aab {path:string} --track {track:string}',
    dryRunValidate: '[DRY-RUN] Validating Google Play credentials',
    dryRunVersionCode: '[DRY-RUN] Querying Google Play tracks for versionCode validation',

    // Completion
    bellAlert: 'Done!',
  },
  changelog: {
    title: 'Changelog',
    generating: 'Generating changelog...',
    generated: 'Changelog: {summary:string}',
    copiedToClipboard: 'Changelog copied to clipboard.',
    clipboardFailed: 'Could not copy to clipboard.',
    noCommits: 'No commits found since last deploy.',
    dryRunPreview: '[DRY-RUN] Changelog preview:',
    dryRunSkip: '[DRY-RUN] Would generate changelog (no file written, no clipboard copy).',
    fileWritten: 'Written to: {path:string}',
    noPreviousDeploy: 'No previous deploy found — including all commits.',
    changelogError: 'Changelog generation failed: {error:string}',
  },
  screenshot: {
    title: 'Screenshots',
    // Session start prompts
    selectPlatform: 'Which platform(s) to capture?',
    platformIos: 'iOS only',
    platformAndroid: 'Android only',
    platformBoth: 'Both iOS and Android',
    enterLang: 'Which language? (locale code, e.g. ar, en, fr)',
    // Device readiness errors
    noUdidConfigured: 'iOS Simulator UDID is not configured. Add it via: flutter-deploy projects edit',
    noSerialConfigured: 'Android emulator serial is not configured. Add it via: flutter-deploy projects edit',
    noScreensConfigured: 'No screens configured. Add screens via the manage screens menu.',
    wrongSimulatorRunning: 'Running simulator does not match configured UDID. Boot the correct simulator and retry.',
    // Simulator/emulator boot prompts
    noSimulatorRunning: 'No iOS Simulator is running.',
    bootSimulatorPrompt: 'Boot the configured simulator ({udid:string})?',
    bootingSimulator: 'Booting simulator...',
    simulatorBooted: 'Simulator booted successfully.',
    simulatorBootTimeout: 'Simulator boot timed out after 120s.',
    noEmulatorRunning: 'No Android emulator is running at the configured serial.',
    launchEmulatorPrompt: 'Launch Android emulator?',
    launchingEmulator: 'Launching emulator...',
    emulatorReady: 'Emulator is ready.',
    emulatorBootTimeout: 'Emulator boot timed out after 120s.',
    // Per-screen session UI
    capturingScreen: 'Screen {index:number}/{total:number}: {name:string}',
    screenDescription: '{description:string}',
    orientationPrompt: 'Switch app to {orientation:string} mode, then press Enter.',
    capturePrompt: '[Enter] capture  [s] skip  [r] retry  [q] quit',
    capturing: 'Capturing...',
    captured: 'Captured: {filename:string}',
    captureFailed: 'Capture failed: {error:string}',
    captureFailedOptions: '[r] retry  [s] skip  [q] quit',
    skipped: 'Skipped.',
    // Quit confirmation
    quitConfirm: '{count:number} screenshot(s) saved so far. Quit? [y/n]',
    // Session summary
    sessionSummary: 'Session complete',
    summaryScreen: 'Screen',
    summaryStatus: 'Status',
    summaryFile: 'File',
    statusCaptured: '✓ captured',
    statusFailed: '✗ failed',
    statusSkipped: '— skipped',
    totalCaptured: '{count:number} screenshot(s) captured.',
    // Manage screens TUI
    manageScreens: 'Manage Screens',
    addScreen: 'Add screen',
    editScreen: 'Edit screen',
    deleteScreen: 'Delete screen',
    toggleScreen: 'Enable/disable screen',
    reorderScreens: 'Reorder screens',
    screenAdded: "Screen '{name:string}' added.",
    screenDeleted: "Screen '{name:string}' deleted.",
    screenToggled: "Screen '{name:string}' is now {state:string}.",
    screenEnabled: 'enabled',
    screenDisabled: 'disabled',
    enterScreenName: 'Screen name:',
    reorderHint: '↑↓ move  Space grab/release  Enter confirm',
    backToMenu: 'Back',
  },
  deploy: {
    // Main menu
    menuTitle: 'What would you like to do?',
    groupDeploy: '── Deploy ──',
    groupTools: '── Tools ──',
    groupSettings: '── Settings ──',
    betaDeploy: 'Beta Deploy        (iOS + Android)',
    betaDeployIos: 'Beta Deploy iOS    (TestFlight)',
    betaDeployAndroid: 'Beta Deploy Android  (GP Internal)',
    releaseDeploy: 'Release Deploy     (iOS + Android)',
    releaseDeployIos: 'Release Deploy iOS  (App Store)',
    releaseDeployAndroid: 'Release Deploy Android  (GP Production)',
    screenshotsMenu: 'Screenshots',
    languageMenu: 'Language',
    exitMenu: 'Exit',

    // Confirmation screen
    confirmAppName: 'App:',
    confirmVersion: 'Version:',
    confirmPlatforms: 'Platforms:',
    confirmTrackIos: 'iOS:',
    confirmTrackAndroid: 'Android:',
    confirmLastDeploy: 'Last deploy:',
    confirmNever: 'never',
    releaseTitle: 'Release Deploy',
    betaTitle: 'Beta Deploy',
    releaseConfirmPrompt: 'Type "{appName:string}" to confirm:',
    releaseConfirmError: 'Must type exactly: {appName:string}',
    betaConfirmPrompt: 'Deploy beta to {platforms:string}?',

    // Platform order
    platformOrderPrompt: 'Which platform goes first?',
    iosFirst: 'iOS first, then Android',
    androidFirst: 'Android first, then iOS',

    // Version bump before deploy
    versionBumpPrompt: 'Bump version before deploy?',
    versionBumpCurrent: 'Current version: {version:string}',
    dryRunBumpSkip: '[DRY-RUN] Would bump {from:string} → {to:string}',

    // Error recovery
    platformFailed: '{platform:string} {step:string} failed. What next?',
    continueToNext: 'Continue to {platform:string}',
    retryFailed: 'Retry {platform:string}',
    cancelAll: 'Cancel all',
    uploadFailedRetry: 'Upload failed (build succeeded). What next?',
    retryUploadOnly: 'Retry upload only',
    rebuildAndRetry: 'Rebuild and retry',
    cancel: 'Cancel',

    // Deploy summary
    summaryTitle: 'Deploy Summary',
    summaryBuild: 'build',
    summaryUpload: 'upload',
    summaryTotal: 'Total:',

    // Config save
    deployComplete: 'Deploy complete — config saved.',
    dryRunNote: '[DRY-RUN] No files modified.',
    dryRunSaveSkip: '[DRY-RUN] Would save config (lastPublished, commitSha, deployDate).',
    configSaveSuccess: 'Config saved: version {version:string}, commit {sha:string}',

    // Store URLs (shown after successful deploy per DEP-03)
    storeUrlsTitle: 'Store URLs:',
    appStoreUrlLabel: 'App Store Connect:',
    playConsoleUrlLabel: 'Google Play Console:',

    // Screenshots stub
    screenshotsComingSoon: 'Screenshots: coming soon.',

    // Changelog (generated in orchestrator after successful deploy)
    changelogGenerated: 'Changelog: {summary:string}',
    changelogCopied: 'Changelog copied to clipboard.',
  },
  sync: {
    legacyConfigNotice: 'Version sync tracking is now available. Fields will populate after your next deploy.',
    // Phase 9 additions:
    versionsDifferNotice: 'Last Android deploy: {android:string} — Last iOS deploy: {ios:string}. Suggested: {suggested:string}',
    syncPrompt: 'Which version to use for this deploy?',
    partialDataNotice: 'No previous {current:string} deploy found — last {known:string}: {version:string}',
    partialDataConfirm: 'Proceed with first deploy on this platform?',
    manualEntry: 'Enter version manually',
    differentVersionWarning: 'Warning: deploying a different version than the other platform',
  },
};

export default en;
