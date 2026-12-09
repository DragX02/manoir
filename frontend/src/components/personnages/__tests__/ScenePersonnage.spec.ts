import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import ScenePersonnage from '../ScenePersonnage.vue'

function monter() {
  const clic = vi.fn()
  const wrapper = mount(ScenePersonnage, {
    props: { classe: 'mage', libre: true },
    slots: { default: () => h('button', { type: 'button', onClick: clic }, '›') },
  })
  const capture = vi.fn()
  wrapper.element.setPointerCapture = capture
  return { wrapper, clic, capture }
}

describe('ScenePersonnage', () => {
  it('un appui sur un bouton de l’aperçu ne capture pas le pointeur', async () => {
    const { wrapper, clic, capture } = monter()
    const bouton = wrapper.get('button')
    await bouton.trigger('pointerdown', { clientX: 10, pointerId: 1 })
    await wrapper.trigger('pointermove', { clientX: 60, pointerId: 1 })
    await bouton.trigger('pointerup', { pointerId: 1 })
    await bouton.trigger('click')
    expect(capture).not.toHaveBeenCalled()
    expect(clic).toHaveBeenCalledTimes(1)
  })

  it('un simple clic sur l’aperçu ne capture pas le pointeur', async () => {
    const { wrapper, capture } = monter()
    await wrapper.trigger('pointerdown', { clientX: 100, pointerId: 2 })
    await wrapper.trigger('pointermove', { clientX: 102, pointerId: 2 })
    await wrapper.trigger('pointerup', { pointerId: 2 })
    expect(capture).not.toHaveBeenCalled()
  })

  it('un vrai glissé capture le pointeur pour tourner le héros', async () => {
    const { wrapper, capture } = monter()
    await wrapper.trigger('pointerdown', { clientX: 100, pointerId: 3 })
    await wrapper.trigger('pointermove', { clientX: 140, pointerId: 3 })
    expect(capture).toHaveBeenCalledWith(3)
  })
})
