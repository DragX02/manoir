# manoir-agents

Serveur MCP des 4 agents IA du Manoir : assets, items, carte, quête.

```bash
uv sync
uv run pytest
OPENROUTER_API_KEY=... uv run manoir-agents
```

`manoir-agents` : stdio. `manoir-agents-web` : HTTP sur `/mcp`, jeton Bearer obligatoire, santé sur `/sante`.

## Outils joueur

| Outil | Rôle |
|---|---|
| `nouvelle_partie(joueur_id, theme, classe)` | nouveau donjon (carte + quête) + inventaire ; le héros est dessiné par le front en JS, sans IA |
| `asset_monstre(partie_id, nom, taille?)` | asset 3D d'un monstre (cache) |
| `indice_sous_boss(partie_id, salle_id)` | indice et item clé d'un sous-boss |
| `butin(partie_id, source, niveau)` | butin ajouté à l'inventaire du joueur |
| `voir_inventaire(joueur_id)` | inventaire sauvegardé |
| `fouiller(partie_id, x, y)` | cherche une étoffe dans une cachette |
| `enchanter(joueur_id, objet_id)` | +1 garanti jusqu'à +5, sinon risque de retour à +0 |
| `fabriquer_parchemin(joueur_id, formule)` | fabrique un parchemin d'enchantement |
| `utiliser_potion(joueur_id, objet_id)` | retire une potion bue de l'inventaire |
| `repondre_enigme(partie_id, reponse)` | sortie par l'énigme |
| `deposer_items(partie_id, items_cles)` | sortie par les items |
| `oublier_joueur(joueur_id)` | efface l'inventaire, la campagne et les parties d'un personnage supprimé |

## Journal des appels IA

Chaque outil est enveloppé par `outil()` (`server.py`). Les appels à OpenRouter faits pendant l'outil sont
mesurés (`mesures.py` : usage, modèle, jetons, coût, durée, succès) et renvoyés dans `appels_ia`. Une panne
du fournisseur ajoute `categorie` (`delai`, `panne`, `credit`, `inexploitable`). Le backend enregistre ces
appels dans son journal `AppelIA`, avec le joueur.

## Outils admin (`MANOIR_ADMIN=1`)

`admin_creer_item`, `admin_donner_matiere`, `admin_voir_partie`, `admin_lister_parties`, `admin_stats_cache`, `admin_lister_skills`, `admin_voir_skill`.

## Skills des agents

Les consignes des agents sont dans `src/manoir_agents/skills/<nom>/SKILL.md` :

| Skill | Utilisé par |
|---|---|
| `regles-communes` | tous les agents (univers, format JSON, anti-injection) |
| `assets` | agent Assets |
| `items` | agent Items |
| `carte` | agent Carte |
| `quete` | agent Quête |

Pour changer le comportement d'un agent, on modifie son `SKILL.md` : le code n'a pas à bouger.

## Coolify

Application Dockerfile, base directory `mcp-agents`, port 8100. Variables : `MANOIR_AGENTS_DB` (URL PostgreSQL, obligatoire sur Coolify), `OPENROUTER_API_KEY`, `MANOIR_MODELE`, `MANOIR_ADMIN`, `MANOIR_AGENTS_JETON`, `MANOIR_AGENTS_HOTES`.

## Sauvegarde et cache

Tables créées automatiquement au démarrage dans la base `MANOIR_AGENTS_DB` (SQLite par défaut en local) :

| Table | Contenu | Réutilisé ? |
|---|---|---|
| `donjon_asset` | assets 3D (personnages, monstres, objets) par empreinte | oui, entre tous les joueurs |
| `donjon_texte_item` | noms et descriptions d'items, 5 variantes max par type/rareté/thème | oui, une fois le stock plein |
| `donjon_inventaire` | inventaire de chaque joueur (objets + matières) | sauvegardé à chaque changement |
| `donjon_partie` | carte, quête et cachettes fouillées d'une partie | jamais : chaque donjon est généré à neuf |

L'empreinte d'un asset de monstre = nom + thème + taille, normalisés (casse, accents, espaces). Deux joueurs qui croisent le même monstre sur le même thème reçoivent le même asset sans appel IA. Les héros des joueurs et les matériaux de craft ne passent jamais par l'IA.

`joueur_id` est l'id du compte Django : seul le backend appelle ce serveur, avec le jeton.
