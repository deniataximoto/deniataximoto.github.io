# Site Denia Taxi Moto Paris

Site en ligne : https://deniamotoride.com

Une seule page, sans outil de construction : trois fichiers à la racine et un dossier d'images.

| Fichier | Rôle |
|---|---|
| `index.html` | Tout le texte de la page et sa structure |
| `style.css` | Couleurs, tailles, mise en page (ordinateur, tablette, téléphone) |
| `app.js` | Calcul du prix, suggestions d'adresses, messages WhatsApp, barre d'action du téléphone |
| `assets/` | Photos, logos des références, police |
| `CNAME` | Relie le dépôt au domaine `deniamotoride.com`. Ne pas supprimer |

## Publier une modification

Le site est servi par GitHub Pages depuis la branche `main`. Toute modification poussée sur `main` est en ligne une à deux minutes plus tard.

Pour une petite retouche de texte : ouvrir le fichier sur github.com, cliquer sur le crayon, modifier, puis « Commit changes ».

Pour tester avant de publier, ouvrir `index.html` dans un navigateur ou lancer un petit serveur local :

```bash
python3 -m http.server 8000
```

## Changer les choses courantes

**Un prix de la grille.** Il est écrit à deux endroits, à modifier ensemble :
- le tableau « Tarifs » dans `index.html` ;
- la liste `ROUTES` en haut de `app.js` (dans l'ordre : jour, nuit, week-end), utilisée par le calcul.

Les autres tarifs du calcul sont juste en dessous dans `app.js` : `KM_BASE` et `KM_RATE` (trajets au kilomètre), `LAST_MIN` (réservation à moins de 2 h).

**Le numéro de téléphone.** Chercher `33668244343` et `06 68 24 43 43` dans `index.html` et `app.js`, et remplacer partout.

**La couleur.** En haut de `style.css`, dans `:root` : `--accent` (boutons et aplats) et `--accent-t` (la même couleur, plus claire, pour le texte sur fond noir).

**Une photo.** Déposer la nouvelle image dans `assets/` et changer le `src` de la balise `<img>` correspondante dans `index.html`. Garder des images d'au moins 1 600 px de large. La photo du haut de page est dans le bloc `hero-photo`.

**Un lieu fréquent du calcul.** La liste `PRESETS` dans `app.js` (nom, coordonnées, zone tarifaire).

## Services extérieurs utilisés

- Suggestions d'adresses : Géoplateforme de l'IGN (`data.geopf.fr`), gratuite, sans clé.
- Distance par la route pour les trajets au kilomètre : serveur public OSRM (`router.project-osrm.org`), gratuit, sans clé. S'il ne répond pas, le calcul retombe sur une distance à vol d'oiseau majorée de 30 %.
- Réservation : liens `wa.me` vers WhatsApp, avec le message déjà rédigé.

## Domaine

Le domaine `deniamotoride.com` est enregistré chez Hostinger. Réglages DNS en place :

| Type | Nom | Valeur |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | deniataximoto.github.io |

Le https est forcé dans les réglages GitHub Pages du dépôt. Le certificat se renouvelle tout seul.

## Reste à faire

- Mentions légales : SIRET, statut, carte professionnelle, assurance. Elles sont obligatoires et absentes du site.
- Fiche Google de l'établissement, puis lien « laisser un avis » et note à afficher sur le site.
- Une vraie photo nette de Denia avec sa moto. La photo du haut de page est une Honda Gold Wing d'illustration, pas la sienne.
- Phrases à faire confirmer par Denia : siège passager avec dosseret et repose-pieds, explication donnée avant le départ, Beauvais dans les trajets au kilomètre, description des trois balades, deux valises cabine.

## Crédits des images

- Honda Gold Wing : Mehmet Talha Onuk, via Unsplash (licence Unsplash).
- Arc de Triomphe : Sheila Sund, CC BY 2.0, via Wikimedia Commons.
- Tour Eiffel et pont Alexandre III : Getfunky Paris, CC BY 2.0, via Wikimedia Commons.
- La Défense : Ros K, CC BY 2.0, via Wikimedia Commons.

Les photos sous licence CC BY doivent rester créditées, comme elles le sont en bas de page.
