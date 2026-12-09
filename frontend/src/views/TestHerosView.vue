<script setup lang="ts">
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  triggerRef,
  watch,
} from 'vue'
import { useRoute } from 'vue-router'

import { Button } from '@/components/ui/button'
import { armeParDefaut } from '@/donjon/assets3d'
import { HEROS } from '@/donjon/heros'
import {
  CLIPS,
  construireHero,
  hasard,
  libererHero,
  type HeroConstruit,
  type NomClip,
} from '@/donjon/heros3d'
import { apparenceAuHasard } from '@/donjon/apparence'
import {
  chargerModele,
  choisirNiveau,
  construirePersonnage,
  libererPersonnage,
  type ModeleClasse,
} from '@/donjon/personnage3d'
import { CLASSES, ORDRE_CLASSES, type Classe } from '@/donjon/regles'
import { tenueDeDepart } from '@/donjon/tenue'
import {
  PALETTES_TEST,
  brouillardJeu,
  creerTorche,
  fondJeu,
  lumieresJeu,
  placerCameraJeu,
  placerTorche,
} from '@/donjon/scene-jeu'

type Vue = 'jeu' | 'face' | 'dos'
type Modele = 'avant' | 'apres'
type Rendu = 'couleur' | 'silhouette' | 'gris'
type Cellule = {
  classe: Classe
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  hero: HeroConstruit
  liberer: () => void
  decor: THREE.Object3D[]
  drawCalls: number
  triangles: number
}

const JEU = { largeur: 870, hauteur: 540 }
const TAILLE_JEU = 140

const route = useRoute()
const lire = <T extends string>(cle: string, valeurs: readonly T[], defaut: T): T => {
  const v = route.query[cle]
  return typeof v === 'string' && (valeurs as readonly string[]).includes(v) ? (v as T) : defaut
}
const nombre = (cle: string) => {
  const v = Number(route.query[cle])
  return Number.isFinite(v) && route.query[cle] !== undefined ? v : null
}

const reglages = reactive({
  vue: lire<Vue>('vue', ['jeu', 'face', 'dos'], 'jeu'),
  modele: lire<Modele>('modele', ['avant', 'apres'], 'apres'),
  rendu: lire<Rendu>('rendu', ['couleur', 'silhouette', 'gris'], 'couleur'),
  palette: lire('palette', Object.keys(PALETTES_TEST), 'Crypte des cendres'),
  anim: lire<NomClip>('anim', CLIPS, 'repos'),
  agrandie: route.query.taille === 'agrandie',
  aveugle: route.query.aveugle === '1',
  graine: nombre('graine'),
  temps: nombre('t'),
})
const reponsesVisibles = ref(false)
const toile = ref<HTMLCanvasElement | null>(null)
const mesures = reactive({ fps: 0, p95: 0, gpu: '', pret: false })
const cellules = shallowRef<Cellule[]>([])

const ordre = computed<Classe[]>(() => {
  if (!reglages.aveugle) return ORDRE_CLASSES
  const tirer = hasard(7)
  return [...ORDRE_CLASSES]
    .map((c) => [c, tirer()] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([c]) => c)
})
const taille = computed(() => (reglages.agrandie ? 320 : TAILLE_JEU))
const colonnes = 3

let rendu: THREE.WebGLRenderer | null = null
let fige = false
const horloge = new THREE.Clock()
const durees: number[] = []
const silhouette = new THREE.MeshBasicMaterial({ color: '#000000' })
const modeles = new Map<Classe, ModeleClasse>()

function heroPour(classe: Classe, graine: number | undefined) {
  const modele = modeles.get(classe)
  if (reglages.modele === 'apres' && modele) {
    const p = construirePersonnage(modele, {
      graine,
      apparence: apparenceAuHasard(classe, graine ?? 0),
      tenue: tenueDeDepart(classe),
    })
    choisirNiveau(p, reglages.vue === 'jeu' && !reglages.agrandie ? 1 : 0)
    p.racine.scale.setScalar(1)
    return { hero: p as HeroConstruit, liberer: () => libererPersonnage(p) }
  }
  const hero = construireHero(classe, { graine, arme: reglages.vue !== 'jeu' })
  if (reglages.vue === 'jeu') {
    const arme = armeParDefaut(classe)
    arme.groupe.rotation.y = Math.PI
    hero.attache.add(arme.groupe)
  }
  return { hero, liberer: () => libererHero(hero) }
}

