import { test, expect, type Locator, type Page } from '@playwright/test'

const phone = (page: Page): Locator => page.getByLabel('Número de telefone')

async function generate(page: Page): Promise<void> {
  await page.goto('/')
  await phone(page).fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result')).toBeVisible()
}

test('editing the message discards the old link', async ({ page }) => {
  await generate(page)
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('Oi')
  await expect(page.locator('.zz-result')).toBeHidden()
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result-link')).toHaveText('https://wa.me/5511912345678?text=Oi')
  await page.getByRole('button', { name: 'Remover mensagem' }).click()
  await expect(page.locator('.zz-result')).toBeHidden()
})

test('Escape keeps the focus when nothing is open', async ({ page }) => {
  await generate(page)
  await phone(page).focus()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300) // o bug move o foco depois do evento
  await expect(phone(page)).toBeFocused()
})

test('Escape closes the QR modal and returns the focus', async ({ page }) => {
  await generate(page)
  await page.getByRole('button', { name: 'QR Code' }).click()
  // The focus trap starts a moment after the modal shows up
  await expect(page.getByRole('button', { name: 'Fechar' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('#qr-trigger')).toBeFocused()
})

test('clicking anywhere else closes the country list', async ({ page }) => {
  await page.goto('/')
  await page.locator('.zz-country-btn').click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
})

test('copying from the history does not mark the result as copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await generate(page)
  await page.locator('.zz-history-item').getByRole('button', { name: 'Copiar' }).click()
  await expect(page.locator('.zz-toast')).toHaveText('Link copiado!')
  // Read once: a retrying assertion would outlast the 1.6 s the wrong label stays up
  const label = await page.locator('.zz-btn-copy').textContent()
  expect(label?.trim()).toBe('Copiar')
  await page.locator('.zz-btn-copy').click()
  await expect(page.locator('.zz-btn-copy')).toHaveText('Copiado!')
})

test.describe('before Alpine starts', () => {
  test.use({ javaScriptEnabled: false })

  test('initially hidden elements stay hidden', async ({ page }) => {
    await page.goto('/')
    for (const selector of [
      '.zz-modal-overlay',
      '.zz-dropdown',
      '.zz-clear-btn',
      '.zz-error',
      '.zz-textarea',
      '.zz-result',
      '.zz-toast',
      '.zz-history-clear',
      '.zz-history-list',
    ]) {
      await expect(page.locator(selector)).toBeHidden()
    }
  })
})
