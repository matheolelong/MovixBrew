# Movix Salon • 0.3

Le téléphone affiche des aperçus interactifs du véritable site movix.show, ouvert dans une fenêtre Electron dédiée sur Windows. Aucun appel à l’application Tizen, à TMDB ou au service de recherche de flux. Les lecteurs, titres et choix de langue dépendent de la page. La vidéo est lue par le site sur le PC.

## Installation

1. Mettre à jour le relais avec [les instructions Debian](relay/DEPLOIEMENT.md). Il faut actualiser les fichiers du téléphone et relancer movix-salon pour autoriser les aperçus. Aucune modification du serveur Tizen.
2. Sur Windows 11, installer Node.js LTS, extraire le ZIP de la branche windows-salon et lancer Lancer.cmd. Utiliser HDMI avec Étendre ou Dupliquer et sélectionner le son HDMI. Le PC doit rester sur le réseau 192.168.5.x. Demarrage-auto.cmd active ou désactive le démarrage automatique.
3. Scanner le QR avec le téléphone. « En ligne » accepte aussi la 4G. En mode Wi-Fi local, seul un réseau partagé de confiance convient (HTTP sur le port 8795). Ctrl + Maj + Q quitte le PC et invalide le QR.

## Utilisation

Le site reste masqué pendant la navigation. Toucher une affiche ou un bouton, glisser pour faire défiler. Pour rechercher, toucher le champ dans Movix, écrire dans la barre du téléphone, puis Envoyer et si nécessaire Entrée. Les clics, le défilement et la saisie concernent uniquement la fenêtre du site.

Après un clic, la détection recherche une vidéo visible dans sa page, non muette, dont le temps avance. Les vidéos de moins de 45 secondes sont ignorées pour limiter les faux départs. Certaines bandes-annonces restent susceptibles de déclencher la bascule. « Afficher sur la TV » affiche la fenêtre même si le lecteur ne se laisse pas détecter. « Voir le site » réactive l’aperçu pendant la lecture. Utiliser le bouton plein écran du site si celui de la télécommande ne fonctionne pas. « Masquer la TV » tente de mettre en pause la vidéo détectée.

Les fenêtres supplémentaires, téléchargements et navigations principales hors movix.show sont bloqués. Certains lecteurs peuvent donc échouer. Les aperçus passent par le relais en mode distant et consomment des données mobiles. Ne pas saisir d’identifiants ou données sensibles, ni partager le QR. Aucun aperçu de bureau Windows. Le serveur ne sauvegarde pas les images. Les commandes et la projection réelles sont à vérifier sous Windows.
