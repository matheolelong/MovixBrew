# MovixBrew TV V2 — version expérimentale

Adaptation pour un usage personnel non commercial de [Movix TV, par les contributeurs Movix](https://github.com/movixstream/MovixOpenSource/tree/main/app-tv) sous [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Les modules Kotlin SourceRepository, SourceParsers et le catalogue TMDB ont été adaptés en JavaScript avec un sous-ensemble des sources et des rangées. Aucun APK requis.

## Essai isolé

Utiliser une copie de la branche salon-v2 avec les dépendances, lan.conf privé et le lanceur PM2 du projet. Conserver le répertoire de production intact. Vérifier les ports et les ressources X11 et audio du lanceur avant une exécution simultanée. Depuis pm2, lancer `node test.cjs` puis `node test-tv.cjs`. Ces tests utilisent des simulations. Vérifier ensuite une vidéo autorisée sur la TV, le son, la reprise, les boutons et le retour. Le lanceur TizenBrew existant reste compatible avec la même URL.

## Catalogue

Définir MOVIX_TMDB_KEY côté serveur avec une clé TMDB v3 personnelle pour la navigation directe et le sélecteur de saisons. VITE_TMDB_API_KEY est aussi reconnu. Ne jamais commiter la clé. Sans clé ou si TMDB échoue, le catalogue existant peut ouvrir Chromium. Le cache des rayons peut prendre dix minutes à se renouveler. Ce produit utilise l’API TMDB mais n’est ni approuvé ni certifié par TMDB.

## Lecture

Les routes Links, Purstream et FStream sont interrogées en parallèle. Seuls les liens directs HTTPS HLS ou MP4 sont pris en charge. La TV reçoit un identifiant temporaire du relais. Aucun transfert de cookies, de clé VIP ni de session Android. Les intégrations Vodix, les comptes et les sources protégées ne sont pas portés. Si les liens directs échouent, les films disposent du parcours Chromium précédent. Les épisodes identifiés par saison signalent une erreur pour éviter de lire un autre épisode.

AVPlay est utilisé seulement quand window.webapis.avplay est disponible. Sur une page HTTPS distante, cette API peut manquer. Le lecteur HTML5 reste disponible. La progression se conserve dans le stockage local du téléviseur.
