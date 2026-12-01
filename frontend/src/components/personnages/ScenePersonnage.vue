<script setup lang="ts">
import * as THREE from 'three'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { construireAsset, liberer } from '@/donjon/assets3d'
import { heroAsset } from '@/donjon/heros'
import { CLASSES, type Classe } from '@/donjon/regles'

const props = defineProps<{ classe: Classe }>()

const conteneur = ref<HTMLDivElement | null>(null)
const DUREE_TRANSITION = 0.9
const DUREE_CELEBRATION = 1.1

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
camera.position.set(0, 1.35, 5.2)
camera.lookAt(0, 0.95, 0)

const lumiereClasse = new THREE.PointLight('#ffffff', 18, 9, 1.4)
lumiereClasse.position.set(-1.6, 2.4, 1.8)
const cle = new THREE.DirectionalLight('#fff3e0', 2.2)
cle.position.set(2, 4, 3)
scene.add(new THREE.HemisphereLight('#c8c8ff', '#1a1010', 1.1), cle, lumiereClasse)

const socle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.95, 1.05, 0.12, 48),
  new THREE.MeshStandardMaterial({ color: '#1c1a1f', roughness: 0.6, metalness: 0.3 }),
)
socle.position.y = -0.06
scene.add(socle)

const matiereAnneau = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })
const anneau = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.04, 64), matiereAnneau)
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

const couleurCible = new THREE.Color('#ffffff')
const horloge = new THREE.Clock()
const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

let rendu: THREE.WebGLRenderer | null = null
let observateur: ResizeObserver | null = null
let courant: THREE.Group | null = null
let sortant: THREE.Group | null = null
let debutTransition = -100
let debutCelebration = -100
let finCelebration: (() => void) | null = null

const lisse = (k: number) => k * k * (3 - 2 * k)
const borne = (k: number) => Math.min(1, Math.max(0, k))

function construire(classe: Classe) {
  const modele = construireAsset(heroAsset(classe), 1.8)
  const racine = modele ? modele.racine : new THREE.Group()
  const pivot = new THREE.Group()
  racine.rotation.y = Math.PI
  pivot.add(racine)
  return pivot
}

function retirer(objet: THREE.Group | null) {
  if (!objet) return
  scene.remove(objet)
  liberer(objet)
}

function changer(classe: Classe) {
  retirer(sortant)
  sortant = courant
  courant = construire(classe)
  scene.add(courant)
  couleurCible.set(CLASSES[classe].couleur)
  debutTransition = horloge.getElapsedTime()
  if (reduit) {
    retirer(sortant)
    sortant = null
    debutTransition = -100
  }
}

function celebrer(): Promise<void> {
  if (!rendu || reduit) return Promise.resolve()
  finCelebration?.()
  debutCelebration = horloge.getElapsedTime()
  return new Promise((resolve) => {
    finCelebration = resolve
  })
}

function animer() {
  if (!rendu) return
  const t = horloge.getElapsedTime()
  const kTransition = borne((t - debutTransition) / DUREE_TRANSITION)
  const kCelebration = borne((t - debutCelebration) / DUREE_CELEBRATION)

  lumiereClasse.color.lerp(couleurCible, 0.08)
  matiereAnneau.color.copy(lumiereClasse.color)
  matiereEclat.color.copy(lumiereClasse.color)

  if (sortant) {
    const k = lisse(kTransition)
    sortant.scale.setScalar(Math.max(0.001, 1 - k))
    sortant.rotation.y = k * Math.PI * 2
    sortant.position.y = k * 0.6
    if (kTransition >= 1) {
      retirer(sortant)
      sortant = null
    }
  }

  if (courant) {
    const entree = borne((kTransition - 0.25) / 0.75)
    const rebond = entree < 1 ? 1 + Math.sin(entree * Math.PI) * 0.12 : 1
    courant.scale.setScalar(Math.max(0.001, lisse(entree) * rebond))
    courant.position.y = (1 - lisse(entree)) * -0.4 + Math.sin(t * 2) * 0.015
    courant.rotation.y = (1 - lisse(entree)) * -Math.PI + Math.sin(t * 0.6) * 0.45

    if (kCelebration < 1) {
      courant.position.y += Math.sin(kCelebration * Math.PI) * 0.45
      courant.rotation.y += lisse(kCelebration) * Math.PI * 2
    } else if (finCelebration) {
      finCelebration()
      finCelebration = null
    }
  }

  const kEclat = Math.min(kTransition, kCelebration < 1 ? kCelebration : 1)
  eclat.scale.setScalar(0.3 + kEclat * 2.6)
  matiereEclat.opacity = kEclat < 1 ? (1 - kEclat) * 0.9 : 0
  lumiereClasse.intensity = 18 + (kCelebration < 1 ? Math.sin(kCelebration * Math.PI) * 40 : 0)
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
  rendu.toneMapping = THREE.ACESFilmicToneMapping
  rendu.domElement.classList.add('absolute', 'inset-0', 'h-full', 'w-full')
  conteneur.value.prepend(rendu.domElement)
  if (typeof ResizeObserver !== 'undefined') {
    observateur = new ResizeObserver(redimensionner)
    observateur.observe(conteneur.value)
  }
  redimensionner()
  changer(props.classe)
  rendu.setAnimationLoop(animer)
})

watch(
  () => props.classe,
  (classe) => {
    if (rendu) changer(classe)
  },
)

onBeforeUnmount(() => {
  finCelebration?.()
  observateur?.disconnect()
  if (rendu) {
    rendu.setAnimationLoop(null)
    rendu.domElement.remove()
    rendu.dispose()
    rendu = null
  }
  retirer(courant)
  retirer(sortant)
})

defineExpose({ celebrer })
</script>

<template>
  <div
    ref="conteneur"
    class="relative h-full w-full overflow-hidden"
    :style="{
      background: `radial-gradient(ellipse at 50% 70%, ${CLASSES[props.classe].couleur}33 0%, transparent 65%)`,
    }"
  >
    <slot />
  </div>
</template>
