import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/server.ts', 'src/config.ts'],
  format: ['esm'],
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: false,
  noExternal: [
    '@kakisteps/domain',
    '@kakisteps/agent-core',
    '@kakisteps/whatsapp-core',
    '@kakisteps/test-fixtures'
  ]
})
