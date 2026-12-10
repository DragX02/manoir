export type Classe = 'guerrier' | 'mage' | 'rodeur' | 'assassin' | 'healer' | 'demon'
export type Stat = 'force' | 'vitalite' | 'agilite' | 'intelligence' | 'chance'
export type SorteBuff =
  'degats' | 'vitesse' | 'volDeVie' | 'reduction' | 'soinContinu' | 'furtif' | 'forme'

export type Attaque = {
  nom: string
  type: 'melee' | 'projectile'
  portee: number
  arc: number
  multiplicateur: number
  recharge: number
  vitesse?: number
  zone?: number
  perce?: boolean
  critique?: number
  soin?: number
  couleur?: string
  taille?: number
}

export type Effet =
  | {
      type: 'zone'
      rayon: (n: number) => number
      mult: (n: number) => number
      ralentit?: boolean
      soin?: (n: number) => number
    }
  | { type: 'cone'; portee: number; arc: number; mult: (n: number) => number }
  | { type: 'bond'; distance: number; rayon: number; mult?: (n: number) => number }
  | { type: 'buff'; buff: SorteBuff; duree: number; valeur: (n: number) => number }
  | { type: 'soin'; valeur: (n: number) => number; mana?: number }
  | {
      type: 'projectile'
      vitesse: number
      mult: (n: number) => number
      zone?: number
      perce?: boolean
      nombre?: number
      ecart?: number
      taille?: number
    }
  | { type: 'transfert'; distance: number }
  | { type: 'piege'; rayon: number; mult: (n: number) => number }
  | { type: 'furtif'; duree: (n: number) => number }
  | { type: 'pacte'; cout: number; duree: number; valeur: (n: number) => number }
  | { type: 'forme'; duree: number; buffs: [SorteBuff, (n: number) => number][] }

export type Sort = {
  id: string
  nom: string
  abrege: string
  niveauRequis: number
  mana: number
  recharge: number
  description: string
  couleur: string
  effet: Effet
}

export type DefinitionClasse = {
  nom: string
  couleur: string
  role: string
  statPrincipale: Stat
  pv: number
  mana: number
  base: Record<Stat, number>
  corps: number
  cape: number
  volDeVie?: number
  critique?: number
  attaques: { principale: Attaque; secondaire: Attaque }
  sorts: Sort[]
}

export const STATS: { id: Stat; nom: string; effet: string }[] = [
  { id: 'force', nom: 'Force', effet: 'dégâts physiques' },
  { id: 'vitalite', nom: 'Vitalité', effet: 'PV max' },
  { id: 'agilite', nom: 'Agilité', effet: "vitesse d'attaque" },
  { id: 'intelligence', nom: 'Intelligence', effet: 'mana et magie' },
  { id: 'chance', nom: 'Chance', effet: 'critique' },
]

export const POINTS_PAR_NIVEAU = 5

const zone = (
  rayon: (n: number) => number,
  mult: (n: number) => number,
  extra: { ralentit?: boolean; soin?: (n: number) => number } = {},
): Effet => ({ type: 'zone', rayon, mult, ...extra })
const fixe = (v: number) => () => v

