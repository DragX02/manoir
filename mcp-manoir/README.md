# Serveur MCP « manoir »

Administre Le Manoir Valcourt depuis Claude Code : statistiques, thèmes, stock d'énigmes, modération, coûts IA et Coolify. Il ne parle qu'à l'API admin du backend (`/api/admin/`) et à l'API Coolify : jamais directement à la base de données.

Il tourne sur Coolify, à l'adresse `https://mcp-manoir.olbrechts.cloud/mcp`. Claude Code s'y connecte en HTTP avec un jeton.

## Déployer sur Coolify

1. Nouvelle ressource dans le projet « Manor » : application depuis le dépôt GitHub, branche `Dev`.
   - Build pack : **Dockerfile**
   - Base directory : `/mcp-manoir`
   - Port exposé : `8000`
   - Domaine : `https://mcp-manoir.olbrechts.cloud`
   - Healthcheck : chemin `/sante`
2. Variables d'environnement de cette application :

| Variable | Valeur |
|---|---|
| `MCP_JETON` | jeton qui protège le MCP (32 caractères minimum) |
| `MCP_HOTES` | `mcp-manoir.olbrechts.cloud` |
| `MANOIR_API_URL` | `https://manoir.olbrechts.cloud/api/admin` |
| `MANOIR_JETON_LECTURE` | même valeur que `ADMIN_JETON_LECTURE` du backend |
| `MANOIR_JETON_ECRITURE` | même valeur que `ADMIN_JETON_ECRITURE` du backend (vide = lecture seule) |
| `COOLIFY_URL` | adresse de Coolify vue depuis le serveur, par exemple `http://192.168.1.6:8000` |
| `COOLIFY_JETON` | jeton de l'API Coolify |
| `COOLIFY_APP_BACKEND`, `COOLIFY_APP_FRONTEND`, `COOLIFY_APP_WORKER` | UUID des applications |

   Générer un jeton : `python -c "import secrets; print(secrets.token_urlsafe(48))"`
3. Cloudflare : un enregistrement DNS `mcp-manoir` vers le serveur, proxifié (nuage orange), comme pour le site.
4. Vérifier : `https://mcp-manoir.olbrechts.cloud/sante` répond `{"ok": true}`.

## Brancher Claude Code

Sur le PC, une seule variable :
```
setx MANOIR_MCP_JETON "même valeur que MCP_JETON"
```
Le fichier `.mcp.json` à la racine du projet :
```json
{
  "mcpServers": {
    "manoir": {
      "type": "http",
      "url": "https://mcp-manoir.olbrechts.cloud/mcp",
      "headers": { "Authorization": "Bearer ${MANOIR_MCP_JETON}" }
    }
  }
}
```

## Sécurité

- Accès au MCP par jeton (comparaison à temps constant) ; 10 essais ratés par minute et par adresse, puis refus.
- Protection contre le DNS rebinding : seul l'hôte de `MCP_HOTES` est accepté.
- https obligatoire vers l'API admin et Coolify, sauf adresse du réseau local ou nom interne Docker.
- Jetons séparés : celui du MCP, celui de lecture et celui d'écriture de l'API admin, celui de Coolify. Seul le jeton du MCP quitte le serveur.
- Actions destructives : confirmation exacte (nom du thème, identifiant, pseudo, « redeployer backend ») et permission « ask » dans `.claude/settings.json`.
- Applications Coolify en liste fermée (`backend`, `frontend`, `worker`).
- Résultats marqués comme données non fiables ; clés, jetons et mots de passe masqués dans les sorties et les logs.
- Chaque écriture est enregistrée dans le journal admin du backend.
- Le conteneur tourne avec un utilisateur sans droits root.

## En local (facultatif)

`uv run manoir-mcp` démarre la version stdio avec les variables `MANOIR_*` et `COOLIFY_*` du PC.

## Tests

```
uv run pytest
```
