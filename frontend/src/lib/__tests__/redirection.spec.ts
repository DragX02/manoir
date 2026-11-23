import { describe, expect, it } from 'vitest'

import { destinationApresConnexion } from '../redirection'

describe('destinationApresConnexion', () => {
  // Protège : une page du site demandée avant la connexion est bien rejointe après.
  it('garde un chemin du site', () => {
    expect(destinationApresConnexion('/test/themes')).toBe('/test/themes')
  })

  // Protège : sans demande particulière, on va au tableau de bord.
  it.each([undefined, null, '', ['/a', '/b'], 42])(
    'renvoie le tableau de bord pour %j',
    (valeur) => {
      expect(destinationApresConnexion(valeur)).toBe('/dashboard')
    },
  )

  // Protège : un lien piégé ne doit pas envoyer le joueur sur un autre site après sa connexion.
  it.each(['https://pirate.example', '//pirate.example', '/\\pirate.example', 'pirate.example'])(
    'refuse %s',
    (valeur) => {
      expect(destinationApresConnexion(valeur)).toBe('/dashboard')
    },
  )
})
