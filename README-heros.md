# Héros du Manoir

Les 6 héros jouables sont modélisés dans Blender (`atelier-heros/perso_blender.py`, lancé via le MCP Blender) et chargés en glTF par `frontend/src/donjon/personnage3d.ts`. Le joueur façonne son corps et sa tête ; l'équipement porté se pose dessus. L'ancien héros procédural (`heros.ts`, `heros3d.ts`) reste le « avant » et la forme de secours si un glTF ne charge pas.

## Création de personnage

**Fichiers** : un `frontend/public/personnages/perso_<classe>.glb` par classe (environ 1,1 Mo, compressé meshopt avec gltf-transform), généré par `atelier-heros/perso_blender.py` à partir de `atelier-heros/spec.json`.

Chaque fichier contient, en deux tailles (`lod0` pour la sélection, `lod1` pour le jeu) :

- **Corps** : un seul maillage continu (modificateur Skin de Blender), découpé en 5 zones (`_ZONE` : tête, torse, mains, jambes, pieds), avec 12 morph targets :
  - corps : `morpho_fem`, `morpho_masc`, `carrure`, `corpulence`, `muscle` ;
  - visage : `tete_largeur`, `machoire`, `nez`, `yeux_ecart`, `yeux_taille`, `sourcils`, `oreilles`.
- **Tête** : 6 coiffures, 4 barbes, 3 marques de visage.
- **Équipement** : par emplacement (tête, torse, mains, jambes, pieds), 3 modèles génériques (`leger`, `moyen`, `lourd`) et l'équipement de départ de la classe (`depart_<classe>`). Les vêtements sont des coques tirées de la peau du corps : ils reçoivent les mêmes morph targets et suivent tous les curseurs. Chaque modèle déclare ce qu'il cache (`cache` : zone du corps, `cheveux`, ou un autre emplacement, comme la robe du mage qui cache les jambes).
- **Marque de classe**, jamais retirée, avec ses 2 variantes par id (`_VARIANTE`).
- **Armes** : 4 modèles par classe, un par rareté (`commun`, `rare`, `epique`, `legendaire`). Les parties qui brillent portent `_AURA` : l'aura d'enchantement les éclaire.
- **Palette** : une seule texture 16 × 16, dans les extras de l'armature. Les cellules 0 à 6 (peau, cheveux, yeux, tenue haut, tenue bas, chaussons, peinture) sont remplacées par les couleurs du joueur.
- **Occlusion** cuite dans les couleurs de sommets, **poids** lissés aux articulations sur les 15 os.

**Bornes** (vérifiées par le serveur, `backend/game/apparence.py`) :

| Curseur | Bornes |
|---|---|
| Masculin · féminin | −1 → +1 |
| Carrure | 0,92 → 1,08 × la carrure de la classe |
| Corpulence | −0,4 → +1 |
| Musculature | 0 → 1 |
| Taille | 0,94 → 1,06 (1,69 à 1,91 m) |
| Visage (largeur, mâchoire, nez, yeux, sourcils) | −1 → +1 |
| Oreilles pointues | 0 → 1 |

Couleurs : 8 peaux humaines, plus 5 peaux démoniaques pour le démon seul ; 8 couleurs de cheveux, 6 d'yeux, 4 de peinture.

Un personnage créé avant cette version reçoit une apparence tirée de son id : il garde le même aspect partout et peut être retouché (bouton « Apparence »).

**Emplacements** : `arme`, `tete`, `torse`, `mains`, `jambes`, `pieds`. Une armure porte `emplacement` ; une ancienne armure sans emplacement compte comme torse. Un set complet vaut la même armure qu'une ancienne armure de torse. Le modèle affiché : `modele` de l'objet s'il existe (équipement de départ), sinon la rareté (commun → léger, rare → moyen, épique et légendaire → lourd). L'arme affichée suit sa rareté.

**En jeu** : les parties visibles sont fusionnées en un seul maillage, les curseurs sont appliqués une fois (pas de morph au rendu), les zones cachées sont retirées. Rendu : `MeshToonMaterial` à 3 paliers, palette en texture unique, occlusion des sommets, et un contour (coque inversée) pour la lisibilité sur sol sombre. `THREE.LOD` bascule à 7,5 m sur la version simplifiée.

## Matière brute (1er décembre 2026)

Relevée dans le jeu déployé, sur le PC de développement :

| Mesure | Valeur |
|---|---|
| Caméra de jeu | FOV 55°, plongée 55°, 10 m du héros, pivot à 1,6 m |
| Taille du héros à l'écran | environ 40 × 56 px dans une fenêtre de 1280 × 800 |
| GPU | Intel Iris Xe intégré (ANGLE, Direct3D 11) |
| Scène complète, ancien héros IA | 40 draw calls, environ 6 300 triangles par image |
| Palettes de référence | Crypte des cendres (sol `#1a1512`) et Glacier des pendus (sol `#0b1418`) |

