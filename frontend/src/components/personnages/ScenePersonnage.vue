<script setup lang="ts">
import * as THREE from 'three'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { construireHero, libererHero, type HeroConstruit } from '@/donjon/heros3d'
import { CLASSES, type Classe } from '@/donjon/regles'
import { PALETTES_TEST, creerTorche, lumieresJeu, placerTorche } from '@/donjon/scene-jeu'

const props = defineProps<{ classe: Classe; graine?: number }>()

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
scene.add(...lumieresJeu(), torche)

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
let courant: HeroConstruit | null = null
let sortant: HeroConstruit | null = null
let debutTransition = -100
let debutEclat = -100

const lisse = (k: number) => k * k * (3 - 2 * k)
const borne = (k: number) => Math.min(1, Math.max(0, k))

function changer() {
  if (sortant) libererHero(sortant)
  sortant = courant
  courant = construireHero(props.classe, { graine: props.graine })
  courant.racine.rotation.y = Math.PI
  scene.add(courant.racine)
  matiereAnneau.color.set(CLASSES[props.classe].couleur)
  matiereEclat.color.set(CLASSES[props.classe].couleur)
  debutTransition = debutEclat = horloge.getElapsedTime()
  if (reduit || !sortant) {
    if (sortant) libererHero(sortant)
    sortant = null
    debutTransition = -100
  }
}

function celebrer(): Promise<void> {
  if (!rendu || reduit || !courant) return Promise.resolve()
  debutEclat = horloge.getElapsedTime()
  return courant.animateur.declencher('selectionne')
}

function passer() {
  courant?.animateur.passer()
  if (sortant) {
    libererHero(sortant)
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
    sortant.racine.scale.setScalar(Math.max(0.001, 1 - k))
    sortant.racine.position.y = k * 0.4
    if (kSortie >= 1) {
      libererHero(sortant)
      sortant = null
    }
  }

  if (courant) {
    const entree = debutTransition < 0 ? 1 : kEntree
    const rebond = entree < 1 ? 1 + Math.sin(entree * Math.PI) * 0.1 : 1
    courant.racine.scale.setScalar(Math.max(0.001, lisse(entree) * rebond))
    courant.racine.rotation.y = Math.PI + Math.sin(t * 0.6) * 0.35
    courant.animateur.maj(dt)
  }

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
  changer()
  rendu.setAnimationLoop(animer)
})

watch(
  () => [props.classe, props.graine],
  () => {
    if (rendu) changer()
  },
)

onBeforeUnmount(() => {
  observateur?.disconnect()
  if (rendu) {
    rendu.setAnimationLoop(null)
    rendu.domElement.remove()
    rendu.dispose()
    rendu = null
  }
  if (courant) libererHero(courant)
  if (sortant) libererHero(sortant)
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
    @click="passer"
  >
    <slot />
  </div>
</template>
