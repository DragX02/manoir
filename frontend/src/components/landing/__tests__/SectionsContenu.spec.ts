import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { familles, progression, typesEnigmes } from '@/data/produit'
import { monterAvecRouteur, reponseJson, simulerServeur, trouverLien } from '@/test/outils'

import AvertissementsSection from '../AvertissementsSection.vue'
import CommentCaMarcheSection from '../CommentCaMarcheSection.vue'
import EnigmesSection from '../EnigmesSection.vue'
import ProgressionSection from '../ProgressionSection.vue'
import TarifsSection from '../TarifsSection.vue'

const progressionInitiale = { ...progression }
const typesInitiaux = typesEnigmes.map((t) => ({ ...t }))

afterEach(() => {
  Object.assign(progression, progressionInitiale)
  typesEnigmes.forEach((t, i) => Object.assign(t, typesInitiaux[i]))
  vi.unstubAllGlobals()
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

const tarifs = {
  jours: 30,
  appels_mesures: 120,
  etages_mesures: 8,
  cout_appel: '0.000400',
  cout_etage: '0.0031',
  taux_usd_eur: '0.92',
  paliers: [
    {
      code: 'gratuit',
      nom: 'Gratuit',
      prix: '0.00',
      quota_jour: 30,
      cout_max_mois: '0.36',
      marge: '-0.36',
    },
    {
      code: 'aventurier',
      nom: 'Aventurier',
      prix: '4.99',
      quota_jour: 150,
      cout_max_mois: '1.80',
      marge: '3.19',
    },
    {
      code: 'legende',
      nom: 'Légende',
      prix: '9.99',
      quota_jour: 500,
      cout_max_mois: '6.00',
      marge: '3.99',
    },
  ],
}

describe('TarifsSection', () => {
  it('affiche les trois paliers renvoyés par le serveur', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(200, tarifs) })
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    await flushPromises()
    const cartes = wrapper.findAll('ul > li').map((li) => li.text().replace(/\s+/g, ' '))
    expect(cartes).toHaveLength(3)
    expect(cartes[0]).toContain('Gratuit')
    expect(cartes[1]).toContain('4,99 € / mois')
    expect(cartes[2]).toContain('500 générations IA par 24 h')
  })

  it('signale que c’est une maquette sans paiement réel', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(200, tarifs) })
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    expect(wrapper.text()).toContain('aucun paiement réel')
  })

  it('renvoie vers /tarifs', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(200, tarifs) })
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    expect(trouverLien(wrapper.element, 'Voir le calcul des prix').getAttribute('href')).toBe(
      '/tarifs',
    )
  })

  it('reste lisible quand le serveur ne répond pas', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(503, {}) })
    const { wrapper } = await monterAvecRouteur(TarifsSection)
    await flushPromises()
    expect(wrapper.text()).toContain('Les tarifs ne sont pas disponibles')
  })
})

describe('AvertissementsSection', () => {
  // Protège : l'avertissement « propulsé par IA, réponses non garanties ».
  it('affiche l’avertissement « propulsé par IA, aucun résultat garanti »', () => {
    const texte = mount(AvertissementsSection).text()
    expect(texte).toContain('Propulsé par IA')
    expect(texte).toMatch(/aucun résultat n.est garanti/)
  })
})
