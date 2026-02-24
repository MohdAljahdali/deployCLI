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
};

export default en;
