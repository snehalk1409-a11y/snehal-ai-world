# Snehal AI World Android
Android 10+ application with a native brand header and navigation, secure WebView hosting the existing live web app, system document picker, native video saving via MediaStore and Android Share Sheet. Uses the same Supabase backend and account as the web app without bundling secrets; sign in inside the application. It does not implement an independent generative AI engine. Actual codecs depend on the installed Android System WebView. A direct browser/PWA remains available.
 
## Build and test
GitHub Actions uses the free standard Linux runner for this public repository. See Android build and verification workflow. Locally install JDK 17, Gradle 8.13 and Android platform 36; from android run:
`gradle :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:bundleRelease`
 
The debug APK is installable for testing. The unsigned release AAB is a build artifact, NOT a signed Play Store submission. Do not publish debug builds. Configure the owner's private upload key in a secure release workflow before submitting after Play Console registration, policy declarations, identity and device testing. Never commit a signing key/password to GitHub.  
 
## Verification checklist on physical phone
- App loads the official HTTPS website; Home/Studio/Account menu and Android Back work.
- Select/upload photo and audio using the Android document picker.
- Generate a 9:16 short with Marathi synthetic speech; inspect preview and format.
- Save generated MP4 or WebM to Movies/Snehal AI World; open and share the saved file.
- Sign in with a verified account, save draft/history, log out. Test recovery via email and Founder MFA with account owner.
- Test portrait, landscape, keyboard and offline errors; deny external HTTP and untrusted navigation.
- Test Android System WebView current stable, Android 10 through Android 16. Browser encoder support can vary; use Chrome if MP4 is unavailable.
 
Privacy: photo/audio loads locally; export remains on device. Project text/history uses Supabase. No microphone permission, analytics SDKs, storage-wide permission, embedded keys, or paid APIs are added.

## Owner-controlled Play release
The manual **Sign Android release for Play Console** workflow signs an actual unsigned build artifact using your private upload key. It never runs on a push or pull request. Configure the protected `play-release` GitHub environment with `PLAY_UPLOAD_KEYSTORE_BASE64`, `PLAY_UPLOAD_STORE_PASSWORD`, `PLAY_UPLOAD_KEY_ALIAS`, and `PLAY_UPLOAD_KEY_PASSWORD` secrets. Use an RSA upload key owned and backed up by the founder; never place keys in repository files, logs, or chat. Use the successful Android build run ID as the workflow input. It verifies the checksums, signs the AAB, verifies the signature, and publishes only the signed bundle and public certificate fingerprint. The workflow does not register, pay for, or publish to Google Play. The founder must confirm Play Console identity and app declarations, complete required testing and submit the signed release.
