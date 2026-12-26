# Movix TV Télécommande

Module expérimental TizenBrew. Ajouter comme module GitHub matheolelong/MovixBrew@tv-remote et ouvrir Movix TV Télécommande. Le serveur tv-native reste inchangé.

Dans un lecteur externe, utiliser ↓, ← ou → pour sélectionner Lecture, puis OK. Pendant la lecture, OK met en pause ou reprend, ← et → déplacent de dix secondes, ↑ ouvre les lecteurs. Retour quitte la lecture.

Nécessite que TizenBrew charge le script dans le cadre du lecteur et que celui-ci expose un bouton reconnu ou une vidéo HTML5. Certains lecteurs exigent un clic physique. Le test node remote.test.cjs simule les commandes et ne valide pas le matériel Samsung.