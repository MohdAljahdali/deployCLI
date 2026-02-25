# Phase 8: Config Foundation - Research

**Researched:** 2026-02-25
**Domain:** package.json bin aliases, TypeScript interface extension, i18n key registration
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**سلوك أمر deploy:**
- `deploy` هو الأمر الأساسي الذي سيكتبه المستخدم دائماً
- `flutter-deploy` يبقى صالحاً للتوافق الخلفي (كلاهما يشير لنفس `dist/index.js`)
- سطر --help يظهر: `Usage: flutter-deploy [command]` (الاسم الرسمي ثابت)
- header الشاشة يعرض: `Flutter Deploy CLI` (وليس `deploy`)
- الأداة مثبتة عالمياً عبر `npm install -g` أو `npm link`

**صيغة حقول توحيد النسخ:**
- النسخة تُحفظ كنص واحد بصيغة pubspec: `"1.2.5+10"`
- الحقول تحت كتلة فرعية `sync` داخل `ProjectConfig`:
  ```json
  { "sync": { "ios": "1.2.5+10", "android": "1.2.4+9" } }
  ```
- عند عرض التوحيد للمستخدم (Phase 9): رسالة هادئة بسيطة
- إذا لم يوجد حقل `sync` بعد: يُنشأ تلقائياً كـ `sync: {}` عند أول رفع ناجح

**التوافق مع configs القديمة:**
- الحقول القديمة (`lastPublishedIosBuildNumber`، `lastPublishedAndroidBuildNumber`) تبقى كما هي
- الكتلة `sync` تُضاف جنباً إليهما كحقول جديدة اختيارية (`?:`)
- عند أول تشغيل على config قديم بدون `sync`: رسالة مرة واحدة حسب لغة الواجهة
- لا migration تلقائية — الحقل يُنشأ عند الحاجة فقط

### Claude's Discretion
- موضع رسالة "أول تشغيل" (في startup أم عند تشغيل أمر deploy؟)
- اختيار مفتاح i18n المناسب للرسالة
- طريقة اكتشاف "config قديم" (فحص وجود `sync` في الكائن)

### Deferred Ideas (OUT OF SCOPE)
- لا يوجد قسم مؤجل في CONTEXT.md
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ALIAS-01 | User can run the tool with `deploy` command (in addition to existing `flutter-deploy`) | إضافة حقل ثانٍ في `bin` بـ package.json يشير لنفس `dist/index.js` |
| SYNC-03 | After each successful deployment, the tool saves the deployed version+build to a per-platform config field under `sync: { ios, android }` nested object | إضافة interface `SyncState` اختياري لـ `ProjectConfig`، وتحديث `deploy-orchestrator.ts` Step 5 ليكتب هذا الحقل |
</phase_requirements>

---

## Summary

هذه المرحلة تنجز مهمتين مستقلتين تماماً: إضافة alias للأمر في `package.json`، وتوسيع نوع `ProjectConfig` بكتلة `sync`. لا يوجد تغيير في سلوك النشر الفعلي — المرحلة 9 هي من ستقرأ وتستخدم هذه الحقول.

**المهمة الأولى (ALIAS-01)** تعديل سطر واحد في `package.json`: إضافة `"deploy": "dist/index.js"` إلى `bin`. بعد إعادة تشغيل `npm link` أو إعادة التثبيت العالمي، يعمل كلا الأمرين. اسم البرنامج في Commander يبقى `flutter-deploy` (محدد في `program.name('flutter-deploy')` في `src/index.ts`)، لذا `--help` يعرض الاسم الرسمي تلقائياً.

**المهمة الثانية (SYNC-03)** تتطلب ثلاث خطوات: (1) تعريف interface `SyncState` وإضافة `sync?: SyncState` إلى `ProjectConfig` في `src/types/config.ts`، (2) تسجيل مفتاح i18n لرسالة "أول تشغيل مع config قديم"، (3) في `deploy-orchestrator.ts` Step 5 — إضافة كتابة `sync.ios` أو `sync.android` بعد كل رفع ناجح.

