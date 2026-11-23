import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { liensSections } from '@/data/navigation'
import { monterAvecRouteur, simulerMouvementReduit } from '@/test/outils'

import LandingView from '../LandingView.vue'

let wrapper: VueWrapper

beforeEach(async () => {
  simulerMouvementReduit(false)
  const resultat = await monterAvecRouteur(LandingView, { attachTo: document.body })
  wrapper = resultat.wrapper as VueWrapper
})

afterEach(() => wrapper.unmount())

describe('LandingView (page complète)', () => {
  it('affiche les sections dans l’ordre prévu', () => {
    const ids = Array.from(document.querySelectorAll('main > div > section[id]')).map((s) => s.id)
    expect(ids).toEqual([
      'comment-ca-marche',
      'principe',
      'enigmes',
      'progression',
      'tarifs',
      'faq',
      'avertissements',
    ])
  })

  it('a un lien d’évitement vers #contenu et un <main id="contenu">', () => {
    const lien = document.querySelector('a[href="#contenu"]')
    expect(lien?.textContent).toContain('Aller au contenu')
    expect(document.querySelector('main#contenu')).not.toBeNull()
  })

  it('n’a aucun lien d’ancre qui pointe vers une section absente', () => {
    const ancres = Array.from(document.querySelectorAll('a[href^="#"]')).map((a) =>
      a.getAttribute('href'),
    )
    expect(ancres.length).toBeGreaterThan(0)
    for (const ancre of ancres) {
      expect(document.querySelector(ancre as string), `ancre ${ancre}`).not.toBeNull()
    }
  })

  it('a une section pour chaque lien de navigation.ts', () => {
    for (const lien of liensSections) {
      expect(document.querySelector(lien.href), lien.href).not.toBeNull()
    }
  })

  it('contient un seul titre de niveau 1', () => {
    expect(document.querySelectorAll('h1')).toHaveLength(1)
  })

  it('relie chaque section à un titre existant (aria-labelledby)', () => {
    for (const section of document.querySelectorAll('section[aria-labelledby]')) {
      const id = section.getAttribute('aria-labelledby') as string
      expect(document.getElementById(id), id).not.toBeNull()
    }
  })

  it('donne un attribut alt à toutes les images', () => {
    const images = Array.from(document.querySelectorAll('img'))
    expect(images.length).toBeGreaterThan(0)
    for (const img of images) {
      expect(img.hasAttribute('alt'), img.outerHTML.slice(0, 80)).toBe(true)
    }
  })

  it('donne un alt non vide aux logos', () => {
    const logos = Array.from(document.querySelectorAll('img')).filter((img) =>
      img.getAttribute('src')?.includes('logo'),
    )
    expect(logos.length).toBeGreaterThan(0)
    for (const logo of logos) expect(logo.getAttribute('alt')).toBeTruthy()
  })

  it('contient des liens vers /inscription, /connexion, /tarifs et /mentions-legales', () => {
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    for (const attendu of ['/inscription', '/connexion', '/tarifs', '/mentions-legales']) {
      expect(hrefs).toContain(attendu)
    }
  })

  it('ne mentionne plus le bestiaire, les sorts, les raretés ni les « tours IA »', () => {
    const texte = document.body.textContent ?? ''
    for (const interdit of ['bestiaire', 'sorts', 'enchantement', 'raretés', 'tours IA']) {
      expect(texte.toLowerCase(), interdit).not.toContain(interdit.toLowerCase())
    }
  })
})

describe('LandingView : accessibilité automatisée (axe-core)', () => {
  it('ne présente aucune violation axe sur la page complète', async () => {
    const resultats = await axe(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    })
    const resume = resultats.violations.map(
      (v) => `${v.id} : ${v.nodes.length} élément(s) — ${v.help}`,
    )
    expect(resume).toEqual([])
  })
})
