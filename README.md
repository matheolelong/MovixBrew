# MovixBrew
Module TizenBrew expérimental pour movix.show. Conçu pour UE55MU6175.
Mettre le contenu de ce dossier à la racine d’un dépôt GitHub accessible à TizenBrew. Ajouter le dépôt comme module GitHub dans TizenBrew puis ouvrir Movix TV. Le ZIP contient les sources, il ne s’installe pas comme un WGT.

Les flèches déplacent le cadre orange. OK active la sélection. Retour quitte la saisie ou tente de revenir dans l’historique de la page. Lecture, pause et saut de 10 secondes ciblent le premier élément vidéo de la page principale. Les lecteurs tiers en iframe sont hors de portée. Si le site ne se charge pas sur Chromium 47, le module seul ne pourra pas le rendre compatible.

Test hors ligne avec Node.js : node test.cjs

## Filtrage publicitaire (0.2.0)

Le filtre démarre dès l’injection. Il masque les emplacements publicitaires connus, filtre fetch et XMLHttpRequest par domaine et retire les ressources publicitaires détectées dans la page. Certaines ressources peuvent déjà avoir été téléchargées ou exécutées avant leur retrait.

Les fenêtres externes et les fenêtres vides ouvertes par script sont bloquées, y compris si elles servent à une connexion ou à ouvrir un lecteur externe. Les liens ordinaires dans le même onglet restent disponibles hors des domaines bloqués. Le filtrage ne s’étend ni aux documents tiers intégrés ni aux publicités incluses dans le flux vidéo.
