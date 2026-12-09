import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { construireAsset } from '../assets3d'
import { calculerStats, degatsSubis } from '../combat'
import {
  COULOIR,
  MUR,
  PAS,
  bloque,
  construireLabyrinthe,
  entreeDe,
  indiceBloc,
  versCellule,
  versMonde,
} from '../labyrinthe'
import {
  CLASSES,
  ORDRE_CLASSES,
  auraPour,
  chanceEnchant,
  experienceRequise,
  niveauPour,
} from '../regles'
import type { Carte, Objet, Profil } from '../types'

const ouvert = { n: true, s: true, e: true, o: true }

function carte(): Carte {
  return {
    largeur: 2,
    hauteur: 1,
    cellules: [
      [
        { x: 0, y: 0, murs: { ...ouvert, e: false } },
        { x: 1, y: 0, murs: { ...ouvert, o: false } },
      ],
    ],
    salles: [
      { id: 'depart', x: 0, y: 0, role: 'depart' },
      { id: 'boss', x: 1, y: 0, role: 'boss' },
    ],
    palette: {
      principale: '#111111',
      secondaire: '#222222',
      accent: '#333333',
      sol: '#444444',
      murs: '#555555',
    },
    theme: 'Crypte',
  }
}

function profil(extra: Partial<Profil> = {}): Profil {
  return {
    id: 1,
    pseudo: 'Ombre',
    intro_vue: true,
    classe: 'guerrier',
    niveau: 3,
    experience: 0,
    dans_niveau: 0,
    pour_niveau: 100,
    stats: {},
    competences: {},
    equipement: {},
    potions_auto: {},
    apparence: {},
    ...extra,
  }
}

describe('labyrinthe', () => {
  it('ouvre les cellules et le passage entre elles', () => {
    const lab = construireLabyrinthe(carte())
    expect(lab.blocs[1]?.[1]).toBe(true)
    expect(lab.blocs[1]?.[2]).toBe(true)
    expect(lab.blocs[1]?.[3]).toBe(true)
    expect(lab.distances.get('1,0')).toBe(1)
  })

  it('bloque le joueur dans les murs extérieurs', () => {
    const lab = construireLabyrinthe(carte())
    const depart = versMonde(0, 0)
    expect(bloque(lab, depart.x, depart.z, 0.38)).toBe(false)
    expect(bloque(lab, 0, 0, 0.38)).toBe(true)
    expect(versCellule(depart.x, depart.z)).toEqual({ x: 0, y: 0 })
    expect(depart.x).toBe(MUR + COULOIR / 2)
  })

  it('élargit les couloirs et garde des murs fins', () => {
    const lab = construireLabyrinthe(carte())
    const depart = versMonde(0, 0)
    expect(COULOIR).toBeGreaterThanOrEqual(4)
    expect(indiceBloc(MUR / 2)).toBe(0)
    expect(indiceBloc(MUR + 0.1)).toBe(1)
    expect(indiceBloc(PAS + MUR / 2)).toBe(2)
    expect(bloque(lab, depart.x - COULOIR / 2 + 0.5, depart.z, 0.38)).toBe(false)
    expect(bloque(lab, depart.x, depart.z - COULOIR / 2 + 0.2, 0.38)).toBe(true)
    expect(versCellule(depart.x + 2, depart.z - 2)).toEqual({ x: 0, y: 0 })
  })

  it('place l’entrée d’une salle dans l’ouverture du mur', () => {
    const c = carte()
    const entree = entreeDe(c, { id: 'a', role: 'depart', x: 0, y: 0 })
    const depart = versMonde(0, 0)
    expect(Math.abs(entree.x - depart.x) + Math.abs(entree.z - depart.z)).toBeCloseTo(PAS / 2)
  })
})

describe('règles', () => {
  it('suit la même courbe d’expérience que le serveur', () => {
    expect(niveauPour(0).niveau).toBe(1)
    expect(niveauPour(experienceRequise(1)).niveau).toBe(2)
    expect(niveauPour(experienceRequise(1) + experienceRequise(2)).niveau).toBe(3)
  })

  it('donne la couleur d’aura selon le palier', () => {
    expect(auraPour(3)).toBeNull()
    expect(auraPour(4)?.nom).toBe('Bleu')
    expect(auraPour(19)?.couleur).toBe('#ffffff')
    expect(auraPour(20)?.couleur).toBe('eclat')
  })

  it('garantit l’enchantement jusqu’à +5', () => {
    expect(chanceEnchant(5)).toBe(1)
    expect(chanceEnchant(6)).toBe(0.8)
    expect(chanceEnchant(20)).toBe(0.04)
  })

  it('a 6 classes de 7 sorts aux identifiants valides pour le serveur', () => {
    expect(ORDRE_CLASSES).toHaveLength(6)
    for (const id of ORDRE_CLASSES) {
      expect(CLASSES[id].sorts).toHaveLength(7)
      for (const sort of CLASSES[id].sorts) expect(sort.id).toMatch(/^[a-z_]{2,16}$/)
    }
  })
})

describe('combat', () => {
  it('utilise l’arme équipée et la stat principale', () => {
    const arme = {
      id: 'a',
      type: 'arme',
      niveau: 2,
      rarete: 'rare',
      enchant: 13,
      nom: 'Lame',
      description: '',
      aura: null,
      stats: { degats: 20 },
    } as Objet
    const stats = calculerStats(profil({ stats: { force: 2 } }), arme, null)
    expect(stats.degats).toBeCloseTo(20 + 5 * 1.6)
    expect(stats.enchantArme).toBe(13)
    expect(stats.critique).toBeCloseTo(5 + 1 * 1.2 + 1.5)
  })

  it('additionne les pièces d’armure', () => {
    const piece = (armure: number) => ({ stats: { armure } }) as Objet
    const seule = calculerStats(profil(), null, piece(40))
    const set = calculerStats(profil(), null, [piece(10), piece(20), null, piece(10)])
    expect(set.reduction).toBeCloseTo(seule.reduction)
    expect(calculerStats(profil(), null, []).reduction).toBe(0)
  })

  it('un admin invincible ne perd aucun PV', () => {
    expect(degatsSubis(500, 0, true)).toBe(0)
    expect(degatsSubis(100, 20, false)).toBe(80)
    expect(degatsSubis(100, 99, false)).toBeCloseTo(15)
  })

  it('applique le vol de vie du démon', () => {
    expect(calculerStats(profil({ classe: 'demon' }), null, null).volDeVie).toBe(0.06)
  })
})

describe('assets 3D', () => {
  it('ignore un asset sans pièce', () => {
    expect(construireAsset({ nom: 'vide', type: 'monstre', pieces: [] }, 2)).toBeNull()
  })

  it('met le modèle à la hauteur voulue, pieds au sol', () => {
    const modele = construireAsset(
      {
        nom: 'Goule',
        type: 'monstre',
        pieces: [
          { forme: 'box', taille: [0.5, 1, 0.3], position: [0, 0.5, 0], couleur: '#55643f' },
          { forme: 'sphere', taille: [0.2, 0.2, 0.2], position: [0, 1.2, 0], couleur: '#ff3b2f' },
        ],
        emission: '#ff3b2f',
      },
      2,
    )
    expect(modele).not.toBeNull()
    const boite = new THREE.Box3().setFromObject(modele!.racine)
    expect(boite.max.y - boite.min.y).toBeCloseTo(2, 3)
    expect(boite.min.y).toBeCloseTo(0, 3)
  })
})
