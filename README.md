# KIVA — application mobile (Expo / React Native, TypeScript)

Application de santé féminine (cycle, conception, grossesse, post-partum, perte de grossesse) conçue à partir du cahier de projet KIVA et du design Stitch.

- `npm install`
- `npx expo start` (Expo Go / émulateur) · `npx expo start --web` (aperçu navigateur)
- APK : `npx expo prebuild --platform android` puis `cd android && ./gradlew assembleRelease` (SDK Android requis)

Structure : `app/` (routes expo-router), `src/components` (kit UI), `src/lib` (moteur de cycle, store local, contenus, services), `src/theme.ts` (tokens Stitch).

État : travail en cours. Onboarding, authentification (simulée localement) et verrou par code sont en place ; les écrans des parcours restent à terminer. Les contenus de santé et numéros d'urgence sont des données de démonstration à valider médicalement.

## Pipeline CI/CD (GitHub Actions)

- `.github/workflows/ci.yml` : à chaque push/PR — types, tests, export du bundle.
- `.github/workflows/release.yml` : types, tests, `expo prebuild`, `gradlew assembleRelease`, signature, puis publication de l'APK dans **Releases**.
  - Déclenchement : `git tag v0.1.0 && git push origin v0.1.0`, ou Actions > « Release APK » > Run workflow.
  - Signature de production (facultative) : secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Sans eux, une clé temporaire est utilisée (APK installable, non publiable sur le Play Store).
