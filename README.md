# LifeBoard Mobile

Companion Android de LifeBoard : courses, scanner QR et codes-barres, recettes, envies, tâches, thèmes et trois langues. Les données synchronisées restent accessibles hors ligne. Les modifications sont mises en attente localement et transmises sur le réseau domestique lorsque le Raspberry Pi est accessible.

## Connexion

Mettre LifeBoard Raspberry Pi à jour. Dans ses paramètres, ouvrir **Synchronisation mobile / Connecter un téléphone**. Sur le téléphone, ouvrir **Paramètres / Associer mon Raspberry Pi** et scanner le QR code. Le QR contient une clé de connexion : ne pas le partager. L'API est destinée au réseau domestique de confiance, en HTTP local ; ne pas exposer le port 3000 sur Internet.

## Développement

`npm ci`, `npx tsc --noEmit`, `npx expo run:android`. Le package Android existant est conservé afin de préserver les mises à jour et les données de l'application.

## Publication Android

Le workflow **Android release** compile, signe, vérifie la compatibilité avec l'APK présent dans LifeBoard, publie une GitHub Release et remplace l'APK dans le dépôt Raspberry Pi. Il ne publie rien si la signature ou le package Android diffèrent, ou si le code version n'augmente pas.

Créer les secrets Actions dans **Settings → Secrets and variables → Actions** :

- `ANDROID_KEYSTORE_BASE64` : contenu Base64 du keystore original, jamais dans Git.
- `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` : paramètres de cette clé.
- `LIFEBOARD_REPO_TOKEN` : jeton GitHub à permissions minimales (Contents: read/write) limité au dépôt `Lifeboard`.

L'APK existant a été signé par le certificat Android Debug du modèle Expo dont l'empreinte SHA-256 est `FAC61745DC0903786FB9EDE62A962B399F7348F0BB6F899B8332667591033B9C`. La clé de ce modèle est partagée : elle ne convient pas à une distribution publique sécurisée. Pour une installation compatible avec l'APK actuel, confirmer explicitement ce compromis ; pour une vraie distribution publique, préférer une nouvelle clé dédiée, avec une migration (désinstallation/réinstallation Android) planifiée. Ne jamais déposer une clé privée dédiée ou ses mots de passe dans le dépôt public ni les partager par chat.

Augmenter `expo.version` et `android.versionCode` dans `app.json` à chaque nouvelle version (et aligner `package.json`). Lancer **Android release** manuellement depuis Actions ou créer un tag `vX.Y.Z` correspondant exactement à la version. Les utilisateurs sont informés de la nouvelle Release et peuvent télécharger l'APK, puis confirmer l'installation Android.
