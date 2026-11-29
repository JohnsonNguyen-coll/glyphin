import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { researchFeed } from '../backend/research/feed'
import { researchEvidence } from '../backend/research/evidence'

export default defineConfig({
  envDir: '..',
  build: { copyPublicDir: false },
  esbuild: { legalComments: 'eof' },
  plugins: [{
    name: 'research-api',
    configureServer(server) {
      server.middlewares.use('/api/research/feed', researchFeed)
      server.middlewares.use('/api/research/evidence', researchEvidence)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/research/feed', researchFeed)
      server.middlewares.use('/api/research/evidence', researchEvidence)
    },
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
