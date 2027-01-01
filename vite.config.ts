/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

// Headers that Cloudflare Pages sends with every page: the `/*` rule of its _headers file
function readHeaders(path: string): Record<string, string> {
  const lines = readFileSync(path, 'utf8').split('\n')
  const headers: Record<string, string> = {}
  const rules = lines.slice(lines.indexOf('/*') + 1)
  for (const line of rules) {
    const match = /^\s+([\w-]+):\s*(.+)$/.exec(line)
    if (!match) break
    headers[match[1]] = match[2]
  }
  if (!lines.includes('/*') || Object.keys(headers).length === 0) {
    throw new Error(`No headers for /* in ${path}`)
  }
  return headers
}

export default defineConfig({
  // Unknown addresses answer 404 instead of the home page, as on Cloudflare
  appType: 'mpa',
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    outDir: 'dist',
    // The security policy blocks data: URLs
    assetsInlineLimit: 0,
    rollupOptions: { input: ['index.html', '404.html'] },
  },
  preview: {
    headers: readHeaders('./public/_headers'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // main.ts and qr.ts are only covered by the browser tests. This is a temporary deviation from
      // the coverage rule, recorded in "Agentic workflow" in AGENTS.md. Do not add other files here.
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/main.ts', 'src/qr.ts'],
      thresholds: { lines: 75 },
    },
  },
})