export const CLASSES: Record<Classe, DefinitionClasse> = {
  guerrier: {
    nom: 'Guerrier',
    couleur: '#e0533f',
    role: 'Corps à corps, très résistant',
    statPrincipale: 'force',
    pv: 120,
    mana: 45,
    base: { force: 3, vitalite: 3, agilite: 1, intelligence: 0, chance: 1 },
    corps: 0x8a8f99,
    cape: 0x6e1712,
    attaques: {
      principale: {
        nom: 'Frappe',
        type: 'melee',
        portee: 2.1,
        arc: 110,
        multiplicateur: 1,
        recharge: 0.6,
      },
      secondaire: {
        nom: 'Coup lourd',
        type: 'melee',
        portee: 2.7,
        arc: 170,
        multiplicateur: 1.9,
        recharge: 1.4,
      },
    },
    sorts: [
      {
        id: 'tourbillon',
        nom: 'Tourbillon',
        abrege: 'To',
        niveauRequis: 1,
        mana: 14,
        recharge: 6,
        description: 'Frappe tout autour de vous',
        couleur: '#e0a84a',
        effet: zone(
          (n) => 2.8 + 0.1 * n,
          (n) => 1.2 + 0.15 * n,
        ),
      },
      {
        id: 'charge',
        nom: 'Charge',
        abrege: 'Ch',
        niveauRequis: 1,
        mana: 12,
        recharge: 8,
        description: "Bond en avant, choc à l'arrivée",
        couleur: '#e0a84a',
        effet: { type: 'bond', distance: 5, rayon: 1.8, mult: (n) => 1 + 0.12 * n },
      },
      {
        id: 'cri',
        nom: 'Cri de guerre',
        abrege: 'Cr',
        niveauRequis: 2,
        mana: 18,
        recharge: 20,
        description: 'Dégâts augmentés pendant 10 s',
        couleur: '#e0a84a',
        effet: { type: 'buff', buff: 'degats', duree: 10, valeur: (n) => (15 + 3 * n) / 100 },
      },
      {
        id: 'onde',
        nom: 'Onde de choc',
        abrege: 'On',
        niveauRequis: 3,
        mana: 16,
        recharge: 7,
        description: 'Cône de 5 m devant vous',
        couleur: '#9fb4ff',
        effet: { type: 'cone', portee: 5, arc: 70, mult: (n) => 1.4 + 0.15 * n },
      },
      {
        id: 'soif',
        nom: 'Soif de sang',
        abrege: 'So',
        niveauRequis: 4,
        mana: 20,
        recharge: 22,
        description: 'Vol de vie pendant 10 s',
        couleur: '#e5484d',
        effet: { type: 'buff', buff: 'volDeVie', duree: 10, valeur: (n) => (10 + 2 * n) / 100 },
      },
      {
        id: 'rempart',
        nom: 'Rempart',
        abrege: 'Re',
        niveauRequis: 5,
        mana: 15,
        recharge: 18,
        description: 'Réduit les dégâts reçus pendant 6 s',
        couleur: '#9fb4ff',
        effet: { type: 'buff', buff: 'reduction', duree: 6, valeur: (n) => 25 + 3 * n },
      },
      {
        id: 'tellurique',
        nom: 'Frappe tellurique',
        abrege: 'Fr',
        niveauRequis: 6,
        mana: 32,
        recharge: 25,
        description: 'Grande zone autour de vous',
        couleur: '#f97316',
        effet: zone(fixe(4.5), (n) => 2.5 + 0.25 * n),
      },
    ],
  },
  mage: {
    nom: 'Mage',
    couleur: '#a78bfa',
    role: 'Magie à distance, zones et contrôle',
    statPrincipale: 'intelligence',
    pv: 70,
    mana: 95,
    base: { force: 0, vitalite: 1, agilite: 1, intelligence: 4, chance: 2 },
    corps: 0x3b2f6b,
    cape: 0x2a1f5c,
    attaques: {
      principale: {
        nom: 'Trait de feu',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 1,
        recharge: 0.7,
        vitesse: 16,
        couleur: '#ff7a2f',
      },
      secondaire: {
        nom: 'Boule de feu',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 1.6,
        recharge: 1.6,
        vitesse: 12,
        zone: 2.2,
        taille: 0.3,
        couleur: '#ff4d1a',
      },
    },
    sorts: [
      {
        id: 'nova',
        nom: 'Nova de givre',
        abrege: 'No',
        niveauRequis: 1,
        mana: 16,
        recharge: 8,
        description: 'Zone autour de vous, ralentit les ennemis',
        couleur: '#7dd3fc',
        effet: zone(fixe(3.2), (n) => 1.1 + 0.12 * n, { ralentit: true }),
      },
      {
        id: 'transfert',
        nom: 'Transfert',
        abrege: 'Tr',
        niveauRequis: 1,
        mana: 10,
        recharge: 7,
        description: "Téléportation de 6 m vers l'avant",
        couleur: '#a78bfa',
        effet: { type: 'transfert', distance: 6 },
      },
      {
        id: 'meteore',
        nom: 'Météore',
        abrege: 'Mé',
        niveauRequis: 2,
        mana: 24,
        recharge: 9,
        description: 'Projectile lent qui explose en zone',
        couleur: '#ff5a1f',
        effet: {
          type: 'projectile',
          vitesse: 10,
          zone: 3,
          taille: 0.32,
          mult: (n) => 2.2 + 0.2 * n,
        },
      },
      {
        id: 'bouclier',
        nom: 'Bouclier de mana',
        abrege: 'Bo',
        niveauRequis: 3,
        mana: 18,
        recharge: 20,
        description: 'Réduit les dégâts reçus pendant 8 s',
        couleur: '#a78bfa',
        effet: { type: 'buff', buff: 'reduction', duree: 8, valeur: (n) => 35 + 3 * n },
      },
      {
        id: 'arcanes',
        nom: 'Explosion des arcanes',
        abrege: 'Ar',
        niveauRequis: 4,
        mana: 18,
        recharge: 6,
        description: 'Cône de 5 m devant vous',
        couleur: '#c084fc',
        effet: { type: 'cone', portee: 5, arc: 80, mult: (n) => 1.5 + 0.15 * n },
      },
      {
        id: 'lance',
        nom: 'Lance de glace',
        abrege: 'La',
        niveauRequis: 5,
        mana: 20,
        recharge: 8,
        description: 'Projectile rapide qui traverse les ennemis',
        couleur: '#7dd3fc',
        effet: {
          type: 'projectile',
          vitesse: 26,
          perce: true,
          taille: 0.22,
          mult: (n) => 2 + 0.2 * n,
        },
      },
      {
        id: 'tempete',
        nom: 'Tempête de feu',
        abrege: 'Te',
        niveauRequis: 6,
        mana: 40,
        recharge: 25,
        description: 'Très grande zone autour de vous',
        couleur: '#f97316',
        effet: zone(fixe(5), (n) => 2.8 + 0.25 * n),
      },
    ],
  },
  rodeur: {
    nom: 'Rôdeur',
    couleur: '#a3e635',
    role: 'Arc, mobilité et pièges',
    statPrincipale: 'agilite',
    pv: 85,
    mana: 55,
    base: { force: 1, vitalite: 2, agilite: 4, intelligence: 0, chance: 2 },
    corps: 0x4a5a2f,
    cape: 0x2f4020,
    attaques: {
      principale: {
        nom: 'Flèche',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 0.95,
        recharge: 0.55,
        vitesse: 24,
        couleur: '#d9c27a',
      },
      secondaire: {
        nom: 'Tir chargé',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 1.8,
        recharge: 1.3,
        vitesse: 32,
        perce: true,
        couleur: '#f5e3a0',
      },
    },
    sorts: [
      {
        id: 'volee',
        nom: 'Volée',
        abrege: 'Vo',
        niveauRequis: 1,
        mana: 14,
        recharge: 6,
        description: '5 flèches en éventail',
        couleur: '#d9c27a',
        effet: {
          type: 'projectile',
          vitesse: 24,
          nombre: 5,
          ecart: 10,
          mult: (n) => 0.8 + 0.08 * n,
        },
      },
      {
        id: 'roulade',
        nom: 'Roulade',
        abrege: 'Ro',
        niveauRequis: 1,
        mana: 8,
        recharge: 6,
        description: 'Esquive rapide de 4,5 m',
        couleur: '#a3e635',
        effet: { type: 'bond', distance: 4.5, rayon: 0 },
      },
      {
        id: 'piege',
        nom: 'Piège explosif',
        abrege: 'Pi',
        niveauRequis: 2,
        mana: 14,
        recharge: 10,
        description: 'Explose quand un ennemi approche',
        couleur: '#f97316',
        effet: { type: 'piege', rayon: 2.5, mult: (n) => 2 + 0.2 * n },
      },
      {
        id: 'marque',
        nom: 'Marque du chasseur',
        abrege: 'Ma',
        niveauRequis: 3,
        mana: 18,
        recharge: 20,
        description: 'Dégâts augmentés pendant 10 s',
        couleur: '#a3e635',
        effet: { type: 'buff', buff: 'degats', duree: 10, valeur: (n) => (15 + 3 * n) / 100 },
      },
      {
        id: 'percant',
        nom: 'Tir perçant',
        abrege: 'Pe',
        niveauRequis: 4,
        mana: 16,
        recharge: 7,
        description: 'Flèche qui traverse les ennemis',
        couleur: '#f5e3a0',
        effet: {
          type: 'projectile',
          vitesse: 32,
          perce: true,
          taille: 0.18,
          mult: (n) => 1.8 + 0.18 * n,
        },
      },
      {
        id: 'instinct',
        nom: 'Instinct sauvage',
        abrege: 'In',
        niveauRequis: 5,
        mana: 18,
        recharge: 22,
        description: "Vitesse d'attaque augmentée pendant 8 s",
        couleur: '#22c55e',
        effet: { type: 'buff', buff: 'vitesse', duree: 8, valeur: (n) => (20 + 3 * n) / 100 },
      },
      {
        id: 'pluie',
        nom: 'Pluie de flèches',
        abrege: 'Pl',
        niveauRequis: 6,
        mana: 34,
        recharge: 25,
        description: 'Grande zone autour de vous',
        couleur: '#d9c27a',
        effet: zone(fixe(4.5), (n) => 2.4 + 0.22 * n),
      },
    ],
  },
  assassin: {
    nom: 'Assassin',
    couleur: '#94a3b8',
    role: 'Dagues, critiques et furtivité',
    statPrincipale: 'agilite',
    pv: 90,
    mana: 50,
    base: { force: 1, vitalite: 1, agilite: 4, intelligence: 0, chance: 3 },
    corps: 0x2a2a2e,
    cape: 0x151518,
    critique: 10,
    attaques: {
      principale: {
        nom: 'Coup de dague',
        type: 'melee',
        portee: 1.9,
        arc: 90,
        multiplicateur: 0.75,
        recharge: 0.38,
      },
      secondaire: {
        nom: 'Éviscération',
        type: 'melee',
        portee: 1.9,
        arc: 70,
        multiplicateur: 2.4,
        recharge: 1.2,
        critique: 25,
      },
    },
    sorts: [
      {
        id: 'ombre',
        nom: "Pas de l'ombre",
        abrege: 'Om',
        niveauRequis: 1,
        mana: 12,
        recharge: 7,
        description: "Bond en avant, frappe à l'arrivée",
        couleur: '#94a3b8',
        effet: { type: 'bond', distance: 5, rayon: 1.6, mult: (n) => 1.3 + 0.12 * n },
      },
      {
        id: 'lames',
        nom: 'Lames tournoyantes',
        abrege: 'La',
        niveauRequis: 1,
        mana: 14,
        recharge: 5,
        description: 'Frappe tout autour de vous',
        couleur: '#cbd5e1',
        effet: zone(fixe(2.4), (n) => 1.3 + 0.14 * n),
      },
      {
        id: 'poison',
        nom: 'Lames empoisonnées',
        abrege: 'Po',
        niveauRequis: 2,
        mana: 16,
        recharge: 18,
        description: 'Dégâts augmentés pendant 10 s',
        couleur: '#84cc16',
        effet: { type: 'buff', buff: 'degats', duree: 10, valeur: (n) => (20 + 3 * n) / 100 },
      },
      {
        id: 'evasion',
        nom: 'Évasion',
        abrege: 'Év',
        niveauRequis: 3,
        mana: 14,
        recharge: 20,
        description: 'Réduit fortement les dégâts reçus pendant 4 s',
        couleur: '#94a3b8',
        effet: { type: 'buff', buff: 'reduction', duree: 4, valeur: (n) => 60 + 3 * n },
      },
      {
        id: 'fatal',
        nom: 'Coup fatal',
        abrege: 'Co',
        niveauRequis: 4,
        mana: 22,
        recharge: 9,
        description: 'Frappe étroite et très puissante',
        couleur: '#e5484d',
        effet: { type: 'cone', portee: 2.4, arc: 60, mult: (n) => 3.5 + 0.3 * n },
      },
      {
        id: 'furtivite',
        nom: 'Furtivité',
        abrege: 'Fu',
        niveauRequis: 5,
        mana: 16,
        recharge: 20,
        description: 'Les monstres vous ignorent ; la frappe suivante est critique',
        couleur: '#64748b',
        effet: { type: 'furtif', duree: (n) => 4 + 0.3 * n },
      },
      {
        id: 'danse',
        nom: 'Danse des lames',
        abrege: 'Da',
        niveauRequis: 6,
        mana: 34,
        recharge: 24,
        description: 'Grande zone autour de vous',
        couleur: '#cbd5e1',
        effet: zone(fixe(3.6), (n) => 3 + 0.25 * n),
      },
    ],
  },
  healer: {
    nom: 'Soigneur',
    couleur: '#facc15',
    role: 'Soins, protection et lumière sacrée',
    statPrincipale: 'intelligence',
    pv: 95,
    mana: 85,
    base: { force: 0, vitalite: 3, agilite: 0, intelligence: 3, chance: 1 },
    corps: 0xd8cfb8,
    cape: 0xc9a227,
    attaques: {
      principale: {
        nom: 'Éclat sacré',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 0.85,
        recharge: 0.7,
        vitesse: 15,
        couleur: '#fff1a8',
      },
      secondaire: {
        nom: 'Châtiment',
        type: 'projectile',
        portee: 14,
        arc: 0,
        multiplicateur: 1.3,
        recharge: 1.5,
        vitesse: 14,
        zone: 1.8,
        soin: 4,
        couleur: '#ffe066',
      },
    },
    sorts: [
      {
        id: 'soin_rapide',
        nom: 'Soin rapide',
        abrege: 'So',
        niveauRequis: 1,
        mana: 16,
        recharge: 5,
        description: 'Rend une part de vos PV',
        couleur: '#fde68a',
        effet: { type: 'soin', valeur: (n) => 20 + 2 * n },
      },
      {
        id: 'lumiere',
        nom: 'Lumière sacrée',
        abrege: 'Lu',
        niveauRequis: 1,
        mana: 16,
        recharge: 7,
        description: 'Zone autour de vous, soigne un peu',
        couleur: '#fde68a',
        effet: zone(fixe(3), (n) => 1.2 + 0.12 * n, { soin: fixe(5) }),
      },
      {
        id: 'renovation',
        nom: 'Rénovation',
        abrege: 'Ré',
        niveauRequis: 2,
        mana: 18,
        recharge: 15,
        description: 'Soin sur la durée pendant 10 s',
        couleur: '#86efac',
        effet: { type: 'buff', buff: 'soinContinu', duree: 10, valeur: (n) => 3 + 0.4 * n },
      },
      {
        id: 'egide',
        nom: 'Égide sacrée',
        abrege: 'Ég',
        niveauRequis: 3,
        mana: 18,
        recharge: 20,
        description: 'Réduit les dégâts reçus pendant 6 s',
        couleur: '#fde68a',
        effet: { type: 'buff', buff: 'reduction', duree: 6, valeur: (n) => 40 + 3 * n },
      },
      {
        id: 'jugement',
        nom: 'Jugement',
        abrege: 'Ju',
        niveauRequis: 4,
        mana: 18,
        recharge: 7,
        description: 'Projectile sacré qui explose en zone',
        couleur: '#ffe066',
        effet: { type: 'projectile', vitesse: 18, zone: 2, taille: 0.26, mult: (n) => 2 + 0.2 * n },
      },
      {
        id: 'priere',
        nom: 'Prière',
        abrege: 'Pr',
        niveauRequis: 5,
        mana: 0,
        recharge: 30,
        description: 'Grand soin et 20 % de mana',
        couleur: '#fef3c7',
        effet: { type: 'soin', valeur: (n) => 35 + 3 * n, mana: 0.2 },
      },
      {
        id: 'colere',
        nom: 'Colère divine',
        abrege: 'Co',
        niveauRequis: 6,
        mana: 36,
        recharge: 25,
        description: 'Grande zone autour de vous',
        couleur: '#facc15',
        effet: zone(fixe(4.8), (n) => 2.6 + 0.24 * n),
      },
    ],
  },
  demon: {
    nom: 'Démon',
    couleur: '#ef4444',
    role: 'Corps à corps, feu infernal et vol de vie',
    statPrincipale: 'force',
    pv: 110,
    mana: 60,
    base: { force: 3, vitalite: 2, agilite: 1, intelligence: 2, chance: 0 },
    corps: 0x3a0d12,
    cape: 0x14040a,
    volDeVie: 0.06,
    attaques: {
      principale: {
        nom: 'Griffes',
        type: 'melee',
        portee: 2,
        arc: 100,
        multiplicateur: 0.9,
        recharge: 0.5,
      },
      secondaire: {
        nom: 'Souffle infernal',
        type: 'melee',
        portee: 4,
        arc: 60,
        multiplicateur: 1.5,
        recharge: 1.6,
        couleur: '#ff3b1f',
      },
    },
    sorts: [
      {
        id: 'frappe',
        nom: 'Frappe infernale',
        abrege: 'Fi',
        niveauRequis: 1,
        mana: 14,
        recharge: 6,
        description: 'Large frappe de feu devant vous',
        couleur: '#ff3b1f',
        effet: { type: 'cone', portee: 3, arc: 120, mult: (n) => 1.5 + 0.15 * n },
      },
      {
        id: 'bond',
        nom: 'Bond démoniaque',
        abrege: 'Bd',
        niveauRequis: 1,
        mana: 14,
        recharge: 9,
        description: "Saut en avant, explosion de feu à l'arrivée",
        couleur: '#ff3b1f',
        effet: { type: 'bond', distance: 6, rayon: 2.2, mult: (n) => 1.4 + 0.12 * n },
      },
      {
        id: 'pacte',
        nom: 'Pacte de sang',
        abrege: 'Pa',
        niveauRequis: 2,
        mana: 0,
        recharge: 20,
        description: 'Sacrifie 15 % des PV : dégâts fortement augmentés 10 s',
        couleur: '#b91c1c',
        effet: { type: 'pacte', cout: 0.15, duree: 10, valeur: (n) => (30 + 3 * n) / 100 },
      },
      {
        id: 'drain',
        nom: 'Drain de vie',
        abrege: 'Dr',
        niveauRequis: 3,
        mana: 18,
        recharge: 9,
        description: 'Zone autour de vous qui vous soigne',
        couleur: '#be123c',
        effet: zone(fixe(3.2), (n) => 1.2 + 0.12 * n, { soin: (n) => 8 + n }),
      },
      {
        id: 'peau',
        nom: 'Peau infernale',
        abrege: 'Pe',
        niveauRequis: 4,
        mana: 16,
        recharge: 18,
        description: 'Réduit les dégâts reçus pendant 6 s',
        couleur: '#f97316',
        effet: { type: 'buff', buff: 'reduction', duree: 6, valeur: (n) => 30 + 3 * n },
      },
      {
        id: 'forme',
        nom: 'Forme démoniaque',
        abrege: 'Fo',
        niveauRequis: 5,
        mana: 30,
        recharge: 40,
        description: '12 s : plus grand, plus fort, plus rapide, vol de vie',
        couleur: '#ef4444',
        effet: {
          type: 'forme',
          duree: 12,
          buffs: [
            ['degats', (n) => (25 + 3 * n) / 100],
            ['vitesse', (n) => (15 + 2 * n) / 100],
            ['volDeVie', (n) => (8 + n) / 100],
          ],
        },
      },
      {
        id: 'apocalypse',
        nom: 'Apocalypse',
        abrege: 'Ap',
        niveauRequis: 6,
        mana: 40,
        recharge: 28,
        description: 'Immense zone de feu autour de vous',
        couleur: '#ff2a1a',
        effet: zone(fixe(5.2), (n) => 3 + 0.28 * n),
      },
    ],
  },
}