function decorPour(scene: THREE.Scene) {
  const palette = PALETTES_TEST[reglages.palette]!
  const fond = fondJeu(palette)
  scene.background = fond
  scene.fog = brouillardJeu(fond)
  const sol = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ color: palette.sol, roughness: 0.95 }),
  )
  sol.rotation.x = -Math.PI / 2
  const murs = [-1.6, 1.6].map((x) => {
    const mur = new THREE.Mesh(
      new THREE.BoxGeometry(1, 2.8, 14),
      new THREE.MeshStandardMaterial({ color: palette.murs, roughness: 0.85 }),
    )
    mur.position.set(x, 1.4, 0)
    return mur
  })
  const torche = creerTorche()
  placerTorche(torche, 0, 0)
  const decor = [sol, ...murs]
  scene.add(...lumieresJeu(), torche, ...decor)
  return decor
}

function construire() {
  for (const c of cellules.value) {
    c.liberer()
    c.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh)) o.geometry.dispose()
    })
  }
  cellules.value = ordre.value.map((classe, i) => {
    const scene = new THREE.Scene()
    const decor = decorPour(scene)
    const { hero, liberer } = heroPour(
      classe,
      reglages.graine === null ? undefined : reglages.graine + i,
    )
    if (reglages.vue === 'face') hero.racine.rotation.y = Math.PI
    scene.add(hero.racine)
    const camera = new THREE.PerspectiveCamera(reglages.vue === 'jeu' ? 55 : 30, 1, 0.1, 100)
    if (reglages.vue === 'jeu') placerCameraJeu(camera, 0, 0, 0)
    else {
      camera.position.set(0, 1.2, 5)
      camera.lookAt(0, 0.95, 0)
    }
    if (reglages.temps !== null) hero.animateur.poser(reglages.anim, reglages.temps)
    else if (reglages.anim === 'marche') hero.animateur.marcher(true)
    return { classe, scene, camera, hero, liberer, decor, drawCalls: 0, triangles: 0 }
  })
  fige = reglages.temps !== null
  redimensionner()
  mesurerHeros()
}

function cadrer(c: Cellule) {
  if (reglages.vue === 'jeu') {
    const k = reglages.agrandie ? 320 / TAILLE_JEU : 1
    const w = JEU.largeur * k
    const h = JEU.hauteur * k
    c.camera.aspect = JEU.largeur / JEU.hauteur
    c.camera.setViewOffset(
      w,
      h,
      (w - taille.value) / 2,
      (h - taille.value) / 2 + taille.value * 0.12,
      taille.value,
      taille.value,
    )
  } else {
    c.camera.clearViewOffset()
    c.camera.aspect = 1
  }
  c.camera.updateProjectionMatrix()
}

function redimensionner() {
  if (!rendu) return
  const lignes = Math.ceil(cellules.value.length / colonnes)
  rendu.setSize(taille.value * colonnes, taille.value * lignes)
  for (const c of cellules.value) cadrer(c)
}

function rendreCellule(c: Cellule, i: number) {
  if (!rendu) return
  const x = (i % colonnes) * taille.value
  const y = Math.floor(i / colonnes) * taille.value
  const hauteurToile = Math.ceil(cellules.value.length / colonnes) * taille.value
  rendu.setViewport(x, hauteurToile - y - taille.value, taille.value, taille.value)
  rendu.setScissor(x, hauteurToile - y - taille.value, taille.value, taille.value)
  const ombre = reglages.rendu === 'silhouette'
  c.scene.overrideMaterial = ombre ? silhouette : null
  const fond = c.scene.background
  if (ombre) c.scene.background = new THREE.Color('#ffffff')
  for (const d of c.decor) d.visible = !ombre
  rendu.render(c.scene, c.camera)
  c.scene.background = fond
}

