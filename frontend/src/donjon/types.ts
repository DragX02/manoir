import type { Classe, Stat } from './regles'

export type Vec3 = [number, number, number]

export type Piece = {
  forme: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'capsule'
  taille: Vec3
  position: Vec3
  rotation?: Vec3
  couleur: string
  metal?: number
  rugosite?: number
}

export type Asset = {
  nom: string
  type: string
  pieces: Piece[]
  point_attache?: Vec3
  emission?: string | null
}

export type Murs = { n: boolean; s: boolean; e: boolean; o: boolean }

export type Cellule = { x: number; y: number; murs: Murs }

export type Salle = {
  id: string
  x: number
  y: number
  role: 'depart' | 'sous_boss' | 'tresor' | 'boss'
  nom?: string
  description?: string
}

export type Palette = {
  principale: string
  secondaire: string
  accent: string
  sol: string
  murs: string
}

export type Carte = {
  largeur: number
  hauteur: number
  cellules: Cellule[][]
  salles: Salle[]
  palette: Palette
  theme: string
}

export type Quete = {
  titre: string
  intro: string
  boss: string
  enigme: string
  items_cles: string[]
}

export type Aura = { nom: string; couleur: string; unique: boolean }

export type Emplacement = 'tete' | 'torse' | 'mains' | 'jambes' | 'pieds'

export type Objet = {
  id: string
  type: 'arme' | 'armure' | 'potion'
  niveau: number
  rarete: string
  enchant: number
  nom: string
  description: string
  aura: Aura | null
  sorte?: 'vie' | 'mana' | 'attaque'
  emplacement?: Emplacement
  modele?: string
  depart?: boolean
  identifie?: boolean
  stats: {
    degats?: number
    armure?: number
    soin?: number
    mana?: number
    bonus_attaque_pct?: number
    duree_s?: number
  }
}

export type Inventaire = {
  objets: Objet[]
  matieres: Record<string, number>
  cases?: Record<string, number>
}

export type PotionAuto = { actif: boolean; seuil: number }

export type Personnage = {
  id: number
  pseudo: string
  classe: Classe
  niveau: number
  intro_vue: boolean
  apparence: Record<string, unknown>
  origine?: string
}

export type ListePersonnages = {
  personnages: Personnage[]
  max: number
  actif: number | null
  plafond?: number
  etages_reussis?: number
  etages_par_place?: number
}

export type Profil = {
  id: number
  pseudo: string
  intro_vue: boolean
  classe: Classe
  niveau: number
  experience: number
  dans_niveau: number
  pour_niveau: number
  stats: Partial<Record<Stat, number>>
  competences: Record<string, number>
  equipement: Partial<Record<'arme' | Emplacement, string>>
  potions_auto: { vie?: PotionAuto; mana?: PotionAuto }
  apparence: Record<string, unknown>
  origine?: string
}

export type Fin = { fin: 'redemption' | 'pacte' | 'evasion'; texte: string }

export type Histoire = {
  saison: number
  chapitre: number
  chapitres: number
  etape: string
  mystere: string
  chroniques: { etage: number; titre: string; resume: string }[]
  penchant: { misericorde: number; ambition: number }
  fin: Fin | null
  coupable?: string
}

export type NouvellePartie = {
  partie_id: string
  etage?: number
  theme?: string
  carte: Carte
  quete: Quete
  inventaire: Inventaire
  histoire?: Histoire | null
}

export type Option = 'a' | 'b'

export type Indice = {
  sous_boss: string
  texte: string
  item_cle: string
  dilemme?: string | null
  options?: Record<Option, string> | null
  choix_fait?: Option
}

export type ResultatChoix = {
  option: Option
  suite: string
  recompense: { matiere: string; quantite: number }
  penchant: Histoire['penchant'] | null
  inventaire: Inventaire
}

export type ResultatSortie = {
  sortie: boolean
  etage?: number
  etage_suivant?: number
  chronique?: string
  epilogue?: Fin
  coupable?: string
}

export type ResultatButin = {
  butin: (Objet | { type: 'materiau'; matiere: string; quantite: number })[]
  inventaire: Inventaire
}

export type ResultatEnchant = {
  reussi: boolean
  enchant: number
  chance: number
  inventaire: Inventaire
}
