import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { reponseJson, simulerServeur } from '@/test/outils'

import { useSessionStore } from '../session'

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.unstubAllGlobals())

describe('store session', () => {
  // Protège : au chargement, un joueur déjà connecté (cookie de session) est reconnu.
  it('reconnaît le joueur connecté', async () => {
    simulerServeur({ 'GET /api/auth/moi': () => reponseJson(200, joueur) })
    const session = useSessionStore()
    await session.charger()
    expect(session.utilisateur).toEqual(joueur)
    expect(session.chargee).toBe(true)
  })

  // Protège : un visiteur (401) n'est pas une erreur, c'est simplement « personne ».
  it('traite le 401 comme un visiteur', async () => {
    simulerServeur({ 'GET /api/auth/moi': () => reponseJson(401, { detail: 'Non connecté.' }) })
    const session = useSessionStore()
    await session.charger()
    expect(session.utilisateur).toBeNull()
    expect(session.chargee).toBe(true)
  })

  // Protège : si le serveur est injoignable, le site reste utilisable comme visiteur.
  it('reste utilisable quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const session = useSessionStore()
    await session.charger()
    expect(session.utilisateur).toBeNull()
    expect(session.chargee).toBe(true)
  })

  // Protège : on ne redemande pas « qui suis-je ? » à chaque changement de page.
  it('ne charge qu’une fois', async () => {
    const appels = simulerServeur({ 'GET /api/auth/moi': () => reponseJson(200, joueur) })
    const session = useSessionStore()
    await session.charger()
    await session.charger()
    expect(appels.filter((a) => a === 'GET /api/auth/moi')).toHaveLength(1)
  })

  it('se connecte et garde l’utilisateur', async () => {
    simulerServeur({ 'POST /api/auth/connexion': () => reponseJson(200, joueur) })
    const session = useSessionStore()
    await session.seConnecter('joueur@example.com', 'secret')
    expect(session.utilisateur).toEqual(joueur)
  })

  // Protège : une connexion refusée ne laisse personne de connecté et remonte l'erreur à l'écran.
  it('laisse l’erreur remonter quand la connexion est refusée', async () => {
    simulerServeur({
      'POST /api/auth/connexion': () =>
        reponseJson(401, { detail: 'E-mail ou mot de passe incorrect.' }),
    })
    const session = useSessionStore()
    await expect(session.seConnecter('a@b.fr', 'x')).rejects.toMatchObject({ statut: 401 })
    expect(session.utilisateur).toBeNull()
  })

  it('s’inscrit et garde l’utilisateur', async () => {
    simulerServeur({ 'POST /api/auth/inscription': () => reponseJson(201, joueur) })
    const session = useSessionStore()
    await session.sInscrire('joueur@example.com', 'Joueur', 'secret')
    expect(session.utilisateur).toEqual(joueur)
  })

  // Protège : après une connexion, Django change le jeton CSRF : il faut le redemander.
  it('redemande un jeton CSRF après la connexion', async () => {
    const appels = simulerServeur({
      'POST /api/auth/connexion': () => reponseJson(200, joueur),
      'POST /api/auth/deconnexion': () => reponseJson(204),
    })
    const session = useSessionStore()
    await session.seConnecter('joueur@example.com', 'secret')
    await session.seDeconnecter()
    expect(appels.filter((a) => a === 'GET /api/auth/csrf')).toHaveLength(2)
  })

  it('se déconnecte', async () => {
    simulerServeur({
      'POST /api/auth/connexion': () => reponseJson(200, joueur),
      'POST /api/auth/deconnexion': () => reponseJson(204),
    })
    const session = useSessionStore()
    await session.seConnecter('joueur@example.com', 'secret')
    await session.seDeconnecter()
    expect(session.utilisateur).toBeNull()
  })

  // Protège : serveur injoignable à la déconnexion, l'écran ne doit plus se croire connecté.
  it('oublie l’utilisateur même si la déconnexion échoue', async () => {
    simulerServeur({ 'POST /api/auth/connexion': () => reponseJson(200, joueur) })
    const session = useSessionStore()
    await session.seConnecter('joueur@example.com', 'secret')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    await expect(session.seDeconnecter()).rejects.toThrow()
    expect(session.utilisateur).toBeNull()
  })

  // Protège : après la vérification de l'e-mail, l'écran reflète le nouvel état du compte.
  it('rafraîchit le joueur après avoir confirmé son e-mail', async () => {
    const appels = simulerServeur({
      'POST /api/auth/verification/confirmer': () => reponseJson(200, { detail: 'ok' }),
      'GET /api/auth/moi': () => reponseJson(200, joueur),
    })
    const session = useSessionStore()
    session.utilisateur = { ...joueur, email_verifie: false }
    await session.confirmerEmail('jeton')
    expect(appels).toContain('POST /api/auth/verification/confirmer')
    expect(session.utilisateur?.email_verifie).toBe(true)
  })

  // Protège : confirmer depuis un navigateur où personne n'est connecté ne demande pas « qui suis-je ? ».
  it('ne rafraîchit rien quand personne n’est connecté', async () => {
    const appels = simulerServeur({
      'POST /api/auth/verification/confirmer': () => reponseJson(200, { detail: 'ok' }),
    })
    await useSessionStore().confirmerEmail('jeton')
    expect(appels).not.toContain('GET /api/auth/moi')
  })

  it('laisse remonter l’erreur d’un lien invalide', async () => {
    simulerServeur({
      'POST /api/auth/verification/confirmer': () =>
        reponseJson(400, { detail: 'Ce lien est invalide ou a expiré.' }),
    })
    await expect(useSessionStore().confirmerEmail('faux')).rejects.toMatchObject({ statut: 400 })
  })

  it('demande le renvoi du lien', async () => {
    const appels = simulerServeur({ 'POST /api/auth/verification/envoyer': () => reponseJson(204) })
    await useSessionStore().renvoyerVerification()
    expect(appels).toContain('POST /api/auth/verification/envoyer')
  })
})
