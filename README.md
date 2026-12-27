# Movix Salon • Windows 11

Version 0.2 PC et téléphone indépendante de TizenBrew. Le serveur Movix TV existant doit fonctionner sur https://matheolelong.ddns.net:8081/movix/ avec ses routes page, search, details, season, sources, more et media. Aucune clé à saisir sur le PC.

## Serveur

Installer le relais en suivant [le prompt de déploiement](relay/DEPLOIEMENT.md). Il nécessite le dossier complet de la branche. Ne pas installer Electron sur Debian. Le PC ouvre une connexion WSS sortante depuis le LAN. Le téléphone accède à /salon/ par HTTPS en 4G, 5G ou Wi-Fi. Le flux vidéo reste sur le PC. Sans relais, le mode local reste utilisable.

## Premier lancement

1. Installer Node.js LTS pour Windows avec npm. Extraire le ZIP dans un dossier permanent.
2. Relier la TV en HDMI. Avec Windows + P choisir Étendre ou Dupliquer. Sélectionner la sortie audio HDMI dans Windows.
3. Connecter le PC au réseau domestique 192.168.5.x. Lancer Lancer.cmd. Le premier lancement télécharge les dépendances, dont Electron. Si Windows le demande, autoriser le réseau privé uniquement. Le port utilisé est TCP 8795. Ne pas l'ouvrir sur la box.
4. Attendre « En ligne », puis scanner le QR code depuis le téléphone et ouvrir le lien dans le navigateur. Ne pas partager le QR. Si « Wi-Fi local » reste affiché, le relais HTTPS est indisponible. Ce mode de secours utilise HTTP et nécessite un réseau local partagé de confiance. Relancer le PC ou l’application renouvelle le QR.
5. Ouvrir une fiche puis choisir Regarder sur la TV. Les séries se lancent depuis la liste des épisodes. Le bouton du bas retrouve la télécommande. Le PC continue si le téléphone se verrouille. Ctrl + Maj + Q quitte l'application. Demarrage-auto.cmd active ou désactive le démarrage à l'ouverture de session Windows.

## Deux modes

- Lecture directe MP4 ou HLS dans le lecteur local avec pause, volume, déplacements, choix de source, reprise locale et qualité sur les flux HLS multidéfinition. Les favoris restent dans le navigateur mobile. Les sources dépendent du serveur existant.
- Mode web facultatif pour les films. La page Movix s'ouvre sur le PC. Toucher la zone du téléphone au même emplacement que le bouton sur la TV. Une pression brève clique, un glissement positionne le pointeur pour le bouton Clic. Le pavé suppose un écran 16:9. Les commandes et la compatibilité dépendent du site. Les nouvelles fenêtres, téléchargements et permissions sont bloqués. Ne pas saisir de données sensibles dans ce mode.

Si le catalogue reste indisponible, vérifier l'accès au serveur depuis le portable, notamment l'adresse IP et les restrictions LAN. Le QR change à chaque démarrage. Le navigateur suffit. Ouvrir un nouvel onglet peut nécessiter un nouveau scan. Ne pas mettre le PC en veille ni fermer le capot si cela déclenche la veille.

## Vérification

npm test vérifie les règles de sélection et la syntaxe. Un essai réel sur Windows et sur le téléphone reste nécessaire.
