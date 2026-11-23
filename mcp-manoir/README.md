# Serveur MCP « manoir »

Administre Le Manoir Valcourt depuis Claude Code : statistiques, thèmes, stock d'énigmes, modération, coûts IA et Coolify. Il ne parle qu'à l'API admin du backend (`/api/admin/`) et à l'API Coolify : jamais directement à la base de données.

## Installation

1. Sur le serveur, ajoute dans les variables du backend Coolify deux jetons de 32 caractères minimum :
   `ADMIN_JETON_LECTURE` et `ADMIN_JETON_ECRITURE`.
   Pour en générer un : `python -c "import secrets; print(secrets.token_urlsafe(48))"`
2. Sur ton PC (PowerShell), donne les mêmes valeurs au MCP, une seule fois :
   ```
   setx MANOIR_JETON_LECTURE "…"
   setx MANOIR_JETON_ECRITURE "…"
   setx COOLIFY_URL "https://…"
   setx COOLIFY_JETON "…"
   setx COOLIFY_APP_BACKEND "uuid-du-backend"
   setx COOLIFY_APP_FRONTEND "uuid-du-frontend"
   ```
   Rouvre ensuite le terminal. Sans `MANOIR_JETON_ECRITURE`, le MCP reste en lecture seule.
3. Lance `claude` à la racine du repo : le fichier `.mcp.json` démarre le serveur avec `uv`.

## Sécurité

- https obligatoire, sauf adresse du réseau local (`MANOIR_AUTORISER_HTTP=1` pour forcer, à éviter).
- Jeton de lecture et jeton d'écriture séparés ; limite de requêtes par minute côté serveur.
- Actions destructives : confirmation exacte (nom du thème, identifiant, pseudo, « redeployer backend ») et permission « ask » dans `.claude/settings.json`.
- Applications Coolify en liste fermée (`backend`, `frontend`, `worker`).
- Résultats marqués comme données non fiables ; clés, jetons et mots de passe masqués dans les sorties et les logs.
- Chaque écriture est enregistrée dans le journal admin du backend.

## Tests

```
uv run pytest
```
