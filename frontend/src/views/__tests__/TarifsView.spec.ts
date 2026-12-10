import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import TarifsView from '../TarifsView.vue'

const tarifs = {
  jours: 30,
  appels_mesures: 120,
  etages_mesures: 8,
  cout_appel: '0.000400',
  cout_etage: null,
  taux_usd_eur: '0.92',
  paliers: [
    {
      code: 'gratuit',
      nom: 'Gratuit',
      prix: '0.00',
      quota_jour: 30,
      cout_max_mois: '0.36',
      marge: '-0.36',
    },
    {
      code: 'aventurier',
      nom: 'Aventurier',
      prix: '4.99',
      quota_jour: 150,
      cout_max_mois: '1.80',
      marge: '3.19',
    },
  ],
}

afterEach(() => vi.unstubAllGlobals())

describe('TarifsView', () => {
  it('montre le calcul du coût au prix pour chaque palier', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(200, tarifs) })
    const { wrapper } = await monterAvecRouteur(TarifsView, {}, '/tarifs')
    await flushPromises()
    const lignes = wrapper.findAll('tbody tr').map((l) => l.text().replace(/\s+/g, ' '))
    expect(lignes[1]).toContain('Aventurier')
    expect(lignes[1]).toContain('1,80 €')
    expect(lignes[1]).toContain('3,19 €')
    expect(wrapper.text()).toContain('120 appels payants mesurés')
    expect(wrapper.text()).toContain('Pas encore mesuré')
  })

  it('prévient quand les tarifs sont indisponibles', async () => {
    simulerServeur({ 'GET /api/tarifs': () => reponseJson(500, {}) })
    const { wrapper } = await monterAvecRouteur(TarifsView, {}, '/tarifs')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('pas disponibles')
  })
})
