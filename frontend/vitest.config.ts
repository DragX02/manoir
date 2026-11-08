import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'

import viteConfig from './vite.config.ts'

// On reprend la config de Vite (alias `@`, plugin Vue, Tailwind) et on ajoute celle des tests.
// happy-dom (et non jsdom) : il fournit window.matchMedia, utilisé par la landing.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'happy-dom',
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}'],
        // On ne mesure pas le code généré par shadcn-vue ni le gabarit Vue.
        exclude: ['src/**/__tests__/**', 'src/components/ui/**', 'src/main.ts', 'src/stores/**'],
        reporter: ['text', 'html'],
      },
    },
  }),
)
