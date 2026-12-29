# Table des Brumes

[Ouvrir la table de jeu](https://mastr00.github.io/table-des-brumes/)

Table virtuelle en français pour un maître du jeu et jusqu’à sept aventuriers. Chaque participant a sa place dans l’auberge 3D. Le journal, la piste de dés et l’atlas se manipulent sur la table. Le bouton de caméra ouvre la vue tactique avec une grille de 1,5 m, une règle et le brouillard contrôlé par le MJ.

## Jouer

Crée un compte et confirme ton adresse e-mail. Pour commencer comme MJ, crée une campagne. Dans **Inviter**, autorise l’adresse de chaque ami et partage le lien de la campagne. Chaque invité se connecte avec cette adresse et choisit sa place. **Mes campagnes** retrouve les parties associées au compte sur les autres appareils.

Le **Grimoire** rassemble les fiches de niveau 1 à 20, les maîtrises, les tests de d20, les sauvegardes, les attaques, les PV, les états, l’inventaire et les emplacements de sorts. Le MJ place des créatures, lance l’initiative et avance les tours. **Mémoire** conserve les notes communes, les notes privées du MJ et les archives du journal. Les règles de classe, les effets particuliers des sorts et les arbitrages se consultent dans le SRD français intégré et restent sous le contrôle du MJ.

## Développement

Avec Node 22.13 ou une version ultérieure compatible, exécute `npm ci`, puis `npm run dev`. Ouvre le chemin `/table-des-brumes/` proposé par Vite. `npm run check` vérifie les types. `npm run build` crée le site dans `outputs/pages/`. Le workflow GitHub Actions publie les changements de `main` sur Pages.

## Supabase

Les comptes utilisent Supabase Auth. La fonction Edge `brumes-table` valide le jeton avec le service Auth, vérifie les droits du compte dans la campagne et écrit les mutations avec contrôle de version. Les tables `brumes_campaigns` et `brumes_events` utilisent RLS et leurs accès directs sont réservés au serveur. La clé publique du navigateur se trouve dans `lib/cloud.ts`.

Pour une installation indépendante, utilise un projet Supabase avec Auth par e-mail, applique la migration de `supabase/migrations/`, déploie la fonction `brumes-table` avec sa configuration et associe ton URL publique et ta clé publiable dans `lib/cloud.ts`. Autorise les URL de ton site dans la configuration Auth et configure la livraison des e-mails de confirmation et de récupération. Le service utilise les secrets fournis par Supabase à la fonction Edge.

## Règles et attribution

Cette œuvre inclut du matériel issu du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative Commons Attribution 4.0 International, disponible à l’adresse https://creativecommons.org/licenses/by/4.0/legalcode.

Le PDF français est fourni avec un sommaire et un index de recherche dérivés pour la navigation dans les règles. Les personnages et figurines utilisent des modèles 3D texturés créés avec Higgsfield.

## Licence

Le code est publié sous [licence MIT](LICENSE). Elle ne couvre pas les contenus de tiers : le SRD 5.2.1 et ses dérivés restent sous CC BY 4.0, et les polices gardent leur propre licence.
