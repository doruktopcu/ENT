# iOS, Android and Mac releases

One web codebase, wrapped by [Capacitor](https://capacitorjs.com). The Chrome extension build
(`npm run build`, `dist/`) is separate and contains no native code.

| Command | Does |
| --- | --- |
| `npm run build:app` | Builds the web layer into `dist-app/` and copies it into `ios/` and `android/`. **Run it before every native build.** |
| `npm run icons:app` | Regenerates app icons, launch screens and `release/play-store-icon-512.png` |
| `npx cap open ios` / `npx cap open android` | Opens Xcode / Android Studio |

- **App ID: not decided yet.** `com.doruktopcu.numbertheorylab` is a placeholder. **Replace it before
  the first upload to either store; it is permanent after that.** It appears in
  `capacitor.config.json`, `ios/App/App.xcodeproj/project.pbxproj`, `android/app/build.gradle`,
  `android/app/src/main/res/values/strings.xml`, and the package line and folder path of
  `MainActivity.java`.
- **Permissions:** Android declares `INTERNET`, which Capacitor needs to serve the bundled pages.
  The app itself makes no network requests.
- **Data:** nothing is collected. Declare "Data Not Collected" (Apple) and "No data collected"
  (Google).

## Version numbers

Per release, set the same version in `manifest.json`, `package.json`, `package-lock.json`, `APP_VERSION`
in `src/App.jsx`, `versionName` in `android/app/build.gradle`, and `MARKETING_VERSION` in Xcode.
Each upload also needs a higher `versionCode` (Android) and build number (iOS).

## iPhone, iPad and Mac

Needs a paid Apple Developer Program membership.

1. In App Store Connect, create an app with the final App ID.
2. `npm run build:app`, then `npx cap open ios`. Under **Signing & Capabilities**, pick your team.
3. Choose **Any iOS Device**, then **Product → Archive → Distribute App → App Store Connect**.
4. Test through TestFlight, then submit for review.

**Mac:** the iPad app runs on Apple silicon Macs and is listed in the Mac App Store from the same
submission. Keep "Make this app available" on for Apple silicon Macs under **Pricing and
Availability**. Intel Macs are not covered: Capacitor's libraries have no Mac Catalyst build, so
that would need a separate Mac app.

**Export compliance:** Apple asks whether the app uses encryption. It implements textbook RSA and
Diffie–Hellman as teaching examples and secures no data with them. Answer this yourself; it is a
legal declaration.

## Android

Needs a Google Play Console account.

1. Create the upload key once, and back it up. Run in `android/`:
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. Create `android/keystore.properties` (ignored by git):
   ```
   storeFile=upload.jks
   storePassword=…
   keyAlias=upload
   keyPassword=…
   ```
3. `npm run build:app`, then `./gradlew bundleRelease` in `android/`. Upload
   `android/app/build/outputs/bundle/release/app-release.aab`.
4. Newer personal accounts must run a closed test before production access. Play Console shows the
   current requirement.

## Both stores also need

- A **public privacy policy URL**. The in-app text is not enough.
- Screenshots: iPhone and iPad for Apple; phone (and ideally tablet) plus a 1024 × 500 feature
  graphic for Google.
- Listing text: adapt `docs/CHROME_WEB_STORE.md`, replacing "extension" and "browser".
