import { test, expect, type Locator, type Page } from '@playwright/test'

const ERROR = 'Não foi possível gerar o QR Code.'
const download = (page: Page): Locator => page.getByRole('button', { name: 'Baixar PNG' })
const open = (page: Page): Promise<void> => page.getByRole('button', { name: 'QR Code' }).click()
const pixels = (page: Page): Promise<string> =>
  page.locator('#qr-container').evaluate((c) => (c as HTMLCanvasElement).toDataURL())

async function generate(page: Page, number = '11912345678'): Promise<void> {
  await page.getByLabel('Número de telefone').fill(number)
  await page.getByRole('button', { name: 'Gerar link' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('draws the QR code and downloads it', async ({ page }) => {
  await generate(page)
  const blank = await pixels(page)
  await open(page)
  await expect(download(page)).toBeEnabled()
  expect(await pixels(page)).not.toBe(blank)
  const event = page.waitForEvent('download')
  await download(page).click()
  const file = await event
  expect(file.suggestedFilename()).toBe('zzlink-qr.png')
})

test('warns when the library does not load', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.abort())
  await generate(page)
  await open(page)
  await expect(page.getByRole('dialog')).toContainText(ERROR)
  await expect(download(page)).toBeDisabled()
})

test('warns when the link does not fit and recovers on the next link', async ({ page }) => {
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('a'.repeat(3000))
  await generate(page)
  await open(page)
  await expect(page.getByText(ERROR)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Remover mensagem' }).click()
  await generate(page)
  await open(page)
  await expect(download(page)).toBeEnabled()
  await expect(page.getByText(ERROR)).toBeHidden()
})

test('closing while loading never shows the previous QR code', async ({ page }) => {
  const gate = Promise.withResolvers<unknown>()
  await page.route('**/assets/*.js', async (route) => {
    await gate.promise
    await route.continue()
  })
  await generate(page, '11912345678')
  const blank = await pixels(page)
  await open(page)
  await expect(download(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  const loaded = page.waitForResponse('**/assets/*.js')
  gate.resolve(null)
  const response = await loaded
  await response.finished()
  await page.waitForTimeout(300)
  expect(await pixels(page)).toBe(blank)

  await generate(page, '21987654321')
  await open(page)
  await expect(download(page)).toBeEnabled()
  expect(await pixels(page)).not.toBe(blank)
})
