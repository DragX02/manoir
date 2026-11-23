import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur, trouverLien } from '@/test/outils'

import DashboardView from '../DashboardView.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(utilisateur: Utilisateur | null = joueur) {
  const { wrapper } = await monterAvecRouteur(DashboardView, {}, '/dashboard')
  useSessionStore().utilisateur = utilisateur
  await flushPromises()
  return wrapper
}

describe('DashboardView', () => {
  // Protège : le joueur est accueilli par son pseudo.
  it('souhaite la bienvenue au joueur', async () => {
    const wrapper = await monter()
    expect(wrapper.get('h1').text()).toBe('Bienvenue, Léa')
  })

  // Protège : le joueur peut lancer une partie depuis son tableau de bord.
  it('propose un lien « Nouvelle partie » vers la création de partie', async () => {
    const wrapper = await monter()
    const lien = trouverLien(wrapper.element, 'Nouvelle partie')
    expect(lien.getAttribute('href')).toBe('/partie/nouvelle')
    expect(wrapper.text()).not.toContain('bientôt')
  })

  // Protège : le lien est un vrai lien (cliquable, utilisable au clavier), pas un bouton grisé.
  it('n’a plus de bouton désactivé', async () => {
    const wrapper = await monter()
    expect(wrapper.find('button[disabled]').exists()).toBe(false)
  })

  // Protège : les informations du compte sont sur leur propre page, plus sur le tableau de bord.
  it('n’affiche plus les informations du compte', async () => {
    const wrapper = await monter()
    expect(wrapper.find('dl').exists()).toBe(false)
  })

  // Protège : le menu du compte est dans l'en-tête, avec le pseudo du joueur.
  it('affiche le menu du compte dans l’en-tête', async () => {
    const wrapper = await monter()
    expect(wrapper.get('header button[aria-haspopup="menu"]').text()).toContain('Léa')
  })

  it('ne montre rien tant qu’aucun joueur n’est connecté', async () => {
    const wrapper = await monter(null)
    expect(wrapper.find('main').exists()).toBe(false)
  })
})
