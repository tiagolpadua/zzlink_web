import { test, expect } from './test'

interface Manifest {
  name: string
  start_url: string
  display: string
  icons: { src: string; sizes: string; type: string; purpose?: string }[]
}

test('Chrome can install the site', async ({ page }) => {
  await page.goto('/')
  const chrome = await page.context().newCDPSession(page)
  // Chrome fetches the manifest here, under the published security policy
  const { url, errors } = await chrome.send('Page.getAppManifest')
  expect(url).toMatch(/\/manifest\.webmanifest$/)
  expect(errors).toEqual([])

  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors')
  // Playwright's pages are always incognito, where nothing can be installed
  const problems = installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')
  expect(problems).toEqual([])
})

test('the manifest describes icons that exist', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.headers()['content-type']).toContain('application/manifest+json')
  const manifest = (await response.json()) as Manifest
  expect(manifest).toMatchObject({ name: 'ZZLink', start_url: '/', display: 'standalone' })

  const kinds = manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`)
  expect(kinds).toEqual(['192x192 any', '512x512 any', '512x512 maskable'])
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src)
    expect(image.headers()['content-type']).toBe(icon.type)
    const png = await image.body()
    expect([png.readUInt32BE(16), png.readUInt32BE(20)].join('x')).toBe(icon.sizes)
  }
})
