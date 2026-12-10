<script setup lang="ts">
import '@/donjon/donjon.css'

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AttenteIA from '@/components/partie/AttenteIA.vue'
import InventaireJeu from '@/components/partie/InventaireJeu.vue'
import { Button } from '@/components/ui/button'
import { PHRASES_AUTEL, PHRASES_MONSTRES, messageErreurDonjon } from '@/donjon/attente'
import { calculerStats } from '@/donjon/combat'
import { ajouterButin } from '@/donjon/inventaire'
import { chargerModele, type ModeleClasse } from '@/donjon/personnage3d'
import {
  MoteurDonjon,
  type EffetPotion,
  type EtatHud,
  type SortePotion,
  type SourceMonstre,
} from '@/donjon/moteur'
import { CLASSES, MATIERES, RARETES } from '@/donjon/regles'
import type { Fin, Indice, Option } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import {
  abandonner,
  assetMonstre,
  boirePotion,
  creerPartie,
  demanderButin,
  choisirHistoire,
  demanderIndice,
  fouiller,
  sortir,
} from '@/lib/donjon'
import { useDonjonStore } from '@/stores/donjon'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const donjon = useDonjonStore()
const session = useSessionStore()
const partie = computed(() => donjon.partie)
const scene = ref<HTMLDivElement | null>(null)
const moteur = shallowRef<MoteurDonjon | null>(null)
const hud = ref<EtatHud | null>(null)
const journal = ref<{ id: number; texte: string; ton: string }[]>([])
const indices = ref<Indice[]>([])
const dialogue = ref<'' | 'autel' | 'mort' | 'victoire' | 'choix'>('')
type Dilemme = {
  salle_id: string
  sous_boss: string
  dilemme: string
  options: Record<Option, string>
}
const fileChoix = ref<Dilemme[]>([])
const choixCourant = ref<Dilemme | null>(null)
const suiteChoix = ref('')
const erreurChoix = ref('')
const envoiChoix = ref(false)
const chronique = ref('')
const epilogue = ref<{ fin: Fin; coupable: string } | null>(null)
const histoire = computed(() => partie.value?.histoire ?? null)
const reponse = ref('')
const messageAutel = ref('')
const modelesEnCours = ref(true)
const verification = ref(false)
const inventaire = ref(false)
const aide = ref(false)
const invincible = ref(false)
const boutonSac = ref<HTMLButtonElement | null>(null)
const descente = ref<'' | 'en_cours' | 'echec'>('')
const etage = computed(() => partie.value?.etage ?? 1)
const estAdmin = computed(() => !!session.utilisateur?.est_admin)
const auto = reactive({
  vie: donjon.profil?.potions_auto.vie ?? { actif: true, seuil: 35 },
  mana: donjon.profil?.potions_auto.mana ?? { actif: true, seuil: 25 },
})
let numero = 0

const classe = computed(() => (donjon.profil ? CLASSES[donjon.profil.classe] : null))
const itemsCles = computed(() => indices.value.map((i) => i.item_cle))
const tousLesItems = computed(
  () => !!partie.value && partie.value.quete.items_cles.every((i) => itemsCles.value.includes(i)),
)

function noter(texte: string, ton = 'info') {
  journal.value = [{ id: numero++, texte, ton }, ...journal.value].slice(0, 40)
}

function erreurDe(e: unknown, defaut: string) {
  return e instanceof ErreurApi ? messageErreurDonjon(e.statut, e.message, defaut) : defaut
}

function nomButin(b: {
  type: string
  nom?: string
  matiere?: string
  quantite?: number
  rarete?: string
  identifie?: boolean
}) {
  if (b.type === 'materiau') return `${b.quantite} ${MATIERES[b.matiere ?? ''] ?? b.matiere}`
  const nom = b.nom ?? b.type
  if (b.identifie !== false) return nom
  return `${nom} (${(RARETES[b.rarete ?? '']?.nom ?? b.rarete ?? '').toLowerCase()})`
}

