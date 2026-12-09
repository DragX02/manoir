<script setup lang="ts">
import * as THREE from 'three'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { normaliserApparence, type Apparence } from '@/donjon/apparence'
import { construireHero, libererHero, type HeroConstruit } from '@/donjon/heros3d'
import {
  chargerModele,
  choisirNiveau,
  construirePersonnage,
  libererPersonnage,
} from '@/donjon/personnage3d'
import { CLASSES, type Classe } from '@/donjon/regles'
import { PALETTES_TEST, creerTorche, lumieresJeu, placerTorche } from '@/donjon/scene-jeu'
import { tenueDeDepart, type Tenue } from '@/donjon/tenue'

const props = defineProps<{
  classe: Classe
  graine?: number
  apparence?: Partial<Apparence> | Record<string, unknown> | null
  tenue?: Tenue
  libre?: boolean
  aura?: string | null
  cadrage?: 'corps' | 'visage'
  zoom?: number
}>()

const CADRAGES = {
  corps: { position: new THREE.Vector3(0, 1.35, 5.2), cible: new THREE.Vector3(0, 0.95, 0) },
  visage: { position: new THREE.Vector3(0, 1.66, 1.55), cible: new THREE.Vector3(0, 1.6, 0) },
}
const positionCamera = new THREE.Vector3().copy(CADRAGES.corps.position)
const cibleCamera = new THREE.Vector3().copy(CADRAGES.corps.cible)
const visee = new THREE.Vector3()
const vers = new THREE.Vector3()

type Affiche = { hero: HeroConstruit; echelle: number; liberer: () => void }

const conteneur = ref<HTMLDivElement | null>(null)
const SORTIE = 0.25
const ENTREE = 0.3
const palette = PALETTES_TEST['Crypte des cendres']!

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
camera.position.set(0, 1.35, 5.2)
camera.lookAt(0, 0.95, 0)
const torche = creerTorche()
placerTorche(torche, 0, 0)
const appoint = new THREE.DirectionalLight('#fff1dc', 0.9)
appoint.position.set(1.5, 2.5, 4)
scene.add(...lumieresJeu(), torche, appoint)

const sol = new THREE.Mesh(
  new THREE.CircleGeometry(2.2, 48),
  new THREE.MeshStandardMaterial({ color: palette.sol, roughness: 0.95 }),
)
sol.rotation.x = -Math.PI / 2
scene.add(sol)

const matiereAnneau = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })
const anneau = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 64), matiereAnneau)
anneau.rotation.x = -Math.PI / 2
anneau.position.y = 0.005
scene.add(anneau)

const matiereEclat = new THREE.MeshBasicMaterial({
  color: '#ffffff',
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  depthWrite: false,
})
const eclat = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), matiereEclat)
eclat.rotation.x = -Math.PI / 2
eclat.position.y = 0.02
scene.add(eclat)

const horloge = new THREE.Clock()
const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

let rendu: THREE.WebGLRenderer | null = null
let observateur: ResizeObserver | null = null
let courant: Affiche | null = null
let sortant: Affiche | null = null
let debutTransition = -100
let debutEclat = -100
let generation = 0
let rotationLibre = 0
let appui: { x: number; id: number; actif: boolean } | null = null
let aGlisse = false

const lisse = (k: number) => k * k * (3 - 2 * k)
const borne = (k: number) => Math.min(1, Math.max(0, k))

async function fabriquer(): Promise<Affiche> {
  const apparence = normaliserApparence(
    props.classe,
    props.apparence as Partial<Apparence> | null,
    props.graine ?? 0,
  )
  try {
    const modele = await chargerModele(props.classe)
    const p = construirePersonnage(modele, {
      graine: props.graine,
      apparence,
      tenue: props.tenue ?? tenueDeDepart(props.classe),
    })
    choisirNiveau(p, 0)
    if (props.aura) {
      p.aura.couleur.set(props.aura === 'eclat' ? '#ffffff' : props.aura)
      p.aura.intensite.value = 0.9
    }
    return { hero: p, echelle: apparence.taille, liberer: () => libererPersonnage(p) }
  } catch {
    const h = construireHero(props.classe, { graine: props.graine })
    return { hero: h, echelle: 1, liberer: () => libererHero(h) }
  }
}

async function changer(transition: boolean) {
  const numero = ++generation
  const nouveau = await fabriquer()
  if (numero !== generation || !rendu) {
    nouveau.liberer()
    return
  }
  nouveau.hero.racine.rotation.y = Math.PI
  scene.add(nouveau.hero.racine)
  matiereAnneau.color.set(CLASSES[props.classe].couleur)
  matiereEclat.color.set(CLASSES[props.classe].couleur)
  if (!transition) {
    courant?.liberer()
    courant = nouveau
    return
  }
  if (sortant) sortant.liberer()
  sortant = courant
  courant = nouveau
  debutTransition = debutEclat = horloge.getElapsedTime()
  if (reduit || !sortant) {
    sortant?.liberer()
    sortant = null
    debutTransition = -100
  }
}

function celebrer(): Promise<void> {
  if (!rendu || reduit || !courant) return Promise.resolve()
  debutEclat = horloge.getElapsedTime()
  return courant.hero.animateur.declencher('selectionne')
}

