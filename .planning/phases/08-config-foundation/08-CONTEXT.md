# Phase 8: Config Foundation - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

إضافة أمر `deploy` كـ bin alias في `package.json`، وإضافة حقول `sync` إلى نوع `ProjectConfig` لتتبع آخر نسخة نُشرت على كل منصة. هذه المرحلة تُهيئ البنية التحتية التي تعتمد عليها Phase 9 (توحيد النسخ الفعلي).

لا يتغير أي سلوك في نشر iOS أو Android في هذه المرحلة — فقط تعريف الأنواع وتسجيل الأمر المختصر.

</domain>

<decisions>
## Implementation Decisions

### سلوك أمر deploy
- `deploy` هو الأمر الأساسي الذي سيكتبه المستخدم دائماً
- `flutter-deploy` يبقى صالحاً للتوافق الخلفي (كلاهما يشير لنفس `dist/index.js`)
- سطر --help يظهر: `Usage: flutter-deploy [command]` (الاسم الرسمي ثابت)
- header الشاشة يعرض: `Flutter Deploy CLI` (وليس `deploy`)
- الأداة مثبتة عالمياً عبر `npm install -g` أو `npm link`

### صيغة حقول توحيد النسخ
- النسخة تُحفظ كنص واحد بصيغة pubspec: `"1.2.5+10"`
- الحقول تحت كتلة فرعية `sync` داخل `ProjectConfig`:
  ```json
  {
    "sync": {
      "ios": "1.2.5+10",
      "android": "1.2.4+9"
    }
  }
  ```
- عند عرض التوحيد للمستخدم (Phase 9): رسالة هادئة بسيطة (مثل: `⋆ سيستخدم النسخة 1.2.5+10 للتوافق مع iOS`)
- إذا لم يوجد حقل `sync` بعد: يُنشأ تلقائياً كـ `sync: {}` عند أول رفع ناجح

### التوافق مع configs القديمة
- الحقول القديمة (`lastPublishedIosBuildNumber`، `lastPublishedAndroidBuildNumber`) تبقى كما هي — لا تُحذف ولا تُستبدل
- الكتلة `sync` تُضاف جنباً إليهما كحقول جديدة اختيارية (`?:`)
- عند أول تشغيل على config قديم بدون `sync`: تظهر رسالة مرة واحدة حسب لغة الواجهة الحالية (عربي/إنجليزي) تشرح أن التتبع سيبدأ بعد أول رفع ناجح
- لا migration تلقائية — الحقل يُنشأ عند الحاجة فقط

### Claude's Discretion
- موضع رسالة "أول تشغيل" (في startup أم عند تشغيل أمر deploy؟)
- اختيار مفتاح i18n المناسب للرسالة
- طريقة اكتشاف "config قديم" (فحص وجود `sync` في الكائن)

</decisions>

<specifics>
## Specific Ideas

- صيغة النص: `"1.2.5+10"` تطابق صيغة pubspec.yaml تماماً (`X.Y.Z+build`)، مما يسهل المقارنة المباشرة عبر semver
- الكتلة الفرعية `sync` منطقية لأن الحقول مرتبطة ببعضها ومجمَّعة لغرض واحد

</specifics>

<deferred>
## Deferred Ideas

لا توجد أفكار خارج النطاق — النقاش بقي ضمن حدود Phase 8.

</deferred>

---

*Phase: 08-config-foundation*
*Context gathered: 2026-02-25*
