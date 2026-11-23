import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur } from '@/test/outils'

import CompteView from '../CompteView.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(utilisateur: Utilisateur | null = joueur) {
  const { wrapper } = await monterAvecRouteur(CompteView, {}, '/compte')
  useSessionStore().utilisateur = utilisateur
  await flushPromises()
  return wrapper
}

describe('CompteView', () => {
  it('a pour titre « Mon compte »', async () => {
    const wrapper = await monter()
    expect(wrapper.get('h1').text()).toBe('Mon compte')
  })

  // Protège : les informations du compte sont toutes là, la date en français.
  it('affiche pseudo, e-mail et date d’inscription', async () => {
    const wrapper = await monter()
    const compte = wrapper.get('dl').text()
    expect(compte).toContain('Léa')
    expect(compte).toContain('joueur@example.com')
    expect(compte).toContain('10 novembre 2026')
  })

  // Protège : le badge « Administrateur » n'apparaît que pour les admins.
  it('indique le rôle administrateur seulement pour un admin', async () => {
    const simple = await monter()
    expect(simple.text()).not.toContain('Administrateur')
    simple.unmount()
    const admin = await monter({ ...joueur, est_admin: true })
    expect(admin.text()).toContain('Administrateur')
  })

  // Protège : le joueur voit si son adresse e-mail est confirmée.
  it('indique si l’adresse e-mail est vérifiée', async () => {
    const verifie = await monter()
    expect(verifie.get('dl').text()).toContain('Vérifiée')
    verifie.unmount()
    const non = await monter({ ...joueur, email_verifie: false })
    expect(non.get('dl').text()).toContain('Non vérifiée')
  })

  // Protège : toutes les actions du compte sont proposées, chacune dans sa section nommée.
  it('propose de changer pseudo, e-mail et mot de passe, et de supprimer le compte', async () => {
    const wrapper = await monter()
    const titres = wrapper.findAll('[role="region"] h2, [role="region"] [id^="titre-"]')
    const texte = titres.map((t) => t.text())
    for (const attendu of ['Pseudo', 'Adresse e-mail', 'Mot de passe', 'Supprimer mon compte']) {
      expect(texte, attendu).toContain(attendu)
    }
  })

  // Protège : on peut revenir au tableau de bord.
  it('propose un retour au tableau de bord', async () => {
    const wrapper = await monter()
    expect(wrapper.find('a[href="/dashboard"]').exists()).toBe(true)
  })

  it('affiche le menu du compte dans l’en-tête', async () => {
    const wrapper = await monter()
    expect(wrapper.get('header button[aria-haspopup="menu"]').text()).toContain('Léa')
  })

  it('ne montre rien tant qu’aucun joueur n’est connecté', async () => {
    const wrapper = await monter(null)
    expect(wrapper.find('main').exists()).toBe(false)
  })
})
