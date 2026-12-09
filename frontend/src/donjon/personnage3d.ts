import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import { poidsMorph, type Apparence } from './apparence'
import { HAUTEUR_HERO, HEROS, OS, PARENT, main, positionsOs, type Os } from './heros'
import { Animateur, creerClips, variationPour, type HeroConstruit } from './heros3d'
import type { Classe } from './regles'
import { EMPLACEMENTS, MODELE_PAR_RARETE, type Tenue } from './tenue'

const ZONES = ['tete', 'torse', 'mains', 'jambes', 'pieds']
const NIVEAUX = ['lod0', 'lod1'] as const
type Niveau = (typeof NIVEAUX)[number]
export const DISTANCE_LOD = 7.5
const COTE = 16

type Source = {
  position: Float32Array
  uv: Float32Array
  couleur: Float32Array
  os: Uint16Array
  poids: Float32Array
  zone: Float32Array | null
  variante: Float32Array | null
  aura: Float32Array | null
  index: ArrayLike<number>
  morphs: Map<string, Float32Array>
}

type Partie = {
  nom: string
  categorie: string
  emplacement?: string
  cache: string[]
  niveaux: Partial<Record<Niveau, Source>>
}

export type ModeleClasse = {
  classe: Classe
  palette: [string, boolean][]
  parties: Map<string, Partie>
}

const enCours = new Map<Classe, Promise<ModeleClasse>>()

export function urlModele(classe: Classe) {
  return `${import.meta.env.BASE_URL}personnages/perso_${classe}.glb`
}

export function chargerModele(classe: Classe): Promise<ModeleClasse> {
  const deja = enCours.get(classe)
  if (deja) return deja
  const promesse = (async () => {
    await MeshoptDecoder.ready
    const chargeur = new GLTFLoader()
    chargeur.setMeshoptDecoder(MeshoptDecoder)
    const gltf = await chargeur.loadAsync(urlModele(classe))
    return lireModele(classe, gltf.scene)
  })()
  enCours.set(classe, promesse)
  promesse.catch(() => enCours.delete(classe))
  return promesse
}

export function lireModele(classe: Classe, scene: THREE.Object3D): ModeleClasse {
  scene.updateMatrixWorld(true)
  let palette: [string, boolean][] = []
  const parties = new Map<string, Partie>()
  scene.traverse((objet) => {
    const extras = objet.userData as Record<string, string>
    if (extras.palette) palette = JSON.parse(extras.palette)
    if (!(objet as THREE.SkinnedMesh).isSkinnedMesh && !(objet as THREE.Mesh).isMesh) return
    if (!extras.categorie || !extras.lod) return
    const maillage = objet as THREE.SkinnedMesh
    const nom = maillage.name.replace(/__lod[01]$/, '')
    const partie = parties.get(nom) ?? {
      nom,
      categorie: extras.categorie,
      emplacement: extras.emplacement,
      cache: JSON.parse(extras.cache ?? '[]') as string[],
      niveaux: {},
    }
    partie.niveaux[extras.lod as Niveau] = lireSource(maillage)
    parties.set(nom, partie)
  })
  return { classe, palette, parties }
}

function lireSource(maillage: THREE.SkinnedMesh): Source {
  const geo = maillage.geometry
  const pos = geo.getAttribute('position')
  const n = pos.count
  const passage = new THREE.Matrix4()
  const correspondance: number[] = []
  if (maillage.isSkinnedMesh && maillage.skeleton) {
    const squelette = maillage.skeleton
    const os = geo.getAttribute('skinIndex')
    const j = os.getX(0)
    passage
      .copy(maillage.bindMatrixInverse)
      .multiply(squelette.bones[j]!.matrixWorld)
      .multiply(squelette.boneInverses[j]!)
      .multiply(maillage.bindMatrix)
    for (const bone of squelette.bones) correspondance.push(OS.indexOf(bone.name as Os))
  } else passage.copy(maillage.matrixWorld)
  const lineaire = new THREE.Matrix3().setFromMatrix4(passage)
  const v = new THREE.Vector3()
  const position = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(passage)
    position.set([v.x, v.y, v.z], i * 3)
  }
  const morphs = new Map<string, Float32Array>()
  const noms = Object.entries(maillage.morphTargetDictionary ?? {})
  for (const [nom, k] of noms) {
    const attr = geo.morphAttributes.position?.[k]
    if (!attr) continue
    const delta = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix3(lineaire)
      delta.set([v.x, v.y, v.z], i * 3)
    }
    morphs.set(nom, delta)
  }
  const lire = (nom: string, taille: number) => {
    const attr = geo.getAttribute(nom)
    if (!attr) return null
    const sortie = new Float32Array(n * taille)
    for (let i = 0; i < n; i++)
      for (let c = 0; c < taille; c++) sortie[i * taille + c] = attr.getComponent(i, c)
    return sortie
  }
  const indices = geo.getAttribute('skinIndex')
  const os = new Uint16Array(n * 4)
  if (indices)
    for (let i = 0; i < n * 4; i++) {
      const brut = indices.getComponent(Math.floor(i / 4), i % 4)
      os[i] = Math.max(0, correspondance[brut] ?? 0)
    }
  const couleur = lire('color', 3) ?? new Float32Array(n * 3).fill(1)
  if (geo.getAttribute('color')?.itemSize === 4) {
    const c4 = lire('color', 4)!
    for (let i = 0; i < n; i++) couleur.set([c4[i * 4]!, c4[i * 4 + 1]!, c4[i * 4 + 2]!], i * 3)
  }
  const index = geo.getIndex()
  return {
    position,
    uv: lire('uv', 2) ?? new Float32Array(n * 2),
    couleur,
    os,
    poids: lire('skinWeight', 4) ?? new Float32Array(n * 4).fill(0),
    zone: lire('_zone', 1),
    variante: lire('_variante', 1),
    aura: lire('_aura', 1),
    index: index ? index.array : Array.from({ length: n }, (_, i) => i),
    morphs,
  }
}