async function recupererButin(source: SourceMonstre, niveau: number) {
  if (!partie.value) return
  try {
    const resultat = await demanderButin(partie.value.partie_id, source, niveau)
    donjon.inventaire = ajouterButin(donjon.inventaire, resultat.butin)
    for (const b of resultat.butin) {
      noter(`Butin : ${nomButin(b)}`, 'butin')
      moteur.value?.afficherAuJoueur(nomButin(b), '#d8c07a')
    }
  } catch (e) {
    noter(erreurDe(e, 'Le butin n’a pas pu être récupéré.'), 'mauvais')
  }
}

async function surMonstreTue(source: SourceMonstre, salleId: string | null) {
  const niveau = donjon.profil?.niveau ?? 1
  if (source === 'sous_boss' && salleId && partie.value) {
    try {
      const indice = await demanderIndice(partie.value.partie_id, salleId)
      indices.value = [...indices.value, indice]
      noter(
        `${indice.sous_boss} est vaincu. Indice : ${indice.texte} Item clé : ${indice.item_cle}.`,
        'bon',
      )
      if (indice.dilemme && indice.options && !indice.choix_fait) {
        fileChoix.value = [
          ...fileChoix.value,
          {
            salle_id: salleId,
            sous_boss: indice.sous_boss,
            dilemme: indice.dilemme,
            options: indice.options,
          },
        ]
        proposerChoix()
      }
    } catch (e) {
      noter(erreurDe(e, 'Indice introuvable.'), 'mauvais')
    }
  }
  if (source === 'boss')
    noter(`${partie.value?.quete.boss ?? 'Le boss'} s’effondre. L’autel attend ta réponse.`, 'bon')
  await recupererButin(source, niveau)
}

function surExperience(gain: number) {
  if (donjon.gagnerExperience(gain) && donjon.profil && donjon.stats) {
    noter(`Niveau ${donjon.profil.niveau} : places tes nouveaux points à la préparation.`, 'bon')
    moteur.value?.afficherAuJoueur(`NIVEAU ${donjon.profil.niveau}`, '#e0a84a')
    moteur.value?.majStats(donjon.stats)
    sauverProgression()
  }
}

async function sauverProgression() {
  try {
    await donjon.sauver()
  } catch (e) {
    noter(erreurDe(e, 'Progression non sauvegardée.'), 'mauvais')
  }
}

function surBoire(sorte: SortePotion, automatique: boolean): EffetPotion | null {
  const potion = donjon.potions[sorte][0]
  if (!potion) return null
  donjon.inventaire = {
    ...donjon.inventaire,
    objets: donjon.inventaire.objets.filter((o) => o.id !== potion.id),
  }
  boirePotion(potion.id).catch(() =>
    noter('La potion bue n’a pas été retirée du sac sur le serveur.', 'mauvais'),
  )
  if (automatique) noter(`${potion.nom} bue automatiquement.`)
  if (sorte === 'vie') return { soin: potion.stats.soin ?? 40 }
  if (sorte === 'mana') return { mana: potion.stats.mana ?? 30 }
  return { bonus: potion.stats.bonus_attaque_pct ?? 10, duree: potion.stats.duree_s ?? 30 }
}

async function surFouille(x: number, y: number) {
  if (!partie.value) return
  try {
    const trouve = await fouiller(partie.value.partie_id, x, y)
    if (trouve.vide) noter('Rien dans ce recoin.')
    else {
      noter(`Trouvé : ${MATIERES[trouve.etoffe ?? ''] ?? trouve.etoffe}.`, 'butin')
      moteur.value?.afficherAuJoueur(MATIERES[trouve.etoffe ?? ''] ?? 'Étoffe', '#d8c07a')
      donjon.inventaire = {
        ...donjon.inventaire,
        matieres: {
          ...donjon.inventaire.matieres,
          [trouve.etoffe ?? '']: (donjon.inventaire.matieres[trouve.etoffe ?? ''] ?? 0) + 1,
        },
      }
    }
  } catch (e) {
    noter(erreurDe(e, 'Fouille impossible.'), 'mauvais')
  }
}

function majPause() {
  if (moteur.value)
    moteur.value.pause = !!dialogue.value || inventaire.value || modelesEnCours.value
}

function proposerChoix() {
  if (dialogue.value || !fileChoix.value.length) return
  choixCourant.value = fileChoix.value[0]!
  fileChoix.value = fileChoix.value.slice(1)
  suiteChoix.value = ''
  erreurChoix.value = ''
  ouvrirDialogue('choix')
  nextTick(() => document.querySelector<HTMLElement>('[data-option="a"]')?.focus())
}

