# Movix TV pour Tizen — bêta indépendante

Le module TizenBrew matheolelong/MovixBrew@tv-native ouvre le service Movix TV. Mettre aussi à jour le dossier server sur le serveur PM2.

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

Seules les sources directes MP4 et HLS non chiffrées passent par le relais et le lecteur Movix TV. Les pages de lecteurs tiers sont exclues, même pour les anciens clients. Certains titres peuvent donc rester sans source. Le serveur attend 100 ms après la première source pour classer les réponses disponibles. Une fois la lecture commencée, une durée inhabituelle déclenche un avertissement et les nouvelles sources restent disponibles dans le menu. Une erreur fatale après démarrage demande une action explicite. AVPlay choisit son débit initial. Les tests simulent les services et le lecteur Samsung.

## Crédits

Adaptation non commerciale de [Movix TV par les contributeurs Movix](https://github.com/movixstream/MovixOpenSource/tree/main/app-tv), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Nouvelle interface HTML/CSS/JavaScript adaptée de Rail, BrowseScreen, Theme et Cards, services Node adaptés de RowRegistry, SourceRepository et SourceParsers. Marque M convertie du dessin Android de Movix en SVG, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), même licence pour cette adaptation du logo. Le relais HTTPS reprend les contrôles réseau de MovixBrew. Ce produit utilise l’API TMDB mais n’est ni approuvé ni certifié par TMDB.

Option Uqload pour les fichiers dont vous avez les droits et un compte Premium avec bande passante disponible. Configurer côté serveur UQLOAD_API_KEY et UQLOAD_ALLOWED_FILES (codes de fichiers autorisés séparés par des virgules). Sans ces deux variables, aucun appel Premium. L'API peut consommer du quota. Seules les réponses HTTPS sont acceptées. Ne pas publier la clé. Cette option ne donne pas de droits sur les fichiers tiers. Documentation : https://uqload.vc/api.html