export function partiesVisibles(
  modele: ModeleClasse,
  apparence: Apparence,
  tenue: Tenue,
  avecArme: boolean,
): { parties: Partie[]; caches: Set<string> } {
  const choisies: Partie[] = []
  const prendre = (nom: string) => {
    const partie = modele.parties.get(nom)
    if (partie) choisies.push(partie)
    return partie
  }
  const caches = new Set<string>()
  const marque = modele.parties.get(`marque__${modele.classe}`)
  for (const c of marque?.cache ?? []) caches.add(c)
  const equipees: Partie[] = []
  for (const emplacement of EMPLACEMENTS) {
    const nom = tenue[emplacement]
    if (!nom) continue
    const partie =
      modele.parties.get(`${emplacement}__${nom}`) ??
      modele.parties.get(`${emplacement}__${MODELE_PAR_RARETE[nom] ?? 'leger'}`)
    if (!partie) continue
    equipees.push(partie)
    for (const c of partie.cache) caches.add(c)
  }
  prendre('corps')
  for (const partie of equipees) {
    const cacheeParUneAutre = [marque, ...equipees].some(
      (autre) => autre && autre !== partie && autre.cache.includes(partie.emplacement ?? ''),
    )
    if (!cacheeParUneAutre) choisies.push(partie)
  }
  if (marque) choisies.push(marque)
  if (apparence.coiffure !== 'aucune' && !caches.has('cheveux') && !caches.has('tete'))
    prendre(`coiffure__${apparence.coiffure}`)
  if (!caches.has('tete')) {
    if (apparence.barbe !== 'aucune') prendre(`barbe__${apparence.barbe}`)
    if (apparence.marque !== 'aucune') prendre(`marque_visage__${apparence.marque}`)
  }
  if (avecArme && tenue.arme) prendre(`arme__${tenue.arme}`)
  return { parties: choisies, caches }
}

