import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import InscriptionView from '../InscriptionView.vue'

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter() {
  return monterAvecRouteur(InscriptionView, {}, '/inscription')
}

async function remplirEtEnvoyer(wrapper: Awaited<ReturnType<typeof monter>>['wrapper']) {
  await wrapper.get('#email').setValue('joueur@example.com')
  await wrapper.get('#pseudo').setValue('Joueur')
  await wrapper.get('#mot-de-passe').setValue('Un-mot-de-passe-solide-42')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => vi.unstubAllGlobals())

describe('InscriptionView', () => {
  // Protège : le mot de passe est proposé à l'enregistrement comme nouveau (new-password), pas comme existant.
  it('affiche un formulaire accessible', async () => {
    const { wrapper } = await monter()
    expect(wrapper.get('label[for="pseudo"]').text()).toBe('Pseudo')
    expect(wrapper.get('#pseudo').attributes('maxlength')).toBe('30')
    expect(wrapper.get('#mot-de-passe').attributes('autocomplete')).toBe('new-password')
  })

  // Protège : l'inscription envoie les trois champs et mène au tableau de bord, joueur connecté.
  it('inscrit le joueur et va au tableau de bord', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(201, joueur)
      }),
    )
    const { wrapper, routeur } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(corps).toEqual({
      email: 'joueur@example.com',
      pseudo: 'Joueur',
      password: 'Un-mot-de-passe-solide-42',
    })
    // La page est chargée à la demande : on attend la fin de la navigation.
    await vi.waitFor(() => expect(routeur.currentRoute.value.path).toBe('/dashboard'))
  })

  // Protège : chaque erreur du serveur (e-mail pris, pseudo pris, mot de passe faible) apparaît sous son champ.
  it('affiche les erreurs sous chaque champ', async () => {
    simulerServeur({
      'POST /api/auth/inscription': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: {
            email: ['Cette adresse e-mail est déjà utilisée.'],
            pseudo: ['Ce pseudo est déjà utilisé.'],
            password: ['Ce mot de passe est trop courant.', 'Ce mot de passe est trop court.'],
          },
        }),
    })
    const { wrapper, routeur } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.get('#email-erreur').text()).toBe('Cette adresse e-mail est déjà utilisée.')
    expect(wrapper.get('#pseudo-erreur').text()).toBe('Ce pseudo est déjà utilisé.')
    expect(wrapper.get('#mot-de-passe-erreur').text()).toBe(
      'Ce mot de passe est trop courant. Ce mot de passe est trop court.',
    )
    expect(routeur.currentRoute.value.path).toBe('/inscription')
  })

  // Protège : une erreur « générale » (hors champ) est annoncée comme alerte.
  it('affiche une erreur générale', async () => {
    simulerServeur({
      'POST /api/auth/inscription': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: { general: ['Ce compte existe déjà.'] },
        }),
    })
    const { wrapper } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Ce compte existe déjà.')
  })

  // Protège : les erreurs d'une tentative disparaissent à la suivante.
  it('efface les erreurs au nouvel envoi', async () => {
    let appel = 0
    simulerServeur({
      'POST /api/auth/inscription': () =>
        ++appel === 1
          ? reponseJson(422, { detail: 'Données invalides.', erreurs: { pseudo: ['Trop court.'] } })
          : reponseJson(201, joueur),
    })
    const { wrapper } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.find('#pseudo-erreur').exists()).toBe(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('#pseudo-erreur').exists()).toBe(false)
  })
})
