import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur, trouverBouton } from '@/test/outils'

import FormulaireEmail from '../FormulaireEmail.vue'
import FormulaireMotDePasse from '../FormulaireMotDePasse.vue'
import FormulairePseudo from '../FormulairePseudo.vue'
import SuppressionCompte from '../SuppressionCompte.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(composant: Component) {
  const { wrapper, routeur, pinia } = await monterAvecRouteur(
    composant,
    {},
    '/compte',
    (p) => (useSessionStore(p).utilisateur = joueur),
  )
  return { wrapper, routeur, session: useSessionStore(pinia) }
}

async function soumettre(wrapper: VueWrapper) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => vi.unstubAllGlobals())

describe('FormulairePseudo', () => {
  // Protège : le champ commence avec le pseudo actuel.
  it('affiche le pseudo actuel', async () => {
    const { wrapper } = await monter(FormulairePseudo)
    expect((wrapper.get('#pseudo').element as HTMLInputElement).value).toBe('Léa')
  })

  it('enregistre le nouveau pseudo et le confirme', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(200, { ...joueur, pseudo: 'Nouveau' })
      }),
    )
    const { wrapper, session } = await monter(FormulairePseudo)
    await wrapper.get('#pseudo').setValue('Nouveau')
    await soumettre(wrapper)
    expect(corps).toEqual({ pseudo: 'Nouveau' })
    expect(session.utilisateur?.pseudo).toBe('Nouveau')
    expect(wrapper.get('[role="status"]').text()).toBe('Pseudo mis à jour.')
  })

  // Protège : l'erreur du serveur apparaît sous le champ, le pseudo affiché ne change pas.
  it('affiche l’erreur sous le champ', async () => {
    simulerServeur({
      'POST /api/auth/compte/pseudo': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: { pseudo: ['Ce pseudo est déjà utilisé.'] },
        }),
    })
    const { wrapper, session } = await monter(FormulairePseudo)
    await wrapper.get('#pseudo').setValue('Pris')
    await soumettre(wrapper)
    expect(wrapper.get('#pseudo-erreur').text()).toBe('Ce pseudo est déjà utilisé.')
    expect(session.utilisateur?.pseudo).toBe('Léa')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
})

describe('FormulaireEmail', () => {
  it('envoie la nouvelle adresse avec le mot de passe', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(200, { ...joueur, email: 'nouveau@example.com', email_verifie: false })
      }),
    )
    const { wrapper, session } = await monter(FormulaireEmail)
    await wrapper.get('#nouvel-email').setValue('nouveau@example.com')
    await wrapper.get('#email-mot-de-passe').setValue('secret')
    await soumettre(wrapper)
    expect(corps).toEqual({ email: 'nouveau@example.com', password: 'secret' })
    expect(session.utilisateur?.email_verifie).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toContain('lien de confirmation')
  })

  // Protège : après un changement réussi, le mot de passe saisi ne reste pas dans la page.
  it('vide les champs après un changement réussi', async () => {
    simulerServeur({
      'POST /api/auth/compte/email': () => reponseJson(200, { ...joueur, email_verifie: false }),
    })
    const { wrapper } = await monter(FormulaireEmail)
    await wrapper.get('#nouvel-email').setValue('nouveau@example.com')
    await wrapper.get('#email-mot-de-passe').setValue('secret')
    await soumettre(wrapper)
    expect((wrapper.get('#nouvel-email').element as HTMLInputElement).value).toBe('')
    expect((wrapper.get('#email-mot-de-passe').element as HTMLInputElement).value).toBe('')
  })

  it('affiche l’erreur du mot de passe et de l’adresse', async () => {
    simulerServeur({
      'POST /api/auth/compte/email': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: {
            password: ['Mot de passe incorrect.'],
            email: ['Cette adresse e-mail est déjà utilisée.'],
          },
        }),
    })
    const { wrapper } = await monter(FormulaireEmail)
    await soumettre(wrapper)
    expect(wrapper.get('#email-mot-de-passe-erreur').text()).toBe('Mot de passe incorrect.')
    expect(wrapper.get('#nouvel-email-erreur').text()).toBe(
      'Cette adresse e-mail est déjà utilisée.',
    )
  })

  // Protège : le message de la limite d'essais (429) est montré, sans effacer ce que le joueur a tapé.
  it('affiche le blocage après trop d’essais', async () => {
    simulerServeur({
      'POST /api/auth/compte/email': () =>
        reponseJson(429, { detail: 'Trop de tentatives. Réessaie dans quelques minutes.' }),
    })
    const { wrapper } = await monter(FormulaireEmail)
    await wrapper.get('#nouvel-email').setValue('nouveau@example.com')
    await soumettre(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Trop de tentatives. Réessaie dans quelques minutes.',
    )
    expect((wrapper.get('#nouvel-email').element as HTMLInputElement).value).toBe(
      'nouveau@example.com',
    )
  })
})

