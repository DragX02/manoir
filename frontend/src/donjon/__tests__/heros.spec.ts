import { describe, expect, it } from 'vitest'

import { construireAsset } from '../assets3d'
import { heroAsset } from '../heros'
import { ORDRE_CLASSES } from '../regles'

describe('héros codés en JS', () => {
  it.each(ORDRE_CLASSES)('%s respecte le format des assets', (classe) => {
    const asset = heroAsset(classe)
    expect(asset.type).toBe('personnage')
    expect(asset.pieces.length).toBeGreaterThan(10)
    expect(asset.pieces.length).toBeLessThanOrEqual(40)
    for (const piece of asset.pieces) {
      expect(piece.couleur).toMatch(/^#[0-9a-f]{6}$/i)
      expect(piece.taille.every((v) => v > 0)).toBe(true)
    }
  })

  it.each(ORDRE_CLASSES)('%s se construit en 3D à la bonne taille', (classe) => {
    const modele = construireAsset(heroAsset(classe), 1.8)
    expect(modele).not.toBeNull()
    expect(modele!.hauteur).toBe(1.8)
  })

  it('retire l’arme pour le jeu, qui ajoute la sienne', () => {
    expect(heroAsset('guerrier', false).pieces.length).toBeLessThan(
      heroAsset('guerrier').pieces.length,
    )
  })
})
