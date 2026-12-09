import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { beforeAll, describe, expect, it } from 'vitest'

import {
  CHOIX,
  CURSEURS,
  apparenceAuHasard,
  apparenceNeutre,
  normaliserApparence,
  type Apparence,
} from '../apparence'
import { CLIPS } from '../heros3d'
import {
  construirePersonnage,
  lireModele,
  partiesVisibles,
  type ModeleClasse,
  type PersonnageConstruit,
} from '../personnage3d'
import { EMPLACEMENTS, emplacementDe, tenueDeDepart, tenueDepuis } from '../tenue'
import { ORDRE_CLASSES, type Classe } from '../regles'

const modeles = new Map<Classe, ModeleClasse>()

async function charger(classe: Classe) {
  const chemin = resolve(process.cwd(), `public/personnages/perso_${classe}.glb`)
  const octets = readFileSync(chemin)
  const chargeur = new GLTFLoader()
  chargeur.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await chargeur.parseAsync(
    octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength),
    '',
  )
  return lireModele(classe, gltf.scene)
}

beforeAll(async () => {
  await MeshoptDecoder.ready
  for (const classe of ORDRE_CLASSES) modeles.set(classe, await charger(classe))
})

function extremes(classe: Classe): Apparence[] {
  const resultat: Apparence[] = []
  for (const morpho of [-1, 1])
    for (const corpulence of [CURSEURS.corpulence[0], CURSEURS.corpulence[1]])
      for (const carrure of [CURSEURS.carrure[0], CURSEURS.carrure[1]])
        resultat.push({
          ...apparenceNeutre(classe),
          morpho,
          corpulence,
          carrure,
          muscle: morpho > 0 ? 0 : 1,
          taille: morpho > 0 ? CURSEURS.taille[0] : CURSEURS.taille[1],
          coiffure: 'longue',
          barbe: 'longue',
        })
  return resultat
}

function boite(p: PersonnageConstruit, niveau = 0) {
  const maillage = p.maillages[niveau * 2]!
  maillage.geometry.computeBoundingBox()
  return maillage.geometry.boundingBox!
}

describe('personnages glTF', () => {
  it.each(ORDRE_CLASSES)('%s contient toutes les options', (classe) => {
    const m = modeles.get(classe)!
    expect(m.palette.length).toBeGreaterThan(7)
    expect(m.parties.get('corps')?.niveaux.lod0).toBeDefined()
    expect(m.parties.get('corps')?.niveaux.lod1).toBeDefined()
    for (const c of CHOIX.coiffure.slice(1)) expect(m.parties.has(`coiffure__${c}`)).toBe(true)
    for (const b of CHOIX.barbe.slice(1)) expect(m.parties.has(`barbe__${b}`)).toBe(true)
    for (const e of EMPLACEMENTS)
      for (const n of ['leger', 'moyen', 'lourd']) expect(m.parties.has(`${e}__${n}`)).toBe(true)
    for (const r of ['commun', 'rare', 'epique', 'legendaire'])
      expect(m.parties.has(`arme__${r}`)).toBe(true)
    expect(m.parties.has(`marque__${classe}`)).toBe(true)
    expect(m.parties.get('corps')!.niveaux.lod0!.morphs.size).toBe(12)
  })

  it.each(ORDRE_CLASSES)('%s tient en 2 draw calls par niveau et reste posé au sol', (classe) => {
    const m = modeles.get(classe)!
    for (const apparence of extremes(classe)) {
      const p = construirePersonnage(m, { graine: 3, apparence, tenue: tenueDeDepart(classe) })
      expect(p.lod.levels).toHaveLength(2)
      for (const level of p.lod.levels) expect(level.object.children).toHaveLength(2)
      const b = boite(p)
      expect(b.min.y).toBeGreaterThan(-0.03)
      expect(b.min.y).toBeLessThan(0.06)
      expect(b.max.y).toBeGreaterThan(1.6)
      const simple = p.maillages[2]!.geometry.getAttribute('position').count
      const detail = p.maillages[0]!.geometry.getAttribute('position').count
      expect(simple).toBeLessThan(detail)
    }
  })

  it.each(ORDRE_CLASSES)('%s joue les 5 animations', (classe) => {
    const p = construirePersonnage(modeles.get(classe)!, {
      graine: 1,
      apparence: apparenceAuHasard(classe, 1),
      tenue: tenueDeDepart(classe),
    })
    const depart = p.os.coude_d.quaternion.clone()
    for (const clip of CLIPS) {
      p.animateur.poser(clip, 0.2)
      expect(p.animateur.actions[clip].getEffectiveWeight()).toBe(1)
    }
    p.animateur.poser('attaque', 0.2)
    expect(p.os.coude_d.quaternion.angleTo(depart)).toBeGreaterThan(0.1)
  })

  it('les curseurs changent la forme', () => {
    const m = modeles.get('guerrier')!
    const tenue = {}
    const mince = construirePersonnage(m, {
      apparence: { ...apparenceNeutre('guerrier'), corpulence: -0.4, carrure: 0.92 },
      tenue,
    })
    const large = construirePersonnage(m, {
      apparence: { ...apparenceNeutre('guerrier'), corpulence: 1, carrure: 1.08 },
      tenue,
    })
    const l = (p: PersonnageConstruit) => {
      const b = boite(p)
      return (b.max.x - b.min.x) * (b.max.z - b.min.z)
    }
    expect(l(large)).toBeGreaterThan(l(mince) * 1.1)
  })

  it('le casque lourd cache cheveux, barbe et visage, la robe cache les jambes', () => {
    const m = modeles.get('mage')!
    const apparence: Apparence = { ...apparenceNeutre('mage'), coiffure: 'longue', barbe: 'longue' }
    const nu = partiesVisibles(m, apparence, {}, true).parties.map((p) => p.nom)
    expect(nu).toContain('coiffure__longue')
    expect(nu).toContain('barbe__longue')
    const heaume = partiesVisibles(m, apparence, { tete: 'lourd' }, true)
    expect(heaume.parties.map((p) => p.nom)).not.toContain('coiffure__longue')
    expect(heaume.parties.map((p) => p.nom)).not.toContain('barbe__longue')
    expect(heaume.caches.has('tete')).toBe(true)
    const robe = partiesVisibles(m, apparence, { torse: 'depart_mage', jambes: 'lourd' }, true)
    expect(robe.parties.map((p) => p.nom)).not.toContain('jambes__lourd')
  })

  it('le corps caché sous l’armure disparaît', () => {
    const m = modeles.get('guerrier')!
    const apparence = apparenceNeutre('guerrier')
    const nu = construirePersonnage(m, { apparence, tenue: {} })
    const habille = construirePersonnage(m, { apparence, tenue: { torse: 'lourd' } })
    const sansTorse = construirePersonnage(m, {
      apparence,
      tenue: { torse: 'lourd' },
      arme: false,
    })
    expect(habille.maillages[0]!.geometry.getAttribute('position').count).not.toBe(
      nu.maillages[0]!.geometry.getAttribute('position').count,
    )
    expect(sansTorse).toBeDefined()
  })

  it('l’arme suit la rareté de l’objet équipé', () => {
    const tenue = tenueDepuis(
      { torse: { rarete: 'epique' }, tete: { rarete: 'commun', modele: 'depart_guerrier' } },
      { rarete: 'legendaire' },
    )
    expect(tenue).toEqual({ torse: 'lourd', tete: 'depart_guerrier', arme: 'legendaire' })
    const m = modeles.get('guerrier')!
    const noms = partiesVisibles(m, apparenceNeutre('guerrier'), tenue, true).parties.map(
      (p) => p.nom,
    )
    expect(noms).toContain('arme__legendaire')
    expect(
      partiesVisibles(m, apparenceNeutre('guerrier'), tenue, false).parties.map((p) => p.nom),
    ).not.toContain('arme__legendaire')
  })

  it('une ancienne armure sans emplacement va au torse', () => {
    expect(emplacementDe({ type: 'armure' })).toBe('torse')
    expect(emplacementDe({ type: 'armure', emplacement: 'pieds' })).toBe('pieds')
    expect(emplacementDe({ type: 'arme', emplacement: 'pieds' })).toBe('arme')
  })

  it('l’aura ne touche que les parties qui brillent', () => {
    const p = construirePersonnage(modeles.get('guerrier')!, {
      apparence: apparenceNeutre('guerrier'),
      tenue: { arme: 'legendaire' },
    })
    const aura = p.maillages[0]!.geometry.getAttribute('aura')
    let allumes = 0
    for (let i = 0; i < aura.count; i++) allumes += aura.getX(i) > 0.5 ? 1 : 0
    expect(allumes).toBeGreaterThan(0)
    expect(allumes).toBeLessThan(aura.count / 4)
  })
})

