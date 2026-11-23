import { describe, expect, it } from 'vitest'

import { lienTransparenceIA } from '@/data/legal'
import { monterAvecRouteur } from '@/test/outils'

import MentionIA from '../MentionIA.vue'

describe('MentionIA', () => {
  it('affiche un texte réel et pas seulement une icône', async () => {
    const { wrapper } = await monterAvecRouteur(MentionIA)
    expect(wrapper.text()).toContain('Contenu généré par une IA')
  })

  it('renvoie vers la section transparence IA', async () => {
    const { wrapper } = await monterAvecRouteur(MentionIA)
    const lien = wrapper.get('a')
    expect(lien.text()).toBe('En savoir plus')
    expect(lien.attributes('href')).toBe(lienTransparenceIA)
    expect(lienTransparenceIA).toBe('/mentions-legales#transparence-ia')
  })
})