export const ORDRE_CLASSES: Classe[] = ['guerrier', 'mage', 'rodeur', 'assassin', 'healer', 'demon']

export const AURAS: { min: number; max: number; nom: string; couleur: string }[] = [
  { min: 4, max: 6, nom: 'Bleu', couleur: '#3b82f6' },
  { min: 7, max: 9, nom: 'Violet', couleur: '#8b5cf6' },
  { min: 10, max: 12, nom: 'Rouge', couleur: '#ef4444' },
  { min: 13, max: 15, nom: 'Orange', couleur: '#f97316' },
  { min: 16, max: 18, nom: 'Jaune', couleur: '#facc15' },
  { min: 19, max: 19, nom: 'Blanc', couleur: '#ffffff' },
  { min: 20, max: 20, nom: 'Éclat unique', couleur: 'eclat' },
]

export function auraPour(enchant: number) {
  return AURAS.find((a) => enchant >= a.min && enchant <= a.max) ?? null
}

const CHANCES: Record<number, number> = {
  6: 0.8,
  7: 0.7,
  8: 0.6,
  9: 0.5,
  10: 0.42,
  11: 0.35,
  12: 0.29,
  13: 0.24,
  14: 0.2,
  15: 0.16,
  16: 0.13,
  17: 0.1,
  18: 0.08,
  19: 0.06,
  20: 0.04,
}

