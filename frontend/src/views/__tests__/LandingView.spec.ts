import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { liensSections } from '@/data/navigation'
import { monterAvecRouteur, simulerMouvementReduit } from '@/test/outils'

import LandingView from '../LandingView.vue'

let wrapper: VueWrapper

beforeEach(async () => {
  simulerMouvementReduit(false)
  // attachTo : la page est insérée dans le document, comme dans un vrai navigateur.
  const resultat = await monterAvecRouteur(LandingView, { attachTo: document.body })
  wrapper = resultat.wrapper as VueWrapper
})

afterEach(() => wrapper.unmount())

describe('LandingView (page complète)', () => {
  // Protège : l'ordre des sections de la landing (et qu'aucune n'a disparu).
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

  // Protège : le lien d'évitement (clavier) mène à un contenu qui existe.
  it('a un lien d’évitement vers #contenu et un <main id="contenu">', () => {
    const lien = document.querySelector('a[href="#contenu"]')
    expect(lien?.textContent).toContain('Aller au contenu')
    expect(document.querySelector('main#contenu')).not.toBeNull()
  })

  // Protège : aucun lien d'ancre mort (en-tête ou pied de page) vers une section qui n'existe plus.
  it('n’a aucun lien d’ancre qui pointe vers une section absente', () => {
    const ancres = Array.from(document.querySelectorAll('a[href^="#"]')).map((a) =>
      a.getAttribute('href'),
    )
    expect(ancres.length).toBeGreaterThan(0)
    for (const ancre of ancres) {
      expect(document.querySelector(ancre as string), `ancre ${ancre}`).not.toBeNull()
    }
  })

  // Protège : chaque section de navigation.ts correspond à une vraie section de la page.
  it('a une section pour chaque lien de navigation.ts', () => {
    for (const lien of liensSections) {
      expect(document.querySelector(lien.href), lien.href).not.toBeNull()
    }
  })

  // Protège : un seul h1 par page (bonne structure pour le référencement et les lecteurs d'écran).
  it('contient un seul titre de niveau 1', () => {
    expect(document.querySelectorAll('h1')).toHaveLength(1)
  })

  // Protège : chaque section est reliée à son titre (aria-labelledby valide).
  it('relie chaque section à un titre existant (aria-labelledby)', () => {
    for (const section of document.querySelectorAll('section[aria-labelledby]')) {
      const id = section.getAttribute('aria-labelledby') as string
      expect(document.getElementById(id), id).not.toBeNull()
    }
  })

  // Protège : « alt sur les images non décoratives » : toute image a un alt (vide si décorative).
  it('donne un attribut alt à toutes les images', () => {
    const images = Array.from(document.querySelectorAll('img'))
    expect(images.length).toBeGreaterThan(0)
    for (const img of images) {
      expect(img.hasAttribute('alt'), img.outerHTML.slice(0, 80)).toBe(true)
    }
  })

  // Protège : les images porteuses de sens (logos) ont un alt non vide.
  it('donne un alt non vide aux logos', () => {
    const logos = Array.from(document.querySelectorAll('img')).filter((img) =>
      img.getAttribute('src')?.includes('logo'),
    )
    expect(logos.length).toBeGreaterThan(0)
    for (const logo of logos) expect(logo.getAttribute('alt')).toBeTruthy()
  })

  // Protège : toute la page porte les 3 liens exigés vers inscription, connexion et mentions légales + tarifs.
  it('contient des liens vers /inscription, /connexion, /tarifs et /mentions-legales', () => {
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    for (const attendu of ['/inscription', '/connexion', '/tarifs', '/mentions-legales']) {
      expect(hrefs).toContain(attendu)
    }
  })

  // Protège : la page ne montre plus rien de l'ancien jeu (version rendue = énigmes uniquement).
  it('ne mentionne plus le bestiaire, les sorts, les raretés ni les « tours IA »', () => {
    const texte = document.body.textContent ?? ''
    for (const interdit of ['bestiaire', 'sorts', 'enchantement', 'raretés', 'tours IA']) {
      expect(texte.toLowerCase(), interdit).not.toContain(interdit.toLowerCase())
    }
  })
})

describe('LandingView : accessibilité automatisée (axe-core)', () => {
  // Protège : aucune violation d'accessibilité détectable automatiquement (rôles ARIA, noms, structure).
  // Les contrastes ne se calculent pas sans moteur de rendu : ils sont vérifiés à part (voir le rapport).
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
