# Movix Salon 0.4.0

Cette branche contient deux composants. TizenBrew lit le package.json à la racine et lance le site HTTPS. Debian utilise exclusivement le dossier pm2. Les données de catalogue et le lecteur HLS nécessitent un serveur opérationnel.

1. Lire pm2/INSTALLATION.md puis déployer pm2 sur Debian. Les commandes npm et PM2 s'exécutent dans le dossier déployé, jamais à la racine.
2. Sur le réseau local de la TV, vérifier le DNS du domaine, le certificat et le passage du port 8081. Caddy doit voir la véritable IP locale de la TV.
3. Dans TizenBrew, choisir GitHub et ajouter matheolelong/MovixBrew@salon. L'ancien module @main reste indépendant.

Le chargement du site, le plein écran, la lecture HLS et les touches multimédia n'ont pas encore été validés sur un modèle de 2017. Le navigateur Internet de la TV peut aussi ouvrir l'adresse indiquée par websiteURL. N'exposez pas la capture du navigateur au public.
