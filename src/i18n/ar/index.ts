import type { Translation } from '../i18n-types.js';

const ar: Translation = {
  welcome: '!مرحباً بك في Flutter Deploy',
  selectLanguage: ':اختر لغتك',
  addFirstProject: '.أضف مشروعك الأول للبدء',
  selectProject: ':اختر مشروعاً',
  projectName: ':اسم المشروع',
  projectPath: ':مسار مشروع Flutter',
  projectAdded: '.تمت إضافة المشروع {name} بنجاح',
  projectDeleted: '.تم حذف المشروع {name}',
  projectNotFound: ".المشروع '{name}' غير موجود",
  noProjects: '.لا توجد مشاريع مسجّلة',
  addProjectHint: 'flutter-deploy projects add :تشغيل',
  invalidPath: '{path} .لم يتم العثور على pubspec.yaml في. هل هذا مشروع Flutter؟',
  pathNotExists: '{path} :المسار غير موجود',
  pathMoved: '{path} :مسار المشروع لم يعد موجوداً',
  updatePath: '{name} :أدخل المسار الجديد لـ',
  confirmDelete: "'{name}' هل تريد حذف المشروع؟ (الإعدادات فقط، لا يُحذف مشروع Flutter)",
  editProject: '{name} :تعديل المشروع',
  appStoreUrl: ':(اختياري) رابط App Store Connect',
  playConsoleUrl: ':(اختياري) رابط Google Play Console',
  appleIdEmail: ':البريد الإلكتروني لـ Apple ID',
  appleAppSpecificPassword: ':كلمة المرور الخاصة بالتطبيق',
  configSaved: '.تم حفظ الإعدادات',
  languageSwitched: '.{language} تم تغيير اللغة إلى',
  headerTitle: 'Flutter Deploy',
  noProjectSelected: 'لم يتم اختيار مشروع',
  lastDeployed: '{time} :آخر نشر',
  neverDeployed: 'لم يُنشر من قبل',
  checks: {
    title: 'فحص البيئة',
    flutter: 'Flutter SDK',
    git: 'Git',
    xcrun: 'Xcode أدوات سطر أوامر',
    adb: 'Android Debug Bridge',
    fastlane: 'fastlane',
    installed: 'مثبّت',
    notInstalled: 'غير مثبّت',
    skipped: 'تم تخطيه',
    macOsOnly: 'macOS فقط',
    missing: '{tool} غير مثبّت. التثبيت: {installCmd}',
    mandatoryMissing: '{tool} مطلوب ويجب تثبيته قبل المتابعة.',
    iosDisabled: '.(يتطلب macOS) iOS ميزات معطّلة',
    allPassed: '.جميع الأدوات المطلوبة متاحة',
  },
  firstRun: {
    welcome: "🚀 مرحباً! لنجهّز تطبيقك لعملية النشر.",
    setupComplete: ".اكتمل الإعداد! أنت جاهز للنشر",
  },
  projects: {
    title: 'المشاريع',
    add: 'إضافة مشروع',
    remove: 'حذف مشروع',
    edit: 'تعديل مشروع',
    list: 'قائمة المشاريع',
    back: 'رجوع',
    nameExists: ".'{name}' يوجد مشروع بالاسم",
  },
  version: {
    title: 'إدارة الإصدارات',
    currentLabel: ':الحالي',
    publishedLabel: ':المنشور',
    commitsLabel: ':التغييرات',
    lastDeployLabel: ':آخر نشر',
    fileLabel: ':الملف',
    noPublished: '— (لا يوجد إصدار منشور)',
    publishedDetail: '({android} :Android ،{ios} :iOS) {version}',
    commitsSince: '{count} تغيير منذ آخر نشر',
    commitsSinceVersion: '{count} تغيير منذ آخر تحديث للإصدار',
    bumpQuestion: 'تحديث الإصدار؟',
    noBump: '.لم يتم تغيير الإصدار',
    bumpTitle: ':اختر نوع التحديث',
    lastUsed: '(آخر استخدام)',
    suggested: '← مقترح',
    confirmType: ':النوع',
    confirmCurrent: ':الحالي',
    confirmNew: ':الجديد',
    confirmApply: 'تطبيق؟',
    warningLower: '⚠ التغييرات تقترح {suggested}',
    buildConflictWarning: 'تم اكتشاف تعارض في رقم البناء',
    buildConflictDetail: '({android} :Android ،{ios} :iOS) {build} :آخر منشور',
    buildConflictConfirm: 'تصحيح رقم البناء تلقائياً؟',
    buildNoProtection: 'ℹ لا يوجد رقم بناء منشور محفوظ — الحماية غير نشطة',
    noConventional: 'ℹ لم يتم العثور على تغييرات تقليدية — الاقتراح غير متاح',
    commitAnalysis: '{suggested} مقترح ← fix {fixes} ،feat {feats} :التغييرات',
    versionUpdated: '{to} ← {from} :✓ تم تحديث الإصدار',
    customPrompt: ':(X.Y.Z) أدخل الإصدار',
    never: 'لم يُنشر',
  },
  ios: {
    // Pre-build confirmation
    confirmBuildTitle: 'بناء iOS',
    confirmVersion: '{version} :الإصدار',
    confirmPlatform: 'iOS (TestFlight) :المنصة',
    confirmTarget: '{target} :الهدف',
    confirmProceed: 'بدء البناء؟',

    // Build stages
    buildStarting: '...جارٍ بناء تطبيق iOS',
    stageCompiling: 'تجميع',
    stageSigning: 'توقيع',
    stagePackaging: 'تغليف',

    // Build success summary
    buildSuccess: 'اكتمل البناء',
    ipaPath: '{path} :IPA',
    ipaSize: '{size} :الحجم',
    buildTime: '{time} :الوقت',

    // Build warnings
    warningsTitle: ':تحذيرات',

    // Upload method selection
    uploadMethodTitle: ':اختر طريقة الرفع',
    uploadMethodAltool: '(أداة Apple المدمجة) xcrun altool',
    uploadMethodFastlane: 'Fastlane pilot',

    // Pre-upload confirmation
    confirmUpload: 'متابعة الرفع؟ (يُرسل إلى App Store Connect)',

    // Upload stages
    uploadStarting: '...جارٍ الرفع إلى TestFlight',
    stageValidating: 'تحقق',
    stageUploading: 'رفع',
    stageConfirming: 'تأكيد',

    // Upload success summary
    uploadSuccess: 'اكتمل الرفع',
    uploadVersion: '{version} :الإصدار',
    uploadPlatform: 'iOS :المنصة',
    uploadBuildTime: '{time} :وقت البناء',
    uploadUploadTime: '{time} :وقت الرفع',
    uploadIpaSize: '{size} :حجم IPA',
    uploadTestFlight: '(تحقق من App Store Connect) TestFlight: جارٍ المعالجة',

    // Error messages
    buildFailed: 'فشل البناء',
    uploadFailed: 'فشل الرفع',
    retryOrCancel: 'إعادة المحاولة أم إلغاء؟',
    retryChoice: 'إعادة المحاولة',
    cancelChoice: 'إلغاء',
    logSaved: '{path} :تم حفظ السجل الكامل في',

    // Actionable error suggestions
    errorSigning: '.تحقق من ملف التوفير وشهادة التوقيع في Xcode',
    errorNetwork: '.تحقق من اتصال الإنترنت وحاول مرة أخرى',
    errorAuth: '.(.p8 تحقق من بيانات مفتاح API (معرّف المفتاح، معرّف المُصدر، ملف',
    errorAppPassword: '.تحقق من بريد Apple ID وكلمة المرور الخاصة بالتطبيق',
    errorGeneric: '.راجع ملف السجل أعلاه للتفاصيل',

    // Credential prompts
    credentialMissing: ':مفتاح API غير موجود. لإنشاء واحد',
    credentialInstructions: 'App Store Connect > Users and Access > Integrations > App Store Connect API اذهب إلى .1\nApp Manager أنشئ مفتاحاً جديداً بدور .2\n.p8 حمّل ملف .3',
    credentialPromptPath: ':.p8 أدخل مسار ملف المفتاح',
    credentialInvalid: '{error} :فشل التحقق من البيانات',
    credentialValid: '.تم التحقق من البيانات',

    // Auth method
    authMethodTitle: ':اختر طريقة المصادقة',
    authMethodApiKey: '(.p8) API مفتاح',
    authMethodAppPassword: 'كلمة مرور خاصة بالتطبيق',
    appPasswordMissing: '.بريد Apple ID أو كلمة المرور الخاصة بالتطبيق غير مُعدّة',
    appPasswordInstructions: 'appleid.apple.com > تسجيل الدخول والأمان > كلمات المرور الخاصة بالتطبيقات اذهب إلى .1\nأنشئ كلمة مرور جديدة .2\nAPPLE_ID_EMAIL و APPLE_APP_SPECIFIC_PASSWORD عيّن متغيرات البيئة .3',

    // Missing config prompts
    promptAppleId: ':(App Store Connect > App Information) أدخل معرّف Apple الرقمي',
    promptBundleId: ':(com.example.app :مثال) أدخل معرّف حزمة iOS',

    // Fastlane errors
    fastlaneNotInstalled: '.Fastlane غير مثبّت',
    fastlaneInstallInstructions: 'gem install fastlane :التثبيت عبر\nbrew install fastlane :أو',

    // Dry-run
    dryRunPrefix: '[DRY-RUN]',
    dryRunBuild: '[DRY-RUN] flutter build ipa --release',
    dryRunUpload: '[DRY-RUN] xcrun altool --upload-package {path}',
    dryRunFastlane: '[DRY-RUN] fastlane pilot upload --ipa {path}',
    dryRunValidate: '[DRY-RUN] xcrun altool --list-providers',

    // Completion
    bellAlert: '!تم',
  },
  android: {
    // Pre-build confirmation
    confirmBuildTitle: 'بناء Android',
    confirmVersion: '{version} :الإصدار',
    confirmPlatform: 'Android (Google Play) :المنصة',
    confirmTrack: '{track} :المسار',
    confirmProceed: 'بدء البناء؟',

    // Build stages
    buildStarting: '...جارٍ بناء تطبيق Android',
    stageCompiling: 'تجميع',
    stageBundling: 'تجميع الحزمة',
    stagePackaging: 'تغليف',

    // Build success summary
    buildSuccess: 'اكتمل البناء',
    aabPath: '{path} :AAB',
    aabSize: '{size} :الحجم',
    buildTime: '{time} :الوقت',

    // Build warnings
    warningsTitle: ':تحذيرات',

    // Upload method selection
    uploadMethodTitle: ':اختر طريقة الرفع',
    uploadMethodSupply: 'fastlane supply',
    uploadMethodApi: '(مباشر) Google Play API',

    // Pre-upload confirmation
    confirmUpload: 'متابعة الرفع؟ (يُرسل إلى Google Play)',

    // Upload stages
    uploadStarting: '...جارٍ الرفع إلى Google Play',
    stageValidating: 'تحقق',
    stageUploading: 'رفع',
    stageProcessing: 'معالجة',

    // Upload success summary
    uploadSuccess: 'اكتمل الرفع',
    uploadVersion: '{version} :الإصدار',
    uploadVersionCode: '{code} :رمز الإصدار',
    uploadPlatform: 'Android :المنصة',
    uploadTrack: '{track} :المسار',
    uploadBuildTime: '{time} :وقت البناء',
    uploadUploadTime: '{time} :وقت الرفع',
    uploadAabSize: '{size} :حجم AAB',

    // Error messages
    buildFailed: 'فشل البناء',
    uploadFailed: 'فشل الرفع',
    retryOrCancel: 'إعادة المحاولة أم إلغاء؟',
    retryChoice: 'إعادة المحاولة',
    cancelChoice: 'إلغاء',
    logSaved: '{path} :تم حفظ السجل الكامل في',

    // Actionable error suggestions
    errorKeystore: '.android/key.properties تحقق من إعدادات التوقيع في',
    errorNetwork: '.تحقق من اتصال الإنترنت وحاول مرة أخرى',
    errorAuth: '.تحقق من ملف مفتاح JSON لحساب الخدمة وصلاحيات Play Console',
    errorVersion: '.تحقق من رمز الإصدار — Google Play يتطلب رموز فريدة عبر جميع المسارات',
    errorGeneric: '.راجع ملف السجل أعلاه للتفاصيل',

    // Credential prompts
    credentialMissing: ':مفتاح JSON لحساب الخدمة غير موجود. لإنشاء واحد',
    credentialInstructions: 'Google Cloud Console > IAM & Admin > Service Accounts اذهب إلى .1\nأنشئ حساب خدمة أو اختر واحداً موجوداً .2\nأنشئ مفتاح JSON وحمّله .3\nادعُ بريد حساب الخدمة :Play Console > Users and permissions في .4\n"Release to production" و "Release to testing tracks" امنح صلاحيات .5',
    credentialPromptPath: ':أدخل مسار ملف مفتاح JSON لحساب الخدمة',
    credentialInvalid: '{error} :فشل التحقق من البيانات',
    credentialValid: '.تم التحقق من البيانات',

    // First-time upload guidance
    firstUploadTitle: 'مطلوب رفع أول',
    firstUploadMessage: ':لم يتم نشر هذا التطبيق على Google Play بعد\n:يجب رفع الإصدار الأول يدوياً عبر Play Console',
    firstUploadSteps: 'https://play.google.com/console اذهب إلى .1\nاضغط "إنشاء تطبيق" واملأ تفاصيل التطبيق .2\nRelease > Testing > Internal testing انتقل إلى .3\nاضغط "إنشاء إصدار جديد" .4\n(flutter build appbundle --release :ارفع ملف AAB يدوياً (ابنِه أولاً بـ .5\nbuild/app/outputs/bundle/release/app.aab :ملف AAB في\nأكمل الإصدار وأرسله .6\nبعد الموافقة على رفعك الأول، أعد تشغيل هذا الأمر لرفع الإصدارات المستقبلية .7',
    firstUploadServiceAccount: ':يجب منح حساب الخدمة صلاحية الوصول في Play Console :ملاحظة\n[بريد حساب الخدمة] > Users and permissions > Invite new users\nRelease to production, releases to testing :الصلاحيات',

    // versionCode validation
    versionCodeConflict: '({track} في) {max} <= الأقصى عبر المسارات {current} :تعارض رمز الإصدار: الحالي',
    versionCodeSuggested: '{suggested} :المقترح',
    versionCodeAccept: '{code} هل تريد المتابعة برمز الإصدار',
    versionCodeBlocked: '.لا يمكن التحقق من رمز الإصدار — واجهة Google Play غير متاحة. تم حظر الرفع',

    // Track selection
    trackFlag: 'internal|alpha|beta|production :مسار الرفع',

    // Missing config prompts
    promptPackageName: ':(com.example.app :مثال) أدخل اسم حزمة Android',

    // Fastlane errors
    fastlaneNotInstalled: '.Fastlane غير مثبّت',
    fastlaneInstallInstructions: 'gem install fastlane :التثبيت عبر\nbrew install fastlane :أو',

    // Dry-run
    dryRunPrefix: '[DRY-RUN]',
    dryRunBuild: '[DRY-RUN] flutter build appbundle --release',
    dryRunUploadApi: '[DRY-RUN] Google Play API: رفع AAB إلى مسار {track}',
    dryRunUploadSupply: '[DRY-RUN] fastlane supply --aab {path} --track {track}',
    dryRunValidate: '[DRY-RUN] التحقق من بيانات Google Play',
    dryRunVersionCode: '[DRY-RUN] استعلام مسارات Google Play للتحقق من رمز الإصدار',

    // Completion
    bellAlert: '!تم',
  },
  changelog: {
    title: 'سجل التغييرات',
    generating: 'جارٍ إنشاء سجل التغييرات...',
    generated: 'سجل التغييرات: {summary}',
    copiedToClipboard: 'تم نسخ سجل التغييرات إلى الحافظة.',
    clipboardFailed: 'تعذّر النسخ إلى الحافظة.',
    noCommits: 'لا توجد عمليات إيداع منذ آخر نشر.',
    dryRunPreview: '[DRY-RUN] معاينة سجل التغييرات:',
    dryRunSkip: '[DRY-RUN] سيتم إنشاء سجل التغييرات (لم يُكتب ملف، لم يُنسخ إلى الحافظة).',
    fileWritten: 'كُتب إلى: {path}',
    noPreviousDeploy: 'لا يوجد نشر سابق — يتم تضمين جميع عمليات الإيداع.',
    changelogError: 'فشل إنشاء سجل التغييرات: {error}',
  },
  screenshot: {
    title: 'لقطات الشاشة',
    selectPlatform: 'أي منصة(منصات) تريد التقاط؟',
    platformIos: 'iOS فقط',
    platformAndroid: 'Android فقط',
    platformBoth: 'iOS و Android معاً',
    enterLang: 'أي لغة؟ (رمز اللغة، مثلاً: ar، en، fr)',
    noUdidConfigured: 'معرّف UDID للمحاكي غير مضبوط. أضفه عبر: flutter-deploy projects edit',
    noSerialConfigured: 'رقم تعريف المحاكي Android غير مضبوط. أضفه عبر: flutter-deploy projects edit',
    noScreensConfigured: 'لا توجد شاشات مضبوطة. أضف شاشات عبر قائمة إدارة الشاشات.',
    wrongSimulatorRunning: 'المحاكي الذي يعمل لا يتطابق مع UDID المضبوط. شغّل المحاكي الصحيح وأعد المحاولة.',
    noSimulatorRunning: 'لا يوجد محاكي iOS قيد التشغيل.',
    bootSimulatorPrompt: 'هل تريد تشغيل المحاكي المضبوط ({udid})؟',
    bootingSimulator: 'جارٍ تشغيل المحاكي...',
    simulatorBooted: 'تم تشغيل المحاكي بنجاح.',
    simulatorBootTimeout: 'انتهت مهلة تشغيل المحاكي بعد 120 ثانية.',
    noEmulatorRunning: 'لا يوجد محاكي Android على الرقم التعريفي المضبوط.',
    launchEmulatorPrompt: 'هل تريد تشغيل محاكي Android؟',
    launchingEmulator: 'جارٍ تشغيل المحاكي...',
    emulatorReady: 'المحاكي جاهز.',
    emulatorBootTimeout: 'انتهت مهلة تشغيل المحاكي Android بعد 120 ثانية.',
    capturingScreen: 'الشاشة {index}/{total}: {name}',
    screenDescription: '{description}',
    orientationPrompt: 'بدّل التطبيق إلى وضع {orientation}، ثم اضغط Enter.',
    capturePrompt: '[Enter] التقاط  [s] تخطي  [r] إعادة  [q] إنهاء',
    capturing: 'جارٍ الالتقاط...',
    captured: 'تم الالتقاط: {filename}',
    captureFailed: 'فشل الالتقاط: {error}',
    captureFailedOptions: '[r] إعادة  [s] تخطي  [q] إنهاء',
    skipped: 'تم التخطي.',
    quitConfirm: 'تم حفظ {count} لقطة حتى الآن. هل تريد الإنهاء؟ [y/n]',
    sessionSummary: 'انتهت الجلسة',
    summaryScreen: 'الشاشة',
    summaryStatus: 'الحالة',
    summaryFile: 'الملف',
    statusCaptured: '✓ تم الالتقاط',
    statusFailed: '✗ فشل',
    statusSkipped: '— تم التخطي',
    totalCaptured: 'تم التقاط {count} لقطة.',
    manageScreens: 'إدارة الشاشات',
    addScreen: 'إضافة شاشة',
    editScreen: 'تعديل شاشة',
    deleteScreen: 'حذف شاشة',
    toggleScreen: 'تفعيل/تعطيل شاشة',
    reorderScreens: 'إعادة ترتيب الشاشات',
    screenAdded: "تمت إضافة الشاشة '{name}'.",
    screenDeleted: "تم حذف الشاشة '{name}'.",
    screenToggled: "الشاشة '{name}' الآن {state}.",
    screenEnabled: 'مفعّلة',
    screenDisabled: 'معطّلة',
    enterScreenName: 'اسم الشاشة:',
    reorderHint: '↑↓ تحريك  Space إمساك/إفلات  Enter تأكيد',
    backToMenu: 'رجوع',
  },
  deploy: {
    // Main menu
    menuTitle: 'ماذا تريد أن تفعل؟',
    groupDeploy: '── نشر ──',
    groupTools: '── أدوات ──',
    groupSettings: '── إعدادات ──',
    betaDeploy: 'نشر تجريبي        (iOS + Android)',
    betaDeployIos: 'نشر تجريبي iOS    (TestFlight)',
    betaDeployAndroid: 'نشر تجريبي Android  (GP Internal)',
    releaseDeploy: 'نشر رسمي       (iOS + Android)',
    releaseDeployIos: 'نشر رسمي iOS   (App Store)',
    releaseDeployAndroid: 'نشر رسمي Android  (GP Production)',
    screenshotsMenu: 'لقطات الشاشة',
    languageMenu: 'اللغة',
    exitMenu: 'خروج',

    // Confirmation screen
    confirmAppName: ':التطبيق',
    confirmVersion: ':الإصدار',
    confirmPlatforms: ':المنصات',
    confirmTrackIos: ':iOS',
    confirmTrackAndroid: ':Android',
    confirmLastDeploy: ':آخر نشر',
    confirmNever: 'لم يُنشر',
    releaseTitle: 'نشر رسمي',
    betaTitle: 'نشر تجريبي',
    releaseConfirmPrompt: '"{appName}" اكتب للتأكيد:',
    releaseConfirmError: '{appName} :يجب الكتابة بالضبط',
    betaConfirmPrompt: '{platforms} هل تريد نشر النسخة التجريبية على',

    // Platform order
    platformOrderPrompt: 'أي منصة تبدأ أولاً؟',
    iosFirst: 'iOS أولاً، ثم Android',
    androidFirst: 'Android أولاً، ثم iOS',

    // Version bump before deploy
    versionBumpPrompt: 'تحديث الإصدار قبل النشر؟',
    versionBumpCurrent: '{version} :الإصدار الحالي',
    dryRunBumpSkip: '{to} ← {from} [DRY-RUN] سيتم تحديث الإصدار من',

    // Error recovery
    platformFailed: '{platform} {step} فشل. ماذا تريد؟',
    continueToNext: '{platform} متابعة إلى',
    retryFailed: '{platform} إعادة المحاولة',
    cancelAll: 'إلغاء الكل',
    uploadFailedRetry: 'فشل الرفع (البناء نجح). ماذا تريد؟',
    retryUploadOnly: 'إعادة محاولة الرفع فقط',
    rebuildAndRetry: 'إعادة البناء والمحاولة',
    cancel: 'إلغاء',

    // Deploy summary
    summaryTitle: 'ملخص النشر',
    summaryBuild: 'بناء',
    summaryUpload: 'رفع',
    summaryTotal: ':المجموع',

    // Config save
    deployComplete: '.اكتمل النشر — تم حفظ الإعدادات',
    dryRunNote: '.[DRY-RUN] لم يتم تعديل أي ملفات',
    dryRunSaveSkip: '.(lastPublished, commitSha, deployDate) [DRY-RUN] سيتم حفظ الإعدادات',
    configSaveSuccess: '{sha} ، الالتزام {version} :تم حفظ الإعدادات: الإصدار',

    // Store URLs (shown after successful deploy per DEP-03)
    storeUrlsTitle: ':روابط المتاجر',
    appStoreUrlLabel: ':App Store Connect',
    playConsoleUrlLabel: ':Google Play Console',

    // Screenshots stub
    screenshotsComingSoon: '.لقطات الشاشة: قريباً',

    // Changelog (generated in orchestrator after successful deploy)
    changelogGenerated: 'سجل التغييرات: {summary}',
    changelogCopied: 'تم نسخ سجل التغييرات إلى الحافظة.',
  },
  sync: {
    legacyConfigNotice: 'تتبع مزامنة الإصدار متاح الآن. ستظهر البيانات بعد أول نشر قادم.',
    // Phase 9 additions:
    versionsDifferNotice: 'آخر نشر Android: {android} — آخر نشر iOS: {ios}. سيُستخدم: {suggested}',
    syncPrompt: 'أي إصدار تريد استخدامه في هذا النشر؟',
    partialDataNotice: 'لا يوجد سجل {current} سابق — آخر {known}: {version}',
    partialDataConfirm: 'هل تريد المتابعة بأول نشر على هذه المنصة؟',
    manualEntry: 'إدخال إصدار يدوياً',
    differentVersionWarning: 'تحذير: ستنشر بإصدار مختلف عن المنصة الأخرى',
  },
};

export default ar;