Constat : à cette taille, l'ancien héros était une tache sombre, surtout dans la palette glacée.

## Règles

**Proportions** : 5 têtes de haut (tête = 0,36 m, héros = 1,8 m). Plus trapu que la règle classique de 6 têtes : à 56 px de haut, la tête et les accessoires doivent rester lisibles.

**Langage de formes**, lu d'abord de dos et de haut :

| Classe | Forme | Ce qui se lit à la taille de jeu |
|---|---|---|
| Guerrier | carré | spalières larges, bouclier rectangulaire, cape rouge |
| Mage | triangle vers le haut | bord de chapeau large, robe évasée, bâton plus haut que la tête |
| Rôdeur | diagonale | cape en pointe, carquois en biais |
| Assassin | pointes fines | épaules les plus étroites, deux pans d'écharpe en V |
| Soigneur | cercles | auréole, robe ronde, orbe |
| Démon | masse et pointes | plus grande envergure (ailes), cornes, queue |

**Valeurs** : chaque héros a au moins une grande zone claire ou saturée (acier, robe blanche, rouge) pour se détacher des sols sombres.

## Squelette et animations

15 os : `racine`, `torse`, `tete`, `epaule_d/g`, `coude_d/g`, `hanche_d/g`, `genou_d/g`, `cape`, `queue`, `aile_d/g`. Chaque pièce est liée à un seul os (skinning rigide).

| Clip | Durée | Utilisé |
|---|---|---|
| `repos` | 2,4 s en boucle | jeu et sélection |
| `marche` | 0,72 s en boucle | jeu, quand le héros avance |
| `attaque` | 0,45 s (anticipation, frappe, dépassement) | jeu, à chaque attaque |
| `touche` | 0,32 s | jeu, quand le héros prend des dégâts |
| `selectionne` | 0,9 s (accroupi, saut, réception) | écran de sélection |

Aucune étape ne dépasse 400 ms. Un clic sur la scène ou la touche Échap coupe l'animation.

## Budget

Mesuré avec l'atelier (`/test/heros`, décor masqué), le 9 décembre 2026. Triangles « après » : héros et contour.

| Héros | Avant, jeu (draw calls · triangles) | Après, jeu, arme comprise | Avant, sélection | Après, sélection |
|---|---|---|---|---|
| Guerrier | 4 · 3 432 | 2 · 1 636 | 2 · 3 480 | 2 · 6 460 |
| Mage | 5 · 3 816 | 2 · 1 308 | 3 · 4 116 | 2 · 4 956 |
| Rôdeur | 3 · 3 456 | 2 · 1 628 | 1 · 3 612 | 2 · 6 108 |
| Assassin | 5 · 3 588 | 2 · 1 444 | 3 · 3 636 | 2 · 5 732 |
| Soigneur | 5 · 4 540 | 2 · 1 444 | 3 · 5 124 | 2 · 5 556 |
| Démon | 5 · 4 532 | 2 · 1 864 | 3 · 4 260 | 2 · 6 840 |

En jeu, le héros coûte maintenant 2 draw calls, arme comprise, et moins de la moitié des triangles.

Images par seconde sur l'Iris Xe : à relever sur le PC cible, onglet visible (Ctrl+Maj+B dans l'application Claude pour afficher le panneau), sur `/test/heros?modele=avant&vue=jeu` puis `/test/heros?modele=apres&vue=jeu`.

| Mesure sur l'Iris Xe | Avant | Après |
|---|---|---|
| Images par seconde | | |
| 95 % des images en (ms) | | |

## Variation par personnage

Tirée de l'id du personnage avec une graine fixe : décalage de teinte (±0,04) et de clarté (±0,05) des tissus, plus une variante d'accessoire par classe. Le même personnage a toujours le même aspect, dans la sélection et en jeu.

## Atelier des héros

Page `/test/heros` : les 6 héros avec la caméra de jeu, à la taille de jeu, avec l'éclairage du jeu.

- Rendus : couleur, silhouette noire, niveaux de gris.
- Vues : caméra de jeu, face, dos. Palettes : les deux palettes de référence.
- Mesures : draw calls et triangles par héros, images par seconde, GPU.
- Export glTF de chaque héros.
- Réglages par l'adresse, par exemple `/test/heros?vue=jeu&rendu=silhouette&t=0` (`t` fige l'animation).
- `modele=avant` montre l'ancien héros procédural, `modele=apres` (par défaut) le glTF. `graine=` change les corps tirés au hasard.

## Preuves