function mesurerHeros() {
  if (!rendu) return
  rendu.info.autoReset = false
  for (const c of cellules.value) {
    for (const d of c.decor) d.visible = false
    rendu.info.reset()
    rendu.render(c.scene, c.camera)
    c.drawCalls = rendu.info.render.calls
    c.triangles = rendu.info.render.triangles
    for (const d of c.decor) d.visible = true
  }
  rendu.info.autoReset = true
  triggerRef(cellules)
}

function image() {
  if (!rendu) return
  const dt = Math.min(horloge.getDelta(), 0.1)
  durees.push(dt * 1000)
  if (durees.length > 120) durees.shift()
  if (!fige)
    for (const c of cellules.value) {
      if (!c.hero.animateur.enCours && ['attaque', 'touche', 'selectionne'].includes(reglages.anim))
        c.hero.animateur.declencher(reglages.anim as 'attaque' | 'touche' | 'selectionne')
      c.hero.animateur.maj(dt)
    }
  rendu.setScissorTest(true)
  cellules.value.forEach(rendreCellule)
  rendu.setScissorTest(false)
}

function mesurerFps() {
  if (durees.length < 30) return
  const tries = [...durees].sort((a, b) => a - b)
  mesures.fps = Math.round(1000 / (durees.reduce((a, b) => a + b, 0) / durees.length))
  mesures.p95 = Math.round(tries[Math.floor(tries.length * 0.95)]! * 10) / 10
}

async function exporter(classe: Classe): Promise<ArrayBuffer> {
  const hero = construireHero(classe, { graine: reglages.graine ?? undefined })
  const clips = Object.values(hero.animateur.actions).map((a) => a.getClip())
  const resultat = await new GLTFExporter().parseAsync(hero.racine, {
    binary: true,
    animations: clips,
  })
  libererHero(hero)
  return resultat as ArrayBuffer
}

async function telecharger(classe: Classe) {
  const donnees = await exporter(classe)
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(new Blob([donnees], { type: 'model/gltf-binary' }))
  lien.download = `hero-${classe}.glb`
  lien.click()
  URL.revokeObjectURL(lien.href)
}

let minuteur = 0

onMounted(async () => {
  await Promise.all(
    ORDRE_CLASSES.map(async (classe) => {
      try {
        modeles.set(classe, await chargerModele(classe))
      } catch {
        modeles.delete(classe)
      }
    }),
  )
  if (!toile.value) return
  try {
    rendu = new THREE.WebGLRenderer({
      canvas: toile.value,
      antialias: true,
      preserveDrawingBuffer: true,
    })
  } catch {
    return
  }
  rendu.setPixelRatio(1)
  const gl = rendu.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  mesures.gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'inconnu'
  construire()
  rendu.setAnimationLoop(image)
  minuteur = window.setInterval(mesurerFps, 1000)
  mesures.pret = true
  Object.assign(window, { atelierHeros: { exporter, pret: () => mesures.pret, cellules } })
})

watch(
  () => [
    reglages.vue,
    reglages.modele,
    reglages.palette,
    reglages.aveugle,
    reglages.graine,
    reglages.anim,
    reglages.temps,
  ],
  construire,
)
watch(
  () => reglages.agrandie,
  () => (reglages.modele === 'apres' ? construire() : redimensionner()),
)

onBeforeUnmount(() => {
  clearInterval(minuteur)
  rendu?.setAnimationLoop(null)
  for (const c of cellules.value) c.liberer()
  rendu?.dispose()
  rendu = null
})

const libelle = (c: Cellule, i: number) =>
  reglages.aveugle && !reponsesVisibles.value ? `${i + 1}` : `${i + 1} · ${CLASSES[c.classe].nom}`
</script>

