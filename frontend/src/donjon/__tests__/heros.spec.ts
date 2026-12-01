import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { HAUTEUR_HERO, HEROS, OS, TETE, positionsOs } from '../heros'
import { CLIPS, construireHero, creerClips, piecesDuHero, variationPour } from '../heros3d'
import { ORDRE_CLASSES } from '../regles'

function boite(classe: (typeof ORDRE_CLASSES)[number], arme = false) {
  const hero = construireHero(classe, { arme })
  hero.racine.updateMatrixWorld(true)
  const b = new THREE.Box3()
  for (const m of hero.maillages) {
    m.geometry.computeBoundingBox()
    b.union(m.geometry.boundingBox!)
  }
  return b
}

describe('héros : proportions et langage de formes', () => {
  it.each(ORDRE_CLASSES)('%s est posé au sol et mesure environ 5 têtes', (classe) => {
    const b = boite(classe)
    expect(b.min.y).toBeGreaterThanOrEqual(-0.01)
    expect(b.min.y).toBeLessThan(0.05)
    const corpsSansCoiffe = positionsOs(0).tete[1] + TETE
    expect(corpsSansCoiffe).toBeCloseTo(HAUTEUR_HERO, 1)
  })

  it.each(ORDRE_CLASSES)('%s a sa règle de forme et sa largeur d’épaules', (classe) => {
    const def = HEROS[classe]()
    expect(def.regle.length).toBeGreaterThan(20)
    expect(def.epaules).toBeGreaterThanOrEqual(0.2)
    expect(def.epaules).toBeLessThanOrEqual(0.34)
  })

  it('l’assassin a les épaules les plus étroites, le démon la plus grande envergure', () => {
    const largeurs = Object.fromEntries(
      ORDRE_CLASSES.map((c) => {
        const b = boite(c)
        return [c, b.max.x - b.min.x]
      }),
    )
    const triees = Object.entries(largeurs).sort((a, b) => a[1] - b[1])
    expect(triees.at(-1)![0]).toBe('demon')
    const epaules = ORDRE_CLASSES.map((c) => [c, HEROS[c]().epaules] as const)
    const plusEtroit = epaules.reduce((a, b) => (b[1] < a[1] ? b : a))
    expect(plusEtroit[0]).toBe('assassin')
  })

  it('le mage dépasse tous les autres en hauteur avec son chapeau', () => {
    const hauteurs = ORDRE_CLASSES.map((c) => [c, boite(c).max.y] as const)
    const plusHaut = hauteurs.reduce((a, b) => (b[1] > a[1] ? b : a))
    expect(plusHaut[0]).toBe('mage')
  })
})

describe('héros : squelette', () => {
  it.each(ORDRE_CLASSES)('%s a ses 15 os dans le bon ordre de parenté', (classe) => {
    const hero = construireHero(classe)
    expect(Object.keys(hero.os)).toEqual([...OS])
    expect(hero.os.coude_d.parent).toBe(hero.os.epaule_d)
    expect(hero.os.genou_g.parent).toBe(hero.os.hanche_g)
    expect(hero.os.tete.parent).toBe(hero.os.torse)
    expect(hero.os.racine.parent).toBe(hero.interieur)
    for (const m of hero.maillages) expect(m.skeleton.bones).toHaveLength(OS.length)
  })

  it('l’arme est attachée à la main droite et suit l’avant-bras', () => {
    const hero = construireHero('guerrier')
    expect(hero.attache.parent).toBe(hero.os.coude_d)
    const avant = hero.attache.getWorldPosition(new THREE.Vector3())
    hero.os.epaule_d.rotation.x = -1.5
    hero.racine.updateMatrixWorld(true)
    const apres = hero.attache.getWorldPosition(new THREE.Vector3())
    expect(avant.distanceTo(apres)).toBeGreaterThan(0.3)
  })

  it('toutes les pistes d’animation visent des os existants', () => {
    const clips = creerClips()
    expect(Object.keys(clips).sort()).toEqual([...CLIPS].sort())
    for (const clip of Object.values(clips))
      for (const piste of clip.tracks)
        expect(OS as readonly string[]).toContain(piste.name.split('.')[0])
  })

  it('les gestes respectent les temps de jeu', () => {
    const clips = creerClips()
    expect(clips.attaque.duration).toBeLessThanOrEqual(0.45)
    expect(clips.touche.duration).toBeLessThanOrEqual(0.35)
    expect(clips.selectionne.duration).toBeLessThanOrEqual(0.9)
    for (const clip of [clips.attaque, clips.touche, clips.selectionne]) {
      const temps = clip.tracks[0]!.times
      for (let i = 1; i < temps.length; i++)
        expect(temps[i]! - temps[i - 1]!).toBeLessThanOrEqual(0.4)
    }
  })
})

describe('héros : budget de rendu', () => {
  it.each(ORDRE_CLASSES)('%s coûte au plus 3 draw calls', (classe) => {
    const hero = construireHero(classe)
    expect(hero.maillages.length).toBeGreaterThan(0)
    expect(hero.maillages.length).toBeLessThanOrEqual(3)
  })

  it('sans arme, le héros garde son budget et perd ses pièces d’arme', () => {
    const avec = piecesDuHero(HEROS.guerrier(), { arme: true }).pieces.length
    const sans = piecesDuHero(HEROS.guerrier(), { arme: false }).pieces.length
    expect(sans).toBeLessThan(avec)
  })
})

describe('héros : variation par personnage', () => {
  it('la même graine donne toujours le même héros', () => {
    expect(variationPour(42, 2)).toEqual(variationPour(42, 2))
  })

  it('des graines différentes donnent des héros différents', () => {
    const vues = new Set(
      Array.from({ length: 20 }, (_, i) => JSON.stringify(variationPour(i + 1, 2))),
    )
    expect(vues.size).toBeGreaterThan(15)
    const variantes = new Set(
      Array.from({ length: 20 }, (_, i) => variationPour(i + 1, 2).variante),
    )
    expect(variantes).toEqual(new Set([0, 1]))
  })

  it('reste dans les limites de teinte et de clarté', () => {
    for (let i = 1; i < 200; i++) {
      const v = variationPour(i, 2)
      expect(Math.abs(v.teinte)).toBeLessThanOrEqual(0.04)
      expect(Math.abs(v.clarte)).toBeLessThanOrEqual(0.05)
    }
  })

  it('sans graine, le héros est le modèle de référence', () => {
    expect(variationPour(undefined, 2)).toEqual({ teinte: 0, clarte: 0, variante: 0 })
  })
})
