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
};

export default ar;
