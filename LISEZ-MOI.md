# Casting enchanté V8, version en ligne

Page web autonome, de 2 à 5 joueurs, sans compte. Règles : PDF « V9, Sauver le spectacle » reçu le 31 décembre 2026 et Tempéraments reçus le 2 janvier 2027 (20 cartes, 13 effets) ; artistes et missions du kit V8.
Jeu distinct des deux premières versions en ligne : autre dossier, autre adresse, autre univers graphique.

## Modifier
- `js/donnees.js` : les 60 artistes et leurs étoiles, 20 cartes Tempérament, 6 Nainpresarios, couples (même talent principal) et cycles de missions.
- `js/regles.js` : moteur de règles ; `REGLAGES` fixe la clairière, les points d'Équilibre, la disponibilité des talents et le Prix du public.
- `js/affiches.js` (artistes et gemmes), `js/scene.js` (lambrequin, forêt peinte, public), `js/jeu.js` (écrans), `style.css` (couleurs des séances en tête).
- `js/programme.js` : les affiches de l'écran de fin, cinq styles d'imprimeur (`STYLES`) attribués selon la place du joueur. Elles utilisent `images/affiches/`.
- `js/causette.js` : réactions rapides (liste `REACTIONS`) et chat écrit, dès le salon d'attente. Les mots passent par la même liaison chiffrée que les coups ; chaque joueur garde les 80 derniers le temps de l'onglet, et les renvoie à qui arrive. Aucune modération : seul le code de la partie protège l'accès.
- `images/gemmes/` : la pierre de chaque joueur (topaze, rubis, saphir, émeraude, diamant), calculée par `python3 casting-enchante-v8-outils/pierres/pierres.py <dossier du jeu>` (numpy et Pillow).
- `js/reseau.js`, liste `RELAIS` : serveurs qui transmettent les coups.
- `images/artistes/` : 60 figurines façon art toys, une par artiste, numérotées comme dans `js/donnees.js`, en nuances de la couleur du peuple (réglage `COL` de `r.src.js`, à accorder avec `.fee`, `.troll` et `.lutin` dans `style.css`). `images/affiches/` contient les mêmes, recadrées pour l'écran de fin. Modèles 3D et outils : `direction-artistique/art-toys/troupe/` ; `images.py` y convertit les rendus. Les dessins vectoriels précédents restent dans l'historique du dépôt (commit 9eb26d7).

## Publier
Envoyer le dossier sur la branche `main` du dépôt `gallisse/casting-enchante` (GitHub Pages). À chaque publication, changer le numéro `?v=` des fichiers dans `index.html`, sinon un navigateur peut mélanger anciens et nouveaux fichiers pendant dix minutes.

## Vérifier
`node casting-enchante-v8-outils/test-regles.js casting-enchante-v8` depuis le dossier parent.

## Choix faits là où les règles ne disent rien
- Bagarreur : la poussée se fait dans l'une des quatre directions, dès lors qu'une case libre se présente avant le bord ; la gemme de la vedette n'est poussée qu'à défaut de gemme voisine (interprétation à confirmer).
- Magnétique : la gemme attirée prend la place de celle du voisin, qui part à la sienne.
- Métamorphe : le nouveau peuple vaut jusqu'au décompte de la séance ; un jeton le rappelle sur la carte.
- Enchaînement : le propriétaire de la gemme déplacée décide. Après chaque effet, la première vedette occupée non déclenchée est résolue, dans l'ordre de lecture. Une vedette ne révèle sa carte qu'une fois par jour, donc pas de boucle. S'il est déconnecté, le joueur dont c'est le tour peut décider pour lui.
- Tour de passe-passe déclenchée par un déplacement : la gemme arrivée s'échange avec celle d'un autre joueur que son propriétaire.
- Jour 2 : si tout le monde attend un choix, la carte Tempérament suivante reste cachée jusqu'à la fin de l'effet.
- Saboteur maladroit : si l'un des deux retraits est impossible, l'autre s'applique.
- Étoile montante : l'étoile gagnée compte aussitôt pour le recruteur et reste sur l'artiste jusqu'au bilan final.
- Meneur de farandole déplace aussi la gemme que l'on vient de poser.
- Un artiste quitté par sa gemme redevient libre ; son Tempérament ne se redéclenche pas (règles V9).
- Une partie commencée avec les cartes retirées par la V9 (Ambitieux, Artiste maudit, Fusionnel, Duos inséparables, Ego surdimensionné) n'est pas reprise : la page invite à en lancer une nouvelle.

## Limites
- Les coups passent par deux relais publics gratuits (HiveMQ et EMQX), chiffrés avec le code de la partie mais sans garantie de service.
- Il n'y a pas d'arbitre : un joueur très technicien pourrait lire la pioche dans son navigateur.

Bibliothèque : MQTT.js (MIT). Polices : Archivo, Rye, Limelight, Shrikhand, Alfa Slab One, Abril Fatface (OFL, licences dans `polices/`).

## Code couleur du plateau

Le rond, le tour de la place, le bandeau et le cadre d'une carte ne se colorent que lorsqu'une gemme y est posée, à la couleur de son propriétaire. Le peuple se lit sur la figurine et en toutes lettres.
