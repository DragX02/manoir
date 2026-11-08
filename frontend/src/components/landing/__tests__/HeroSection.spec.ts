import { describe, expect, it } from 'vitest'

import { monterAvecRouteur, trouverLien } from '@/test/outils'

import HeroSection from '../HeroSection.vue'

describe('HeroSection', () => {
  // Protège : le message central du produit (« choisis ton thème, l'IA écrit les énigmes »).
  it('affiche le titre principal (h1) du produit', async () => {
    const { wrapper } = await monterAvecRouteur(HeroSection)
    const h1 = wrapper.findAll('h1')
    expect(h1).toHaveLength(1)
    expect(h1[0]?.text()).toContain('Choisis ton thème')
    expect(h1[0]?.text()).toContain("L'IA écrit les énigmes")
  })

  // Protège : les deux appels à l'action du cahier des charges mènent aux bonnes pages.
  it('propose « Jouer » vers /inscription et « Se connecter » vers /connexion', async () => {
    const { wrapper } = await monterAvecRouteur(HeroSection)
    expect(trouverLien(wrapper.element, 'Jouer').getAttribute('href')).toBe('/inscription')
    expect(trouverLien(wrapper.element, 'Se connecter').getAttribute('href')).toBe('/connexion')
  })

  // Protège : l'avertissement 18+ / gore doit être visible dès le premier écran.
  it('affiche l’avertissement 18+ gore dès le hero', async () => {
    const { wrapper } = await monterAvecRouteur(HeroSection)
    expect(wrapper.text()).toContain('18+')
    expect(wrapper.text()).toContain('gore explicite')
  })

  // Protège : le fond décoratif (halo, brume, coulure) est ignoré par les lecteurs d'écran.
  it('cache le fond décoratif aux lecteurs d’écran et donne un alt vide aux images décoratives', async () => {
    const { wrapper } = await monterAvecRouteur(HeroSection)
    expect(wrapper.find('[aria-hidden="true"]').exists()).toBe(true)
    for (const img of wrapper.findAll('img')) {
      expect(img.attributes('alt')).toBe('')
    }
  })

  // Protège : dimensions explicites sur les images, pour éviter les décalages de mise en page.
  it('déclare la largeur et la hauteur de chaque image', async () => {
    const { wrapper } = await monterAvecRouteur(HeroSection)
    for (const img of wrapper.findAll('img')) {
      expect(img.attributes('width')).toBeTruthy()
      expect(img.attributes('height')).toBeTruthy()
    }
  })
})
