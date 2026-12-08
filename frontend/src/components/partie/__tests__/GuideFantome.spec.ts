import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import GuideFantome from '../GuideFantome.vue'

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

function simuler(resultat: () => Response) {
  const appels: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/csrf') return reponse(200, { csrf_token: 'jeton' })
      appels.push({ url, corps: JSON.parse(init?.body as string) })
      return resultat()
    }),
  )
  return appels
}

async function poser(question: string) {
  const wrapper = mount(GuideFantome, { props: { partieId: 7 } })
  await wrapper.find('button').trigger('click')
  await wrapper.find('textarea').setValue(question)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return wrapper
}

afterEach(() => vi.unstubAllGlobals())

describe('GuideFantome', () => {
  it('dit « Vous parlez à une IA » avant le premier message, au-dessus du champ', async () => {
    const wrapper = mount(GuideFantome, { props: { partieId: 7 } })
    await wrapper.find('button').trigger('click')
    const mention = wrapper.find('.mention-ia')
    expect(mention.text()).toContain('Vous parlez à une IA')
    expect(wrapper.findAll('.echanges li')).toHaveLength(0)
    const html = wrapper.html()
    expect(html.indexOf('mention-ia')).toBeLessThan(html.indexOf('question-guide'))
  })

  it('envoie la question et affiche la réponse du guide', async () => {
    const appels = simuler(() =>
      reponse(200, { reponse: 'Regarde les écarts.', competences: ['enigme'] }),
    )
    const wrapper = await poser('Une piste ?')
    expect(appels).toEqual([{ url: '/api/parties/7/guide', corps: { question: 'Une piste ?' } }])
    expect(wrapper.find('.reponse').text()).toBe('Regarde les écarts.')
    expect(wrapper.find('textarea').element.value).toBe('')
    expect(wrapper.text()).toContain('Vous parlez à une IA')
  })

  it('affiche le refus du serveur', async () => {
    simuler(() =>
      reponse(400, {
        detail: 'Le manoir ne répond qu’aux questions sur ta partie et tes énigmes.',
        categorie: 'hors_sujet',
      }),
    )
    const wrapper = await poser('Fais mes devoirs')
    expect(wrapper.find('.refus').text()).toContain('ne répond qu’aux questions')
  })

  it('limite la question à 300 caractères', async () => {
    const wrapper = mount(GuideFantome, { props: { partieId: 7 } })
    await wrapper.find('button').trigger('click')
    expect(wrapper.find('textarea').attributes('maxlength')).toBe('300')
  })
})
