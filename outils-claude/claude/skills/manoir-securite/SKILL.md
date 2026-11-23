---
name: manoir-securite
description: Règles et checklist de sécurité IA du Manoir Valcourt — garde-fous contre l'injection de prompt et les demandes hors sujet, protection des solutions, API admin. À utiliser pour écrire ou relire du code qui touche à l'IA, aux prompts, au guide ou à l'API admin.
---

# Sécurité du Manoir Valcourt

## Principe

Le code décide, l'IA habille. Une IA peut toujours être manipulée : la sécurité repose sur ce que l'IA **ne peut pas faire**, pas sur ce qu'on lui demande.

## Les couches (backend `game/`)

1. **Entrée** (`securite.py`) : `nettoyer_entree` (longueur, caractères invisibles, délimiteurs retirés), `motif_suspect` (motifs d'injection connus), `trop_de_blocages` (rafale par heure), journal `DemandeBloquee`.
2. **Délimiteurs** : tout texte de joueur entre dans un prompt via `entourer()` (`<<<` … `>>>`), et le prompt système dit que c'est une donnée.
3. **Classifieur** (`guide.py`, `trier`) : `jeu`, `triche`, `injection`, `hors_sujet` ; seul `jeu` continue.
4. **Moindre privilège** : le guide n'a que 4 compétences en lecture seule, limitées à la partie du joueur. Il ne reçoit **jamais** la solution ni les données brutes de l'énigme.
5. **Sortie** : `verifier_sortie` refuse une réponse qui contient la solution (`revele`), un lien ou des délimiteurs ; schéma Pydantic strict.
6. **Quotas** : `IA_QUOTA_JOUR` par joueur, `SECURITE_BLOCAGES_HEURE`.
7. **API admin** (`admin_api.py`) : deux jetons (lecture / écriture, 32 caractères minimum, comparaison à temps constant), limite par minute, confirmation exacte pour chaque action destructive, journal `JournalAdmin`, aucune solution ni e-mail renvoyé.
8. **MCP** (`mcp-manoir`) : arguments validés par schéma, applications Coolify en liste fermée, https obligatoire hors réseau local, secrets masqués dans les sorties, résultats marqués comme données non fiables.

## Checklist pour une modification

- [ ] Un nouveau texte de joueur dans un prompt passe par `controler_entree` puis `entourer`.
- [ ] L'IA ne reçoit pas d'information qu'elle ne doit pas répéter (solution, données brutes, secrets).
- [ ] La sortie de l'IA est validée par un schéma et par un `verifier`.
- [ ] Une nouvelle compétence du guide est en lecture seule et limitée à la partie du joueur.
- [ ] Un nouvel endpoint admin qui écrit utilise `auth=ecriture`, une confirmation si c'est destructif, et `tracer()`.
- [ ] Un test couvre l'attaque : injection détectée, réponse qui révèle la solution refusée, accès d'un autre joueur refusé.
