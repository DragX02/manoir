# Assets du Manoir Valcourt

Escape game de dark fantasy gore : le manoir est l'antre du comte Edmond Valcourt, devenu vampire. Les dossiers suivent la structure du dépôt : copie `backend/` et `frontend/` à la racine de ton projet.

## Données (`backend/game/fixtures/`)

| Fichier | Contenu |
| --- | --- |
| `manoir_valcourt.json` | 10 pièces, 9 portes, 15 objets d'énigme, 6 énigmes, 13 actions prévues, rencontres par pièce |
| `regles_combat.json` | 7 raretés, 6 grades (D à SS), 8 emplacements, 6 types de dégâts, 10 enchantements, 4 sorts, joueur de départ, formules |
| `catalogue_objets.json` | 14 équipements de base, 9 consommables (soin, mana, eau bénite), 12 capsules (corps à corps et distance, D à SS) |
| `bestiaire.json` | 7 ennemis avec PV, attaque, défense, faiblesses, capacités et table de butin |

Ce ne sont pas des fixtures au format `loaddata` de Django : écris une commande `seed` qui lit ces fichiers et crée tes entités. Les identifiants (`slug`) relient les fichiers entre eux.

Règles à coder :

- Tant qu'un ennemi de la pièce est en vie, seules les actions de combat sont possibles.
- Une action prévue n'est jouable qu'une fois : si son énigme est déjà résolue, elle est refusée.
- Un objet dont `piece_depart` est `null` n'apparaît que lorsqu'une action le donne.
- `reponse_attendue` (coffre, malle) est comparée par ton code à la `reponse` renvoyée par le modèle, après passage en minuscules et suppression des accents et des espaces.
- Une capsule est retirée de l'inventaire à chaque attaque du même mode (corps à corps ou distance) et ajoute son `bonus_capsule`.
- Les grades multiplient les dégâts des armes et la défense des armures, la rareté multiplie aussi les statistiques et fixe le nombre d'emplacements d'enchantement.

Le manoir est jouable de bout en bout : la solution est hall → salon → bibliothèque → bureau → cuisine → serre → cave → chambre → bureau (code 1887) → grenier (rose, corbeau, lune) → porte d'entrée.

## Prompts (`backend/game/prompts/`)

| Fichier | Usage |
| --- | --- |
| `systeme_tour.md` | Exploration et énigmes, avec les variables `{piece_nom}`, `{actions}`, `{inventaire}`, `{resume}`, `{phrase}` |
| `reponse_tour.schema.json` | Schéma `json_schema` d'OpenRouter pour un tour d'exploration (ajoute le champ `reponse` au cahier des charges) |
| `systeme_combat.md` | Combat, avec `{ennemis}`, `{equipement}`, `{sorts}`, `{inventaire}`, `{phrase}` |
| `reponse_combat.schema.json` | Schéma de réponse d'un tour de combat |

Le modèle ne calcule jamais les dégâts : il choisit l'action et décrit le geste, ton code applique les formules de `regles_combat.json`.

## Images (`frontend/src/assets/`)

| Dossier | Contenu | Format |
| --- | --- | --- |
| `marque/` | `logo.svg`, `logo-mono.svg` (prend `currentColor`), `embleme.svg` | SVG |
| `pieces/` | Une illustration par pièce, plus `inconnue.svg` pour une pièce pas encore visitée | SVG 1600 × 900 |
| `ennemis/` | 7 portraits | SVG 800 × 1000 |
| `equipements/` | 14 armes, armures et bijoux | SVG 64 × 64 |
| `consommables/` | 9 potions et fioles | SVG 64 × 64 |
| `capsules/` | 12 capsules avec leur grade | SVG 64 × 64 |
| `enchantements/` | 10 médaillons | SVG 64 × 64 |
| `objets/` | 15 objets d'énigme | SVG 64 × 64 |
| `ui/raretes/` | 7 cadres de case d'inventaire, du blanc au divin | SVG 64 × 64 |
| `ui/grades/` | 6 écussons D à SS | SVG 32 × 32 |
| `ui/` | `pv.svg`, `mana.svg`, `eclaboussure.svg` (coup reçu), `coulure-bord.svg` (bord d'écran quand les PV sont bas) | SVG |
| `manoir-theme.css` | Variables shadcn-vue en rouge sang et os, couleurs de rareté et de grade, classe `.narration` | CSS |

Exemple dans un composant Vue :

```vue
<script setup lang="ts">
defineProps<{ slug: string; rarete: string }>()
</script>

<template>
  <div class="relative size-16">
    <img :src="`/src/assets/ui/raretes/cadre-${rarete}.svg`" class="absolute inset-0" alt="" />
    <img :src="`/src/assets/equipements/${slug}.svg`" class="absolute inset-2" :alt="slug" />
  </div>
</template>
```

Pour un build Vite propre, préfère `new URL(`./assets/equipements/${slug}.svg`, import.meta.url).href` ou `import.meta.glob` plutôt qu'un chemin `/src/...` en dur.

Le thème s'importe après le CSS de shadcn-vue, et a besoin de la police :

```bash
npm install @fontsource-variable/eb-garamond
```

```css
@import "./assets/manoir-theme.css";
```

## Fichiers publics (`frontend/public/`)

`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `og-image.png` (1200 × 630) et `site.webmanifest`. Dans `index.html` :

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="#0C0A0A" />
<meta property="og:image" content="/og-image.png" />
```

## Licence

Toutes les images sont des créations originales pour ce projet. Le mot « Le Manoir » du logo est vectorisé à partir d'EB Garamond (licence SIL Open Font License), les lettres des grades à partir d'Inter (même licence).

Le contenu est gore explicite : prévois un avertissement sur la landing page et dans la page légale.