export function fusionner(
  sources: { source: Source; corps: boolean }[],
  poids: Record<string, number>,
  caches: Set<string>,
  variante: number,
): THREE.BufferGeometry {
  const zonesCachees = new Set(ZONES.map((z, i) => (caches.has(z) ? i : -1)).filter((i) => i >= 0))
  let total = 0
  const gardes: number[][] = []
  for (const { source, corps } of sources) {
    const liste: number[] = []
    const idx = source.index
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t]!,
        b = idx[t + 1]!,
        c = idx[t + 2]!
      if (corps && source.zone && zonesCachees.has(Math.round(source.zone[a]!))) continue
      if (source.variante) {
        const va = Math.round(source.variante[a]!)
        if (va !== 0 && va !== variante) continue
      }
      liste.push(a, b, c)
    }
    gardes.push(liste)
    total += liste.length
  }
  const position = new Float32Array(total * 3)
  const uv = new Float32Array(total * 2)
  const couleur = new Float32Array(total * 3)
  const os = new Uint16Array(total * 4)
  const lourd = new Float32Array(total * 4)
  const aura = new Float32Array(total)
  let k = 0
  sources.forEach(({ source }, s) => {
    const deltas = [...source.morphs.entries()]
      .map(([nom, d]) => [poids[nom] ?? 0, d] as const)
      .filter(([w]) => w !== 0)
    for (const i of gardes[s]!) {
      for (let c = 0; c < 3; c++) {
        let val = source.position[i * 3 + c]!
        for (const [w, d] of deltas) val += w * d[i * 3 + c]!
        position[k * 3 + c] = val
        couleur[k * 3 + c] = source.couleur[i * 3 + c]!
      }
      uv[k * 2] = source.uv[i * 2]!
      uv[k * 2 + 1] = source.uv[i * 2 + 1]!
      for (let c = 0; c < 4; c++) {
        os[k * 4 + c] = source.os[i * 4 + c]!
        lourd[k * 4 + c] = source.poids[i * 4 + c]!
      }
      aura[k] = source.aura ? source.aura[i]! : 0
      k++
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.BufferAttribute(couleur, 3))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(os, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(lourd, 4))
  geo.setAttribute('aura', new THREE.BufferAttribute(aura, 1))
  geo.computeVertexNormals()
  geo.setAttribute('normaleLisse', normalesLisses(position))
  geo.computeBoundingSphere()
  return geo
}

function normalesLisses(position: Float32Array) {
  const cle = (i: number) =>
    `${Math.round(position[i * 3]! * 500)},${Math.round(position[i * 3 + 1]! * 500)},${Math.round(position[i * 3 + 2]! * 500)}`
  const somme = new Map<string, THREE.Vector3>()
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3()
  const n = position.length / 3
  for (let t = 0; t < n; t += 3) {
    a.fromArray(position, t * 3)
    b.fromArray(position, t * 3 + 3)
    c.fromArray(position, t * 3 + 6)
    const normale = b.clone().sub(a).cross(c.clone().sub(a))
    for (let s = 0; s < 3; s++) {
      const k = cle(t + s)
      const v = somme.get(k) ?? new THREE.Vector3()
      v.add(normale)
      somme.set(k, v)
    }
  }
  const sortie = new Float32Array(position.length)
  for (let i = 0; i < n; i++) {
    const v = somme.get(cle(i))!.clone().normalize()
    sortie.set([v.x, v.y, v.z], i * 3)
  }
  return new THREE.BufferAttribute(sortie, 3)
}

export function texturesPalette(modele: ModeleClasse, apparence: Apparence) {
  const cellules = modele.palette.map(([c, l]) => [c, l] as [string, boolean])
  const dynamiques: [number, string][] = [
    [0, apparence.couleurs.peau],
    [1, apparence.couleurs.cheveux],
    [2, apparence.couleurs.yeux],
    [6, apparence.couleurs.peinture],
  ]
  for (const [i, c] of dynamiques) if (cellules[i]) cellules[i] = [c, cellules[i]![1]]
  const couleurs = new Uint8Array(COTE * COTE * 4)
  const lueurs = new Uint8Array(COTE * COTE * 4)
  const c = new THREE.Color()
  cellules.forEach(([hex, lueur], i) => {
    c.set(hex)
    const k = (Math.floor(i / COTE) * COTE + (i % COTE)) * 4
    couleurs.set([c.r * 255, c.g * 255, c.b * 255, 255], k)
    lueurs.set(lueur ? [c.r * 255, c.g * 255, c.b * 255, 255] : [0, 0, 0, 255], k)
  })
  const fabriquer = (donnees: Uint8Array) => {
    const t = new THREE.DataTexture(donnees, COTE, COTE)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.NearestFilter
    t.minFilter = THREE.NearestFilter
    t.needsUpdate = true
    return t
  }
  return { carte: fabriquer(couleurs), lueur: fabriquer(lueurs) }
}

let degrade: THREE.DataTexture | null = null

function paliers() {
  if (degrade) return degrade
  degrade = new THREE.DataTexture(
    new Uint8Array([125, 125, 125, 255, 195, 195, 195, 255, 255, 255, 255, 255]),
    3,
    1,
  )
  degrade.magFilter = THREE.NearestFilter
  degrade.minFilter = THREE.NearestFilter
  degrade.needsUpdate = true
  return degrade
}

export type Aura = { couleur: THREE.Color; intensite: { value: number } }

function materiauToon(carte: THREE.Texture, lueur: THREE.Texture, aura: Aura) {
  const materiau = new THREE.MeshToonMaterial({
    map: carte,
    emissiveMap: lueur,
    emissive: 0xffffff,
    vertexColors: true,
    gradientMap: paliers(),
  })
  materiau.onBeforeCompile = (shader) => {
    shader.uniforms.couleurAura = { value: aura.couleur }
    shader.uniforms.intensiteAura = aura.intensite
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aura;\nvarying float vAura;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAura = aura;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vAura;\nuniform vec3 couleurAura;\nuniform float intensiteAura;',
      )
      .replace(
        '#include <color_fragment>',
        'diffuseColor.rgb *= mix(vec3(1.0), vec3(vColor.rgb), 0.65);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vAura * couleurAura * intensiteAura + diffuseColor.rgb * 0.22;',
      )
  }
  materiau.customProgramCacheKey = () => 'personnage-toon'
  return materiau
}

