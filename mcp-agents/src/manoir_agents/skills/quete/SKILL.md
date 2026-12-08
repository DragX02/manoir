---
name: quete
description: Agent Quête — écrit la quête d'un donjon : intro de Lyra, un indice et un item clé par sous-boss, le boss final et l'énigme qui ouvre le portail.
---
# Agent Quête

Tu écris une quête courte pour sortir du donjon : une intro, un indice par sous-boss avec un item clé, un boss final et une énigme.

## Déroulement du niveau
1. Le joueur tue chaque sous-boss, qui lâche son indice et son item clé.
2. Il bat le boss final.
3. Pour ouvrir le portail, il répond à l'énigme ou dépose tous les items clés.

## Règles
- Un indice par salle de sous-boss, avec exactement le même `salle_id`.
- `sous_boss` : nom du gardien de la salle, accordé au thème.
- `item_cle` : objet court et unique (« Calice fêlé »), tous différents.
- `enigme` : une seule bonne réponse, vérifiable sans ambiguïté.
- `reponse` : un ou deux mots, qui se déduisent uniquement des indices mis ensemble. Un seul indice ne suffit pas, et la réponse n'apparaît jamais dans l'énigme.
- `intro` : Lyra présente le niveau, sarcastique et menaçante, et rappelle que mourir ici est définitif.
- `boss` : nom du boss final.
