# Le Manoir Valcourt

Jeu d'énigmes web dans un manoir de dark fantasy : le joueur choisit un thème et des types d'énigmes.
Le code décide, l'IA habille : le code fabrique chaque énigme et sa solution, l'IA la met en scène.
Sa réponse est toujours validée par le code avant d'être utilisée.

**En production : <https://manoir.olbrechts.cloud>**

## Stack

| Dossier | Contenu |
| --- | --- |
| `backend/` | Django 6, Django Ninja, PostgreSQL 18, géré avec uv |
| `frontend/` | Vue 3, TypeScript, Vite, Tailwind, shadcn-vue, Pinia, three.js |
| `mcp-agents/` | Serveur MCP des agents IA du donjon ([README](mcp-agents/README.md)) |
| `mcp-manoir/` | Serveur MCP d'administration ([README](mcp-manoir/README.md)) |

## Prérequis

- Python 3.13
- [uv](https://docs.astral.sh/uv/)
- Node 22 (22.18 ou plus récent)
- Docker

## Lancement local

### 1. Configuration

À la racine du projet :

```bash
cp .env.example .env
```

Dans `.env`, remplace au minimum :

- `SECRET_KEY` : `python -c "import secrets; print(secrets.token_urlsafe(50))"`
- `POSTGRES_PASSWORD`, et le même mot de passe dans `DATABASE_URL`
- `OPENROUTER_API_KEY` : nécessaire pour générer des thèmes, et des énigmes avec le fournisseur par défaut

Le fichier `.env` est ignoré par git. Aucun secret ne doit être commité.

### 2. Base de données

```bash
docker compose up -d
```

### 3. Migrations et compte administrateur

```bash
cd backend
uv sync
uv run --env-file ../.env python manage.py migrate
uv run --env-file ../.env python manage.py createcachetable
uv run --env-file ../.env python manage.py comptes_admin_dev
```

`comptes_admin_dev` crée les comptes `admin@manoir.com` et `admin2@manoir.com`. Leur mot de passe de
développement est défini dans
[`comptes_admin_dev.py`](backend/accounts/management/commands/comptes_admin_dev.py). La commande est
refusée si `DEBUG` est faux.

Pour donner le rôle administrateur à un compte existant :

```bash
uv run --env-file ../.env python manage.py promouvoir <e-mail>
```

### 4. Backend

Dans `backend/` :

```bash
uv run --env-file ../.env python manage.py runserver
```

Avec `EMAIL_BACKEND` vide, les e-mails s'affichent dans cette console.

### 5. Worker d'énigmes

Dans un deuxième terminal, depuis `backend/` :

```bash
uv run --env-file ../.env python manage.py worker_enigmes
```

Il prépare à l'avance les énigmes des parties en cours. Il appelle l'IA configurée.

### 6. Frontend

Dans un troisième terminal :

```bash
cd frontend
npm ci
npm run dev
```

Le site est sur <http://localhost:5173>. Vite relaie `/api`, `/admin` et `/static` vers le backend
(port 8000).

### 7. Agents du donjon (facultatif)

Seulement pour jouer au donjon 3D. Dans `.env` :

```
MANOIR_AGENTS_URL=http://127.0.0.1:8100/mcp
MANOIR_AGENTS_HOTES=127.0.0.1
MANOIR_AGENTS_JETON=<jeton de 32 caractères minimum>
```

Puis dans un autre terminal :

```bash
cd mcp-agents
uv run --env-file ../.env manoir-agents-web
```

## Tests et lint

Backend, dans `backend/` (la base Docker doit tourner) :

```bash
uv run ruff check
uv run --env-file ../.env pytest
```

Frontend, dans `frontend/` :

```bash
npx oxlint .
npx eslint .
npm run type-check
npm test
npm run build-only
```

`npm run lint` corrige les fichiers automatiquement ; les commandes `npx` ci-dessus ne font que
signaler les erreurs.

## Commandes utiles

Dans `backend/`, chacune précédée de `uv run --env-file ../.env python manage.py` :

| Commande | Effet |
| --- | --- |
| `donnees_demo_ia` | Crée 14 jours de données IA fictives. Refusée si `DEBUG` est faux ou si la base n'est pas locale |
| `donnees_demo_ia --supprimer` | Efface uniquement ces données de démonstration |
| `purger_donnees` | Efface le journal des appels IA de plus de 12 mois et les demandes refusées de plus de 90 jours |
| `precharger_enigmes "<nom du thème>"` | Remplit le stock d'énigmes d'un thème existant |
| `precharger_enigmes --tous` | Remplit le stock de tous les thèmes visibles |

Options de `precharger_enigmes` : `--niveaux` (2 par défaut), `--niveau-min`, `--par-type`, `--types`,
`--paralleles`, `--modele openrouter:…` ou `ollama:…`. La commande appelle l'IA : avec OpenRouter,
chaque énigme a un coût.

## Modèles IA

- **Production** : DeepSeek via OpenRouter (`deepseek/deepseek-v4.1-flash-1017`).
- **Développement** : Ollama possible pour les énigmes et le guide, gratuit et sans quota. La création
  de thèmes passe toujours par OpenRouter.

Pour utiliser Ollama :

```bash
ollama pull ministral-3
```

Puis dans `.env` :

```
IA_MODELE_RAPIDE=ollama:ministral-3:latest
```

## Branches

`feature/*` → pull request vers `Dev` → `main` en fin de projet.

La CI GitHub Actions s'exécute à chaque push et pull request sur `Dev` et `main` : lint, types,
tests et build du frontend, ruff et pytest du backend, pytest des agents avec un faux LLM.

## Déploiement

Le site est hébergé sur Coolify, à partir de la branche `Dev`, avec trois applications : frontend,
backend et worker d'énigmes. Les variables d'environnement et les secrets sont dans Coolify.

Les serveurs `mcp-agents` et `mcp-manoir` ont chacun leur `Dockerfile` et leurs instructions dans leur
README. PostgreSQL et Ollama ne sont jamais exposés publiquement.

## Documentation

- [Fiche légale](docs/fiche-legale.md)
- [Assets du jeu](README-assets.md)
- [Héros](README-heros.md)
