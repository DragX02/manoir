import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { editeur, sections } from '@/data/legal'
import { monterAvecRouteur } from '@/test/outils'

import MentionsLegalesView from '../MentionsLegalesView.vue'

let wrapper: VueWrapper

beforeEach(async () => {
  const resultat = await monterAvecRouteur(
    MentionsLegalesView,
    { attachTo: document.body },
    '/mentions-legales',
  )
  wrapper = resultat.wrapper as VueWrapper
})

afterEach(() => wrapper.unmount())

describe('MentionsLegalesView', () => {
  it('a un seul h1 puis un h2 par section', () => {
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.findAll('section > div > h2').map((h) => h.text())).toEqual(
      sections.map((s) => s.titre),
    )
    for (const section of sections) {
      expect(wrapper.get(`#titre-${section.id}`).element.tagName).toBe('H2')
      expect(wrapper.get(`#titre-${section.id}`).text()).toBe(section.titre)
    }
  })

  it('contient les quatre sections attendues', () => {
    expect(sections.map((s) => s.id)).toEqual([
      'mentions-legales',
      'confidentialite',
      'conditions',
      'transparence-ia',
    ])
    for (const section of sections) {
      expect(wrapper.find(`section#${section.id}`).exists()).toBe(true)
    }
  })

  it('a un sommaire dont chaque lien pointe vers une ancre existante', () => {
    const liens = wrapper.findAll('nav a')
    expect(liens).toHaveLength(sections.length)
    for (const lien of liens) {
      const ancre = lien.attributes('href')!
      expect(ancre.startsWith('#')).toBe(true)
      expect(document.querySelector(ancre)).not.toBeNull()
    }
  })

  it('donne un id à chaque sous-section, sans doublon', () => {
    const ids = sections.flatMap((s) => s.sousSections.map((ss) => ss.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(document.getElementById(id)).not.toBeNull()
  })

  it('affiche les noms et l’e-mail des éditeurs, sans texte à compléter', () => {
    const texte = wrapper.text()
    expect(texte).toContain(editeur.nom)
    expect(texte).toContain(editeur.contact)
    expect(texte).not.toMatch(/À COMPLÉTER/i)
  })

  it('nomme les deux cookies déposés', () => {
    expect(wrapper.text()).toContain('sessionid')
    expect(wrapper.text()).toContain('csrftoken')
  })

  it('ne promet ni zéro conservation ni ZDR chez le fournisseur d’IA', () => {
    const texte = wrapper.text()
    expect(texte).not.toMatch(/ZDR/i)
    expect(texte).not.toContain('aucune donnée n’est conservée')
    expect(texte).toContain('demandons aux fournisseurs d’IA de ne pas conserver ni réutiliser')
  })

  it('mentionne l’autorité de protection des données', () => {
    expect(wrapper.text()).toContain('autoriteprotectiondonnees.be')
  })

  it('ne présente aucune violation axe', async () => {
    const resultats = await axe(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    })
    const resume = resultats.violations.map(
      (v) => `${v.id} : ${v.nodes.length} élément(s) — ${v.help}`,
    )
    expect(resume).toEqual([])
  })
})
