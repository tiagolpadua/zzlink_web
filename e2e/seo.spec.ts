import { lowContrastTexts } from './contrast'
import { test, expect, type Page } from './test'

const SITE = 'https://zapzaplink.pages.dev/'
const content = (page: Page, selector: string): Promise<string | null> =>
  page.locator(selector).getAttribute('content')

test('has an icon and a sharing preview', async ({ page, request }) => {
  await page.goto('/')
  for (const path of ['/favicon.svg', '/apple-touch-icon.png', '/og.png']) {
    const response = await request.get(path)
    expect(response.headers()['content-type']).toContain('image/')
  }
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE)
  expect(await content(page, 'meta[property="og:url"]')).toBe(SITE)
  expect(await content(page, 'meta[property="og:image"]')).toBe(`${SITE}og.png`)
  expect(await content(page, 'meta[name="description"]')).toContain('Instalável')

  const image = await request.get('/og.png')
  const png = await image.body()
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
})

// Google checks it from time to time: without the tag, the owner loses access to Search Console
test('proves to Google who owns the site', async ({ page }) => {
  await page.goto('/')
  expect(await content(page, 'meta[name="google-site-verification"]')).toBe(
    'jWAiVL0S81Lu_hPAUCDame4Mn_yXu_7rt7vAw-b8Z-M',
  )
})

test('leads search engines to the sitemap', async ({ page, request }) => {
  const robots = await request.get('/robots.txt')
  expect(await robots.text()).toContain(`Sitemap: ${SITE}sitemap.xml`)

  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.headers()['content-type']).toContain('xml')
  await page.goto('/')
  const addresses = await page.evaluate(
    (xml) => {
      const parsed = new DOMParser().parseFromString(xml, 'application/xml')
      return [...parsed.documentElement.querySelectorAll(':scope > url > loc')].map(
        (loc) => loc.textContent,
      )
    },
    await sitemap.text(),
  )
  expect(addresses).toEqual([SITE])
})

test('unknown addresses answer 404', async ({ request }) => {
  const response = await request.get('/a/b/c')
  expect(response.status()).toBe(404)
})

test('the 404 page leads home', async ({ page }) => {
  await page.goto('/404.html')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página não encontrada')
  expect(await lowContrastTexts(page)).toEqual([])
  // Cloudflare serves it for any depth, so a relative address would break
  const addresses = await page
    .locator('[src], [href]')
    .evaluateAll((all) => all.map((e) => e.getAttribute('src') ?? e.getAttribute('href')))
  expect(addresses.length).toBeGreaterThan(2)
  for (const address of addresses) expect(address).toMatch(/^\//)
  await page.getByRole('link', { name: 'Ir para o início' }).click()
  await expect(page.getByLabel('Número de telefone')).toBeVisible()
})
