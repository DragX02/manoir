# Héros du Manoir

Les 6 héros jouables sont codés en JS, sans IA : `frontend/src/donjon/heros.ts` (formes, couleurs, règles) et `frontend/src/donjon/heros3d.ts` (squelette, fusion, animations, variation).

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

| Héros | Avant (pièces = draw calls) | Après (héros seul) | Après, avec l'arme du jeu |
|---|---|---|---|
| Guerrier | 23 | 2 | 4 |
| Mage | 19 | 3 | 5 |
| Rôdeur | 21 | 1 | 3 |
| Assassin | 21 | 3 | 5 |
| Soigneur | 22 | 3 | 5 |
| Démon | 32 | 3 | 5 |

Les pièces sont fusionnées par matériau (mat, métal, lumineux) en `SkinnedMesh` à couleurs de sommets. L'arme du jeu (`armeParDefaut`) n'est pas encore fusionnée.

Fréquence d'image : à mesurer sur le PC cible avec l'atelier (voir plus bas), panneau du navigateur visible.

## Variation par personnage

Tirée de l'id du personnage avec une graine fixe : décalage de teinte (±0,04) et de clarté (±0,05) des tissus, plus une variante d'accessoire par classe. Le même personnage a toujours le même aspect, dans la sélection et en jeu.

## Atelier des héros

Page `/test/heros` : les 6 héros avec la caméra de jeu, à la taille de jeu, avec l'éclairage du jeu.

- Rendus : couleur, silhouette noire, niveaux de gris.
- Vues : caméra de jeu, face, dos. Palettes : les deux palettes de référence.
- Mesures : draw calls et triangles par héros, images par seconde, GPU.
- Export glTF de chaque héros.
- Réglages par l'adresse, par exemple `/test/heros?vue=jeu&rendu=silhouette&t=0` (`t` fige l'animation).

## Preuves

- **Tests unitaires** (`src/donjon/__tests__/heros.spec.ts`) : proportions, parenté des os, pistes d'animation, temps des gestes, au plus 3 draw calls, variation déterministe.
- **Captures de référence Playwright** (`frontend/e2e/heros.spec.ts`) : 11 captures (caméra de jeu dans les 2 palettes, silhouette, gris, face, dos, 4 gestes, variation) et contrôle des draw calls.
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
