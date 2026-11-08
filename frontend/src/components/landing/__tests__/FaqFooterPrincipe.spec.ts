import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { liensSections } from '@/data/navigation'
import { cliquer, monterAvecRouteur, trouverLien } from '@/test/outils'

import FaqSection from '../FaqSection.vue'
import FooterSection from '../FooterSection.vue'
import PrincipeSection from '../PrincipeSection.vue'

describe('FaqSection', () => {
  // Protège : les 6 questions prévues (IA, fiabilité, données, gore, quota, suite) sont présentes.
  it('affiche 6 questions repliées au départ', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const questions = wrapper.findAll('button[aria-expanded]')
    expect(questions).toHaveLength(6)
    expect(questions.every((q) => q.attributes('aria-expanded') === 'false')).toBe(true)
    wrapper.unmount()
  })

  // Protège : une question s'ouvre au clic et le bouton l'annonce (accessibilité clavier et lecteurs d'écran).
  it('ouvre une réponse au clic sur la question', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const premiere = wrapper.findAll('button[aria-expanded]')[0]!
    await cliquer(premiere.element as HTMLElement)
    await flushPromises()
    expect(premiere.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('L’IA ne décide jamais si tu as réussi')
    wrapper.unmount()
  })

  // Protège : accordéon « une seule ouverte à la fois » : ouvrir une autre referme la première.
  it('referme la question ouverte quand on en ouvre une autre', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const boutons = wrapper.findAll('button[aria-expanded]')
    await cliquer(boutons[0]!.element as HTMLElement)
    await cliquer(boutons[1]!.element as HTMLElement)
    expect(boutons[0]!.attributes('aria-expanded')).toBe('false')
    expect(boutons[1]!.attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

  // Protège : la réponse sur les données mentionne ce que le cahier des charges déclare collecter.
  it('mentionne les données collectées (pseudo, e-mail, mot de passe haché, progression)', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const donnees = wrapper
      .findAll('button[aria-expanded]')
      .find((b) => b.text().includes('données'))!
    await cliquer(donnees.element as HTMLElement)
    await flushPromises()
    const texte = wrapper.text()
    for (const mot of ['pseudo', 'e-mail', 'haché', 'progression']) expect(texte).toContain(mot)
    wrapper.unmount()
  })

  // Protège : la FAQ renvoie vers la page légale.
  it('renvoie vers les mentions légales', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection)
    expect(trouverLien(wrapper.element, 'mentions légales').getAttribute('href')).toBe(
      '/mentions-legales',
    )
  })
})

describe('FooterSection', () => {
  // Protège : les liens exigés par le cahier des charges (légal, connexion, inscription) + tarifs.
  it('contient les liens vers mentions légales, connexion, inscription et tarifs', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    for (const attendu of ['/mentions-legales', '/connexion', '/inscription', '/tarifs']) {
      expect(hrefs).toContain(attendu)
    }
  })

  // Protège : le pied de page reste synchronisé avec la liste partagée des sections.
  it('reprend les liens d’ancre de navigation.ts', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    for (const lien of liensSections) expect(hrefs).toContain(lien.href)
  })

  // Protège : les avertissements 18+ et IA restent visibles jusqu'en bas de page.
  it('rappelle les avertissements 18+ et IA', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    expect(wrapper.text()).toContain('18+')
    expect(wrapper.text()).toContain('Propulsé par IA')
  })

  // Protège : l'année du © suit la date du jour (pas une année figée à la main).
  it('affiche l’année courante', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    expect(wrapper.text()).toContain(`© ${new Date().getFullYear()}`)
  })

  // Protège : le logo du pied de page a une alternative textuelle et des dimensions déclarées.
  it('a un logo avec alt et dimensions', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const logo = wrapper.get('img')
    expect(logo.attributes('alt')).toBeTruthy()
    expect(logo.attributes('width')).toBeTruthy()
    expect(logo.attributes('height')).toBeTruthy()
  })
})

describe('PrincipeSection', () => {
  // Protège : le principe clé du produit est dit clairement (le code décide, l'IA habille).
  it('explique « le code décide, l’IA habille » et que le navigateur ne reçoit jamais la solution', async () => {
    const { wrapper } = await monterAvecRouteur(PrincipeSection)
    expect(wrapper.get('h2').text()).toBe('Le code décide, l’IA habille')
    expect(wrapper.text()).toContain('ne reçoit jamais la solution')
    expect(wrapper.text()).toContain('Le code décide')
    expect(wrapper.text()).toContain('L’IA habille')
  })

  // Protège : la démo est bien présente dans la section.
  it('contient la démonstration interactive', async () => {
    const { wrapper } = await monterAvecRouteur(PrincipeSection)
    expect(wrapper.text()).toContain('Démonstration fictive')
  })
})