**التوصية الأساسية:** ابدأ بـ ALIAS-01 (تعديل سطر واحد) ثم SYNC-03 (ثلاث خطوات منفصلة).

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | ~5.8 (موجود) | تعريف الأنواع | موجود بالفعل في المشروع |
| typesafe-i18n | ^5.27.1 (موجود) | i18n لرسائل الواجهة | موجود ومستخدم في كل الملفات |

### Supporting
لا توجد مكتبات إضافية مطلوبة. كل ما يلزم موجود في المشروع.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| تعديل `bin` في package.json | تثبيت حزمة wrapper منفصلة | الحزمة المنفصلة تعقيد غير ضروري لمجرد alias |
| `sync?: SyncState` nested | حقول مسطحة `lastDeployedIosVersion?` | القرار مقفل بالـ CONTEXT.md — استخدم الـ nested structure |

**Installation:**
```bash
# لا يلزم تثبيت أي حزمة جديدة
```

---

## Architecture Patterns

### الحالة الراهنة للملفات المعنية

```
src/
├── index.ts                    # program.name('flutter-deploy') — يبقى كما هو
├── types/
│   └── config.ts               # يُضاف interface SyncState + حقل sync?
├── utils/
│   └── deploy-orchestrator.ts  # يُعدَّل Step 5 ليكتب sync.ios / sync.android
├── startup.ts                  # موضع محتمل لرسالة "أول تشغيل بدون sync"
└── i18n/
    ├── en/index.ts             # يُضاف مفتاح رسالة sync
    └── ar/index.ts             # يُضاف المفتاح المقابل بالعربية
package.json                    # يُضاف "deploy": "dist/index.js" في bin
```

### Pattern 1: إضافة bin alias في package.json

**ما هو:** npm يدعم أسماء متعددة في `bin` تشير لنفس الملف.

**مثال:**
```json
// package.json — الحالة الراهنة
"bin": {
  "flutter-deploy": "dist/index.js"
}

// package.json — بعد التعديل
"bin": {
  "flutter-deploy": "dist/index.js",
  "deploy": "dist/index.js"
}
```

**ما يحدث بعد التعديل:**
- `npm link` أو `npm install -g` ينشئ رابطاً رمزياً لكلا الاسمين
- الملف المنفَّذ واحد — لا code duplication
- `program.name('flutter-deploy')` في Commander يُحدد اسم `--help`، مستقل عن اسم bin

**ملاحظة مهمة:** التعديل لا يسري إلا بعد إعادة تشغيل `npm link` أو إعادة التثبيت. هذا ليس كود، بل إعداد npm. يجب توثيقه في verification.

**الثقة:** HIGH — سلوك npm الموثق رسمياً.

### Pattern 2: تمديد TypeScript Interface بنوع اختياري متداخل

**ما هو:** إضافة interface فرعي وربطه بحقل اختياري في interface رئيسي.

**مثال:**
```typescript
// src/types/config.ts — الإضافة المطلوبة

/** آخر نسخة منشورة لكل منصة، بصيغة pubspec: "1.2.5+10" */
export interface SyncState {
  ios?: string;
  android?: string;
}

export interface ProjectConfig {
  // ... الحقول الموجودة تبقى بدون تغيير ...
  lastPublishedIosBuildNumber?: number;       // لا يُحذف — يبقى للتوافق الخلفي
  lastPublishedAndroidBuildNumber?: number;  // لا يُحذف — يبقى للتوافق الخلفي

  /** آخر نسخة منشورة لكل منصة (SYNC-03) */
  sync?: SyncState;
}
```

**لماذا `SyncState` كـ interface منفصل:**
- TypeScript يتعامل مع الكائنات المتداخلة بشكل نظيف
- يسهّل قراءة النوع في Phase 9
- نمط شائع في الكود الحالي (انظر `ScreenConfig` منفصل عن `ProjectConfig`)

**الثقة:** HIGH — نمط TypeScript قياسي.

### Pattern 3: كتابة `sync` في deploy-orchestrator.ts

**الموضع الصحيح:** Step 5 في `runCombinedDeployFlow` — بعد كتابة `lastPublishedIosBuildNumber` مباشرة.

