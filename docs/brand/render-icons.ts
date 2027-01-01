// Renders the icons of public/manifest.webmanifest: node docs/brand/render-icons.ts
// The `playwright screenshot` command cannot keep the background transparent.
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const icons = [
  { page: 'icon.html', size: 192, file: 'icon-192.png' },
  { page: 'icon.html', size: 512, file: 'icon-512.png' },
  { page: 'icon-maskable.html', size: 512, file: 'icon-maskable-512.png' },
]

const browser = await chromium.launch()
for (const { page: source, size, file } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.goto(new URL(source, import.meta.url).href)
  const path = fileURLToPath(new URL(`../../public/${file}`, import.meta.url))
  await page.screenshot({ path, omitBackground: true })
}
await browser.close()
