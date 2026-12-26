# Movix TV pour Tizen — bêta indépendante

Dans TizenBrew, le module GitHub matheolelong/MovixBrew@tv-native ouvre directement Movix TV avec la télécommande intégrée. Aucun second module à lancer. Le serveur reste indépendant.

Lecteurs externes compatibles avec l’injection TizenBrew dans leur cadre vidéo — ↓ sélectionne Lecture, OK démarre ou met en pause, ← et → déplacent de 10 secondes après démarrage, ↑ ouvre les lecteurs. Certains sites exigent un clic. Test simulé avec node remote.test.cjs.

## Installation Debian

Node 20 ou plus récent et PM2. Travailler dans un dossier séparé.

```sh
git clone --branch tv-native --single-branch https://github.com/matheolelong/MovixBrew.git MovixTV
cd MovixTV/server
npm install --omit=dev --ignore-scripts
npm test
read -rsp 'Clé API v3 TMDB : ' MOVIX_TMDB_KEY
echo
export MOVIX_TMDB_KEY
pm2 start ecosystem.config.cjs
unset MOVIX_TMDB_KEY
curl -fsS -H 'X-Movix-Peer: 192.168.5.50' 'http://127.0.0.1:8792/page?id=0'
```

La commande doit renvoyer des rangées de films. Un tableau vide ou une erreur indique que le catalogue est indisponible. Clé personnelle à obtenir dans [TMDB](https://www.themoviedb.org/settings/api). Ne pas la commiter. PM2 conserve les variables du processus. Après validation, sauvegarder la configuration PM2 selon les habitudes du serveur.

Pour tester séparément, ajouter ce bloc avant le handle par défaut du site Caddy sur 8081, sans remplacer le bloc de production.

```caddy
handle_path /movix-test/* {
    reverse_proxy 127.0.0.1:8792 {
        header_up X-Movix-Peer {remote_host}
    }
}
```

Vérifier et recharger Caddy. Tester https://matheolelong.ddns.net:8081/movix-test/ depuis le LAN. Le serveur écoute uniquement en local et accepte le préfixe 192.168.5. par défaut. Caddy doit écraser le champ X-Movix-Peer avec l'adresse réelle. Pour la mise en service après validation, basculer uniquement le port du proxy /movix/ vers 8792 avec le même en-tête. Le module salon déjà installé peut continuer à utiliser cette URL. Pour revenir en arrière, restaurer le port précédent.

## Utilisation

Gauche depuis la première affiche ouvre la navigation. Haut et bas changent de rangée. OK ouvre la fiche. Dans le lecteur, OK bascule la pause, gauche et droite déplacent de dix secondes, haut ouvre les sources. Retour ferme le panneau ou revient à l'écran précédent.

## Périmètre

Catalogue TMDB français, fiches, saisons, épisodes, distribution, suggestions, recherche, liste et progression locales. Les sources directes MP4 et HLS non chiffrées sont prioritaires. Si elles échouent, certains lecteurs web tiers peuvent s’ouvrir dans un cadre isolé. Le navigateur de la TV contacte alors directement l’hébergeur. Les fenêtres supplémentaires et la navigation de la page principale sont interdites dans ce cadre. Des publicités intégrées restent possibles. Haut ouvre le choix du lecteur tant que l’application a le focus. À la souris, survoler le coin supérieur droit. Les flèches horizontales ne changent jamais de source. Après OK dans un cadre web, les commandes dépendent du lecteur tiers. Un lecteur peut exiger un clic ou Tab puis Entrée. Les pages File Not Found, les erreurs HTTP 404 et 410 et certains messages d’indisponibilité présents dans le HTML sont vérifiés avant ouverture automatique. Une erreur créée par JavaScript peut rester invisible pour cette vérification. L’intégration, la lecture automatique et la compatibilité Tizen dépendent du fournisseur. Aucune reprise automatique en mode web. Pour les films directs avec une durée TMDB connue, l’application essaie le lecteur suivant si la durée est inférieure à 80 % ou supérieure à 125 % de la durée attendue. Le choix manuel reste possible. Pas de compte, profils, Vodix, extracteurs Android, sélection de pistes, décodeur FFmpeg ou synchronisation. Les services tiers peuvent ne renvoyer aucune source lisible. AVPlay est tenté si exposé par l'hôte. Sinon HTML5 ou hls.js. Le test automatisé simule le réseau et les commandes et ne confirme pas une lecture réelle. Aucun test matériel réalisé.

## Crédits

Adaptation non commerciale de [Movix TV par les contributeurs Movix](https://github.com/movixstream/MovixOpenSource/tree/main/app-tv), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Nouvelle interface HTML/CSS/JavaScript adaptée de Rail, BrowseScreen, Theme et Cards, services Node adaptés de RowRegistry, SourceRepository et SourceParsers. Marque M convertie du dessin Android de Movix en SVG, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), même licence pour cette adaptation du logo. Le relais HTTPS reprend les contrôles réseau de MovixBrew. Ce produit utilise l’API TMDB mais n’est ni approuvé ni certifié par TMDB.

## Qualité et priorité

Le serveur regroupe les premières réponses directes pendant 300 ms au maximum, ou 950 ms si la première annonce moins de 720p. La recherche se termine plus tôt si toutes les réponses arrivent. Il préfère les résolutions annoncées les plus élevées avec priorité à Purstream à qualité et langue égales. Les réponses plus tardives restent accessibles dans le menu. Le relais HLS classe les variantes par nombre de pixels puis débit. AVPlay et hls.js demandent le meilleur niveau initial. Le débit reste adaptatif et les dimensions décodées sont affichées si disponibles.

En l’absence de source directe, priorité aux cadres Uqload puis aux autres lecteurs intégrés renvoyés par Movix. Les liens Vidzy par identifiant TMDB sont désactivés. Un clic peut être nécessaire dans le lecteur tiers. Les lecteurs tiers contrôlent leur qualité. La TV contacte ces hébergeurs lors de l'ouverture du cadre.

Option Uqload pour les fichiers dont vous avez les droits et un compte Premium avec bande passante disponible. Configurer côté serveur UQLOAD_API_KEY et UQLOAD_ALLOWED_FILES (codes de fichiers autorisés séparés par des virgules). Sans ces deux variables, aucun appel Premium. L'API peut consommer du quota. Seules les réponses HTTPS sont acceptées. Ne pas publier la clé. Cette option ne donne pas de droits sur les fichiers tiers. Documentation : https://uqload.vc/api.html

Le menu indique le nombre de liens directs et de cadres web distincts, sans garantir leur disponibilité. Ibdov est consulté pour les films. Les dimensions affichées en lecture proviennent de la vidéo décodée, les étiquettes de qualité des fournisseurs ne servent qu’au classement.

## Sortir d'un lecteur sur PC

Survoler le coin supérieur gauche pour afficher Retour et cliquer pour retrouver la fiche. En plein écran propre au lecteur tiers, quitter son plein écran avec Échap avant de revenir au coin. L'application crée une entrée dans l'historique pour le bouton Précédent du navigateur. Le cadre externe peut ajouter ses propres entrées ou intercepter le clavier.

Les lecteurs web non testés sont marqués Web ?. Après 3,5 secondes sans réponse, une source reste accessible manuellement comme Non vérifié et la lecture automatique passe à la suivante. Le classement départage les sources Uqload de même langue et qualité annoncée en privilégiant uqload.cx. Cela ne garantit pas une meilleure définition pour chaque vidéo.