**الكود الحالي (السطور 380-388 من deploy-orchestrator.ts):**
```typescript
for (const result of successfulResults) {
  if (result.platform === 'ios') {
    projectConfig.lastPublishedIosBuildNumber = buildNum;
  } else if (result.platform === 'android') {
    projectConfig.lastPublishedAndroidBuildNumber = buildNum;
  }
}
projectConfig.lastPublishedVersion = versionAfter.fullVersion;
```

**التعديل المطلوب:**
```typescript
// تهيئة sync إن لم يكن موجوداً
if (!projectConfig.sync) {
  projectConfig.sync = {};
}

for (const result of successfulResults) {
  if (result.platform === 'ios') {
    projectConfig.lastPublishedIosBuildNumber = buildNum;
    projectConfig.sync.ios = versionAfter.fullVersion;       // مثال: "1.2.5+10"
  } else if (result.platform === 'android') {
    projectConfig.lastPublishedAndroidBuildNumber = buildNum;
    projectConfig.sync.android = versionAfter.fullVersion;   // مثال: "1.2.5+10"
  }
}
```

**لماذا `versionAfter.fullVersion` وليس `versionAfter.version`:**
- `fullVersion` = `"1.2.5+10"` (يشمل build number) — هذا ما قرره المستخدم في CONTEXT.md
- `version` = `"1.2.5"` فقط (بدون build number)

**الثقة:** HIGH — مقروء من الكود الحالي مباشرة.

### Pattern 4: رسالة "أول تشغيل مع config قديم"

**طريقة اكتشاف config قديم:**
```typescript
// الطريقة المستحسنة: فحص وجود sync في الكائن
const isLegacyConfig = !('sync' in projectConfig);
// أو بالتبديل:
const isLegacyConfig = projectConfig.sync === undefined;
```

كلتا الطريقتين تعمل لأن TypeScript يحفظ undefined عند عدم وجود الحقل. الفرق عند التسلسل JSON: `undefined` لا تُكتب في JSON، لذا Config قديم حقيقي لن يحتوي على المفتاح أصلاً.

