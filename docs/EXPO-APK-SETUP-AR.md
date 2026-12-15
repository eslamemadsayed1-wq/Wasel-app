# تجهيز APK لتطبيق وصّل

تم تجهيز Workflow يدوي لبناء APK من GitHub Actions باسم **Wasel Android APK**، ويستخدم إعداد EAS profile باسم `preview` لإنتاج APK قابل للتثبيت.

## المطلوب مرة واحدة من مالك حساب Expo

1. سجّل الدخول إلى https://expo.dev/ وافتح أو أنشئ حساب Expo.
2. أنشئ مشروعًا جديدًا باسم `wassel-delivery`، أو اربط مشروع Expo موجودًا بهذا التطبيق.
3. انسخ **Project ID** من إعدادات المشروع في Expo.
4. أنشئ Access Token من إعدادات حساب Expo (Access Tokens).
5. في مستودع GitHub افتح Settings → Secrets and variables → Actions، ثم أضف:
   - `EXPO_TOKEN`: قيمة Expo Access Token.
   - `EAS_PROJECT_ID`: قيمة Project ID.

لا تضع أي Token داخل ملفات الكود أو ترسله في المحادثات.

## تشغيل البناء

من GitHub افتح Actions → Wasel Android APK → Run workflow. عند نجاح البناء، سيظهر رابط APK في صفحة البناء على Expo، ويمكن تنزيله وتثبيته على هاتف Android.

## ملاحظات

- ملف APK لا يمكن بناؤه من GitHub قبل إضافة السرّين أعلاه وربط المشروع بحساب Expo.
- هذا البناء نسخة Preview للتجربة، وليس إصدار إنتاج نهائيًا.
- يلزم إعداد عنوان API عام يعمل عبر HTTPS في متغير `EXPO_PUBLIC_API_URL` قبل اختبار الطلبات الحقيقية. لا تستخدم `localhost` على هاتف المستخدم.
