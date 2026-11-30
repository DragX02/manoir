export const PHRASES_PROFIL = [
  'On rallume les torches de l’entrée…',
  'Ton sac et tes parchemins remontent du coffre…',
  'Le forgeron compte tes matières…',
]

export const PHRASES_CREATION = [
  'L’agent de la carte creuse les couloirs du labyrinthe…',
  'L’agent de la quête choisit le boss et son énigme…',
  'Les sous-boss prennent place dans leurs salles…',
  'L’agent des assets sculpte ton héros, pièce par pièce…',
  'Ton arme sort de la forge, encore fumante…',
  'Les pièges s’arment dans l’ombre…',
]

export const PHRASES_MONSTRES = [
  'Les monstres prennent forme dans l’obscurité…',
  'L’agent des assets taille les griffes du gardien…',
  'Le boss se dresse au fond du labyrinthe…',
]

export const PHRASES_AUTEL = ['L’autel examine ta réponse…', 'Les runes s’allument une à une…']

export function messageErreurDonjon(statut: number | undefined, message: string, defaut: string) {
  if (statut === undefined) return defaut
  if (statut === 503)
    return 'Les agents sont indisponibles pour le moment. Réessaie dans un instant.'
  if (statut >= 500) return 'Les agents ont mis trop de temps à répondre. Réessaie dans un instant.'
  return message || defaut
}
