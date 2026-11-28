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
| `nouvelle_partie(theme, classe, style_personnage?, graine?)` | carte + quête (sans la réponse) + personnage |
| `indice_sous_boss(partie_id, salle_id)` | indice et item clé d'un sous-boss |
| `butin(partie_id, source, niveau)` | butin d'un monstre, sous-boss ou boss |
| `fouiller(partie_id, x, y)` | cherche une étoffe dans une cachette |
| `enchanter(type_item, enchant_actuel)` | +1 garanti jusqu'à +5, sinon risque de retour à +0 |
| `fabriquer_parchemin(formule, inventaire)` | fabrique un parchemin d'enchantement |
| `repondre_enigme(partie_id, reponse)` | sortie par l'énigme |
| `deposer_items(partie_id, items_cles)` | sortie par les items |

## Outils admin (`MANOIR_ADMIN=1`)

`admin_creer_item`, `admin_creer_monstre`, `admin_voir_partie`, `admin_lister_parties`.

## Coolify

Application Dockerfile, base directory `mcp-agents`, port 8100. Variables : `OPENROUTER_API_KEY`, `MANOIR_MODELE`, `MANOIR_ADMIN`, `MANOIR_AGENTS_JETON`, `MANOIR_AGENTS_HOTES`.

Les parties sont gardées en mémoire : en production, Django doit stocker `carte`, `quete` et `personnage` dans PostgreSQL.

Les outils `enchanter` et `fabriquer_parchemin` ne gardent pas l'inventaire : Django doit les appeler côté serveur, retirer le parchemin consommé et enregistrer le résultat.
