# Movix Salon 0.4 • Windows et téléphone

Le téléphone retrouve le catalogue de la version 0.2 (affiches, recherche, saisons, épisodes, favoris). Le PC interroge le serveur local /movix/ pour les métadonnées uniquement. Aucune capture du site ne passe sur le téléphone. Pour les films, Windows ouvre https://movix.show/watch/movie/ suivi de l’identifiant du film. Pour les séries, il ouvre la fiche /tv/ et tente de sélectionner la saison et l’épisode.

## Installation

Actualiser le relais en suivant [le guide Debian](relay/DEPLOIEMENT.md). Conserver le serveur de catalogue movix-tv-native en ligne. Mettre aussi à jour le portable Windows 11. Installer Node.js LTS, extraire le ZIP windows-salon et lancer Lancer.cmd. Utiliser HDMI avec Étendre ou Dupliquer et sélectionner le son HDMI. Le PC doit rester sur le réseau 192.168.5.x. Demarrage-auto.cmd active ou désactive le démarrage automatique.

Scanner le QR avec le téléphone. En ligne accepte la 4G. En mode Wi-Fi local, seul un réseau partagé de confiance convient (HTTP sur le port 8795). Ctrl + Maj + Q quitte le PC et invalide le QR. Ne pas partager le code.

## Utilisation

Choisir un titre sur le téléphone, puis Regarder sur la TV ou un épisode. La fenêtre Movix apparaît au démarrage de la vidéo ou après 4,5 secondes si une action est nécessaire. Le pavé tactile reproduit les positions de l’écran du PC. Toucher la zone correspondant au bouton du site ou viser puis utiliser Clic. Utiliser le site sur le PC si les commandes pause, volume, déplacement ou plein écran ne détectent pas la vidéo. Les fenêtres supplémentaires, téléchargements et navigations principales hors movix.show sont bloqués. Certains lecteurs peuvent échouer. Ne pas saisir d’informations sensibles dans cette fenêtre. La détection et la sélection automatique des épisodes dépendent du site.

npm test vérifie les règles et commandes simulées, sans lecture réelle.
