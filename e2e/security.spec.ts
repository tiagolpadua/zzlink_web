import { test, expect } from './test'

test('serves the published security policy', async ({ page }) => {
  const response = await page.goto('/')
  const policy = response?.headers()['content-security-policy'] ?? ''
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).not.toContain('unsafe')
})

test('allows only the Cloudflare analytics domains', async ({ page }) => {
  const response = await page.goto('/')
  const policy = response?.headers()['content-security-policy'] ?? ''
  const external = policy.split(';').flatMap((directive) => {
    const [name, ...sources] = directive.trim().split(/\s+/)
    return sources.filter((s) => !s.startsWith("'")).map((s) => `${name} ${s}`)
  })
  expect(external).toEqual([
    'script-src https://static.cloudflareinsights.com',
    'connect-src https://cloudflareinsights.com',
  ])
})

// Cloudflare adds the real script when it publishes: here a fake one takes its place
test('lets the Cloudflare beacon load and report', async ({ page }) => {
  const script = 'https://static.cloudflareinsights.com/beacon.min.js'
  const report = 'https://cloudflareinsights.com/cdn-cgi/rum'
  await page.route(script, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `void fetch('${report}', { method: 'POST', mode: 'no-cors' })`,
    }),
  )
  await page.route(report, (route) => route.fulfill({ status: 204 }))
  await page.goto('/')
  const reported = page.waitForRequest(report)
  await page.addScriptTag({ url: script })
  const request = await reported
  expect(request.method()).toBe('POST')
})

test('requests nothing from other sites', async ({ page, baseURL }) => {
  const external: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL ?? '')) external.push(request.url())
  })
  await page.goto('/')
  const loaded = await page.evaluate(async () => {
    const fonts = await document.fonts.ready
    return [...fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
  })
  expect(external).toEqual([])
  expect(loaded).toContain('Manrope Variable')
  expect(loaded).toContain('Space Grotesk Variable')
})

test('rare states work under the policy', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = (): Promise<void> => Promise.reject(new Error('denied'))
  })
  await page.goto('/')
  await page.getByLabel('Número de telefone').fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await page.locator('.zz-btn-copy').click()
  await expect(page.locator('.zz-toast--error')).toHaveText('Falha ao copiar.')
  await page.getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByText('Nenhum link ainda')).toBeVisible()
})

test('the remaining buttons work under the policy', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = (url): null => {
      document.title = String(url)
      return null
    }
    navigator.share = (data): Promise<void> => {
      document.title = `shared ${data?.url ?? ''}`
      return Promise.resolve()
    }
  })
  await page.goto('/')
  await page.getByLabel('Número de telefone').fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await page.getByRole('button', { name: 'Abrir' }).click()
  await expect(page).toHaveTitle('https://wa.me/5511912345678')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page).toHaveTitle('shared https://wa.me/5511912345678')
  await page.getByRole('button', { name: 'QR Code' }).click()
  await page.locator('.zz-modal-overlay').click({ position: { x: 5, y: 5 } })
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.locator('.zz-history-clear').click()
  await expect(page.getByText('Nenhum link ainda')).toBeVisible()
})
