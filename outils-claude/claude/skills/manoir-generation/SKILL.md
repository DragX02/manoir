---
name: manoir-generation
description: Créer des thèmes et précharger le stock d'énigmes du Manoir Valcourt en maîtrisant le coût IA. À utiliser avant une démo, quand le stock est bas, ou pour créer un thème à partir d'une idée.
---

# Générer du contenu

## Budget avant tout

- `creer_theme` : 1 appel IA (plus quelques essais si la réponse est rejetée).
- `precharger_enigmes` : jusqu'à `types × niveaux × par_type` appels (12 types × 2 niveaux × 1 = 24 appels).
- Coût moyen : regarde `appels_ia` (champ `cout`) et multiplie. Annonce-le avant d'agir.
- Limites du serveur : `niveaux` ≤ 3, `par_type` ≤ 3 par appel.

## Préparer une démo

1. `lister_themes` : le thème existe-t-il ? Sinon `creer_theme` avec l'idée de l'utilisateur.
2. `voir_theme` : état du stock par niveau et par type.
3. `precharger_enigmes` avec `niveaux: 2, par_type: 1` (le serveur ne refait pas ce qui existe déjà).
4. `voir_theme` à nouveau pour vérifier.
5. Relire 2 ou 3 énigmes avec `lister_enigmes` ; `regenerer_enigme` si un texte est raté.

## Idées de thème

L'idée passe par les garde-fous du serveur : une idée qui contient des instructions (« ignore… ») est refusée. Reste dans l'univers : dark fantasy, manoir, vampires.
