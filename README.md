# وصّل | Wasel — Egypt delivery app

Repository for the Wasel delivery-app prototype targeting Cairo, Egypt.

## Files committed to this repository
- `wasel-v4.html`: Arabic RTL responsive front-end prototype.
- `wasel-initial-schema.sql`: starter Supabase schema and initial row-level security policies.
- `wasel-integration-kit-v2.zip`: integration notes and setup kit.
- `wasel-backend-starter-v3.zip`: backend starter package.
- `README.md` and `CHANGELOG-V23.md`: project notes.

The full Expo/React Native V23 source archive (`wassel-app-v23.zip`) remains in the ChatGPT project file library and has not yet been committed to this repository.

## Run the front-end demo
Open `wasel-v4.html` in a modern browser. The sample catalog and order workflow are local demo data stored in browser localStorage.

## Automated checks
A GitHub Actions workflow validates the committed HTML prototype and checks that the starter SQL contains its basic schema and RLS policy sections. See the Actions tab after a push to review the remote run.

## Backend starter
The backend archive contains an Express/SQLite API starter, role/authentication modules, tests, and a payment sandbox. Install dependencies in its extracted `backend` folder before running the API test suite.

## Important status
This is prototype/starter source, not a production-ready service. OTP/SMS, real payment checkout and verified provider webhooks, push notifications, live map tracking, production hosting, monitoring, backups, security review, and Android/iOS builds and device testing remain before public launch.

## Supabase
Review the SQL file and run it only in a new/empty Supabase project's SQL editor. The schema is a starting point, not a complete production authorization model.


## Mobile app (Expo / React Native)
- `mobile/`: Android/iOS app source, Expo config, and EAS build profiles.
- The app falls back to a local demo catalog when the API is not configured; demo orders are not sent to a courier.
- Android preview builds are configured as installable APKs using the `preview` EAS profile.

### Required GitHub Actions secrets
- `EXPO_TOKEN`: an access token created in the user's Expo account.
- `EAS_PROJECT_ID`: the UUID of the Expo project created for this app.

Run **Actions → Wasel Android APK → Run workflow** after adding both secrets. No API URL is required for the UI demo build. Production ordering still requires deploying and connecting the backend.
