import { test, expect } from './test'

test('serves the published security policy', async ({ page }) => {
  const response = await page.goto('/')
  const policy = response?.headers()['content-security-policy'] ?? ''
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).not.toContain('unsafe')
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
