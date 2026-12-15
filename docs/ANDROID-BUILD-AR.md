# بناء نسخة Android لتطبيق وصّل

## الحالة
إعدادات Expo وملف EAS موجودة في مجلد `mobile`. فحص Metro/Android bundle يُنفذ الآن ضمن GitHub Actions. هذا الفحص لا ينتج APK ولا يختبر التطبيق على هاتف.

## المطلوب قبل بناء APK
1. إنشاء حساب Expo على https://expo.dev/ .
2. تثبيت Node.js LTS وEAS CLI على جهاز المطور:
   ```bash
   npm install -g eas-cli
   ```
3. تسجيل الدخول:
   ```bash
   eas login
   ```
4. من مجلد `mobile` اربط المشروع بحساب Expo:
   ```bash
   eas project:init
   ```
   سيضيف Expo قيمة `extra.eas.projectId` إلى إعداد المشروع. راجع التغييرات قبل رفعها.
5. اضبط عنوان API الحقيقي في متغير البيئة `EXPO_PUBLIC_API_URL`، ويجب أن يكون عنوان HTTPS لخادم منشور. لا تستخدم localhost على الهاتف الفعلي.
6. أنشئ نسخة اختبار APK:
   ```bash
   eas build --platform android --profile preview
   ```
7. نزّل APK من رابط EAS وثبّته على جهاز Android، ثم اختبر التسجيل وتصفح المتاجر والسلة وإنشاء الطلب وسجل الطلبات.

## نسخة المتجر
بعد اجتياز اختبار APK وإعداد توقيع التطبيق وسياسة الخصوصية وحساب Google Play:
```bash
eas build --platform android --profile production
```
هذا الملف ينتج Android App Bundle (AAB) حسب إعداد `eas.json`، وليس APK.

## ملاحظات مهمة
- لا تضع كلمات مرور أو مفاتيح سرية في GitHub أو داخل تطبيق الموبايل.
- يلزم نشر الـ API وقاعدة بيانات دائمة قبل اختبار الطلبات خارج شبكة التطوير.
- لا يوجد حتى الآن APK منشور أو خادم إنتاجي مُفعّل لهذا المستودع.

## تشغيل البناء من GitHub Actions

أضف Secret باسم `EXPO_TOKEN` في المستودع من Settings → Secrets and variables → Actions → New repository secret. أنشئ الرمز من لوحة Expo بحسابك، ولا ترسله في المحادثة أو تضعه في الملفات.

بعدها افتح تبويب Actions واختر **Build Wasel Android APK** ثم Run workflow:
- `expo_account`: اسم حساب Expo أو المؤسسة (ليس البريد الإلكتروني).
- `api_url`: عنوان HTTPS عام لخادم وصّل المنشور فعليًا.

سيقوم سير العمل بتسجيل الدخول بالرمز، وربط المشروع بحساب Expo، ثم بدء بناء APK باستخدام ملف `preview`. رابط التنزيل يظهر في صفحة البناء على Expo بعد اكتماله.

تنبيه: لا تستخدم عنوانًا تجريبيًا أو localhost في `api_url`. يلزم نشر الخادم أولًا حتى يعمل التطبيق خارج بيئة التطوير. لا تشارك قيمة `EXPO_TOKEN` مع أي شخص.
