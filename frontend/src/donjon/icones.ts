import { auraPour } from './regles'
import { identifie, type Entree } from './sac'

export type Forme =
  | 'epee'
  | 'hache'
  | 'masse'
  | 'baton'
  | 'tete'
  | 'torse'
  | 'mains'
  | 'jambes'
  | 'pieds'
  | 'potion'
  | 'parchemin'
  | 'poudre'
  | 'cuir'
  | 'encre'
  | 'etoffe'

export const METAL: Record<string, string> = {
  commun: '#b9bcc2',
  rare: '#6fa8ff',
  epique: '#c18cff',
  legendaire: '#ffb54a',
}

const ARMES: Forme[] = ['epee', 'hache', 'masse', 'baton']
const LIQUIDES = { vie: '#e0343f', mana: '#3b7bf0', attaque: '#f08a24' }
const SCEAUX: Record<string, string> = {
  parchemin_identification: '#27b36a',
  parchemin_arme: '#d23a3a',
  parchemin_armure: '#3a6fd2',
  parchemin_inconnu: '#77736c',
}
const MATIERES: Record<string, [Forme, string]> = {
  poudre_d_os: ['poudre', '#e9e2cf'],
  cuir_tanne: ['cuir', '#9a6a3c'],
  encre_de_sang: ['encre', '#9b1424'],
  etoffe_runique: ['etoffe', '#8a5cd6'],
  etoffe_spectrale: ['etoffe', '#56d4dc'],
}

export function empreinte(texte: string) {
  let h = 2166136261
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

export type Icone = {
  forme: Forme
  inconnu: boolean
  cadre: string
  matiere: string
  accent: string
  liquide: string
  aura: string | null
  enchant: number
  quantite: number
}

export function icone(entree: Entree): Icone {
  if (entree.genre === 'matiere') {
    const parchemin = entree.matiere.startsWith('parchemin_')
    const [forme, couleur] = parchemin
      ? (['parchemin', SCEAUX[entree.matiere] ?? '#77736c'] as [Forme, string])
      : (MATIERES[entree.matiere] ?? (['poudre', '#cfc7b4'] as [Forme, string]))
    return {
      forme,
      inconnu: entree.matiere === 'parchemin_inconnu',
      cadre: '#5b5248',
      matiere: couleur,
      accent: couleur,
      liquide: couleur,
      aura: null,
      enchant: 0,
      quantite: entree.quantite,
    }
  }
  const o = entree.objet
  const inconnu = !identifie(o)
  const h = empreinte(o.id)
  const forme: Forme =
    o.type === 'arme'
      ? ARMES[h % ARMES.length]!
      : o.type === 'potion'
        ? 'potion'
        : (o.emplacement ?? 'torse')
  return {
    forme,
    inconnu,
    cadre: METAL[o.rarete] ?? METAL.commun!,
    matiere: inconnu ? '#6b6660' : (METAL[o.rarete] ?? METAL.commun!),
    accent: inconnu ? '#4d4945' : `hsl(${h % 360} 65% 55%)`,
    liquide: inconnu ? '#5e5a52' : (LIQUIDES[o.sorte ?? 'vie'] ?? LIQUIDES.vie),
    aura: !inconnu && o.enchant > 0 ? (auraPour(o.enchant)?.couleur ?? null) : null,
    enchant: inconnu ? 0 : o.enchant,
    quantite: 1,
  }
}