const CONTOUR = new THREE.MeshBasicMaterial({ color: 0x07060a, side: THREE.BackSide })
CONTOUR.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 normaleLisse;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normaleLisse * 0.014;',
    )
}
CONTOUR.customProgramCacheKey = () => 'personnage-contour'

export type PersonnageConstruit = HeroConstruit & {
  lod: THREE.LOD
  aura: Aura
  textures: THREE.Texture[]
}

export function construirePersonnage(
  modele: ModeleClasse,
  options: { graine?: number; apparence: Apparence; tenue: Tenue; arme?: boolean },
): PersonnageConstruit {
  const definition = HEROS[modele.classe]()
  const variation = variationPour(options.graine, 2)
  const positions = positionsOs(definition.epaules)
  const os = Object.fromEntries(
    OS.map((nom) => {
      const bone = new THREE.Bone()
      bone.name = nom
      return [nom, bone]
    }),
  ) as Record<Os, THREE.Bone>
  for (const nom of OS) {
    const parent = PARENT[nom]
    const [x, y, z] = positions[nom]
    if (parent) {
      const [px, py, pz] = positions[parent]
      os[nom].position.set(x - px, y - py, z - pz)
      os[parent].add(os[nom])
    } else os[nom].position.set(x, y, z)
  }
  const interieur = new THREE.Group()
  interieur.add(os.racine)
  interieur.updateMatrixWorld(true)
  const squelette = new THREE.Skeleton(OS.map((nom) => os[nom]))

  const { parties, caches } = partiesVisibles(
    modele,
    options.apparence,
    options.tenue,
    options.arme !== false,
  )
  const poids = poidsMorph(options.apparence)
  const { carte, lueur } = texturesPalette(modele, options.apparence)
  const aura: Aura = { couleur: new THREE.Color(0xffffff), intensite: { value: 0 } }
  const materiau = materiauToon(carte, lueur, aura)
  const lod = new THREE.LOD()
  const maillages: THREE.SkinnedMesh[] = []
  NIVEAUX.forEach((niveau, n) => {
    const sources = parties
      .map((p) => ({ source: p.niveaux[niveau], corps: p.categorie === 'corps' }))
      .filter((s): s is { source: Source; corps: boolean } => !!s.source)
    const geo = fusionner(sources, poids, caches, variation.variante + 1)
    const groupe = new THREE.Group()
    const corps = new THREE.SkinnedMesh(geo, materiau)
    const contour = new THREE.SkinnedMesh(geo, CONTOUR)
    for (const m of [contour, corps]) {
      m.frustumCulled = false
      groupe.add(m)
    }
    corps.name = `personnage-${niveau}`
    contour.name = `contour-${niveau}`
    lod.addLevel(groupe, n === 0 ? 0 : DISTANCE_LOD)
    interieur.add(lod)
    interieur.updateMatrixWorld(true)
    corps.bind(squelette)
    contour.bind(squelette)
    maillages.push(corps, contour)
  })

  const attache = new THREE.Object3D()
  const [mx, my, mz] = main(definition.epaules)
  const [cx, cy, cz] = positions.coude_d
  attache.position.set(mx - cx, my - cy, mz - cz)
  os.coude_d.add(attache)

  const racine = new THREE.Group()
  interieur.rotation.y = Math.PI
  racine.add(interieur)
  racine.scale.setScalar(options.apparence.taille)
  const animateur = new Animateur(interieur, creerClips())
  return {
    racine,
    interieur,
    attache,
    hauteur: HAUTEUR_HERO * options.apparence.taille,
    os,
    maillages,
    animateur,
    definition,
    variation,
    lod,
    aura,
    textures: [carte, lueur],
  }
}

export function choisirNiveau(personnage: PersonnageConstruit, niveau: 0 | 1 | null) {
  personnage.lod.autoUpdate = niveau === null
  if (niveau === null) return
  personnage.lod.levels.forEach((l, i) => (l.object.visible = i === niveau))
}

export function libererPersonnage(personnage: PersonnageConstruit) {
  personnage.animateur.mixer.stopAllAction()
  const vus = new Set<THREE.BufferGeometry>()
  for (const m of personnage.maillages) {
    if (!vus.has(m.geometry)) m.geometry.dispose()
    vus.add(m.geometry)
  }
  const materiau = personnage.maillages[0]?.material
  if (materiau && !Array.isArray(materiau)) materiau.dispose()
  for (const t of personnage.textures) t.dispose()
  personnage.racine.removeFromParent()
}