async function choisir(option: Option) {
  const courant = choixCourant.value
  if (!partie.value || !courant || envoiChoix.value) return
  envoiChoix.value = true
  erreurChoix.value = ''
  try {
    const r = await choisirHistoire(partie.value.partie_id, courant.salle_id, option)
    donjon.inventaire = ajouterButin(donjon.inventaire, [{ type: 'materiau', ...r.recompense }])
    suiteChoix.value = r.suite
    const gain = `${r.recompense.quantite} ${MATIERES[r.recompense.matiere] ?? r.recompense.matiere}`
    noter(`${courant.options[option]} : ${r.suite} (+${gain})`, option === 'a' ? 'bon' : 'butin')
    if (partie.value.histoire && r.penchant) partie.value.histoire.penchant = r.penchant
  } catch (e) {
    erreurChoix.value = erreurDe(e, 'Le choix n’a pas pu être enregistré.')
  } finally {
    envoiChoix.value = false
  }
  nextTick(() =>
    document
      .querySelector<HTMLElement>(suiteChoix.value ? '[data-continuer]' : '[data-option="a"]')
      ?.focus(),
  )
}

function continuerApresChoix() {
  choixCourant.value = null
  fermerDialogue()
}

function ouvrirDialogue(nom: 'autel' | 'mort' | 'victoire' | 'choix') {
  dialogue.value = nom
  inventaire.value = false
  majPause()
}

function fermerDialogue() {
  dialogue.value = ''
  majPause()
  proposerChoix()
}

function basculerInventaire() {
  if (dialogue.value) return
  inventaire.value = !inventaire.value
  majPause()
  if (!inventaire.value) nextTick(() => boutonSac.value?.focus())
}

async function surEquipement() {
  if (donjon.stats) moteur.value?.majStats(donjon.stats)
  moteur.value?.changerTenue(donjon.tenue)
  await sauverProgression()
}

function surTouche(e: KeyboardEvent) {
  const cible = e.target instanceof HTMLElement ? e.target : null
  if (cible?.closest('input, textarea, select')) return
  if (e.code === 'KeyB') {
    e.preventDefault()
    basculerInventaire()
  } else if (e.key === 'Escape' && inventaire.value) basculerInventaire()
}

async function repondre(items: boolean) {
  if (!partie.value || verification.value) return
  messageAutel.value = ''
  verification.value = true
  try {
    const resultat = await sortir(
      partie.value.partie_id,
      items ? { items: itemsCles.value } : { reponse: reponse.value },
    )
    if (resultat.sortie) {
      dialogue.value = 'victoire'
      chronique.value = resultat.chronique ?? ''
      await sauverProgression()
      if (resultat.epilogue) {
        epilogue.value = { fin: resultat.epilogue, coupable: resultat.coupable ?? '' }
        return
      }
      await descendre()
    } else
      messageAutel.value = items
        ? 'Les items ne suffisent pas à ouvrir la porte.'
        : 'L’autel reste froid. Ce n’est pas le bon mot.'
  } catch (e) {
    messageAutel.value = erreurDe(e, 'L’autel ne répond pas.')
  } finally {
    verification.value = false
  }
}

async function descendre() {
  const actuelle = partie.value
  if (!actuelle) return
  descente.value = 'en_cours'
  try {
    const suivante = await creerPartie(actuelle.theme ?? 'Crypte', actuelle.partie_id)
    if (route.name !== 'donjon-partie' || donjon.partie?.partie_id !== actuelle.partie_id) return
    donjon.partie = suivante
    donjon.inventaire = suivante.inventaire
    await router.replace({ name: 'donjon-partie', params: { id: suivante.partie_id } })
  } catch (e) {
    descente.value = 'echec'
    messageAutel.value = erreurDe(e, 'Le portail vers l’étage suivant ne s’ouvre pas.')
  }
}

function basculerInvincible() {
  if (!estAdmin.value) return
  invincible.value = !invincible.value
  if (moteur.value) moteur.value.invincible = invincible.value
  noter(invincible.value ? 'Mode admin : invincible.' : 'Mode admin : vulnérable.')
}

function vaincreTout() {
  if (estAdmin.value) moteur.value?.vaincreGardiensEtBoss()
}

