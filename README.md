# Movix Salon • Windows 11

Version PC et téléphone indépendante de TizenBrew. Le serveur Movix TV existant doit fonctionner sur https://matheolelong.ddns.net:8081/movix/ avec ses routes page, search, details, season, sources, more et media. Aucune clé à saisir sur le PC.

## Premier lancement

1. Installer Node.js LTS pour Windows avec npm. Extraire le ZIP dans un dossier permanent.
2. Relier la TV en HDMI. Avec Windows + P choisir Étendre ou Dupliquer. Sélectionner la sortie audio HDMI dans Windows.
3. Connecter les deux appareils au réseau domestique 192.168.5.x. Lancer Lancer.cmd. Le premier lancement télécharge les dépendances, dont Electron. Si Windows le demande, autoriser le réseau privé uniquement. Le port utilisé est TCP 8795. Ne pas l'ouvrir sur la box.
4. Scanner le QR avec l’appareil photo du téléphone. Utiliser le navigateur sur le même réseau. Le QR donne le contrôle pour la session. Le scanner à nouveau après chaque redémarrage du PC ou de l’application. La connexion locale HTTP n'est pas chiffrée, utiliser seulement sur un réseau de confiance.
5. Ouvrir une fiche puis choisir Regarder sur la TV. Les séries se lancent depuis la liste des épisodes. Le bouton du bas retrouve la télécommande. Le PC continue si le téléphone se verrouille. Ctrl + Maj + Q quitte l'application. Demarrage-auto.cmd active ou désactive le démarrage à l'ouverture de session Windows.

## Deux modes

- Lecture directe MP4 ou HLS dans le lecteur local avec pause, volume, déplacements, choix de source, reprise locale et qualité sur les flux HLS multidéfinition. Les favoris restent dans le navigateur mobile. Les sources dépendent du serveur existant.
- Mode web facultatif pour les films. La page Movix s'ouvre sur le PC. Toucher la zone du téléphone au même emplacement que le bouton sur la TV. Une pression brève clique, un glissement positionne le pointeur pour le bouton Clic. Le pavé suppose un écran 16:9. Les commandes et la compatibilité dépendent du site. Les nouvelles fenêtres, téléchargements et permissions sont bloqués. Ne pas saisir de données sensibles dans ce mode.

Si le catalogue reste indisponible, vérifier l'accès au serveur depuis le portable, notamment l'adresse IP et les restrictions LAN. Le QR change à chaque démarrage. L’installation en tant que PWA dépend du navigateur mobile et peut être indisponible en HTTP. Ne pas mettre le PC en veille ni fermer le capot si cela déclenche la veille.

## Vérification

npm test vérifie les règles de sélection et la syntaxe. Un essai réel sur Windows et sur le téléphone reste nécessaire.
