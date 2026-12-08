import { describe, expect, it } from 'vitest'

import { monterAvecRouteur } from '@/test/outils'

import PiedDePageLegal from '../PiedDePageLegal.vue'

describe('PiedDePageLegal', () => {
  it('donne le lien vers la page légale', async () => {
    const { wrapper } = await monterAvecRouteur(PiedDePageLegal)
    const liens = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(liens).toContain('/mentions-legales')
    expect(liens).toContain('/mentions-legales#confidentialite')
  })
})