- **Tests unitaires** (`src/donjon/__tests__/heros.spec.ts`) : proportions, parenté des os, pistes d'animation, temps des gestes, au plus 3 draw calls, variation déterministe.
- **Tests du glTF** (`src/donjon/__tests__/personnage3d.spec.ts`) : toutes les options présentes dans les 6 fichiers, 2 draw calls par niveau pour tous les corps extrêmes, héros posé au sol, 5 animations jouées, caches (heaume, robe), zones retirées, arme selon la rareté, aura limitée aux parties qui brillent.
- **Tests du serveur** (`backend/game/tests/test_apparence.py`, `mcp-agents/tests/test_emplacements.py`) : bornes, couleurs réservées au démon, équipement de départ donné une seule fois, ancienne armure → torse, set complet = ancienne armure.
- **glTF-Validator de Khronos** : 0 erreur, 0 avertissement sur les 6 fichiers (`atelier-heros/rapport_gltf_validator.json`).
- **Captures de référence Playwright** (`frontend/e2e/heros.spec.ts`) : 15 captures (caméra de jeu dans les 2 palettes, silhouette, gris, face, dos, 4 gestes, variation, corps au hasard, silhouette avec corps au hasard, et 2 captures « avant »), contrôle des draw calls avant et après, et les 5 animations sans erreur.
  - Les captures de référence doivent venir de la CI, pas d'un PC Windows. Au premier passage, la CI les crée et les publie dans l'artefact `captures-heros`. Copie-les dans `frontend/e2e/heros.spec.ts-snapshots/` et commite-les ; ensuite toute différence fait échouer la CI.
- **glTF vérifié dans Blender 5.3** : les 6 héros importés ont chacun 15 os avec la bonne parenté, des maillages liés à l'armature (15 groupes de sommets) et les 5 actions. Le coude droit monte de 1,06 m à 1,67 m pendant `selectionne`.

## Test à l'aveugle (5 personnes)

1. Ouvre `/test/heros`, coche « Test à l'aveugle » et choisis « Silhouette noire », vue « Caméra de jeu », sans « Agrandie ».
2. Montre l'écran à chaque personne séparément, à distance de jeu normale. Ne dis rien sur les classes, donne seulement la liste des 6 noms.
3. Elle associe chaque numéro (1 à 6) à une classe. Pas de retour avant la fin.
4. Note ses réponses dans le tableau, puis clique « Révéler les réponses » pour corriger.

| Personne | 1 | 2 | 3 | 4 | 5 | 6 | Bonnes réponses |
|---|---|---|---|---|---|---|---|
| A | | | | | | | /6 |
| B | | | | | | | /6 |
| C | | | | | | | /6 |
| D | | | | | | | /6 |
| E | | | | | | | /6 |

Objectif : au moins 24 bonnes réponses sur 30 (80 %). Une classe qui tombe sous 4 sur 5 doit être retravaillée.

**Avec des corps au hasard** : refais le test trois fois avec `/test/heros?aveugle=1&rendu=silhouette&vue=jeu&graine=57`, puis `graine=131` et `graine=907`. Chaque graine tire d'autres corps (morphologie, carrure, corpulence, taille). L'objectif reste 80 % à chaque passage : il prouve que la marque de classe reste lisible quel que soit le corps choisi.

## Test A/B ancien / nouveau (5 personnes)

1. Ouvre deux onglets côte à côte : `/test/heros?modele=avant&vue=face&taille=agrandie&t=0` et `/test/heros?modele=apres&vue=face&taille=agrandie&t=0`. Tire à pile ou face lequel est à gauche pour chaque personne, et note-le.
2. Pour chaque classe, demande : « Lequel préfères-tu, gauche ou droite ? ». Pas d'explication sur ce qui a changé.
3. Refais la même question avec `vue=jeu` (taille de jeu, sans « agrandie »).

| Personne | Côté du nouveau | Guerrier | Mage | Rôdeur | Assassin | Soigneur | Démon |
|---|---|---|---|---|---|---|---|
| A | | | | | | | |
| B | | | | | | | |
| C | | | | | | | |
| D | | | | | | | |
| E | | | | | | | |

Objectif : pour chaque classe, au moins 4 personnes sur 5 préfèrent le nouveau, en sélection et en jeu.

## Test de création (5 personnes)

1. Sur un compte de test, chaque personne crée un personnage de la classe de son choix, sans aide. Chronomètre de l'arrivée sur la page jusqu'au clic sur « Créer et descendre ».
2. Fais une capture d'écran en partie de son personnage (caméra de jeu, sans rien toucher).
3. Prépare 5 autres captures en partie de personnages de la même classe, créés avec « Au hasard » sur des comptes de test.
4. Mélange les 6 captures et demande-lui de retrouver son personnage.

| Personne | Temps de création | Retrouvé (oui / non) |
|---|---|---|
| A | | |
| B | | |
| C | | |
| D | | |
| E | | |

Objectif : création en moins de 2 minutes et personnage retrouvé, pour au moins 4 personnes sur 5.