function allerAutel() {
  if (estAdmin.value) moteur.value?.allerAutel()
}

function ranimer() {
  moteur.value?.ranimer()
  dialogue.value = ''
  noter('Tu te relèves à l’entrée du donjon.', 'mauvais')
  proposerChoix()
}

async function quitter(abandon: boolean) {
  if (abandon && partie.value) await abandonner(partie.value.partie_id).catch(() => null)
  await sauverProgression()
  donjon.partie = null
  router.push({ name: 'donjon' })
}

function basculerAuto(sorte: 'vie' | 'mana') {
  auto[sorte] = { ...auto[sorte], actif: !auto[sorte].actif }
  moteur.value?.majPotionsAuto({ vie: auto.vie, mana: auto.mana })
  noter(
    `Potion de ${sorte} : ${auto[sorte].actif ? `automatique sous ${auto[sorte].seuil} %` : 'manuelle'}.`,
  )
}

async function chargerModeles() {
  const p = partie.value
  if (!p) return
  if (moteur.value) moteur.value.pause = true
  const demandes: [SourceMonstre, string, number][] = [
    ['monstre', `Serviteur de ${p.quete.boss}`, 1.2],
    ['sous_boss', p.carte.salles.find((s) => s.role === 'sous_boss')?.nom ?? 'Gardien', 2.1],
    ['boss', p.quete.boss, 3.1],
  ]
  await Promise.all(
    demandes.map(async ([source, nom, taille]) => {
      try {
        const { asset } = await assetMonstre(p.partie_id, nom.slice(0, 60), taille)
        moteur.value?.remplacerModele(source, asset)
      } catch {
        noter(`Le modèle de « ${nom} » n’a pas pu être généré : forme par défaut.`)
      }
    }),
  )
  modelesEnCours.value = false
  majPause()
}

async function demarrer() {
  if (!donjon.profil) await donjon.charger()
  const p = partie.value
  if (!p || p.partie_id !== route.params.id || !scene.value || !donjon.profil || !donjon.stats) {
    router.replace({ name: 'donjon' })
    return
  }
  let modele: ModeleClasse | null = null
  try {
    modele = await chargerModele(donjon.profil.classe)
  } catch {
    noter('Le modèle 3D du héros n’a pas pu être chargé : forme simplifiée.')
  }
  if (!scene.value || !donjon.profil || !donjon.apparence) return
  moteur.value = new MoteurDonjon({
    conteneur: scene.value,
    carte: p.carte,
    classe: donjon.profil.classe,
    graine: donjon.profil.id,
    etage: p.etage ?? 1,
    personnage: modele ? { modele, apparence: donjon.apparence, tenue: donjon.tenue } : undefined,
    stats: calculerStats(donjon.profil, donjon.arme, Object.values(donjon.armures)),
    potionsAuto: { vie: auto.vie, mana: auto.mana },
    rappels: {
      hud: (etat) => (hud.value = etat),
      monstreTue: surMonstreTue,
      experience: surExperience,
      autel: () => ouvrirDialogue('autel'),
      fouille: surFouille,
      tresor: () => recupererButin('monstre', (donjon.profil?.niveau ?? 1) + 1),
      mort: () => ouvrirDialogue('mort'),
      boire: surBoire,
      message: noter,
    },
  })
  moteur.value.invincible = estAdmin.value && invincible.value
  noter(etage.value > 1 ? `Étage ${etage.value}. ${p.quete.intro}` : p.quete.intro, 'info')
  chargerModeles()
}

onMounted(() => {
  window.addEventListener('keydown', surTouche)
  demarrer()
})

watch(
  () => route.params.id,
  (id, ancien) => {
    if (!id || id === ancien) return
    moteur.value?.detruire()
    moteur.value = null
    hud.value = null
    indices.value = []
    dialogue.value = ''
    fileChoix.value = []
    choixCourant.value = null
    chronique.value = ''
    epilogue.value = null
    descente.value = ''
    reponse.value = ''
    messageAutel.value = ''
    inventaire.value = false
    modelesEnCours.value = true
    demarrer()
  },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', surTouche)
  moteur.value?.detruire()
})

