import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import { familles, offres, progression, typesEnigmes } from '@/data/produit'
import { monterAvecRouteur, trouverLien } from '@/test/outils'

import AvertissementsSection from '../AvertissementsSection.vue'
import CommentCaMarcheSection from '../CommentCaMarcheSection.vue'
import EnigmesSection from '../EnigmesSection.vue'
import ProgressionSection from '../ProgressionSection.vue'
import TarifsSection from '../TarifsSection.vue'

const progressionInitiale = { ...progression }
const typesInitiaux = typesEnigmes.map((t) => ({ ...t }))
const offresInitiales = offres.map((o) => ({ ...o }))

afterEach(() => {
  Object.assign(progression, progressionInitiale)
  typesEnigmes.forEach((t, i) => Object.assign(t, typesInitiaux[i]))
  offres.forEach((o, i) => Object.assign(o, offresInitiales[i]))
})

describe('CommentCaMarcheSection', () => {
  it('présente 4 étapes dans une liste ordonnée', () => {
    const wrapper = mount(CommentCaMarcheSection)
    expect(wrapper.findAll('ol > li')).toHaveLength(4)
    expect(wrapper.text()).toContain('Choisis ton thème')
    expect(wrapper.text()).toContain('Choisis tes énigmes')
    expect(wrapper.text()).toContain('Résous, avec des indices')
    expect(wrapper.text()).toContain('Gagne des points')
  })

  it('affiche les chiffres venant des données (une seule source)', () => {
    progression.reussitesParNiveau = 7
    progression.indicesParEnigme = 5
    const wrapper = mount(CommentCaMarcheSection)
    expect(wrapper.text()).toContain('Réussis 7 énigmes')
    expect(wrapper.text()).toContain('5 indices')
  })

  it('porte l’identifiant comment-ca-marche', () => {
    expect(mount(CommentCaMarcheSection).find('#comment-ca-marche').exists()).toBe(true)
  })
})

describe('EnigmesSection', () => {
  it('annonce « Jusqu’à 12 types d’énigmes »', () => {
    expect(mount(EnigmesSection).get('h2').text()).toBe('Jusqu’à 12 types d’énigmes')
  })

  it('affiche 3 familles et les 12 types', () => {
    const wrapper = mount(EnigmesSection)
    const titres = wrapper.findAll('h3').map((h) => h.text())
    expect(titres).toEqual(familles.map((f) => f.nom))
    for (const type of typesEnigmes) {
      expect(wrapper.text()).toContain(type.nom)
    }
  })

  it('n’affiche aucun badge « Bientôt » par défaut', () => {
    expect(mount(EnigmesSection).text()).not.toContain('Bientôt')
  })

  it('affiche « Bientôt » uniquement sur le type marqué à venir', () => {
    const type = typesEnigmes.find((t) => t.id === 'miroirs')!
    type.bientot = true
    const wrapper = mount(EnigmesSection)
    const badges = wrapper.findAll('li').filter((li) => li.text().includes('Bientôt'))
    expect(badges).toHaveLength(1)
    expect(badges[0]?.text()).toContain('Miroirs')
  })
})

describe('ProgressionSection', () => {
  it('affiche les niveaux de 1 à 10', () => {
    const wrapper = mount(ProgressionSection)
    const niveaux = wrapper.findAll('ol > li')
    expect(niveaux).toHaveLength(10)
    expect(niveaux[0]?.text()).toContain('1')
    expect(niveaux[9]?.text()).toContain('10')
  })

  it('annonce « Niveau N » aux lecteurs d’écran', () => {
    const wrapper = mount(ProgressionSection)
    expect(wrapper.findAll('ol .sr-only').every((e) => e.text().startsWith('Niveau'))).toBe(true)
  })

  it('affiche les règles de progression', () => {
    const texte = mount(ProgressionSection).text()
    expect(texte).toContain('4 réussites par niveau')
    expect(texte).toContain('3 indices par énigme')
  })
})

describe('TarifsSection', () => {
  it('affiche 3 offres avec des valeurs « à définir »', async () => {
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    expect(wrapper.findAll('ul > li')).toHaveLength(3)
    expect(wrapper.text()).toContain('Offre 1')
    expect(wrapper.text()).toContain('Offre 3')
    expect(wrapper.findAll('ul > li').every((li) => li.text().includes('Prix à définir'))).toBe(
      true,
    )
    expect(wrapper.text()).toContain('Quota d’énigmes à définir')
  })

  it('signale que c’est une maquette sans paiement réel', async () => {
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    expect(wrapper.text()).toContain('aucun paiement réel')
  })

  it('renvoie vers /tarifs', async () => {
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    expect(trouverLien(wrapper.element, 'Voir les offres').getAttribute('href')).toBe('/tarifs')
  })

  it('affiche le nom, le prix et le quota d’une offre renseignée', async () => {
    Object.assign(offres[0]!, { nom: 'Test', quotaEnigmes24h: 12, prix: '3 € / mois' })
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    const texte = wrapper.findAll('ul > li')[0]!.text()
    expect(texte).toContain('Test')
    expect(texte).toContain('3 € / mois')
    expect(texte).toContain('12 énigmes par 24 h')
  })
})

describe('AvertissementsSection', () => {
  it('affiche l’avertissement gore explicite et 18+', () => {
    const texte = mount(AvertissementsSection).text()
    expect(texte).toContain('Contenu gore explicite')
    expect(texte).toContain('18+')
  })

  it('affiche l’avertissement « propulsé par IA, aucun résultat garanti »', () => {
    const texte = mount(AvertissementsSection).text()
    expect(texte).toContain('Propulsé par IA')
    expect(texte).toMatch(/aucun résultat n.est garanti/)
  })
})
