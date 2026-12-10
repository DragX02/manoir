# Tickets — Histoire adaptative

Objectif : une histoire unique à chaque descente, adaptée au personnage, avec un début et une fin communs à tous les joueurs.

Une campagne dure 10 étages (une « saison »). Le chapitre 1 et le chapitre 10 sont communs ; les chapitres 2 à 9 suivent des étapes imposées par le code et sont écrits par l'IA. Les choix du joueur après chaque gardien changent la suite et la variante de la fin.

Légende : ✅ fait · ⬜ à faire

---

## HIST-1 ✅ Campagne et chapitres

**Pourquoi** : aujourd'hui chaque étage est écrit sans mémoire ; impossible de raconter une histoire suivie.

**Ce qui est fait**
- Table `donjon_campagne` (agents) : saison, plan secret, chroniques, drapeaux, fin.
- `histoire.chapitre(etage)` et `histoire.saison(etage)` : étage 11 = chapitre 1 de la saison 2.
- Dix étapes fixes dans `ETAPES` (Le seuil, Les murmures, L'allié, La fausse piste, Le miroir, La trahison, Le pacte, La perte, La vérité, Le Cœur du manoir).
- Rejouer le chapitre 1 sans chronique garde le même plan ; recommencer au chapitre 1 après une campagne entamée crée un nouveau plan.
- Le backend envoie `etage` et la fiche du personnage à `nouvelle_partie`.

**Critères d'acceptation**
- [x] Le panneau de quête affiche « Étage N · Chapitre N/10 », l'étape et le mystère.
- [x] Le plan (coupable, secret) n'apparaît jamais dans une réponse au joueur.

**Tests** : `test_histoire.py` (chapitres, saisons, même plan / nouveau plan), `test_donjon.py` (étage et fiche envoyés), e2e `histoire.spec.ts`.

---

## HIST-2 ✅ Agent Scénariste : plan de campagne

**Pourquoi** : sans plan, l'IA ne peut pas préparer une révélation finale.

**Ce qui est fait**
- Skill `scenariste` et schéma `PlanCampagne` : `coupable` (1 ou 2 mots, sans chiffres), `allie`, 3 ou 4 `fils`, `secret`.
- Le mystère est choisi par le code dans une liste fermée (`MYSTERES`).
- Plan refusé si le coupable apparaît dans le mystère.

**Critères d'acceptation**
- [x] Un seul appel au Scénariste par campagne.
- [x] Le coupable n'est jamais transmis à l'agent Quête avant le chapitre 10.

---

## HIST-3 ✅ Chronique : la mémoire de l'histoire

**Ce qui est fait**
- À chaque victoire, le code (pas l'IA) écrit un résumé : titre, gardiens et leur sort (épargné, sacrifié, vaincu), boss, et la phrase `avancee` de la quête.
- Les 5 derniers résumés sont donnés à l'agent Quête entre `<chronique>` et `</chronique>`, déclarés comme données dans `regles-communes`.
- Une seule chronique par partie, même si la sortie est validée deux fois.
- Carte « Chronique » sur la page de préparation : mystère, penchant, chapitres joués, fin.

**Critères d'acceptation**
- [x] La consigne de l'étage 2 contient le résumé de l'étage 1.
- [x] La boîte de victoire affiche la ligne de chronique.

---

## HIST-4 ✅ Fiche personnage et origine

**Ce qui est fait**
- Champ `origine` sur `ProfilDonjon` (migration `0011_origine`) : `heritier`, `chasseur`, `erudit`, `egare` (par défaut).
- Choix de l'origine dans l'écran de création (boutons radio, accessibles au clavier).
- Fiche envoyée à l'IA : pseudo (via `encadrer`), classe, origine (texte fixe), niveau, choix passés.

**Critères d'acceptation**
- [x] Une origine inconnue est refusée (422).
- [x] Un pseudo suspect n'entre jamais dans une consigne : il devient « le héros ».

---

## HIST-5 ✅ Début et fin communs

**Ce qui est fait**
- Chapitre 1 : l'intro est le prologue fixe (`PROLOGUE`), avec pseudo, classe, origine et mystère.
- Chapitre 10 : boss imposé « Le Gardien du Portail », réponse de l'énigme imposée = le coupable du plan.
- Trois fins fixes (`FINS`) : Rédemption (clémence ≥ ambition + 2), Le pacte (ambition ≥ clémence + 2), L'évasion (sinon). Le code choisit, l'IA n'écrit pas la fin.
- À la victoire du chapitre 10 : coupable révélé, épilogue affiché, pas de descente automatique ; bouton « Descendre plus profond » pour la saison suivante.

**Critères d'acceptation**
- [x] Une énigme finale qui contient le nom du coupable est régénérée.
- [x] Le coupable n'est visible dans la chronique qu'une fois la fin atteinte.

---

## HIST-6 ✅ Énigme vérifiée par un second appel

**Pourquoi** : rien ne garantissait qu'une énigme soit résoluble.

**Ce qui est fait**
- Skill `solveur` et schéma `Solution` : l'IA reçoit seulement les indices et l'énigme, et propose une réponse.
- Comparaison sans accents ni articles (`comparable`).
- Jusqu'à 3 essais ; au-delà, la quête est gardée et marquée `verifiee: false` (visible dans `admin_voir_partie`).
- Une quête avec des balises `<` `>`, une énigme qui contient sa réponse, ou un coupable nommé trop tôt est rejetée et régénérée.

**Coût** : 2 appels par étage dans le cas normal (quête + solveur), 6 au pire.

---

## HIST-7 ✅ Choix du joueur après chaque gardien

**Ce qui est fait**
- Chaque indice contient `dilemme`, `option_a` (clémence), `option_b` (ambition), `suite_a`, `suite_b`.
- Après la mort d'un gardien, une boîte de dialogue impose le choix ; plusieurs gardiens tués ensemble sont mis en file.
- Récompense immédiate fixée par le code : clémence = 1 parchemin d'identification, ambition = 2 encres de sang.
- Le choix devient un drapeau de campagne (`etage:salle`) : il change la consigne des étages suivants et la fin.
- Outil `choisir` (agents) et `POST /api/donjon/parties/{id}/choix` (backend).

**Critères d'acceptation**
- [x] Impossible de choisir avant d'avoir vaincu le gardien (409), deux fois pour le même gardien, ou une option autre que `a` / `b` (422).
- [x] Impossible de choisir dans la partie d'un autre joueur (404).
- [x] Le focus clavier va sur la première option, puis sur « Continuer ».

---

## HIST-8 ⬜ Style de jeu dans la fiche

**Pourquoi** : adapter le ton à la façon de jouer (combat, discrétion, fouilles, potions, morts évitées de justesse).

**À faire**
- Compter côté moteur : monstres tués, fouilles, potions bues, passages sous 15 % de vie.
- Envoyer ces compteurs avec la sortie, les borner côté serveur, les résumer en une phrase dans la fiche.

**Critères** : Lyra commente la façon de jouer au chapitre suivant ; aucun chiffre brut n'entre dans la consigne.

---

## HIST-9 ⬜ Contrôle des contradictions

**Pourquoi** : le code bloque déjà le coupable nommé trop tôt, mais pas toutes les incohérences (un gardien sacrifié qui revient).

**À faire**
- Appel « juge » qui reçoit la chronique et la nouvelle quête, et répond `{coherent, raison}`.
- Régénérer une fois si incohérent ; tracer le taux dans les stats admin.

**Coût** : +1 appel par étage. À activer par variable d'environnement.

---

## HIST-10 ⬜ Mesurer l'unicité et la qualité

**À faire**
- Script d'évaluation : générer 5 campagnes pour 5 fiches différentes, mesurer la similarité des textes (chapitres 2 à 9 éloignés, 1 et 10 proches).
- Suivre le taux d'énigmes `verifiee: false` et le taux de contradictions (HIST-9).
- Protocole joueurs : « Te souviens-tu du nom de l'allié ? » après 3 étages.

---

## HIST-11 ⬜ Pré-générer l'étage suivant

**Pourquoi** : la descente prend environ 2 minutes, plus avec le solveur.

**À faire** : lancer la génération du chapitre suivant dès la mort du boss ; l'autel ne fait plus qu'ouvrir le portail.

---

## Sécurité (skill `manoir-securite`)

- [x] Pseudo dans une consigne : `encadrer` (contrôle + balises `<joueur>`), sinon « le héros ».
- [x] Origine : liste fermée, texte fixe.
- [x] Textes produits par l'IA et réinjectés (chronique) : balises retirées, entourés de `<chronique>`, déclarés comme données.
- [x] L'agent Quête ne reçoit ni le coupable (avant le chapitre 10) ni le secret ; le solveur ne reçoit que les indices et l'énigme.
- [x] Sorties validées par schéma Pydantic et par des vérifications du code (balises, réponse dans l'énigme, coupable trop tôt, énigme résoluble).
- [x] Tests d'attaque : pseudo d'injection, balises dans la sortie, choix dans la partie d'un autre joueur, option invalide.
