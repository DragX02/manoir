import { CLASSES, type Classe, type Stat } from './regles'
import type { Objet, Profil } from './types'

export type StatsCombat = {
  niveau: number
  pvMax: number
  manaMax: number
  regenMana: number
  degats: number
  puissance: number
  critique: number
  vitesse: number
  reduction: number
  enchantArme: number
  volDeVie: number
  sorts: Record<string, number>
}

export function statTotale(profil: Profil, classe: Classe, stat: Stat) {
  return CLASSES[classe].base[stat] + (profil.stats[stat] ?? 0)
}

export function bonusEnchant(enchant: number) {
  return {
    vitesse: enchant >= 10 ? (enchant - 9) * 2 : 0,
    critique: enchant >= 13 ? (enchant - 12) * 1.5 : 0,
  }
}

export function calculerStats(
  profil: Profil,
  arme: Objet | null,
  armures: Objet | (Objet | null)[] | null,
): StatsCombat {
  const classe = profil.classe
  const def = CLASSES[classe]
  const s = (stat: Stat) => statTotale(profil, classe, stat)
  const enchant = arme?.enchant ?? 0
  const bonus = bonusEnchant(enchant)
  const liste = Array.isArray(armures) ? armures : [armures]
  const valeurArmure = liste.reduce((total, o) => total + (o?.stats.armure ?? 0), 0)
  return {
    niveau: profil.niveau,
    pvMax: def.pv + s('vitalite') * 12 + profil.niveau * 6,
    manaMax: def.mana + s('intelligence') * 8,
    regenMana: 1.5 + s('intelligence') * 0.25,
    degats: (arme?.stats.degats ?? 6) + s(def.statPrincipale) * 1.6,
    puissance: 1 + s(def.statPrincipale) * 0.03,
    critique: 5 + s('chance') * 1.2 + bonus.critique + (def.critique ?? 0),
    vitesse: 1 + (s('agilite') * 2.5 + bonus.vitesse) / 100,
    reduction: Math.min(70, (valeurArmure / (valeurArmure + 40)) * 100),
    enchantArme: enchant,
    volDeVie: def.volDeVie ?? 0,
    sorts: Object.fromEntries(def.sorts.map((sort) => [sort.id, profil.competences[sort.id] ?? 1])),
  }
}

export function degatsSubis(valeur: number, reduction: number, invincible: boolean) {
  if (invincible) return 0
  return Math.max(0, valeur * (1 - Math.min(85, reduction) / 100))
}