describe('FormulaireMotDePasse', () => {
  it('envoie l’ancien et le nouveau mot de passe', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(204)
      }),
    )
    const { wrapper } = await monter(FormulaireMotDePasse)
    await wrapper.get('#mot-de-passe-actuel').setValue('ancien')
    await wrapper.get('#nouveau-mot-de-passe').setValue('nouveau')
    await soumettre(wrapper)
    expect(corps).toEqual({ password_actuel: 'ancien', nouveau_password: 'nouveau' })
    expect(wrapper.get('[role="status"]').text()).toContain('Mot de passe modifié')
    expect((wrapper.get('#nouveau-mot-de-passe').element as HTMLInputElement).value).toBe('')
  })

  it('affiche les erreurs sous chaque champ', async () => {
    simulerServeur({
      'POST /api/auth/compte/mot-de-passe': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: {
            password_actuel: ['Mot de passe incorrect.'],
            nouveau_password: ['Ce mot de passe est trop courant.'],
          },
        }),
    })
    const { wrapper } = await monter(FormulaireMotDePasse)
    await soumettre(wrapper)
    expect(wrapper.get('#mot-de-passe-actuel-erreur').text()).toBe('Mot de passe incorrect.')
    expect(wrapper.get('#nouveau-mot-de-passe-erreur').text()).toBe(
      'Ce mot de passe est trop courant.',
    )
  })

  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const { wrapper } = await monter(FormulaireMotDePasse)
    await soumettre(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })
})

describe('SuppressionCompte', () => {
  // Protège : un seul clic ne supprime rien, il faut confirmer avec le mot de passe.
  it('demande une confirmation avant de supprimer', async () => {
    const appels = simulerServeur({})
    const { wrapper } = await monter(SuppressionCompte)
    expect(wrapper.find('form').exists()).toBe(false)
    trouverBouton(wrapper.element, 'Supprimer mon compte').click()
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(true)
    expect(appels).toEqual([])
  })

  it('annule la suppression et efface le mot de passe tapé', async () => {
    const { wrapper } = await monter(SuppressionCompte)
    trouverBouton(wrapper.element, 'Supprimer mon compte').click()
    await flushPromises()
    await wrapper.get('#suppression-mot-de-passe').setValue('secret')
    trouverBouton(wrapper.element, 'Annuler').click()
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(false)
    trouverBouton(wrapper.element, 'Supprimer mon compte').click()
    await flushPromises()
    expect((wrapper.get('#suppression-mot-de-passe').element as HTMLInputElement).value).toBe('')
  })

  it('supprime le compte, déconnecte le joueur et retourne à l’accueil', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(204)
      }),
    )
    const { wrapper, routeur, session } = await monter(SuppressionCompte)
    trouverBouton(wrapper.element, 'Supprimer mon compte').click()
    await flushPromises()
    await wrapper.get('#suppression-mot-de-passe').setValue('secret')
    await soumettre(wrapper)
    expect(corps).toEqual({ password: 'secret' })
    expect(session.utilisateur).toBeNull()
    expect(routeur.currentRoute.value.path).toBe('/')
  })

  // Protège : un mauvais mot de passe ne supprime rien et on reste sur la page.
  it('affiche l’erreur et garde le compte quand le mot de passe est faux', async () => {
    simulerServeur({
      'POST /api/auth/compte/suppression': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: { password: ['Mot de passe incorrect.'] },
        }),
    })
    const { wrapper, routeur, session } = await monter(SuppressionCompte)
    trouverBouton(wrapper.element, 'Supprimer mon compte').click()
    await flushPromises()
    await soumettre(wrapper)
    expect(wrapper.get('#suppression-mot-de-passe-erreur').text()).toBe('Mot de passe incorrect.')
    expect(session.utilisateur).not.toBeNull()
    expect(routeur.currentRoute.value.path).toBe('/compte')
  })
})
