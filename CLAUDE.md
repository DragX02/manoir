# Le Manoir Valcourt

Escape game web où l'IA est au cœur du jeu : le joueur choisit un thème et des types d'énigmes, le code fabrique chaque énigme et sa solution, l'IA la met en scène.

## Stack

- `backend/` : Django 6 + Django Ninja, PostgreSQL, géré avec uv. Tests : `uv run pytest` ; lint : `uv run ruff check`.
- `frontend/` : Vue 3 + TypeScript + Tailwind + shadcn-vue + Pinia. Tests : `npm test` ; `npm run type-check` ; `npx eslint .`.
- `mcp-manoir/` : serveur MCP d'administration (voir la skill `manoir-admin`).
- Déploiement : Coolify (frontend, backend, worker), branche `Dev`.

## Règles

- Code sans commentaires, écrit simplement, noms en français.
- Le code décide, l'IA habille : la sortie d'une IA est toujours validée (schéma Pydantic + `verifier`).
- Toute modification qui touche à l'IA, aux prompts ou à l'API admin suit la skill `manoir-securite`.
- Aucun secret dans le code ni dans le chat : clés et jetons dans `.env` (ignoré par git) et dans les variables Coolify.
- Ne jamais exposer Postgres ni Ollama publiquement.
