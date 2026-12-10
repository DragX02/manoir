import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useSessionStore } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur, trouverBouton } from '@/test/outils'

import AdminView from '../AdminView.vue'

const mesures = {
  appels: 40,
  erreurs: 4,
  taux_erreur: 0.1,
  jetons_entree: 1200,
  jetons_sortie: 800,
  cout: '0.032000',
}
const indicateurs = { ...mesures, duree_moyenne_ms: 4600 }
const unitaire = {
  generations: 10,
  generations_sans_cout: 2,
  cout_total: '0.002500',
  cout_moyen: '0.000250',
}
const categories = { delai: 1, panne: 2, credit: 0, inexploitable: 3, format: 1 }
const appel = {
  id: 1,
  cree_le: '2026-12-08T09:00:00Z',
  usage: 'guide_tri',
  modele: 'modele-a',
  jetons: 900,
  cout: '0.000300',
  duree_ms: 1500,
  succes: true,
  erreur: '',
}
const BALISE = '<img src=x onerror=alert(1)>'

const donnees = {
  resume: {
    jour: indicateurs,
    semaine: indicateurs,
    total: indicateurs,
    enigme: unitaire,
    theme: unitaire,
    erreurs_jour: categories,
    erreurs_semaine: categories,
  },
  'couts-par-jour': [
    { jour: '2026-12-07', appels: 10, erreurs: 1, cout: '0.020000' },
    { jour: '2026-12-08', appels: 5, erreurs: 0, cout: '0.005000' },
  ],
  repartition: {
    jours: 30,
    usages: [{ ...mesures, nom: 'enigme' }],
    modeles: [{ ...mesures, nom: 'modele-a' }],
  },
  joueurs: {
    quota: 30,
    quotas: { gratuit: 30, aventurier: 150, legende: 500 },
    joueurs: [
      { pseudo: 'Alix', palier: 'gratuit', appels: 31, cout: '0.006000', part_quota: 1.0333 },
      { pseudo: 'Basile', palier: 'gratuit', appels: 25, cout: '0.005000', part_quota: 0.8333 },
      { pseudo: 'Camille', palier: 'aventurier', appels: 3, cout: '0.001000', part_quota: 0.02 },
    ],
  },
  'appels?erreurs_seulement=false': [appel],
  'appels?erreurs_seulement=true': [{ ...appel, id: 2, succes: false, erreur: 'coupee' }],
  'demandes-bloquees': [
    {
      id: 1,
      cree_le: '2026-12-08T08:00:00Z',
      source: 'guide',
      raison: 'hors_sujet',
      pseudo: null,
      texte: BALISE,
    },
  ],
  stock: {
    enigmes: [{ type: 'suite', nom: 'Suite logique', disponibles: 7 }],
    themes_visibles: 4,
    themes_masques: 1,
  },
  simulation: {
    panne_simulee: '',
    choix: [
      { code: '', nom: 'Aucune' },
      { code: 'delai', nom: 'Délai dépassé' },
      { code: 'credit', nom: 'Crédit épuisé' },
    ],
  },
}

const vides = {
  ...donnees,
  'couts-par-jour': [{ jour: '2026-12-08', appels: 0, erreurs: 0, cout: '0.000000' }],
  repartition: { jours: 30, usages: [], modeles: [] },
  joueurs: { quota: 30, quotas: { gratuit: 30 }, joueurs: [] },
  'appels?erreurs_seulement=false': [],
  'appels?erreurs_seulement=true': [],
  'demandes-bloquees': [],
}

function serveur(reponses: Record<string, unknown>, statut = 200) {
  return simulerServeur(
    Object.fromEntries(
      Object.entries(reponses).map(([chemin, corps]) => [
        `GET /api/tableau-admin/${chemin}`,
        () => reponseJson(statut, corps),
      ]),
    ),
  )
}

let wrapper: VueWrapper

async function monter() {
  const resultat = await monterAvecRouteur(
    AdminView,
    { attachTo: document.body },
    '/tableau-admin',
    (pinia) => {
      useSessionStore(pinia).utilisateur = {
        id: 1,
        email: 'admin@example.com',
        pseudo: 'Gardien',
        est_admin: true,
        email_verifie: true,
        inscrit_le: '2026-11-10T19:00:00Z',
      }
    },
  )
  wrapper = resultat.wrapper as VueWrapper
  await flushPromises()
}

const lisible = (texte: string) => texte.replace(/\s+/g, ' ').trim()

function bloc(titre: string) {
  const region = wrapper.findAll('[role="region"]').find((r) => r.get('h2').text() === titre)
  if (!region) throw new Error(`Bloc introuvable : « ${titre} »`)
  return region
}

const texteDe = (titre: string) => lisible(bloc(titre).text())

async function violations() {
  const resultats = await axe(document.body, { rules: { 'color-contrast': { enabled: false } } })
  return resultats.violations.map((v) => `${v.id} : ${v.nodes.length} élément(s) — ${v.help}`)
}

afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('AdminView avec des données', () => {
  it('affiche les dix blocs', async () => {
    serveur(donnees)
    await monter()
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual([
      'Indicateurs',
      'Coût par jour',
      'Répartition',
      'Coûts unitaires',
      'Erreurs par catégorie',
      'Consommation par joueur',
      'Derniers appels IA',
      'Demandes bloquées',
      'État du stock',
      'Simulation d’erreur IA',
    ])
  })

  it('remplit chaque bloc avec les valeurs du serveur', async () => {
    serveur(donnees)
    await monter()
    expect(texteDe('Indicateurs')).toContain('0,032000 $')
    expect(texteDe('Indicateurs')).toContain('10 %')
    expect(texteDe('Répartition')).toContain('Énigme')
    expect(texteDe('Coûts unitaires')).toContain('0,000250 $')
    expect(texteDe('Erreurs par catégorie')).toContain('Inexploitable')
    expect(texteDe('Consommation par joueur')).toContain('quota de 30 appels')
    expect(texteDe('Derniers appels IA')).toContain('Tri du guide')
    expect(texteDe('Demandes bloquées')).toContain('Hors sujet')
    expect(texteDe('État du stock')).toContain('Suite logique')
  })

  it('double les barres d’un tableau et les cache aux lecteurs d’écran', async () => {
    serveur(donnees)
    await monter()
    const barres = bloc('Coût par jour').findAll('[data-barre]')
    expect(barres.map((b) => b.attributes('style'))).toEqual(['height: 100%;', 'height: 25%;'])
    expect(barres[0]!.element.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(bloc('Coût par jour').findAll('tbody tr')).toHaveLength(2)
  })

  it('montre le palier et son quota pour chaque joueur', async () => {
    serveur(donnees)
    await monter()
    const lignes = bloc('Consommation par joueur')
      .findAll('tbody tr')
      .map((l) => lisible(l.text()))
    expect(lignes[2]).toContain('Aventurier (150)')
  })

  it('applique une panne simulée et affiche qu’elle est active', async () => {
    const appels = serveur(donnees)
    const routeur = vi.mocked(fetch)
    const precedent = routeur.getMockImplementation()!
    routeur.mockImplementation(async (url, init) => {
      if (init?.method === 'PUT') {
        appels.push(`PUT ${url}`)
        return reponseJson(200, { ...donnees.simulation, panne_simulee: 'credit' })
      }
      return precedent(url, init)
    })
    await monter()
    await bloc('Simulation d’erreur IA').find('input[value="credit"]').setValue(true)
    trouverBouton(bloc('Simulation d’erreur IA').element, 'Appliquer').click()
    await flushPromises()
    expect(appels).toContain('PUT /api/tableau-admin/simulation')
    expect(texteDe('Simulation d’erreur IA')).toContain('Active : Crédit épuisé')
  })

  it('signale en toutes lettres un quota atteint ou proche', async () => {
    serveur(donnees)
    await monter()
    const lignes = bloc('Consommation par joueur')
      .findAll('tbody tr')
      .map((l) => lisible(l.text()))
    expect(lignes[0]).toContain('Atteint')
    expect(lignes[1]).toContain('Proche')
    expect(lignes[2]).not.toMatch(/Atteint|Proche/)
  })

  it('affiche une demande bloquée comme du texte, jamais comme du HTML', async () => {
    serveur(donnees)
    await monter()
    expect(texteDe('Demandes bloquées')).toContain(BALISE)
    expect(bloc('Demandes bloquées').find('img').exists()).toBe(false)
  })

  it('recalcule la projection quand le nombre change', async () => {
    serveur(donnees)
    await monter()
    const champ = bloc('Coûts unitaires').get('input[type="number"]')
    const sortie = () => lisible(bloc('Coûts unitaires').get('output').text())
    expect(sortie()).toBe('0,025000 $')
    await champ.setValue('8000')
    expect(sortie()).toBe('2,00 $')
    await champ.setValue('-5')
    expect(sortie()).toBe('—')
  })

  it('ne demande que les erreurs quand le filtre est coché', async () => {
    const appels = serveur(donnees)
    await monter()
    await bloc('Derniers appels IA').get('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(appels).toContain('GET /api/tableau-admin/appels?erreurs_seulement=true')
    expect(texteDe('Derniers appels IA')).toContain('Réponse coupée')
  })

  it('relit tout avec « Actualiser », en lecture seule', async () => {
    const appels = serveur(donnees)
    await monter()
    expect(appels).toHaveLength(8)
    trouverBouton(document.body, 'Actualiser').click()
    await flushPromises()
    expect(appels).toHaveLength(16)
    expect(appels.every((a) => a.startsWith('GET '))).toBe(true)
  })

  it('ne présente aucune violation axe', async () => {
    serveur(donnees)
    await monter()
    expect(await violations()).toEqual([])
  })
})

describe('AdminView sans données, en attente ou en erreur', () => {
  it('explique chaque bloc vide', async () => {
    serveur(vides)
    await monter()
    expect(texteDe('Coût par jour')).toContain('Aucun appel sur la période.')
    expect(texteDe('Répartition')).toContain('Aucun appel sur la période.')
    expect(texteDe('Consommation par joueur')).toContain('Aucun joueur actif sur 24 heures.')
    expect(texteDe('Derniers appels IA')).toContain('Aucun appel enregistré.')
    expect(texteDe('Demandes bloquées')).toContain('Aucune demande bloquée.')
    expect(await violations()).toEqual([])
  })

  it('annonce le chargement tant que le serveur n’a pas répondu', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    await monter()
    expect(wrapper.findAll('[role="status"]').length).toBeGreaterThanOrEqual(9)
    expect(trouverBouton(document.body, 'Actualisation').disabled).toBe(true)
  })

  it('prévient quand le serveur est injoignable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    await monter()
    const alertes = wrapper.findAll('[role="alert"]')
    expect(alertes).toHaveLength(10)
    expect(alertes[0]!.text()).toBe('Impossible de joindre le serveur.')
  })

  it('prévient quand l’accès administrateur n’est plus valide', async () => {
    serveur(donnees, 403)
    await monter()
    expect(texteDe('Indicateurs')).toContain('Ton accès administrateur n’est plus valide.')
    expect(await violations()).toEqual([])
  })
})
