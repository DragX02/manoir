import * as THREE from 'three'

import { MATIERE_ARME, armeParDefaut, construireAsset, liberer, monstreParDefaut } from './assets3d'
import type { Apparence } from './apparence'
import { construireHero, type HeroConstruit } from './heros3d'
import {
  construirePersonnage,
  libererPersonnage,
  type ModeleClasse,
  type PersonnageConstruit,
} from './personnage3d'
import type { Tenue } from './tenue'
import { brouillardJeu, creerTorche, fondJeu, lumieresJeu, placerTorche } from './scene-jeu'
import { degatsSubis, type StatsCombat } from './combat'
import {
  debutBloc,
  largeurBloc,
  bloque,
  construireLabyrinthe,
  entreeDe,
  versCellule,
  versMonde,
  type Labyrinthe,
} from './labyrinthe'
import {
  CLASSES,
  EXPERIENCE_GAGNEE,
  auraPour,
  type Attaque,
  type Classe,
  type SorteBuff,
} from './regles'
import type { Asset, Carte, PotionAuto } from './types'

export type SourceMonstre = 'monstre' | 'sous_boss' | 'boss'
export type SortePotion = 'vie' | 'mana' | 'attaque'
export type EffetPotion = { soin?: number; mana?: number; bonus?: number; duree?: number }

export type EtatHud = {
  pv: number
  pvMax: number
  mana: number
  manaMax: number
  recharges: Record<string, number>
  rechargesPotions: Record<'vie' | 'mana', number>
  buffs: { nom: string; couleur: string; restant: number }[]
  banniere: string
  sousBossRestants: number
  bossVivant: boolean
}

export type Rappels = {
  hud: (etat: EtatHud) => void
  monstreTue: (source: SourceMonstre, salleId: string | null) => void
  experience: (gain: number) => void
  autel: () => void
  fouille: (x: number, y: number) => void
  tresor: (salleId: string) => void
  mort: () => void
  boire: (sorte: SortePotion, auto: boolean) => EffetPotion | null
  message: (texte: string, ton: 'info' | 'bon' | 'mauvais' | 'butin') => void
}

export type ConfigMoteur = {
  conteneur: HTMLElement
  carte: Carte
  classe: Classe
  graine?: number
  personnage?: { modele: ModeleClasse; apparence: Apparence; tenue: Tenue }
  etage?: number
  stats: StatsCombat
  potionsAuto: { vie: PotionAuto; mana: PotionAuto }
  rappels: Rappels
}

type Monstre = {
  groupe: THREE.Group
  corps: THREE.Object3D
  barre: THREE.Mesh
  bouclier: THREE.Mesh | null
  source: SourceMonstre
  salleId: string | null
  x: number
  z: number
  pv: number
  pvMax: number
  degats: number
  vitesse: number
  rayon: number
  hauteur: number
  vivant: boolean
  recharge: number
  ralenti: number
  personnalise: boolean
}

type Projectile = {
  maillage: THREE.Mesh
  x: number
  z: number
  dx: number
  dz: number
  vitesse: number
  vie: number
  degats: number
  zone: number
  perce: boolean
  touches: Set<Monstre>
  couleur: string
}

type Piege = {
  maillage: THREE.Mesh
  x: number
  z: number
  rayon: number
  degats: number
  arme: number
  couleur: string
}
type Anneau = { maillage: THREE.Mesh; reste: number; rayon: number }
type TexteFlottant = { el: HTMLDivElement; position: THREE.Vector3; age: number }
type Buff = { reste: number; valeur: number; nom: string; couleur: string }

const DEG = Math.PI / 180
const amortir = (a: number, b: number, l: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-l * dt))
const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const TOUCHES: Record<string, 'avant' | 'arriere' | 'gauche' | 'droite'> = {
  KeyW: 'avant',
  ArrowUp: 'avant',
  KeyS: 'arriere',
  ArrowDown: 'arriere',
  KeyA: 'gauche',
  ArrowLeft: 'gauche',
  KeyD: 'droite',
  ArrowRight: 'droite',
}

