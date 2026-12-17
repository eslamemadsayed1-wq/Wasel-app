# وصّل — تطبيق الموبايل التجريبي

تطبيق Expo / React Native عربي RTL يستهدف Android وiOS، مع أولوية إصدار APK تجريبي للأندرويد.

## تشغيل محلي
```bash
npm install
npx expo start
```

## بناء APK عبر EAS
1. أنشئ مشروعًا جديدًا في حساب Expo باسم `wasel-delivery`.
2. انسخ Project ID من إعدادات المشروع.
3. أضف `EXPO_TOKEN` و`EAS_PROJECT_ID` كـ GitHub Actions repository secrets.
4. من Actions شغّل workflow باسم Wasel Android APK.

## حدود النسخة الحالية
هذه نسخة واجهة وتجربة محلية: المتاجر والمنتجات والأسعار توضيحية، والسلة والطلبات تحفظ داخل حالة التطبيق فقط. لا يوجد حتى الآن تسجيل دخول OTP أو خادم إنتاج أو دفع حقيقي أو تتبع مندوب مباشر.