function passer() {
  if (aGlisse) {
    aGlisse = false
    return
  }
  courant?.hero.animateur.passer()
  if (sortant) {
    sortant.liberer()
    sortant = null
  }
  debutTransition = -100
}

function animer() {
  if (!rendu) return
  const dt = Math.min(horloge.getDelta(), 0.1)
  const t = horloge.elapsedTime
  const kSortie = borne((t - debutTransition) / SORTIE)
  const kEntree = borne((t - debutTransition - SORTIE * 0.6) / ENTREE)
  const kEclat = borne((t - debutEclat) / 0.4)

  if (sortant) {
    const k = lisse(kSortie)
    sortant.hero.racine.scale.setScalar(Math.max(0.001, 1 - k) * sortant.echelle)
    sortant.hero.racine.position.y = k * 0.4
    if (kSortie >= 1) {
      sortant.liberer()
      sortant = null
    }
  }

  if (courant) {
    const entree = debutTransition < 0 ? 1 : kEntree
    const rebond = entree < 1 ? 1 + Math.sin(entree * Math.PI) * 0.1 : 1
    courant.hero.racine.scale.setScalar(Math.max(0.001, lisse(entree) * rebond) * courant.echelle)
    courant.hero.racine.rotation.y =
      Math.PI + (props.libre ? rotationLibre : Math.sin(t * 0.6) * 0.35)
    courant.hero.animateur.maj(dt)
  }

  const cadre = CADRAGES[props.cadrage ?? 'corps']
  const echelle = courant?.echelle ?? 1
  const zoom = Math.min(1.6, Math.max(0.55, props.zoom ?? 1))
  visee.copy(cadre.cible).multiplyScalar(echelle)
  vers.copy(cadre.position).multiplyScalar(echelle).sub(visee).multiplyScalar(zoom).add(visee)
  const lissage = reduit ? 1 : Math.min(1, dt * 6)
  positionCamera.lerp(vers, lissage)
  cibleCamera.lerp(visee, lissage)
  camera.position.copy(positionCamera)
  camera.lookAt(cibleCamera)

  eclat.scale.setScalar(0.3 + kEclat * 2.4)
  matiereEclat.opacity = kEclat < 1 ? (1 - kEclat) * 0.8 : 0
  matiereAnneau.opacity = 0.55 + Math.sin(t * 3) * 0.2
  rendu.render(scene, camera)
}

function redimensionner() {
  if (!rendu || !conteneur.value) return
  const largeur = conteneur.value.clientWidth || 1
  const hauteur = conteneur.value.clientHeight || 1
  rendu.setSize(largeur, hauteur)
  camera.aspect = largeur / hauteur
  camera.updateProjectionMatrix()
}

onMounted(() => {
  if (!conteneur.value) return
  try {
    rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    rendu = null
    return
  }
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  rendu.domElement.classList.add('absolute', 'inset-0', 'h-full', 'w-full')
  conteneur.value.prepend(rendu.domElement)
  if (typeof ResizeObserver !== 'undefined') {
    observateur = new ResizeObserver(redimensionner)
    observateur.observe(conteneur.value)
  }
  redimensionner()
  changer(true)
  rendu.setAnimationLoop(animer)
})

watch(
  () => [props.classe, props.graine],
  () => {
    if (rendu) changer(true)
  },
)

let attente = 0
watch(
  () => [props.apparence, props.tenue, props.aura],
  () => {
    if (!rendu || attente) return
    attente = requestAnimationFrame(() => {
      attente = 0
      changer(false)
    })
  },
  { deep: true },
)

function surAppui(e: PointerEvent) {
  aGlisse = false
  if (!props.libre || (e.target as HTMLElement).closest('button, a, input')) return
  appui = { x: e.clientX, id: e.pointerId, actif: false }
}

function surGlisse(e: PointerEvent) {
  if (!appui) return
  if (!appui.actif) {
    if (Math.abs(e.clientX - appui.x) < 5) return
    appui.actif = true
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(appui.id)
  }
  rotationLibre += (e.clientX - appui.x) * 0.012
  appui.x = e.clientX
}

function surRelache() {
  aGlisse = !!appui?.actif
  appui = null
}

onBeforeUnmount(() => {
  observateur?.disconnect()
  if (rendu) {
    rendu.setAnimationLoop(null)
    rendu.domElement.remove()
    rendu.dispose()
    rendu = null
  }
  cancelAnimationFrame(attente)
  generation++
  courant?.liberer()
  sortant?.liberer()
})

defineExpose({ celebrer, passer })
</script>

<template>
  <div
    ref="conteneur"
    class="relative h-full w-full overflow-hidden"
    :style="{
      background: `radial-gradient(ellipse at 50% 70%, ${CLASSES[props.classe].couleur}33 0%, #0b0908 70%)`,
    }"
    :class="{ 'cursor-grab touch-none': props.libre }"
    @click="passer"
    @pointerdown="surAppui"
    @pointermove="surGlisse"
    @pointerup="surRelache"
    @pointercancel="surRelache"
  >
    <slot />
  </div>
</template>
