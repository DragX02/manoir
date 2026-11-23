import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { liensSections } from '@/data/navigation'
import { cliquer, monterAvecRouteur, trouverLien } from '@/test/outils'

import FaqSection from '../FaqSection.vue'
import FooterSection from '../FooterSection.vue'
import PrincipeSection from '../PrincipeSection.vue'

describe('FaqSection', () => {
  it('affiche 5 questions repliées au départ', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const questions = wrapper.findAll('button[aria-expanded]')
    expect(questions).toHaveLength(5)
    expect(questions.every((q) => q.attributes('aria-expanded') === 'false')).toBe(true)
    wrapper.unmount()
  })

  it('ouvre une réponse au clic sur la question', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const premiere = wrapper.findAll('button[aria-expanded]')[0]!
    await cliquer(premiere.element as HTMLElement)
    await flushPromises()
    expect(premiere.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('L’IA ne décide jamais si tu as réussi')
    wrapper.unmount()
  })

  it('referme la question ouverte quand on en ouvre une autre', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection, { attachTo: document.body })
    const boutons = wrapper.findAll('button[aria-expanded]')
    await cliquer(boutons[0]!.element as HTMLElement)
    await cliquer(boutons[1]!.element as HTMLElement)
    expect(boutons[0]!.attributes('aria-expanded')).toBe('false')
    expect(boutons[1]!.attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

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

  it('renvoie vers les mentions légales', async () => {
    const { wrapper } = await monterAvecRouteur(FaqSection)
    expect(trouverLien(wrapper.element, 'mentions légales').getAttribute('href')).toBe(
      '/mentions-legales',
    )
  })
})

describe('FooterSection', () => {
  it('contient les liens vers mentions légales, connexion, inscription et tarifs', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    for (const attendu of ['/mentions-legales', '/connexion', '/inscription', '/tarifs']) {
      expect(hrefs).toContain(attendu)
    }
  })

  it('reprend les liens d’ancre de navigation.ts', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    for (const lien of liensSections) expect(hrefs).toContain(lien.href)
  })

  it('rappelle l’avertissement IA, sans mention gore ni 18+', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    expect(wrapper.text()).not.toContain('gore')
    expect(wrapper.text()).toContain('Propulsé par IA')
    expect(wrapper.text()).not.toContain('18+')
  })

  it('renvoie vers les sections légales de la page d’informations', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    for (const attendu of [
      '/mentions-legales#confidentialite',
      '/mentions-legales#conditions',
      '/mentions-legales#transparence-ia',
    ]) {
      expect(hrefs).toContain(attendu)
    }
  })

  it('affiche la mention « Contenu généré par une IA » avec un lien vers la transparence IA', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    expect(wrapper.text()).toContain('Contenu généré par une IA')
    expect(trouverLien(wrapper.element, 'En savoir plus').getAttribute('href')).toBe(
      '/mentions-legales#transparence-ia',
    )
  })

  it('affiche l’année courante', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    expect(wrapper.text()).toContain(`© ${new Date().getFullYear()}`)
  })

  it('a un logo avec alt et dimensions', async () => {
    const { wrapper } = await monterAvecRouteur(FooterSection)
    const logo = wrapper.get('img')
    expect(logo.attributes('alt')).toBeTruthy()
    expect(logo.attributes('width')).toBeTruthy()
    expect(logo.attributes('height')).toBeTruthy()
  })
})

describe('PrincipeSection', () => {
  it('explique « le code décide, l’IA habille » et que le navigateur ne reçoit jamais la solution', async () => {
    const { wrapper } = await monterAvecRouteur(PrincipeSection)
    expect(wrapper.get('h2').text()).toBe('Le code décide, l’IA habille')
    expect(wrapper.text()).toContain('ne reçoit jamais la solution')
    expect(wrapper.text()).toContain('Le code décide')
    expect(wrapper.text()).toContain('L’IA habille')
  })

  it('contient la démonstration interactive', async () => {
    const { wrapper } = await monterAvecRouteur(PrincipeSection)
    expect(wrapper.text()).toContain('Démonstration fictive')
  })
})
