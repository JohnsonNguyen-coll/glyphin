import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { researchFeed } from '../backend/research/feed'

export default defineConfig({
  envDir: '..',
  build: { copyPublicDir: false },
  esbuild: { legalComments: 'eof' },
  plugins: [{
    name: 'research-api',
    configureServer(server) { server.middlewares.use('/api/research/feed', researchFeed) },
    configurePreviewServer(server) { server.middlewares.use('/api/research/feed', researchFeed) },
  }, {
    name: 'space-grotesk-license',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets/space-grotesk-OFL.txt',
        source: readFileSync(new URL('../node_modules/@fontsource-variable/space-grotesk/LICENSE', import.meta.url)),
      })
    },
  }],
})