<template>
  <main class="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8">
    <div class="flex flex-col gap-1">
      <h1 class="text-3xl font-semibold">Atelier des héros</h1>
      <p class="text-muted-foreground">
        Les 6 héros vus avec la vraie caméra du donjon (FOV 55°, plongée 55°, 10 m), à la taille
        qu’ils ont en jeu, avec l’éclairage du jeu.
      </p>
    </div>

    <div class="flex flex-wrap gap-4 text-sm">
      <label class="flex flex-col gap-1">
        Vue
        <select v-model="reglages.vue" class="h-10 rounded-md border bg-background px-2">
          <option value="jeu">Caméra de jeu</option>
          <option value="face">Face</option>
          <option value="dos">Dos</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        Modèle
        <select v-model="reglages.modele" class="h-10 rounded-md border bg-background px-2">
          <option value="apres">Après · glTF Blender</option>
          <option value="avant">Avant · procédural</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        Rendu
        <select v-model="reglages.rendu" class="h-10 rounded-md border bg-background px-2">
          <option value="couleur">Couleur</option>
          <option value="silhouette">Silhouette noire</option>
          <option value="gris">Niveaux de gris</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        Palette du donjon
        <select v-model="reglages.palette" class="h-10 rounded-md border bg-background px-2">
          <option v-for="nom in Object.keys(PALETTES_TEST)" :key="nom" :value="nom">
            {{ nom }}
          </option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        Animation
        <select v-model="reglages.anim" class="h-10 rounded-md border bg-background px-2">
          <option v-for="nom in CLIPS" :key="nom" :value="nom">{{ nom }}</option>
        </select>
      </label>
      <label class="flex items-end gap-2 pb-2">
        <input v-model="reglages.agrandie" type="checkbox" /> Agrandie
      </label>
      <label class="flex items-end gap-2 pb-2">
        <input v-model="reglages.aveugle" type="checkbox" /> Test à l’aveugle
      </label>
    </div>

    <div class="flex flex-wrap items-start gap-6">
      <div class="relative">
        <canvas
          ref="toile"
          data-testid="atelier-toile"
          :style="{ filter: reglages.rendu === 'gris' ? 'grayscale(1)' : undefined }"
          class="block rounded-md border"
        />
        <div
          class="pointer-events-none absolute inset-0 grid"
          :style="{ gridTemplateColumns: `repeat(${colonnes}, ${taille}px)` }"
        >
          <span
            v-for="(c, i) in cellules"
            :key="c.classe"
            class="p-1 text-xs"
            :class="reglages.rendu === 'silhouette' ? 'text-black' : 'text-white'"
            :style="{ height: `${taille}px` }"
            >{{ libelle(c, i) }}</span
          >
        </div>
      </div>

      <section aria-label="Mesures" class="flex min-w-72 flex-col gap-2 text-sm">
        <h2 class="text-lg font-semibold">Mesures sur cette machine</h2>
        <p>GPU : {{ mesures.gpu }}</p>
        <p data-testid="fps">
          {{ mesures.fps }} images/s · 95 % des images en {{ mesures.p95 }} ms
        </p>
        <table class="w-full">
          <thead>
            <tr class="text-left text-muted-foreground">
              <th>Héros</th>
              <th class="text-right">Draw calls</th>
              <th class="text-right">Triangles</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in cellules" :key="c.classe" :data-testid="`mesure-${c.classe}`">
              <td>{{ reglages.aveugle && !reponsesVisibles ? '?' : CLASSES[c.classe].nom }}</td>
              <td class="text-right tabular-nums">{{ c.drawCalls }}</td>
              <td class="text-right tabular-nums">{{ c.triangles }}</td>
            </tr>
          </tbody>
        </table>
        <Button
          v-if="reglages.aveugle"
          variant="outline"
          @click="reponsesVisibles = !reponsesVisibles"
        >
          {{ reponsesVisibles ? 'Cacher les réponses' : 'Révéler les réponses' }}
        </Button>
        <div v-else class="flex flex-col gap-2">
          <h2 class="mt-2 text-lg font-semibold">Règles de forme</h2>
          <p v-for="classe in ORDRE_CLASSES" :key="classe">
            <strong :style="{ color: CLASSES[classe].couleur }">{{ CLASSES[classe].nom }}</strong>
            · {{ HEROS[classe]().regle }}
          </p>
          <h2 class="mt-2 text-lg font-semibold">Export glTF</h2>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="classe in ORDRE_CLASSES"
              :key="classe"
              size="sm"
              variant="outline"
              @click="telecharger(classe)"
              >{{ CLASSES[classe].nom }}</Button
            >
          </div>
        </div>
      </section>
    </div>
  </main>
</template>
