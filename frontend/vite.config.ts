import { defineConfig } from 'vite'

export default defineConfig({
  envDir: '..',
  build: { copyPublicDir: false },
  esbuild: { legalComments: 'eof' },
})
