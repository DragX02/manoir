export const ORIGINES = [
  { id: 'egare', nom: 'Égaré', texte: 'Aspiré par erreur, sans lien avec le manoir.' },
  { id: 'heritier', nom: 'Héritier', texte: 'Dernier des Valcourt, revenu réclamer son nom.' },
  { id: 'chasseur', nom: 'Chasseur', texte: 'Payé pour lever la malédiction.' },
  { id: 'erudit', nom: 'Érudit', texte: 'Obsédé par les archives interdites.' },
] as const

export type Origine = (typeof ORIGINES)[number]['id']
