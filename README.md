# KIVA — application mobile (Expo / React Native, TypeScript)

Application de santé féminine (cycle, conception, grossesse, post-partum, perte de grossesse) conçue à partir du cahier de projet KIVA et du design Stitch.

- `npm install`
- `npx expo start` (Expo Go / émulateur) · `npx expo start --web` (aperçu navigateur)
- APK : `npx expo prebuild --platform android` puis `cd android && ./gradlew assembleRelease` (SDK Android requis)

Structure : `app/` (routes expo-router), `src/components` (kit UI), `src/lib` (moteur de cycle, store local, contenus, services), `src/theme.ts` (tokens Stitch).

État : travail en cours. Onboarding, authentification (simulée localement) et verrou par code sont en place ; les écrans des parcours restent à terminer. Les contenus de santé et numéros d'urgence sont des données de démonstration à valider médicalement.
