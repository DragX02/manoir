import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AttenteIA from '@/components/partie/AttenteIA.vue'
import { PHRASES_CREATION, messageErreurDonjon } from '@/donjon/attente'

describe('attente du donjon', () => {
  it('affiche les phrases du donjon quand on les donne', () => {
    const vue = mount(AttenteIA, {
      props: {
        effet: 'brume',
        titre: 'Les agents préparent ton donjon…',
        phrases: PHRASES_CREATION,
      },
    })
    expect(vue.text()).toContain('Les agents préparent ton donjon…')
    expect(vue.text()).toContain(PHRASES_CREATION[0])
    vue.unmount()
  })

  it('garde les phrases du thème sans phrases données', () => {
    const vue = mount(AttenteIA, { props: { effet: 'givre' } })
    expect(vue.text()).toContain('Le givre grave des signes sur la vitre…')
    vue.unmount()
  })

  it('traduit les erreurs du serveur', () => {
    expect(messageErreurDonjon(502, 'Erreur inattendue.', 'défaut')).toContain('trop de temps')
    expect(messageErreurDonjon(503, 'panne', 'défaut')).toContain('indisponibles')
    expect(messageErreurDonjon(429, 'Plus de crédit.', 'défaut')).toBe('Plus de crédit.')
    expect(messageErreurDonjon(undefined, '', 'défaut')).toBe('défaut')
  })
})
