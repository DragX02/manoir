# Fiche légale du Manoir Valcourt

Projet 2 du cours 5IDEV, IFOSUP Wavre. Groupe : Adrien et Johan.
Page légale en production : <https://manoir.olbrechts.cloud/mentions-legales>
Dernière vérification : 10 décembre 2026.

## Les cinq questions

| La question | Notre réponse | Notre case dans l'arbre | La preuve |
| --- | --- | --- | --- |
| 1. Qui édite le site ? | Deux étudiants, sans entreprise ni numéro BCE | Pas une entreprise : nos noms et une adresse e-mail | [`frontend/src/data/legal.ts` L1-5](../frontend/src/data/legal.ts#L1-L5), partie « Qui édite ce site » |
| 2. Que dépose le site sur l'appareil ? | `sessionid`, `csrftoken` (Django). Rien dans le stockage local | Tout est nécessaire : pas de bannière, les cookies sont cités dans la page | F12 > Application > Cookies, en navigation privée avant et après connexion ; [`backend/config/settings.py` L38-39](../backend/config/settings.py#L38-L39) ; [`frontend/src/lib/api.ts`](../frontend/src/lib/api.ts) ; paragraphe [« Cookies »](../frontend/src/data/legal.ts#L63) |
| 3. Quelles données sur des personnes ? | Joueurs : pseudo, e-mail, mot de passe haché, parties, idée de thème, questions au guide, journal des appels IA, demandes refusées | Données personnelles : une politique, six traitements (tableau ci-dessous) | [`backend/accounts/models.py` L31](../backend/accounts/models.py#L31) ; [`backend/game/models.py`](../backend/game/models.py) (`Theme`, `AppelIA`, `Partie`, `DemandeBloquee`) |
| 4. Un modèle parle ou génère ? | Le guide converse avec le joueur. Le modèle génère aussi thèmes, mises en scène et indices | Une personne converse : « Vous parlez à une IA » avant le premier message. Le modèle génère du texte : marquage lisible par une machine (rien trouvé, voir « Nos questions ») | [`frontend/src/components/partie/GuideFantome.vue` L51](../frontend/src/components/partie/GuideFantome.vue#L51) ; [`backend/game/ia.py` L154](../backend/game/ia.py#L154) |
| 5. Le site vend-il en ligne ? | Non. `/tarifs` montre trois paliers et leur calcul, avec la mention « Maquette : aucun paiement réel » | Rien de plus | [`TarifsView.vue`](../frontend/src/views/TarifsView.vue) ; aucun module de paiement dans `package.json` ni `pyproject.toml` |

## Nos traitements

| Pourquoi | Quelles données | Sur quelle base | Combien de temps | Qui les reçoit |
| --- | --- | --- | --- | --- |
| Gérer le compte du joueur | pseudo, e-mail, mot de passe haché | le contrat | tant que le compte existe : sans compte, plus de connexion possible | notre serveur (Belgique), Cloudflare (relais) |
| Faire fonctionner les parties | thème, progression, points, personnages du donjon | le contrat | effacées avec le compte (`on_delete=CASCADE`) : elles n'ont pas de sens sans le joueur | notre serveur |
| Garder l'inventaire, la campagne et les étages du donjon | clé `perso-…`, objets, campagne, cartes | le contrat | effacés avec le personnage ou le compte (outil `oublier_joueur`) | service des agents (notre serveur) |
| Générer thèmes, énigmes, réponses du guide et donjon | idée de thème, question au guide, thème du donjon, nom, classe et origine du héros | le contrat | idée effacée avec le compte ; question au guide jamais enregistrée chez nous. OpenRouter ne garde pas le texte (pas de journalisation activée) | OpenRouter (États-Unis), puis le fournisseur de DeepSeek |
| Suivre le coût de l'IA et la limite de générations par jour de chaque palier | compte, date, modèle, jetons, coût, durée | l'intérêt légitime | 12 mois : comparer nos coûts sur une année. Lien au compte effacé avec lui (`SET_NULL`) | personne |
| Protéger le service contre les abus | compte, 500 premiers caractères du texte refusé, raison | l'intérêt légitime | 90 jours : assez pour voir des abus répétés | personne |
| Envoyer les e-mails de service | e-mail, lien à usage unique | le contrat | le lien expire après usage | Resend (États-Unis) |

Transferts hors UE (OpenRouter, Resend, Cloudflare) : clauses contractuelles types. OpenRouter les cite dans sa politique de confidentialité et son [accord de traitement des données](https://openrouter.ai/data-processing-agreement), consultés le 8 décembre 2026.

## Ce qu'on change dans l'application

- [x] Lien vers la page légale en pied de toutes les pages, pas seulement l'accueil : [`PiedDePageLegal.vue`](../frontend/src/components/legal/PiedDePageLegal.vue), [`App.vue`](../frontend/src/App.vue) — issue #?
- [x] Guide : « Vous parlez à une IA » au-dessus du champ, avant le premier message (avant : « Réponses générées par IA » sous le champ) — issue #?
- [x] La page affichait « À COMPLÉTER » et suivait un modèle français (hébergeur, conditions d'utilisation) : réécrite en trois parties, « Qui édite ce site », « Vos données » (une phrase par traitement), « Intelligence artificielle » (conversation et marquage) — issue #?
- [x] Retiré : le lien « Conditions d'utilisation » du pied de l'accueil, qui pointait vers une partie supprimée — même issue
- [x] Le journal des appels IA et les demandes refusées étaient gardés sans limite : commande [`purger_donnees`](../backend/game/management/commands/purger_donnees.py) et son [test](../backend/game/tests/test_purger_donnees.py) — issue #?
- [ ] Lancer `python manage.py purger_donnees` chaque nuit (tâche planifiée Coolify sur l'application backend) — même issue
- [x] L'idée de thème restait après la suppression du compte : effacée dans [`api_compte.py` L197](../backend/accounts/api_compte.py#L197) — issue #?
- [x] Le service des agents du donjon gardait l'inventaire sous la clé `perso-…` après la suppression du compte : outil `oublier_joueur` appelé par [`api_donjon.py`](../backend/game/api_donjon.py) (`oublier_personnages`) à la suppression d'un personnage et par [`api_compte.py`](../backend/accounts/api_compte.py) à la suppression du compte, avec leurs tests
- [x] Le nom, la classe et l'origine du héros partent chez OpenRouter pour écrire l'histoire : ajouté dans la page ([`legal.ts`](../frontend/src/data/legal.ts), « Pour générer le jeu »)

## Les promesses de notre page

| La promesse | Le fichier et la ligne, ou l'issue |
| --- | --- |
| « nos noms, contact@olbrechts.cloud » | [`legal.ts` L2-3](../frontend/src/data/legal.ts#L2-L3) |
| « une phrase par traitement, avec base, durée et destinataires » | [`legal.ts` L43-52](../frontend/src/data/legal.ts#L43-L52) = tableau « Nos traitements » ci-dessus |
| « deux cookies, sessionid et csrftoken » | Django par défaut, aucun `SESSION_COOKIE_NAME` dans [`settings.py`](../backend/config/settings.py) ; F12 en production |
| « pas de mesure d'audience ni de traceur » | aucun script tiers dans [`index.html`](../frontend/index.html) |
| « mot de passe chiffré (haché) » | `AbstractBaseUser` dans [`accounts/models.py` L31](../backend/accounts/models.py#L31) |
| « parties effacées avec votre compte » | `on_delete=CASCADE` dans [`game/models.py`](../backend/game/models.py) ; [`api_compte.py` L198](../backend/accounts/api_compte.py#L198) |
| « votre idée de départ est effacée avec votre compte » | [`api_compte.py` L197](../backend/accounts/api_compte.py#L197), test `test_supprimer_son_compte_efface_ses_idees_de_theme` |
| « questions au guide pas enregistrées chez nous » | [`game/guide.py`](../backend/game/guide.py) : seule une question refusée est gardée (`journaliser`) |
| « journal IA gardé 12 mois » | [`purger_donnees.py` L8](../backend/game/management/commands/purger_donnees.py#L8) + tâche planifiée (issue #?) |
| « demandes refusées gardées 90 jours » | [`purger_donnees.py` L9](../backend/game/management/commands/purger_donnees.py#L9) + tâche planifiée (issue #?) |
| « le journal ne contient pas le texte échangé » | modèle `AppelIA` dans [`game/models.py` L38](../backend/game/models.py#L38) : aucun champ texte |
| « fournisseurs qui ne collectent pas les données » | `data_collection: "deny"` dans [`ia.py` L154](../backend/game/ia.py#L154) |
| « limite de générations par 24 h de votre palier » | `quota_de` dans [`paliers.py`](../backend/game/paliers.py) et `quota_atteint` dans [`ia.py`](../backend/game/ia.py) |
| « bouton pour supprimer son compte » | [`SuppressionCompte.vue`](../frontend/src/components/compte/SuppressionCompte.vue), dans [`CompteView.vue` L66](../frontend/src/views/CompteView.vue#L66) |
| « pas de marquage lisible par une machine, mention à l'écran » | [`legal.ts` L106](../frontend/src/data/legal.ts#L106) ; [`MentionIA.vue`](../frontend/src/components/MentionIA.vue) dans `NouvellePartieView.vue` et `PartieView.vue` |
| « Vous parlez à une IA, avant votre premier message » | [`GuideFantome.vue` L51](../frontend/src/components/partie/GuideFantome.vue#L51), test dans `GuideFantome.spec.ts` |
| « lien en bas de chaque page » | [`App.vue`](../frontend/src/App.vue), [`FooterSection.vue`](../frontend/src/components/landing/FooterSection.vue) sur l'accueil |

## Nos questions

1. **Marquage des textes générés.** Recherche de « watermark », « C2PA » et « SynthID » dans la documentation d'OpenRouter et de DeepSeek le 8 décembre 2026 : rien trouvé pour le texte. En attendant, chaque texte généré est signalé à l'écran (« Contenu généré par une IA ») et la page le dit. Est-ce suffisant ?
2. **« deny » n'est pas « zéro conservation ».** `data_collection: "deny"` écarte les fournisseurs qui gardent ou entraînent sur les données, mais OpenRouter propose aussi une option `zdr` plus stricte. Nous ne l'avons pas activée : DeepSeek risque de ne plus être disponible. La page ne promet donc pas « zéro conservation ».
3. **Pays du fournisseur du modèle.** OpenRouter choisit l'hébergeur de DeepSeek à chaque appel. Nous ne savons pas d'avance dans quel pays il est. La page nomme OpenRouter et « le fournisseur du modèle DeepSeek ».
4. **Personnes sans compte.** Aucune : seuls les joueurs inscrits laissent des données.
5. **Contenu gore et mineurs.** Le jeu est en dark fantasy gore. Le chapitre ne dit rien sur un âge minimum. En attendant, nous ne demandons pas l'âge.
6. **Service des agents du donjon.** C'est un service séparé (MCP sur Coolify) qui ne reçoit qu'une clé `perso-…`, sans nom ni e-mail. Est-ce une donnée personnelle tant que le compte existe chez nous ?