export function chanceEnchant(cible: number) {
  return cible <= 5 ? 1 : (CHANCES[cible] ?? 0)
}

export const RARETES: Record<string, { nom: string; couleur: string }> = {
  commun: { nom: 'Commun', couleur: '#cfcfcf' },
  rare: { nom: 'Rare', couleur: '#3b82f6' },
  epique: { nom: 'Épique', couleur: '#a855f7' },
  legendaire: { nom: 'Légendaire', couleur: '#f97316' },
}

export const MATIERES: Record<string, string> = {
  poudre_d_os: "Poudre d'os",
  cuir_tanne: 'Cuir tanné',
  encre_de_sang: 'Encre de sang',
  etoffe_runique: 'Étoffe runique',
  etoffe_spectrale: 'Étoffe spectrale',
  parchemin_arme: "Parchemin d'arme",
  parchemin_armure: "Parchemin d'armure",
  parchemin_identification: "Parchemin d'identification",
  parchemin_inconnu: 'Parchemin inconnu',
}

export const FORMULES: Record<string, Record<string, number>> = {
  parchemin_arme: { etoffe_runique: 1, poudre_d_os: 3, encre_de_sang: 1 },
  parchemin_armure: { etoffe_spectrale: 1, cuir_tanne: 3, encre_de_sang: 1 },
  parchemin_identification: { poudre_d_os: 1, encre_de_sang: 1 },
}

export function experienceRequise(niveau: number) {
  return Math.floor(100 * niveau ** 1.5)
}

export function niveauPour(experience: number) {
  let niveau = 1
  let reste = experience
  while (niveau < 60 && reste >= experienceRequise(niveau)) {
    reste -= experienceRequise(niveau)
    niveau++
  }
  return { niveau, dansNiveau: reste, pourNiveau: experienceRequise(niveau) }
}

export const EXPERIENCE_GAGNEE = { monstre: 22, sous_boss: 90, boss: 250 }
