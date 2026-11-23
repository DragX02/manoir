import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ChampFormulaire from '../ChampFormulaire.vue'

function monter(props: Record<string, unknown> = {}) {
  return mount(ChampFormulaire, {
    props: { id: 'champ', label: 'Mot de passe', modelValue: 'secret', type: 'password', ...props },
  })
}

const entree = (wrapper: ReturnType<typeof monter>) => wrapper.get('input')

describe('ChampFormulaire, œil du mot de passe', () => {
  // Protège : par défaut le mot de passe est caché.
  it('cache le mot de passe au départ', () => {
    const wrapper = monter()
    expect(entree(wrapper).attributes('type')).toBe('password')
    expect(wrapper.get('button').attributes('aria-label')).toBe('Afficher le mot de passe')
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
  })

  it('montre le mot de passe au clic, puis le recache', async () => {
    const wrapper = monter()
    await wrapper.get('button').trigger('click')
    expect(entree(wrapper).attributes('type')).toBe('text')
    expect(wrapper.get('button').attributes('aria-label')).toBe('Masquer le mot de passe')
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('true')
    await wrapper.get('button').trigger('click')
    expect(entree(wrapper).attributes('type')).toBe('password')
  })

  // Protège : l'œil ne doit pas envoyer le formulaire, ni perdre ce qui est déjà tapé.
  it('n’envoie pas le formulaire et garde la valeur', async () => {
    const wrapper = monter()
    expect(wrapper.get('button').attributes('type')).toBe('button')
    await wrapper.get('button').trigger('click')
    expect((entree(wrapper).element as HTMLInputElement).value).toBe('secret')
  })

  // Protège : les gestionnaires de mots de passe et l'accessibilité gardent leurs repères.
  it('garde l’autocomplétion et l’étiquette liée', async () => {
    const wrapper = monter({ autocomplete: 'current-password' })
    await wrapper.get('button').trigger('click')
    expect(entree(wrapper).attributes('autocomplete')).toBe('current-password')
    expect(wrapper.get('label').attributes('for')).toBe('champ')
  })

  it('se désactive avec le champ', () => {
    const wrapper = monter({ desactive: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })

  // Protège : seuls les mots de passe ont un œil.
  it.each([undefined, 'email', 'text'])('n’affiche pas d’œil pour le type %s', (type) => {
    const wrapper = monter({ type, modelValue: 'a@b.fr' })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