**موضع الرسالة (Claude's Discretion):**

التوصية: **في `startup.ts` بعد تحميل المشروع** (وليس في أمر deploy) لأنها رسالة تهيئة معلوماتية، وstartup هو أنسب مكان لفحوصات الحالة الأولى. العرض يكون مرة واحدة فقط، والمنطق يكون:
- اكتشف config قديم (لا يحتوي على `sync`)
- اعرض رسالة هادئة بسيطة
- لا تحفظ أي شيء — `sync` يُنشأ عند أول رفع ناجح فقط

**مفتاح i18n المقترح (Claude's Discretion):**
```
sync: {
  legacyConfigNotice: '...'
}
```

مثال للنص (الإنجليزية):
```
'Version sync tracking is now available. Fields will populate after your next deploy.'
```

مثال للنص (العربية):
```
'تتبع مزامنة الإصدار متاح الآن. ستظهر البيانات بعد أول نشر قادم.'
```

**الثقة:** MEDIUM — قرار تصميمي يعتمد على تفضيل المستخدم، لكن التوصية مبنية على فهم تدفق startup الحالي.

### Anti-Patterns to Avoid

- **لا تغيّر `program.name()`:** الاسم `flutter-deploy` ثابت كقرار مقفل. تغييره يُغيّر نص `--help`.
- **لا تحذف الحقول القديمة:** `lastPublishedIosBuildNumber` و`lastPublishedAndroidBuildNumber` يستخدمهما `deploy-orchestrator.ts` في السطر 62-65 لحماية build number. يبقيان.
- **لا تستخدم `program.name('deploy')`:** المستخدم قرر أن `flutter-deploy` هو الاسم الرسمي للبرنامج.
- **لا تضيف migration تلقائية:** القرار مقفل — لا تكتب `sync: {}` إلا عند أول رفع ناجح.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| دعم اسمين للأداة | حزمة wrapper أو script منفصل | حقل ثانٍ في `bin` بـ package.json | npm يدير ذلك تلقائياً |
| التحقق من نوع sync.ios | regex مخصص | TypeScript `string?` + قراءة مباشرة | الصيغة بسيطة، TypeScript كافٍ |

---

## Common Pitfalls

### Pitfall 1: نسيان إعادة npm link بعد تعديل package.json

**ما يحدث:** المطور يعدّل `bin` في package.json لكن `deploy` لا يعمل.
**السبب:** npm link يُطبَّق في وقت التثبيت. التعديل في الملف لا يسري تلقائياً.
**الحل:** بعد تعديل `bin`، يجب تشغيل `npm link` من جديد (في بيئة التطوير).
**علامة التحذير المبكر:** `deploy: command not found` بعد التعديل.

### Pitfall 2: استخدام `versionAfter.version` بدلاً من `versionAfter.fullVersion`

**ما يحدث:** تُحفظ `"1.2.5"` في `sync.ios` بدلاً من `"1.2.5+10"`.
**السبب:** pubspec يُحلَّل لحقلين منفصلين: `version` (بدون build) و`fullVersion` (بالكامل).
**الحل:** دائماً استخدم `versionAfter.fullVersion` عند الكتابة في `sync`.
**الثقة:** HIGH — من قراءة `readPubspecVersion` في `src/utils/pubspec.ts`.

### Pitfall 3: تسجيل مفتاح i18n بدون إعادة توليد typesafe-i18n

**ما يحدث:** TypeScript يرفض الكود الذي يستخدم المفتاح الجديد.
**السبب:** `i18n-types.ts` يُولَّد تلقائياً ويجب تحديثه بعد إضافة مفاتيح جديدة.
**الحل:** بعد تعديل `en/index.ts` و`ar/index.ts`، شغّل:
```bash
npm run i18n:generate
```
**الثقة:** HIGH — من قراءة package.json scripts: `"i18n:generate": "typesafe-i18n"`.

### Pitfall 4: ظهور رسالة "أول تشغيل" في كل مرة

**ما يحدث:** المستخدم يرى الرسالة في كل تشغيل حتى بعد أول نشر.
**السبب:** إذا اعتمدنا فحص `!projectConfig.sync` في startup، فهذا يبقى صحيحاً حتى يُنشر للمرة الأولى.
**الحل المستحسن:** اعرض الرسالة فقط إذا كان `!projectConfig.sync` (لا يوجد sync). بمجرد أول نشر ناجح، يُكتب `sync.ios` أو `sync.android` ويختفي الشرط. لا يلزم flag منفصل.

---

## Code Examples

### مثال كامل: إضافة bin alias

```json
// package.json — بعد التعديل
{
  "bin": {
    "flutter-deploy": "dist/index.js",
    "deploy": "dist/index.js"
  }
}
```

الملف المُنفَّذ (`dist/index.js`) هو نفسه. لا تغيير في الكود.

### مثال كامل: إضافة SyncState إلى config.ts

```typescript
// src/types/config.ts

/** آخر نسخة تم نشرها لكل منصة، بصيغة pubspec (مثلاً: "1.2.5+10") */
export interface SyncState {
  ios?: string;
  android?: string;
}

export interface ProjectConfig {
  name: string;
  displayName: string;
  path: string;
  language?: 'en' | 'ar';
  appStoreUrl?: string;
  playConsoleUrl?: string;
  screenshotScreens: ScreenConfig[];
  iosSimulatorUdid?: string;
  androidEmulatorSerial?: string;
  lastBumpPreference?: 'build' | 'patch' | 'minor' | 'major';
  lastDeployedCommitSha?: string;
  lastDeployedAt?: string;
  lastPublishedVersion?: string;
  lastPublishedIosBuildNumber?: number;       // يبقى للتوافق الخلفي
  lastPublishedAndroidBuildNumber?: number;  // يبقى للتوافق الخلفي
  iosUploader: 'altool' | 'fastlane';
  appStoreKeyId?: string;
  appStoreIssuerId?: string;
  googlePlayKeyPath?: string;
  androidPackageName?: string;
  appleId?: string;
  bundleId?: string;
  appStoreKeyPath?: string;
  appleAppSpecificPassword?: string;
  appleIdEmail?: string;
  /** آخر نسخة منشورة لكل منصة — يُكتب بعد كل رفع ناجح (SYNC-03) */
  sync?: SyncState;
}
```

### مثال: كتابة sync في deploy-orchestrator.ts

```typescript
// في runCombinedDeployFlow، Step 5 — بعد كتابة lastPublishedIosBuildNumber

if (!projectConfig.sync) {
  projectConfig.sync = {};
}

for (const result of successfulResults) {
  if (result.platform === 'ios') {
    projectConfig.lastPublishedIosBuildNumber = buildNum;
    projectConfig.sync.ios = versionAfter.fullVersion;
  } else if (result.platform === 'android') {
    projectConfig.lastPublishedAndroidBuildNumber = buildNum;
    projectConfig.sync.android = versionAfter.fullVersion;
  }
}
```

### مثال: رسالة i18n للـ startup (مقترح Claude's Discretion)

```typescript
// src/i18n/en/index.ts — إضافة في قسم مناسب
sync: {
  legacyConfigNotice: 'Version sync tracking is now available. Fields will populate after your next deploy.',
},

// src/i18n/ar/index.ts
sync: {
  legacyConfigNotice: 'تتبع مزامنة الإصدار متاح الآن. ستظهر البيانات بعد أول نشر قادم.',
},
```

```typescript
// في startup.ts — بعد تحميل projectConfig في selectOrResolveProject
if (config.sync === undefined) {
  console.log(theme.dim(String(getL().sync.legacyConfigNotice())));
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| bin entry واحد (`flutter-deploy`) | bin entries متعددة تشير لنفس الملف | Phase 8 | المستخدم يستطيع كتابة `deploy` |
| لا حقول sync | `sync: { ios?, android? }` nested | Phase 8 | يُمكّن Phase 9 من مقارنة النسخ |

**لا deprecations:** الحقول القديمة تبقى.

---

## Open Questions

1. **هل يجب عرض رسالة legacy config فقط للمستخدمين الذين نشروا من قبل، أم لكل من لا يملك `sync`؟**
   - ما نعرفه: كل config قديم بدون `sync` سيرى الرسالة
   - ما هو غير واضح: قد يكون مستخدم جديد (أول تثبيت) أيضاً بدون `sync`، لكن هذا يعالجه first-run wizard في startup
   - التوصية: الرسالة فقط عند وجود projects مسجّلة + غياب `sync`. First-run wizard يتعامل مع المستخدم الجديد.

---

## Sources

### Primary (HIGH confidence)
- قراءة مباشرة من الكود الحالي في `/Users/mohd/Projects/deployCLI/src/`
  - `src/types/config.ts` — الهيكل الحالي لـ ProjectConfig
  - `src/utils/deploy-orchestrator.ts` — موضع كتابة البيانات بعد النشر (Step 5)
  - `src/index.ts` — `program.name('flutter-deploy')` و`parseAsync`
  - `src/startup.ts` — تدفق startup وموضع فحص الـ config
  - `src/i18n/en/index.ts` و`ar/index.ts` — أسلوب تسجيل مفاتيح i18n
  - `package.json` — الهيكل الحالي لـ `bin` وإصدارات المكتبات

### Secondary (MEDIUM confidence)
- توثيق npm لـ `bin` field: يدعم أسماء متعددة تشير لنفس الملف — موثق رسمياً في docs.npmjs.com

---

## Metadata

**Confidence breakdown:**
- ALIAS-01 (bin alias): HIGH — تعديل سطر واحد، موثق في npm
- SYNC-03 (type extension): HIGH — TypeScript قياسي، الكود الحالي واضح
- موضع رسالة legacy: MEDIUM — قرار تصميمي، التوصية مبنية على قراءة الكود
- مفتاح i18n: MEDIUM — اسم المفتاح مقترح، قابل للتعديل

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (مستقر — لا اعتماد على مكتبات خارجية جديدة)
