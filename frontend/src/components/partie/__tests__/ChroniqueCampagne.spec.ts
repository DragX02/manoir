import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ChroniqueCampagne from '../ChroniqueCampagne.vue'

function servir(campagne: unknown, statut = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(campagne), { status: statut })),
  )
}

afterEach(() => vi.unstubAllGlobals())

const base = {
  saison: 1,
  chapitre: 3,
  chapitres: 10,
  etape: 'L’allié',
  mystere: 'Qui a maudit les Valcourt ?',
  chroniques: [
    { etage: 1, titre: 'La crypte', resume: 'Étage 1 : Goule (épargné).' },
    { etage: 2, titre: 'Les cendres', resume: 'Étage 2 : Spectre (vaincu).' },
  ],
  penchant: { misericorde: 2, ambition: 1 },
  fin: null,
}

describe('ChroniqueCampagne', () => {
  it('raconte les chapitres joués, le mystère et le penchant', async () => {
    servir({ campagne: base })
    const wrapper = mount(ChroniqueCampagne)
    await flushPromises()
    expect(wrapper.text()).toContain('Qui a maudit les Valcourt ?')
    expect(wrapper.text()).toContain('Clémence 2 · Ambition 1')
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(wrapper.text()).not.toContain('Coupable')
  })

  it('montre la fin et le coupable une fois la campagne terminée', async () => {
    servir({
      campagne: {
        ...base,
        fin: { fin: 'pacte', texte: 'Le manoir a un nouveau maître.' },
        coupable: 'Aldric Valcourt',
      },
    })
    const wrapper = mount(ChroniqueCampagne)
    await flushPromises()
    expect(wrapper.text()).toContain('Fin : Le pacte')
    expect(wrapper.text()).toContain('Coupable : Aldric Valcourt')
  })

  it('sans campagne ni réseau, invite à descendre', async () => {
    servir({ detail: 'panne' }, 503)
    const wrapper = mount(ChroniqueCampagne)
    await flushPromises()
    expect(wrapper.text()).toContain('Ton histoire commence au premier étage.')
  })
})
