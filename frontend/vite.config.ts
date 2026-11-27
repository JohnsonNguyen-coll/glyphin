import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  envDir: '..',
  build: { copyPublicDir: false },
  plugins: [{
    name: 'glyphin-third-party-notices',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD_PARTY_NOTICES.md',
        source: readFileSync(new URL('./THIRD_PARTY_NOTICES.md', import.meta.url), 'utf8'),
      })
    },
  }],
})