export class MoteurDonjon {
  pause = false
  invincible = false
  private readonly config: ConfigMoteur
  private stats: StatsCombat
  private readonly lab: Labyrinthe
  private readonly rendu: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200)
  private readonly monde = new THREE.Group()
  private readonly joueur = new THREE.Group()
  private readonly pivotArme = new THREE.Group()
  private readonly aura = new THREE.PointLight(0xffffff, 0, 4.5)
  private readonly torche = creerTorche()
  private hero: HeroConstruit | null = null
  private personnage: PersonnageConstruit | null = null
  private readonly couche: HTMLDivElement
  private readonly carteMini: HTMLCanvasElement
  private readonly fondMini: HTMLCanvasElement
  private readonly observateur: ResizeObserver
  private murs: THREE.InstancedMesh | null = null
  private sol: THREE.Mesh | null = null
  private autel = new THREE.Vector3()
  private tresors: {
    id: string
    x: number
    z: number
    ouvert: boolean
    maillage: THREE.Object3D
  }[] = []
  private fouillees = new Set<string>()
  private monstres: Monstre[] = []
  private projectiles: Projectile[] = []
  private pieges: Piege[] = []
  private anneaux: Anneau[] = []
  private textes: TexteFlottant[] = []
  private touches = new Set<string>()
  private buffs = new Map<SorteBuff | 'potion', Buff>()
  private recharges: Record<string, number> = {}
  private rechargesPotions = { vie: 0, mana: 0 }
  private x = 0
  private z = 0
  private face = Math.PI
  private pv: number
  private mana: number
  private recharge1 = 0
  private recharge2 = 0
  private bond: {
    dx: number
    dz: number
    reste: number
    vitesse: number
    rayon: number
    mult: number
    couleur: string
  } | null = null
  private embuscade = false
  private cam = {
    yaw: Math.PI,
    pitch: 55 * DEG,
    voulu: 10,
    zoom: 10,
    actuel: 10,
    gauche: false,
    droit: false,
    glisse: 0,
    verrou: false,
    premiere: false,
  }
  private dernier = performance.now()
  private temps = 0
  private horlogeHud = 0
  private boucle = 0
  private banniere = ''
  private actif = true
  private readonly rayon = new THREE.Raycaster()
  private readonly rayonCamera = new THREE.Raycaster()
  private readonly plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly pivot = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly temp = new THREE.Vector3()
  private readonly geoProjectile = new THREE.SphereGeometry(1, 10, 8)
  private readonly geoAnneau = new THREE.TorusGeometry(1, 0.06, 8, 40)
  private dernierTactile: { x: number; y: number } | null = null

  constructor(config: ConfigMoteur) {
    this.config = config
    this.stats = config.stats
    this.pv = config.stats.pvMax
    this.mana = config.stats.manaMax
    this.lab = construireLabyrinthe(config.carte)
    this.rendu = new THREE.WebGLRenderer({ antialias: true })
    this.rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const toile = this.rendu.domElement
    toile.className = 'donjon-toile'
    toile.tabIndex = 0
    config.conteneur.prepend(toile)
    this.couche = document.createElement('div')
    this.couche.className = 'donjon-textes'
    config.conteneur.append(this.couche)
    this.carteMini = document.createElement('canvas')
    this.carteMini.className = 'donjon-minicarte'
    this.carteMini.width = this.carteMini.height = 150
    config.conteneur.append(this.carteMini)
    this.fondMini = document.createElement('canvas')
    this.fondMini.width = this.fondMini.height = 150
    this.observateur = new ResizeObserver(() => this.redimensionner())
    this.observateur.observe(config.conteneur)
    this.construireScene()
    this.ecouter()
    this.boucle = requestAnimationFrame((t) => this.image(t))
  }

  private construireScene() {
    const palette = this.config.carte.palette
    const fond = fondJeu(palette)
    this.scene.background = fond
    this.scene.fog = brouillardJeu(fond)
    this.scene.add(...lumieresJeu(), this.torche, this.monde)
    const t = debutBloc(this.lab.taille)
    this.sol = new THREE.Mesh(
      new THREE.PlaneGeometry(t, t),
      new THREE.MeshStandardMaterial({ color: palette.sol, roughness: 0.95 }),
    )
    this.sol.rotation.x = -Math.PI / 2
    this.sol.position.set(t / 2, 0, t / 2)
    this.monde.add(this.sol)
    let nombre = 0
    for (const ligne of this.lab.blocs) for (const ouvert of ligne) if (!ouvert) nombre++
    this.murs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 2.8, 1),
      new THREE.MeshStandardMaterial({ color: palette.murs, roughness: 0.85 }),
      nombre,
    )
    const repere = new THREE.Object3D()
    let i = 0
    this.lab.blocs.forEach((ligne, by) =>
      ligne.forEach((ouvert, bx) => {
        if (ouvert) return
        repere.position.set(
          debutBloc(bx) + largeurBloc(bx) / 2,
          1.4,
          debutBloc(by) + largeurBloc(by) / 2,
        )
        repere.scale.set(largeurBloc(bx), 1, largeurBloc(by))
        repere.updateMatrix()
        this.murs!.setMatrixAt(i++, repere.matrix)
      }),
    )
    this.monde.add(this.murs)
    const depart = this.lab.salles.find((s) => s.role === 'depart') ?? { x: 0, y: 0 }
    const p = versMonde(depart.x, depart.y)
    this.x = p.x
    this.z = p.z
    const sortie = entreeDe(this.config.carte, {
      id: 'depart',
      role: 'depart',
      x: depart.x,
      y: depart.y,
    })
    if (sortie.x !== p.x || sortie.z !== p.z)
      this.face = Math.atan2(-(sortie.x - p.x), -(sortie.z - p.z))
    this.cam.yaw = this.face
    const portail = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 40),
      new THREE.MeshBasicMaterial({
        color: palette.accent,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      }),
    )
    portail.rotation.x = -Math.PI / 2
    portail.position.set(p.x, 0.03, p.z)
    this.monde.add(portail)
    this.construireJoueur()
    this.placerMonstres()
    this.dessinerFondMini()
    this.majAura()
  }

  private construireJoueur() {
    const choix = this.config.personnage
    if (choix) {
      this.personnage = construirePersonnage(choix.modele, {
        graine: this.config.graine,
        apparence: choix.apparence,
        tenue: choix.tenue,
      })
      this.hero = this.personnage
      this.joueur.add(this.hero.racine)
      this.aura.position.set(0, 0.35, 0)
      this.hero.attache.add(this.aura)
      this.scene.add(this.joueur)
      return
    }
    this.hero = construireHero(this.config.classe, { graine: this.config.graine, arme: false })
    this.joueur.add(this.hero.racine)
    const arme = armeParDefaut(this.config.classe)
    this.pivotArme.add(arme.groupe)
    this.aura.position.set(...arme.lueur)
    this.pivotArme.add(this.aura)
    this.pivotArme.rotation.y = Math.PI
    this.hero.attache.add(this.pivotArme)
    this.scene.add(this.joueur)
  }

  vaincreGardiensEtBoss() {
    const ordre = ['sous_boss', 'boss'] as const
    for (const source of ordre)
      for (const m of this.monstres) if (m.vivant && m.source === source) this.tuer(m)
  }

  allerAutel() {
    this.x = this.autel.x + 1
    this.z = this.autel.z
    this.interagir()
  }

  changerTenue(tenue: Tenue) {
    const choix = this.config.personnage
    if (!choix || !this.personnage) return
    choix.tenue = tenue
    const ancien = this.personnage
    ancien.attache.remove(this.aura)
    libererPersonnage(ancien)
    this.construireJoueur()
    this.majAura()
  }

  private nouveauMonstre(
    source: SourceMonstre,
    x: number,
    z: number,
    niveau: number,
    distance: number,
    salleId: string | null,
  ): Monstre {
    const defaut = monstreParDefaut(source)
    const groupe = new THREE.Group()
    groupe.add(defaut.groupe)
    const hauteur = defaut.hauteur
    const barre = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.09, 0.09),
      new THREE.MeshBasicMaterial({ color: source === 'monstre' ? 0xd23b3b : 0xe0a84a }),
    )
    barre.position.y = hauteur + 0.55
    groupe.add(barre)
    let bouclier: THREE.Mesh | null = null
    if (source === 'boss') {
      bouclier = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.22 }),
      )
      bouclier.position.y = 1.5
      groupe.add(bouclier)
    }
    const base = {
      monstre: {
        pv: 28 + niveau * 12 + distance * 1.3,
        degats: 5 + niveau * 2 + distance * 0.15,
        vitesse: 2.6,
        rayon: 0.4,
      },
      sous_boss: { pv: 220 + niveau * 60, degats: 12 + niveau * 3, vitesse: 2.2, rayon: 0.7 },
      boss: { pv: 650 + niveau * 150, degats: 20 + niveau * 4, vitesse: 2.1, rayon: 1 },
    }[source]
    groupe.position.set(x, 0, z)
    this.monde.add(groupe)
    return {
      groupe,
      corps: defaut.groupe,
      barre,
      bouclier,
      source,
      salleId,
      x,
      z,
      pv: base.pv,
      pvMax: base.pv,
      degats: base.degats,
      vitesse: base.vitesse,
      rayon: base.rayon,
      hauteur,
      vivant: true,
      recharge: 0,
      ralenti: 0,
      personnalise: false,
    }
  }

  private placerMonstres() {
    const niveau = this.stats.niveau + ((this.config.etage ?? 1) - 1) * 2
    const occupees = new Set(this.lab.salles.map((s) => `${s.x},${s.y}`))
    const libres = [...this.lab.distances.entries()]
      .filter(([cle, d]) => d >= 3 && !occupees.has(cle))
      .sort(() => Math.random() - 0.5)
      .slice(0, 14)
    for (const [cle, distance] of libres) {
      const [cx, cy] = cle.split(',').map(Number) as [number, number]
      const p = versMonde(cx, cy)
      this.monstres.push(this.nouveauMonstre('monstre', p.x, p.z, niveau, distance, null))
    }
    for (const salle of this.lab.salles) {
      const p = versMonde(salle.x, salle.y)
      if (salle.role === 'sous_boss')
        this.monstres.push(this.nouveauMonstre('sous_boss', p.x, p.z, niveau, 0, salle.id))
      if (salle.role === 'boss') {
        this.monstres.push(this.nouveauMonstre('boss', p.x, p.z, niveau, 0, salle.id))
        const entree = entreeDe(this.config.carte, salle)
        this.autel.set(entree.x, 0, entree.z)
        const autel = new THREE.Group()
        const pied = new THREE.Mesh(
          new THREE.CylinderGeometry(0.6, 0.8, 0.9, 8),
          new THREE.MeshStandardMaterial({ color: 0x2a2228 }),
        )
        pied.position.y = 0.45
        const dessus = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.08, 8),
          new THREE.MeshStandardMaterial({
            color: 0x111111,
            emissive: 0xb3261e,
            emissiveIntensity: 0.8,
          }),
        )
        dessus.position.y = 0.95
        autel.add(pied, dessus, new THREE.PointLight(0xff3b2f, 0.9, 6))
        autel.position.copy(this.autel)
        this.monde.add(autel)
      }
      if (salle.role === 'tresor') {
        const coffre = new THREE.Group()
        const caisse = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.55, 0.6),
          new THREE.MeshStandardMaterial({ color: 0x5a3a22 }),
        )
        caisse.position.y = 0.28
        const ferrure = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.08, 0.65),
          new THREE.MeshStandardMaterial({
            color: 0xc9a227,
            metalness: 0.8,
            roughness: 0.3,
            emissive: 0x3a2a05,
          }),
        )
        ferrure.position.y = 0.5
        coffre.add(caisse, ferrure)
        coffre.position.set(p.x, 0, p.z)
        this.monde.add(coffre)
        this.tresors.push({ id: salle.id, x: p.x, z: p.z, ouvert: false, maillage: coffre })
      }
    }
  }

  remplacerModele(source: SourceMonstre, asset: Asset) {
    for (const m of this.monstres) {
      if (m.source !== source || !m.vivant) continue
      const hauteur = { monstre: 1.2, sous_boss: 2.1, boss: 3.1 }[source]
      const modele = construireAsset(asset, hauteur)
      if (!modele) return
      m.groupe.remove(m.corps)
      liberer(m.corps)
      m.corps = modele.racine
      m.groupe.add(modele.racine)
      m.hauteur = hauteur
      m.barre.position.y = hauteur + 0.45
      m.personnalise = true
    }
  }

  majStats(stats: StatsCombat) {
    const ratio = this.pv / this.stats.pvMax
    this.stats = stats
    this.pv = Math.min(stats.pvMax, Math.max(1, ratio * stats.pvMax))
    this.mana = Math.min(this.mana, stats.manaMax)
    this.majAura()
  }

  majPotionsAuto(auto: { vie: PotionAuto; mana: PotionAuto }) {
    this.config.potionsAuto = auto
  }

  private majAura() {
    const aura = auraPour(this.stats.enchantArme)
    if (!aura) {
      MATIERE_ARME.emissive.setHex(0)
      this.aura.intensity = 0
      if (this.personnage) this.personnage.aura.intensite.value = 0
      return
    }
    if (aura.couleur !== 'eclat') {
      MATIERE_ARME.emissive.set(aura.couleur)
      this.aura.color.set(aura.couleur)
      this.personnage?.aura.couleur.set(aura.couleur)
    }
  }

  private redimensionner() {
    const w = this.config.conteneur.clientWidth
    const h = this.config.conteneur.clientHeight
    if (!w || !h) return
    this.rendu.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private ecouter() {
    const toile = this.rendu.domElement
    toile.addEventListener('mousedown', this.surBoutonBas)
    toile.addEventListener('wheel', this.surMolette, { passive: false })
    toile.addEventListener('contextmenu', this.sansMenu)
    toile.addEventListener('pointerdown', this.surDoigtBas)
    toile.addEventListener('pointermove', this.surDoigt)
    toile.addEventListener('pointerup', this.surDoigtHaut)
    toile.addEventListener('pointercancel', this.surDoigtHaut)
    window.addEventListener('mousemove', this.surSouris)
    window.addEventListener('mouseup', this.surBoutonHaut)
    window.addEventListener('keydown', this.surToucheBas)
    window.addEventListener('keyup', this.surToucheHaut)
    window.addEventListener('blur', this.toutRelacher)
  }

  private sansMenu = (e: Event) => e.preventDefault()

  private surBoutonBas = (e: MouseEvent) => {
    if (this.pause) return
    if (e.button === 0) this.cam.gauche = true
    else if (e.button === 2) this.cam.droit = true
    else return
    e.preventDefault()
    this.cam.glisse = 0
    if (this.cam.droit) this.face = this.cam.yaw
  }

  private surSouris = (e: MouseEvent) => {
    if (!this.cam.gauche && !this.cam.droit) return
    if (!(e.buttons & 1)) this.cam.gauche = false
    if (!(e.buttons & 2)) this.cam.droit = false
    if (!this.cam.gauche && !this.cam.droit) {
      this.deverrouiller()
      return
    }
    const dx = borne(e.movementX || 0, -150, 150)
    const dy = borne(e.movementY || 0, -150, 150)
    this.cam.glisse += Math.abs(dx) + Math.abs(dy)
    if (this.cam.glisse > 4) this.verrouiller()
    this.orbiter(dx, dy)
  }

  private surBoutonHaut = (e: MouseEvent) => {
    const clic = this.cam.glisse <= 4
    if (e.button === 0 && this.cam.gauche) {
      this.cam.gauche = false
      if (clic && !this.cam.droit) this.attaqueAuClic(e, 1)
    } else if (e.button === 2 && this.cam.droit) {
      this.cam.droit = false
      if (clic && !this.cam.gauche) this.attaqueAuClic(e, 2)
    }
    if (!this.cam.gauche && !this.cam.droit) this.deverrouiller()
  }

  private surMolette = (e: WheelEvent) => {
    e.preventDefault()
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
    this.cam.voulu = borne(this.cam.voulu + d * 0.0015 * (this.cam.voulu + 1) * 1.5, 0, 20)
  }

  private surDoigtBas = (e: PointerEvent) => {
    if (e.pointerType === 'touch') this.dernierTactile = { x: e.clientX, y: e.clientY }
  }

  private surDoigt = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !this.dernierTactile) return
    this.orbiter(
      (e.clientX - this.dernierTactile.x) * 1.4,
      (e.clientY - this.dernierTactile.y) * 1.4,
    )
    this.dernierTactile = { x: e.clientX, y: e.clientY }
  }

  private surDoigtHaut = () => {
    this.dernierTactile = null
  }

  private surToucheBas = (e: KeyboardEvent) => {
    if (this.pause || !this.actif) return
    const cible = e.target as HTMLElement | null
    if (
      cible &&
      (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.isContentEditable)
    )
      return
    const direction = TOUCHES[e.code]
    if (direction) {
      this.touches.add(direction)
      e.preventDefault()
    }
    const chiffre = /^(Digit|Numpad)([1-9])$/.exec(e.code)
    if (chiffre) {
      this.lancerSort(Number(chiffre[2]) - 1)
      e.preventDefault()
    }
    if (e.code === 'Space') {
      this.attaquer(1)
      e.preventDefault()
    }
    if (e.code === 'KeyE') this.interagir()
    if (e.code === 'KeyR') this.boire('vie', false)
    if (e.code === 'KeyT') this.boire('mana', false)
    if (e.code === 'KeyG') this.boire('attaque', false)
  }

  private surToucheHaut = (e: KeyboardEvent) => {
    const direction = TOUCHES[e.code]
    if (direction) this.touches.delete(direction)
  }

  private toutRelacher = () => {
    this.touches.clear()
    this.cam.gauche = false
    this.cam.droit = false
    this.deverrouiller()
  }

  appuyer(direction: 'avant' | 'arriere' | 'gauche' | 'droite', actif: boolean) {
    if (actif) this.touches.add(direction)
    else this.touches.delete(direction)
  }

  private verrouiller() {
    if (this.cam.verrou) return
    this.cam.verrou = true
    try {
      const promesse = this.rendu.domElement.requestPointerLock() as unknown as
        Promise<void> | undefined
      promesse?.catch?.(() => {})
    } catch {
      this.cam.verrou = true
    }
  }

  private deverrouiller() {
    this.cam.verrou = false
    if (document.pointerLockElement === this.rendu.domElement) document.exitPointerLock()
  }

  private orbiter(dx: number, dy: number) {
    this.cam.yaw -= dx * 0.0045
    this.cam.pitch = borne(this.cam.pitch + dy * 0.0045, -80 * DEG, 85 * DEG)
    this.cam.yaw =
      ((((this.cam.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
    if (this.cam.droit) this.face = this.cam.yaw
  }

  private attaqueAuClic(e: MouseEvent, sorte: 1 | 2) {
    if (this.pause) return
    const cadre = this.rendu.domElement.getBoundingClientRect()
    const souris = new THREE.Vector2(
      ((e.clientX - cadre.left) / cadre.width) * 2 - 1,
      -((e.clientY - cadre.top) / cadre.height) * 2 + 1,
    )
    this.rayon.setFromCamera(souris, this.camera)
    if (!this.cam.premiere && this.rayon.ray.intersectPlane(this.plan, this.temp)) {
      if (Math.hypot(this.temp.x - this.x, this.temp.z - this.z) > 0.3)
        this.face = Math.atan2(-(this.temp.x - this.x), -(this.temp.z - this.z))
    }
    this.attaquer(sorte)
  }

  private buff(cle: SorteBuff | 'potion') {
    const b = this.buffs.get(cle)
    return b && b.reste > 0 ? b.valeur : 0
  }

  private poserBuff(
    cle: SorteBuff | 'potion',
    reste: number,
    valeur: number,
    nom: string,
    couleur: string,
  ) {
    this.buffs.set(cle, { reste, valeur, nom, couleur })
  }

  private multiplicateurDegats() {
    return 1 + this.buff('degats') + this.buff('potion')
  }

  private rechargeAttaque(attaque: Attaque) {
    return attaque.recharge / this.stats.vitesse / (1 + this.buff('vitesse'))
  }

  private reductionTotale() {
    return Math.min(85, this.stats.reduction + this.buff('reduction'))
  }

  private direction2d(): [number, number] {
    return [-Math.sin(this.face), -Math.cos(this.face)]
  }

  private anneau(rayon: number, couleur: string, x = this.x, z = this.z) {
    const maillage = new THREE.Mesh(
      this.geoAnneau,
      new THREE.MeshBasicMaterial({ color: couleur, transparent: true }),
    )
    maillage.rotation.x = -Math.PI / 2
    maillage.position.set(x, 0.2, z)
    this.scene.add(maillage)
    this.anneaux.push({ maillage, reste: 0.45, rayon })
  }

  private texte(contenu: string, x: number, z: number, couleur: string, hauteur = 1.8) {
    const el = document.createElement('div')
    el.className = 'donjon-flottant'
    el.textContent = contenu
    el.style.color = couleur
    this.couche.append(el)
    this.textes.push({ el, position: new THREE.Vector3(x, hauteur, z), age: 0 })
  }

  afficherAuJoueur(contenu: string, couleur: string) {
    this.texte(contenu, this.x, this.z, couleur, 2.3)
  }

  private briserFurtivite() {
    if (this.buff('furtif')) {
      this.buffs.delete('furtif')
      this.embuscade = true
    }
  }

  private sceau() {
    return this.monstres.some((m) => m.source === 'sous_boss' && m.vivant)
  }

  private toucher(m: Monstre, base: number, bonusCritique = 0) {
    if (!m.vivant) return
    if (m.source === 'boss' && this.sceau()) {
      this.texte('Scellé', m.x, m.z, '#b9a3ff', 2.8)
      return
    }
    const critique = this.embuscade || Math.random() * 100 < this.stats.critique + bonusCritique
    this.embuscade = false
    const valeur = Math.round(base * (critique ? 2 : 1) * (0.9 + Math.random() * 0.2))
    m.pv -= valeur
    this.texte(
      `${critique ? 'Critique ' : ''}${valeur}`,
      m.x,
      m.z,
      critique ? '#ffd34d' : '#ffffff',
      m.source === 'monstre' ? 1.6 : 2.8,
    )
    const vol = this.buff('volDeVie') + this.stats.volDeVie
    if (vol) this.pv = Math.min(this.stats.pvMax, this.pv + valeur * vol)
    if (m.pv <= 0) this.tuer(m)
  }

  private tuer(m: Monstre) {
    m.vivant = false
    this.monde.remove(m.groupe)
    liberer(m.groupe)
    this.config.rappels.experience(EXPERIENCE_GAGNEE[m.source])
    this.config.rappels.monstreTue(m.source, m.salleId)
    if (m.source === 'sous_boss' && !this.sceau())
      this.config.rappels.message('Le sceau du boss se brise.', 'info')
  }

  private frapperArc(portee: number, arc: number, mult: number, bonusCritique = 0) {
    const [dx, dz] = this.direction2d()
    const cosinus = Math.cos((arc / 2) * DEG)
    for (const m of this.monstres) {
      if (!m.vivant) continue
      const ex = m.x - this.x
      const ez = m.z - this.z
      const d = Math.hypot(ex, ez)
      if (d > portee + m.rayon) continue
      if (arc < 360 && d > m.rayon + 0.5 && (ex * dx + ez * dz) / d < cosinus) continue
      this.toucher(m, this.stats.degats * this.multiplicateurDegats() * mult, bonusCritique)
    }
  }

  private frapperZone(x: number, z: number, rayon: number, degats: number) {
    for (const m of this.monstres)
      if (m.vivant && Math.hypot(m.x - x, m.z - z) < rayon + m.rayon) this.toucher(m, degats)
  }

  private tirer(o: {
    vitesse: number
    mult: number
    zone?: number
    perce?: boolean
    nombre?: number
    ecart?: number
    taille?: number
    couleur: string
  }) {
    const nombre = o.nombre ?? 1
    const ecart = (o.ecart ?? 0) * DEG
    for (let i = 0; i < nombre; i++) {
      const angle = this.face + (i - (nombre - 1) / 2) * ecart
      const dx = -Math.sin(angle)
      const dz = -Math.cos(angle)
      const maillage = new THREE.Mesh(
        this.geoProjectile,
        new THREE.MeshBasicMaterial({ color: o.couleur }),
      )
      maillage.scale.setScalar(o.taille ?? 0.14)
      const x = this.x + dx * 0.5
      const z = this.z + dz * 0.5
      maillage.position.set(x, 1.1, z)
      this.monde.add(maillage)
      this.projectiles.push({
        maillage,
        x,
        z,
        dx,
        dz,
        vitesse: o.vitesse,
        vie: 14 / o.vitesse,
        degats: this.stats.degats * this.multiplicateurDegats() * o.mult,
        zone: o.zone ?? 0,
        perce: o.perce ?? false,
        touches: new Set(),
        couleur: o.couleur,
      })
    }
  }

  attaquer(sorte: 1 | 2) {
    if (this.pause || this.bond) return
    const def = CLASSES[this.config.classe]
    const attaque = sorte === 1 ? def.attaques.principale : def.attaques.secondaire
    if (sorte === 1 ? this.recharge1 > 0 : this.recharge2 > 0) return
    if (sorte === 1) this.recharge1 = this.rechargeAttaque(attaque)
    else {
      this.recharge2 = this.rechargeAttaque(attaque)
      this.recharge1 = Math.max(this.recharge1, 0.3)
    }
    this.briserFurtivite()
    this.hero?.animateur.declencher('attaque')
    if (attaque.type === 'melee') {
      this.frapperArc(attaque.portee, attaque.arc, attaque.multiplicateur, attaque.critique ?? 0)
      if (sorte === 2) this.anneau(1.4, attaque.couleur ?? '#cfd3da')
    } else {
      this.tirer({
        vitesse: attaque.vitesse ?? 16,
        mult: attaque.multiplicateur,
        zone: attaque.zone,
        perce: attaque.perce,
        taille: attaque.taille,
        couleur: attaque.couleur ?? '#ffffff',
      })
    }
    if (attaque.soin) this.soigner(attaque.soin, true)
  }

  private soigner(pourcent: number, discret = false) {
    const valeur = (this.stats.pvMax * pourcent) / 100
    this.pv = Math.min(this.stats.pvMax, this.pv + valeur)
    if (!discret) this.texte(`+${Math.round(valeur)}`, this.x, this.z, '#8fe3a1')
  }

  lancerSort(index: number) {
    if (this.pause) return
    const sort = CLASSES[this.config.classe].sorts[index]
    if (!sort) return
    if (this.stats.niveau < sort.niveauRequis) {
      this.texte(`Niveau ${sort.niveauRequis} requis`, this.x, this.z, '#9fb4ff')
      return
    }
    if ((this.recharges[sort.id] ?? 0) > 0) return
    const effet = sort.effet
    if (effet.type === 'pacte' && this.pv <= this.stats.pvMax * (effet.cout + 0.02)) {
      this.texte('PV insuffisants', this.x, this.z, '#ff8a7a')
      return
    }
    if (this.mana < sort.mana) {
      this.texte('Mana insuffisant', this.x, this.z, '#7fb2ff')
      return
    }
    this.mana -= sort.mana
    this.recharges[sort.id] = sort.recharge
    const n = this.stats.sorts[sort.id] ?? 1
    const puissance = this.stats.puissance
    if (effet.type !== 'furtif') this.briserFurtivite()
    if (effet.type === 'zone') {
      const rayon = effet.rayon(n)
      this.anneau(rayon, sort.couleur)
      if (effet.ralentit)
        for (const m of this.monstres)
          if (m.vivant && Math.hypot(m.x - this.x, m.z - this.z) < rayon + m.rayon) m.ralenti = 3
      this.frapperArc(rayon, 360, effet.mult(n) * puissance)
      if (effet.soin) this.soigner(effet.soin(n))
    } else if (effet.type === 'cone') {
      this.anneau(1.6, sort.couleur)
      this.frapperArc(effet.portee, effet.arc, effet.mult(n) * puissance)
    } else if (effet.type === 'bond') {
      const [dx, dz] = this.direction2d()
      this.bond = {
        dx,
        dz,
        reste: 0.22,
        vitesse: effet.distance / 0.22,
        rayon: effet.rayon,
        mult: effet.mult ? effet.mult(n) * puissance : 0,
        couleur: sort.couleur,
      }
    } else if (effet.type === 'buff') {
      this.poserBuff(effet.buff, effet.duree, effet.valeur(n), sort.nom, sort.couleur)
      this.anneau(1.4, sort.couleur)
    } else if (effet.type === 'soin') {
      this.soigner(effet.valeur(n))
      if (effet.mana)
        this.mana = Math.min(this.stats.manaMax, this.mana + this.stats.manaMax * effet.mana)
      this.anneau(1.4, sort.couleur)
    } else if (effet.type === 'projectile') {
      this.tirer({ ...effet, mult: effet.mult(n) * puissance, couleur: sort.couleur })
    } else if (effet.type === 'transfert') {
      this.anneau(1, sort.couleur)
      const [dx, dz] = this.direction2d()
      for (let d = 0; d < effet.distance; d += 0.25) {
        if (bloque(this.lab, this.x + dx * 0.25, this.z + dz * 0.25, 0.38)) break
        this.x += dx * 0.25
        this.z += dz * 0.25
      }
      this.anneau(1.2, sort.couleur)
    } else if (effet.type === 'piege') {
      const maillage = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12),
        new THREE.MeshStandardMaterial({
          color: 0x3a2a1c,
          emissive: sort.couleur,
          emissiveIntensity: 0.7,
        }),
      )
      maillage.position.set(this.x, 0.05, this.z)
      this.monde.add(maillage)
      this.pieges.push({
        maillage,
        x: this.x,
        z: this.z,
        rayon: effet.rayon,
        degats: this.stats.degats * this.multiplicateurDegats() * effet.mult(n) * puissance,
        arme: 0.6,
        couleur: sort.couleur,
      })
    } else if (effet.type === 'furtif') {
      this.poserBuff('furtif', effet.duree(n), 1, sort.nom, sort.couleur)
      this.anneau(1.2, sort.couleur)
    } else if (effet.type === 'pacte') {
      const cout = this.stats.pvMax * effet.cout
      this.pv -= cout
      this.texte(`-${Math.round(cout)}`, this.x, this.z, '#b91c1c')
      this.poserBuff('degats', effet.duree, effet.valeur(n), sort.nom, sort.couleur)
      this.anneau(1.6, sort.couleur)
    } else if (effet.type === 'forme') {
      for (const [cle, valeur] of effet.buffs)
        this.poserBuff(cle, effet.duree, valeur(n), sort.nom, sort.couleur)
      this.poserBuff('forme', effet.duree, 1, sort.nom, sort.couleur)
      this.anneau(2.4, sort.couleur)
    }
  }

  boire(sorte: SortePotion, auto: boolean) {
    if (this.pause) return
    if (sorte !== 'attaque' && this.rechargesPotions[sorte] > 0) return
    if (sorte === 'vie' && this.pv >= this.stats.pvMax) return
    if (sorte === 'mana' && this.mana >= this.stats.manaMax) return
    const effet = this.config.rappels.boire(sorte, auto)
    if (!effet) {
      if (!auto) this.texte('Plus de potion', this.x, this.z, '#ff8a7a')
      return
    }
    if (effet.soin) {
      this.pv = Math.min(this.stats.pvMax, this.pv + effet.soin)
      this.texte(`+${Math.round(effet.soin)}`, this.x, this.z, '#8fe3a1')
      this.rechargesPotions.vie = 4
    }
    if (effet.mana) {
      this.mana = Math.min(this.stats.manaMax, this.mana + effet.mana)
      this.texte(`+${Math.round(effet.mana)} mana`, this.x, this.z, '#7fb2ff')
      this.rechargesPotions.mana = 4
    }
    if (effet.bonus) {
      this.poserBuff('potion', effet.duree ?? 30, effet.bonus / 100, 'Potion de force', '#f97316')
      this.texte(`+${effet.bonus} % dégâts`, this.x, this.z, '#f97316', 2.3)
    }
  }

  private interagir() {
    if (Math.hypot(this.autel.x - this.x, this.autel.z - this.z) < 2.2) {
      if (this.monstres.some((m) => m.source === 'boss' && m.vivant))
        this.config.rappels.message("Le boss garde encore l'autel.", 'mauvais')
      else this.config.rappels.autel()
      return
    }
    const coffre = this.tresors.find(
      (t) => !t.ouvert && Math.hypot(t.x - this.x, t.z - this.z) < 1.8,
    )
    if (coffre) {
      coffre.ouvert = true
      coffre.maillage.rotation.z = 0.4
      this.config.rappels.tresor(coffre.id)
      return
    }
    const cellule = versCellule(this.x, this.z)
    const cle = `${cellule.x},${cellule.y}`
    if (
      this.lab.culsDeSac.some((c) => c.x === cellule.x && c.y === cellule.y) &&
      !this.fouillees.has(cle)
    ) {
      this.fouillees.add(cle)
      this.config.rappels.fouille(cellule.x, cellule.y)
    }
  }

  private calculerBanniere() {
    if (Math.hypot(this.autel.x - this.x, this.autel.z - this.z) < 2.2)
      return 'Autel de sortie : E pour répondre ou déposer les items'
    if (this.tresors.some((t) => !t.ouvert && Math.hypot(t.x - this.x, t.z - this.z) < 1.8))
      return 'Coffre : E pour l’ouvrir'
    const boss = this.monstres.find((m) => m.source === 'boss' && m.vivant)
    if (boss && this.sceau() && Math.hypot(boss.x - this.x, boss.z - this.z) < 5)
      return 'Boss scellé : tuez d’abord les gardiens'
    const cellule = versCellule(this.x, this.z)
    if (
      this.lab.culsDeSac.some((c) => c.x === cellule.x && c.y === cellule.y) &&
      !this.fouillees.has(`${cellule.x},${cellule.y}`)
    )
      return 'Cul-de-sac : E pour fouiller'
    return ''
  }

  private etape(dt: number) {
    const avant = this.touches.has('avant') || (this.cam.gauche && this.cam.droit)
    const arriere = this.touches.has('arriere')
    const gauche = this.touches.has('gauche')
    const droite = this.touches.has('droite')
    if (!this.cam.droit) {
      const tourne = ((gauche ? 1 : 0) - (droite ? 1 : 0)) * 2.6 * dt
      if (tourne) {
        this.face += tourne
        if (!this.cam.gauche) this.cam.yaw += tourne
      }
    }
    if (this.bond) {
      const pas = this.bond.vitesse * dt
      this.deplacer(this.bond.dx * pas, this.bond.dz * pas)
      this.bond.reste -= dt
      if (this.bond.reste <= 0) {
        if (this.bond.rayon) {
          this.anneau(this.bond.rayon, this.bond.couleur)
          this.frapperArc(this.bond.rayon, 360, this.bond.mult)
        }
        this.bond = null
      }
    } else {
      const fx = -Math.sin(this.face)
      const fz = -Math.cos(this.face)
      let mx = 0
      let mz = 0
      if (avant) {
        mx += fx
        mz += fz
      }
      if (arriere) {
        mx -= fx
        mz -= fz
      }
      if (this.cam.droit) {
        if (droite) {
          mx += -fz
          mz += fx
        }
        if (gauche) {
          mx -= -fz
          mz -= fx
        }
      }
      this.hero?.animateur.marcher(Boolean(mx || mz))
      if (mx || mz) {
        const l = Math.hypot(mx, mz)
        const v = 5.2 * (arriere && !avant ? 0.6 : 1) * dt
        this.deplacer((mx / l) * v, (mz / l) * v)
      }
    }
    this.recharge1 = Math.max(0, this.recharge1 - dt)
    this.recharge2 = Math.max(0, this.recharge2 - dt)
    for (const cle in this.recharges)
      this.recharges[cle] = Math.max(0, (this.recharges[cle] ?? 0) - dt)
    this.rechargesPotions.vie = Math.max(0, this.rechargesPotions.vie - dt)
    this.rechargesPotions.mana = Math.max(0, this.rechargesPotions.mana - dt)
    for (const [cle, b] of this.buffs) {
      b.reste -= dt
      if (b.reste <= 0) this.buffs.delete(cle)
    }
    this.mana = Math.min(this.stats.manaMax, this.mana + this.stats.regenMana * dt)
    const continu = this.buff('soinContinu')
    if (continu)
      this.pv = Math.min(this.stats.pvMax, this.pv + ((this.stats.pvMax * continu) / 100) * dt)
    const auto = this.config.potionsAuto
    if (auto.vie.actif && (this.pv / this.stats.pvMax) * 100 < auto.vie.seuil)
      this.boire('vie', true)
    if (auto.mana.actif && (this.mana / this.stats.manaMax) * 100 < auto.mana.seuil)
      this.boire('mana', true)
    this.majProjectiles(dt)
    this.majMonstres(dt)
  }

  private deplacer(dx: number, dz: number) {
    if (!bloque(this.lab, this.x + dx, this.z, 0.38)) this.x += dx
    if (!bloque(this.lab, this.x, this.z + dz, 0.38)) this.z += dz
  }

  private majProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!
      p.x += p.dx * p.vitesse * dt
      p.z += p.dz * p.vitesse * dt
      p.vie -= dt
      p.maillage.position.set(p.x, 1.1, p.z)
      let fini = p.vie <= 0
      if (!fini && bloque(this.lab, p.x, p.z, 0.08)) {
        fini = true
        if (p.zone) this.exploser(p)
      }
      if (!fini) {
        for (const m of this.monstres) {
          if (!m.vivant || p.touches.has(m) || Math.hypot(m.x - p.x, m.z - p.z) >= m.rayon + 0.35)
            continue
          if (p.zone) {
            this.exploser(p)
            fini = true
            break
          }
          this.toucher(m, p.degats)
          p.touches.add(m)
          if (!p.perce) {
            fini = true
            break
          }
        }
      }
      if (fini) {
        this.monde.remove(p.maillage)
        ;(p.maillage.material as THREE.Material).dispose()
        this.projectiles.splice(i, 1)
      }
    }
    for (let i = this.pieges.length - 1; i >= 0; i--) {
      const piege = this.pieges[i]!
      piege.arme -= dt
      piege.maillage.rotation.y += dt * 2
      if (
        piege.arme <= 0 &&
        this.monstres.some(
          (m) => m.vivant && Math.hypot(m.x - piege.x, m.z - piege.z) < 1.3 + m.rayon,
        )
      ) {
        this.anneau(piege.rayon, piege.couleur, piege.x, piege.z)
        this.frapperZone(piege.x, piege.z, piege.rayon, piege.degats)
        this.monde.remove(piege.maillage)
        liberer(piege.maillage)
        this.pieges.splice(i, 1)
      }
    }
  }

  private exploser(p: Projectile) {
    this.anneau(p.zone, p.couleur, p.x, p.z)
    this.frapperZone(p.x, p.z, p.zone, p.degats)
  }

  private majMonstres(dt: number) {
    const cache = this.buff('furtif') > 0
    const sceau = this.sceau()
    for (const m of this.monstres) {
      if (!m.vivant) continue
      const ex = this.x - m.x
      const ez = this.z - m.z
      const d = Math.hypot(ex, ez)
      m.recharge = Math.max(0, m.recharge - dt)
      m.ralenti = Math.max(0, m.ralenti - dt)
      const fige = m.source === 'boss' && sceau
      const portee = m.source === 'monstre' ? 8 : m.source === 'sous_boss' ? 7 : 10
      const vitesse = m.vitesse * (m.ralenti > 0 ? 0.45 : 1)
      if (!fige && !cache && d < portee && d > m.rayon + 0.45) {
        const pas = vitesse * dt
        const dx = (ex / d) * pas
        const dz = (ez / d) * pas
        if (!bloque(this.lab, m.x + dx, m.z, m.rayon * 0.8)) m.x += dx
        if (!bloque(this.lab, m.x, m.z + dz, m.rayon * 0.8)) m.z += dz
      }
      if (!fige && !cache && d < m.rayon + 0.55 && m.recharge <= 0) {
        this.blesser(m.degats)
        m.recharge = 1.1
      }
      m.groupe.position.set(m.x, 0, m.z)
      if (m.personnalise) {
        if (d < portee && d > 0.01) m.corps.rotation.y = Math.atan2(-ex, -ez)
      } else m.corps.rotation.y += dt * (m.source === 'monstre' ? 1.5 : 0.8)
      const f = Math.max(0, m.pv / m.pvMax)
      m.barre.scale.x = Math.max(0.001, f)
      m.barre.position.x = -(1 - f) * 0.55
      m.barre.lookAt(this.camera.position)
      if (m.bouclier) {
        m.bouclier.visible = sceau
        m.bouclier.rotation.y += dt
      }
    }
  }

  private blesser(valeur: number) {
    if (this.invincible) {
      this.texte('Invincible', this.x, this.z, '#9fb4ff')
      return
    }
    const reel = degatsSubis(valeur, this.reductionTotale(), this.invincible)
    this.pv -= reel
    if (reel > 0) this.hero?.animateur.declencher('touche')
    this.texte(`-${Math.round(reel)}`, this.x, this.z, '#ff6b5e')
    if (this.pv <= 0) {
      this.pv = 0
      this.pause = true
      this.config.rappels.mort()
    }
  }

  private majCamera(dt: number) {
    if (this.cam.droit) this.face = this.cam.yaw
    this.cam.zoom = amortir(this.cam.zoom, this.cam.voulu, 10, dt)
    this.pivot.set(this.x, 1.6, this.z)
    const cp = Math.cos(this.cam.pitch)
    this.direction
      .set(Math.sin(this.cam.yaw) * cp, Math.sin(this.cam.pitch), Math.cos(this.cam.yaw) * cp)
      .normalize()
    const permis = this.collisionCamera(this.cam.zoom)
    this.cam.actuel = permis < this.cam.actuel ? permis : amortir(this.cam.actuel, permis, 6, dt)
    this.cam.premiere = this.cam.actuel < 0.35
    this.joueur.visible = !this.cam.premiere
    if (this.cam.premiere) {
      this.camera.position.copy(this.pivot)
      this.camera.lookAt(this.temp.copy(this.pivot).sub(this.direction))
    } else {
      this.camera.position.copy(this.pivot).addScaledVector(this.direction, this.cam.actuel)
      this.camera.lookAt(this.pivot)
    }
  }

  private collisionCamera(voulu: number) {
    if (!this.murs || !this.sol || voulu <= 0) return voulu
    const droite = new THREE.Vector3().crossVectors(this.direction, THREE.Object3D.DEFAULT_UP)
    if (droite.lengthSq() < 1e-6) droite.set(1, 0, 0)
    droite.normalize()
    const haut = new THREE.Vector3().crossVectors(droite, this.direction).normalize()
    let meilleur = voulu
    const origine = new THREE.Vector3()
    for (const [a, b] of [
      [0, 0],
      [0.2, 0],
      [-0.2, 0],
      [0, 0.2],
      [0, -0.2],
    ] as const) {
      origine.copy(this.pivot).addScaledVector(droite, a).addScaledVector(haut, b)
      this.rayonCamera.set(origine, this.direction)
      this.rayonCamera.far = voulu + 0.25
      const touche = this.rayonCamera.intersectObjects([this.murs, this.sol], false)[0]
      if (touche) meilleur = Math.min(meilleur, Math.max(0, touche.distance - 0.25))
    }
    return meilleur
  }

  private dessinerFondMini() {
    const c = this.fondMini.getContext('2d')
    if (!c) return
    const s = 150 / debutBloc(this.lab.taille)
    c.fillStyle = '#0c0809'
    c.fillRect(0, 0, 150, 150)
    c.fillStyle = '#3a2f33'
    this.lab.blocs.forEach((ligne, y) =>
      ligne.forEach(
        (ouvert, x) =>
          ouvert &&
          c.fillRect(debutBloc(x) * s, debutBloc(y) * s, largeurBloc(x) * s, largeurBloc(y) * s),
      ),
    )
  }

  private dessinerMini() {
    const c = this.carteMini.getContext('2d')
    if (!c) return
    const s = 150 / debutBloc(this.lab.taille)
    c.drawImage(this.fondMini, 0, 0)
    const point = (x: number, z: number, couleur: string, r: number) => {
      c.fillStyle = couleur
      c.beginPath()
      c.arc(x * s, z * s, r, 0, 7)
      c.fill()
    }
    for (const t of this.tresors) point(t.x, t.z, t.ouvert ? '#5a5060' : '#e0a84a', 2.4)
    for (const m of this.monstres)
      if (m.source !== 'monstre')
        point(
          m.x,
          m.z,
          m.vivant ? (m.source === 'boss' ? '#ff4136' : '#a970ff') : '#5a5060',
          m.source === 'boss' ? 4 : 3.2,
        )
    point(this.autel.x, this.autel.z, '#ff8a7a', 2)
    point(this.x, this.z, '#ffffff', 3)
  }

  private majVisuels(dt: number) {
    this.majCamera(dt)
    this.joueur.position.set(this.x, 0, this.z)
    this.joueur.rotation.y = this.face
    this.joueur.scale.setScalar(amortir(this.joueur.scale.x, this.buff('forme') ? 1.3 : 1, 8, dt))
    this.hero?.animateur.maj(dt)
    const aura = auraPour(this.stats.enchantArme)
    if (aura) {
      const pulsation = 0.85 + 0.15 * Math.sin(this.temps * 4)
      if (aura.couleur === 'eclat') {
        const c = new THREE.Color().setHSL((this.temps * 0.35) % 1, 1, 0.6)
        MATIERE_ARME.emissive.copy(c)
        this.aura.color.copy(c)
        this.personnage?.aura.couleur.copy(c)
      }
      MATIERE_ARME.emissiveIntensity = (0.5 + this.stats.enchantArme * 0.05) * pulsation
      if (this.personnage)
        this.personnage.aura.intensite.value = (0.5 + this.stats.enchantArme * 0.05) * pulsation
      this.aura.intensity = (0.6 + this.stats.enchantArme * 0.12) * pulsation
    }
    placerTorche(this.torche, this.x, this.z)
    for (let i = this.anneaux.length - 1; i >= 0; i--) {
      const a = this.anneaux[i]!
      a.reste -= dt
      const s = a.rayon * (1 - a.reste / 0.45) + 0.01
      a.maillage.scale.set(s, s, s)
      ;(a.maillage.material as THREE.MeshBasicMaterial).opacity = Math.max(0, a.reste / 0.45)
      if (a.reste <= 0) {
        this.scene.remove(a.maillage)
        ;(a.maillage.material as THREE.Material).dispose()
        this.anneaux.splice(i, 1)
      }
    }
    for (const t of this.tresors) if (!t.ouvert) t.maillage.rotation.y = Math.sin(this.temps) * 0.05
  }

  private majTextes(dt: number) {
    const w = this.config.conteneur.clientWidth
    const h = this.config.conteneur.clientHeight
    for (let i = this.textes.length - 1; i >= 0; i--) {
      const t = this.textes[i]!
      t.age += dt
      t.position.y += dt * 1.3
      this.temp.copy(t.position).project(this.camera)
      t.el.style.transform = `translate(${((this.temp.x + 1) / 2) * w}px,${((1 - this.temp.y) / 2) * h}px) translate(-50%,-50%)`
      t.el.style.opacity = String(Math.max(0, 1 - t.age))
      if (t.age > 1) {
        t.el.remove()
        this.textes.splice(i, 1)
      }
    }
  }

  private envoyerHud() {
    this.config.rappels.hud({
      pv: this.pv,
      pvMax: this.stats.pvMax,
      mana: this.mana,
      manaMax: this.stats.manaMax,
      recharges: { ...this.recharges },
      rechargesPotions: { ...this.rechargesPotions },
      buffs: [...new Map([...this.buffs.values()].map((b) => [b.nom, b])).values()].map((b) => ({
        nom: b.nom,
        couleur: b.couleur,
        restant: b.reste,
      })),
      banniere: this.banniere,
      sousBossRestants: this.monstres.filter((m) => m.source === 'sous_boss' && m.vivant).length,
      bossVivant: this.monstres.some((m) => m.source === 'boss' && m.vivant),
    })
  }

  private image(maintenant: number) {
    if (!this.actif) return
    const dt = Math.min(0.05, (maintenant - this.dernier) / 1000)
    this.dernier = maintenant
    this.temps += dt
    if (!this.pause) this.etape(dt)
    this.majVisuels(dt)
    this.rendu.render(this.scene, this.camera)
    this.majTextes(dt)
    this.horlogeHud += dt
    if (this.horlogeHud > 0.1) {
      this.horlogeHud = 0
      this.banniere = this.calculerBanniere()
      this.envoyerHud()
      this.dessinerMini()
    }
    this.boucle = requestAnimationFrame((t) => this.image(t))
  }

  ranimer() {
    this.pv = this.stats.pvMax
    this.mana = this.stats.manaMax
    const depart = this.lab.salles.find((s) => s.role === 'depart') ?? { x: 0, y: 0 }
    const p = versMonde(depart.x, depart.y)
    this.x = p.x
    this.z = p.z
    this.pause = false
  }

  detruire() {
    this.actif = false
    cancelAnimationFrame(this.boucle)
    this.observateur.disconnect()
    const toile = this.rendu.domElement
    toile.removeEventListener('mousedown', this.surBoutonBas)
    toile.removeEventListener('wheel', this.surMolette)
    toile.removeEventListener('contextmenu', this.sansMenu)
    toile.removeEventListener('pointerdown', this.surDoigtBas)
    toile.removeEventListener('pointermove', this.surDoigt)
    toile.removeEventListener('pointerup', this.surDoigtHaut)
    toile.removeEventListener('pointercancel', this.surDoigtHaut)
    window.removeEventListener('mousemove', this.surSouris)
    window.removeEventListener('mouseup', this.surBoutonHaut)
    window.removeEventListener('keydown', this.surToucheBas)
    window.removeEventListener('keyup', this.surToucheHaut)
    window.removeEventListener('blur', this.toutRelacher)
    this.deverrouiller()
    this.hero?.animateur.mixer.stopAllAction()
    if (this.personnage) libererPersonnage(this.personnage)
    liberer(this.scene)
    this.rendu.dispose()
    toile.remove()
    this.couche.remove()
    this.carteMini.remove()
  }
}