describe('apparence', () => {
  it.each(ORDRE_CLASSES)(
    '%s : le hasard reste dans les bornes et dépend de la graine',
    (classe) => {
      for (let g = 0; g < 30; g++) {
        const a = apparenceAuHasard(classe, g)
        for (const [nom, [min, max]] of Object.entries(CURSEURS)) {
          expect(a[nom as keyof typeof CURSEURS]).toBeGreaterThanOrEqual(min)
          expect(a[nom as keyof typeof CURSEURS]).toBeLessThanOrEqual(max)
        }
        expect(normaliserApparence(classe, a)).toEqual(a)
      }
      expect(apparenceAuHasard(classe, 4)).toEqual(apparenceAuHasard(classe, 4))
      expect(apparenceAuHasard(classe, 4)).not.toEqual(apparenceAuHasard(classe, 5))
    },
  )

  it('les valeurs invalides sont ramenées dans les bornes', () => {
    const a = normaliserApparence('mage', {
      morpho: 9,
      coiffure: 'iroquoise',
      couleurs: { peau: '#a3242b', cheveux: '#3a2416', yeux: 'rouge', peinture: '#b3262e' },
    })
    expect(a.morpho).toBe(1)
    expect(a.coiffure).toBe('aucune')
    expect(a.couleurs.peau).toBe(apparenceNeutre('mage').couleurs.peau)
    expect(a.couleurs.cheveux).toBe('#3a2416')
  })

  it('un personnage sans apparence en reçoit une tirée de son id', () => {
    expect(normaliserApparence('rodeur', {}, 12)).toEqual(apparenceAuHasard('rodeur', 12))
  })
})

describe('textures de palette', () => {
  it('les couleurs choisies remplacent les cellules dynamiques', async () => {
    const { texturesPalette } = await import('../personnage3d')
    const m = modeles.get('demon')!
    const a = {
      ...apparenceNeutre('demon'),
      couleurs: { ...apparenceNeutre('demon').couleurs, peau: '#5a2a6e' },
    }
    const { carte } = texturesPalette(m, a)
    const donnees = carte.image.data as Uint8Array
    const c = new THREE.Color('#5a2a6e')
    expect(Math.abs(donnees[0]! - c.r * 255)).toBeLessThan(2)
  })
})