const pourcent = (a: number, b: number) => `${Math.max(0, Math.min(100, (a / (b || 1)) * 100))}%`
</script>

<template>
  <main v-if="partie && classe" class="donjon donjon-plein">
    <section class="contents">
      <div ref="scene" class="donjon-scene">
        <div v-if="modelesEnCours" class="donjon-attente">
          <AttenteIA effet="bougies" titre="Les monstres arrivent…" :phrases="PHRASES_MONSTRES" />
        </div>
        <div v-if="hud" class="donjon-hud">
          <div class="donjon-barre donjon-pv">
            <i :style="{ width: pourcent(hud.pv, hud.pvMax) }" />
            <span>PV {{ Math.ceil(hud.pv) }} / {{ Math.round(hud.pvMax) }}</span>
          </div>
          <div class="donjon-barre donjon-mana">
            <i :style="{ width: pourcent(hud.mana, hud.manaMax) }" />
            <span>Mana {{ Math.floor(hud.mana) }} / {{ Math.round(hud.manaMax) }}</span>
          </div>
          <div v-if="donjon.profil" class="donjon-barre donjon-xp">
            <i :style="{ width: pourcent(donjon.profil.dans_niveau, donjon.profil.pour_niveau) }" />
          </div>
          <div class="flex flex-wrap gap-1">
            <span
              v-for="b in hud.buffs"
              :key="b.nom"
              class="donjon-effet"
              :style="{ borderColor: b.couleur }"
            >
              {{ b.nom }} {{ Math.ceil(b.restant) }} s
            </span>
          </div>
        </div>
        <div v-if="hud?.banniere" class="donjon-banniere">{{ hud.banniere }}</div>

        <aside class="donjon-quetes" aria-labelledby="titre-quete">
          <p class="text-xs tracking-wide text-amber-300 uppercase" data-testid="etage">
            Étage {{ etage }}
            <template v-if="histoire">
              · Chapitre {{ histoire.chapitre }}/{{ histoire.chapitres }}</template
            >
          </p>
          <h2 id="titre-quete" class="font-semibold">{{ partie.quete.titre }}</h2>
          <p v-if="histoire" class="text-xs text-muted-foreground" data-testid="chapitre">
            {{ histoire.etape }} — <span class="italic">{{ histoire.mystere }}</span>
          </p>
          <p class="text-xs text-muted-foreground">
            Gardiens restants : {{ hud?.sousBossRestants ?? '…' }} · Boss :
            {{ hud?.bossVivant === false ? 'vaincu' : partie.quete.boss }}
          </p>
          <ul class="flex flex-col gap-1.5 text-xs" aria-label="Items clés">
            <li
              v-for="item in partie.quete.items_cles"
              :key="item"
              class="rounded-md border px-2 py-1"
              :class="itemsCles.includes(item) ? 'border-amber-500' : 'opacity-70'"
            >
              <strong>{{ item }}</strong>
              <span class="block text-muted-foreground">
                {{ indices.find((i) => i.item_cle === item)?.texte ?? 'Gardé par un sous-boss.' }}
              </span>
            </li>
          </ul>
          <Button size="sm" variant="outline" @click="quitter(true)">Quitter le donjon</Button>
        </aside>

        <ol class="donjon-journal" aria-live="polite" aria-label="Journal">
          <li v-for="ligne in journal.slice(0, 6)" :key="ligne.id" :class="`ton-${ligne.ton}`">
            {{ ligne.texte }}
          </li>
        </ol>

        <button
          ref="boutonSac"
          type="button"
          class="donjon-sac"
          aria-label="Inventaire (B)"
          :aria-expanded="inventaire"
          @click="basculerInventaire"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="size-7">
            <path
              d="M8 7V6a4 4 0 0 1 8 0v1h2.2a1 1 0 0 1 1 .9l1.3 12a1 1 0 0 1-1 1.1H4.5a1 1 0 0 1-1-1.1l1.3-12a1 1 0 0 1 1-.9H8Zm2 0h4V6a2 2 0 0 0-4 0v1Z"
              fill="currentColor"
            />
          </svg>
          <span class="touche">B</span>
          <span class="compte">{{ donjon.inventaire.objets.length }}</span>
        </button>

        <button
          type="button"
          class="donjon-aide"
          aria-label="Commandes"
          :aria-expanded="aide"
          @click="aide = !aide"
        >
          ?
        </button>
        <p v-if="aide" class="donjon-aide-texte" role="note">
          Clic gauche maintenu : caméra · clic droit maintenu : caméra et personnage · les deux :
          avancer · molette : zoom · clic simple : attaques · Z/S avancer, Q/D tourner · 1 à 9 sorts
          · R T G potions · E agir · B inventaire
        </p>
        <div
          v-if="estAdmin && aide"
          class="donjon-admin"
          role="group"
          aria-label="Outils d’administration"
        >
          <Button
            size="sm"
            :variant="invincible ? 'default' : 'outline'"
            @click="basculerInvincible"
          >
            {{ invincible ? 'Invincible : oui' : 'Invincible : non' }}
          </Button>
          <Button size="sm" variant="outline" @click="vaincreTout">Vaincre gardiens et boss</Button>
          <Button size="sm" variant="outline" @click="allerAutel">Aller à l’autel</Button>
        </div>

        <div class="donjon-actions" role="toolbar" aria-label="Barre d’actions">
          <button
            v-for="i in 9"
            :key="i"
            type="button"
            class="donjon-case"
            :class="{
              eteinte:
                !classe.sorts[i - 1] ||
                (donjon.profil?.niveau ?? 1) < (classe.sorts[i - 1]?.niveauRequis ?? 99) ||
                (hud?.mana ?? 0) < (classe.sorts[i - 1]?.mana ?? 0),
            }"
            :disabled="!classe.sorts[i - 1]"
            :title="
              classe.sorts[i - 1]
                ? `${classe.sorts[i - 1]!.nom} · ${classe.sorts[i - 1]!.mana} mana · ${classe.sorts[i - 1]!.recharge} s`
                : 'Emplacement libre'
            "
            @click="moteur?.lancerSort(i - 1)"
          >
            <span class="touche">{{ i }}</span>
            <span class="abrege">{{ classe.sorts[i - 1]?.abrege }}</span>
            <i
              v-if="classe.sorts[i - 1] && hud"
              class="recharge"
              :style="{
                height: pourcent(
                  hud.recharges[classe.sorts[i - 1]!.id] ?? 0,
                  classe.sorts[i - 1]!.recharge,
                ),
              }"
            />
          </button>
          <span class="w-3" />
          <button
            v-for="[sorte, touche, couleur] in [
              ['vie', 'R', '#e5484d'],
              ['mana', 'T', '#3b82f6'],
              ['attaque', 'G', '#f97316'],
            ] as const"
            :key="sorte"
            type="button"
            class="donjon-case potion"
            :class="{ eteinte: !donjon.potions[sorte].length }"
            :style="{ borderColor: couleur }"
            :title="
              sorte === 'attaque'
                ? 'Potion d’attaque'
                : `Potion de ${sorte} · clic droit : automatique`
            "
            @click="moteur?.boire(sorte, false)"
            @contextmenu.prevent="sorte !== 'attaque' && basculerAuto(sorte)"
          >
            <span class="touche">{{ touche }}</span>
            <span class="abrege" :style="{ color: couleur }">{{
              sorte === 'vie' ? 'PV' : sorte === 'mana' ? 'PM' : 'At'
            }}</span>
            <span class="compte">{{ donjon.potions[sorte].length }}</span>
            <span v-if="sorte !== 'attaque' && auto[sorte].actif" class="auto">auto</span>
            <i
              v-if="sorte !== 'attaque' && hud"
              class="recharge"
              :style="{ height: pourcent(hud.rechargesPotions[sorte], 4) }"
            />
          </button>
        </div>
      </div>
    </section>

    <InventaireJeu v-if="inventaire" @fermer="basculerInventaire" @equipement="surEquipement" />

    <div v-if="dialogue" class="donjon-dialogue" role="dialog" aria-modal="true">
      <div class="donjon-boite">
        <template v-if="dialogue === 'autel'">
          <h2 class="text-xl font-semibold">L’autel de sortie</h2>
          <p class="italic">« {{ partie.quete.enigme }} »</p>
          <input
            v-model="reponse"
            maxlength="60"
            aria-label="Ta réponse"
            class="h-11 w-full rounded-md border bg-background px-3 text-base"
            @keydown.enter="repondre(false)"
          />
          <AttenteIA
            v-if="verification"
            effet="bougies"
            titre="L’autel délibère…"
            :phrases="PHRASES_AUTEL"
          />
          <div v-else class="flex flex-wrap gap-2">
            <Button :disabled="!reponse.trim()" @click="repondre(false)">Répondre</Button>
            <Button variant="outline" :disabled="!tousLesItems" @click="repondre(true)"
              >Déposer les items clés</Button
            >
            <Button variant="ghost" @click="fermerDialogue">Fermer</Button>
          </div>
          <p v-if="messageAutel" role="alert" class="text-destructive">{{ messageAutel }}</p>
        </template>
        <template v-else-if="dialogue === 'mort'">
          <h2 class="text-xl font-semibold">Tu es tombé</h2>
          <p>
            Ici, si tu meurs, tu meurs… presque. Tu peux te relever à l’entrée ou quitter le donjon.
          </p>
          <div class="flex gap-2">
            <Button @click="ranimer">Se relever à l’entrée</Button>
            <Button variant="outline" @click="quitter(true)">Quitter</Button>
          </div>
        </template>
        <template v-else-if="dialogue === 'choix' && choixCourant">
          <h2 class="text-xl font-semibold">{{ choixCourant.sous_boss }} est à ta merci</h2>
          <p>{{ choixCourant.dilemme }}</p>
          <template v-if="!suiteChoix">
            <div class="grid gap-2 sm:grid-cols-2">
              <Button data-option="a" :disabled="envoiChoix" @click="choisir('a')">
                {{ choixCourant.options.a }}
              </Button>
              <Button
                data-option="b"
                variant="outline"
                :disabled="envoiChoix"
                @click="choisir('b')"
              >
                {{ choixCourant.options.b }}
              </Button>
            </div>
            <p v-if="erreurChoix" role="alert" class="text-sm text-destructive">
              {{ erreurChoix }}
              <button type="button" class="ml-2 underline" @click="continuerApresChoix">
                Passer
              </button>
            </p>
            <p class="text-xs text-muted-foreground">
              Clémence : un parchemin d’identification. Ambition : de l’encre de sang. Tes choix
              changent la suite de l’histoire et sa fin.
            </p>
          </template>
          <template v-else>
            <p class="italic" role="status">{{ suiteChoix }}</p>
            <Button data-continuer @click="continuerApresChoix">Continuer</Button>
          </template>
        </template>
        <template v-else-if="epilogue">
          <h2 class="text-xl font-semibold">Le portail s’ouvre</h2>
          <p class="text-sm text-amber-300" data-testid="coupable">
            Le coupable : {{ epilogue.coupable }}
          </p>
          <p class="italic" data-testid="epilogue">{{ epilogue.fin.texte }}</p>
          <AttenteIA
            v-if="descente === 'en_cours'"
            effet="bougies"
            :titre="`Une nouvelle saison commence à l’étage ${etage + 1}…`"
            :phrases="PHRASES_AUTEL"
          />
          <p v-if="descente === 'echec'" role="alert" class="text-destructive">
            {{ messageAutel }}
          </p>
          <div v-if="descente !== 'en_cours'" class="flex flex-wrap gap-2">
            <Button @click="descendre">Descendre plus profond</Button>
            <Button variant="outline" @click="quitter(false)">Remonter à la préparation</Button>
          </div>
        </template>
        <template v-else>
          <h2 class="text-xl font-semibold">Étage {{ etage }} réussi</h2>
          <p v-if="chronique" class="text-sm text-muted-foreground" data-testid="chronique">
            {{ chronique }}
          </p>
          <AttenteIA
            v-if="descente === 'en_cours'"
            effet="bougies"
            :titre="`Le portail t’emmène à l’étage ${etage + 1}…`"
            :phrases="PHRASES_AUTEL"
          />
          <template v-if="descente === 'echec'">
            <p role="alert" class="text-destructive">{{ messageAutel }}</p>
            <Button @click="descendre">Réessayer la descente</Button>
          </template>
          <p>Ton butin et ton expérience sont sauvegardés.</p>
          <Button variant="outline" @click="quitter(false)">Remonter à la préparation</Button>
        </template>
      </div>
    </div>
  </main>
</template>
