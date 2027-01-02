import { test, expect, type Locator, type Page } from './test'

const phone = (page: Page): Locator => page.getByLabel('Número de telefone')

async function generate(page: Page): Promise<void> {
  await page.goto('/')
  await phone(page).fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result')).toBeVisible()
}

test('the phone has the focus at the start', async ({ page }) => {
  await page.goto('/')
  await expect(phone(page)).toBeFocused()
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true })

  test('nothing has the focus at the start', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.zz-version')).toHaveText(/^v\d/) // Alpine has started
    await expect(phone(page)).not.toBeFocused()
  })
})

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

test('password managers are asked to leave the phone field alone', async ({ page }) => {
  await page.goto('/')
  await expect(phone(page)).toHaveAttribute('data-lpignore', 'true') // LastPass
  await expect(phone(page)).toHaveAttribute('data-1p-ignore') // 1Password
  await expect(phone(page)).toHaveAttribute('data-bwignore', 'true') // Bitwarden
  await expect(phone(page)).toHaveAttribute('autocomplete', 'tel')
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

test('a recent link goes back to the card', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('Oi & tchau')
  await phone(page).fill('+351 912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).first().click()
  await phone(page).fill('+55 11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()

  await page.getByRole('button', { name: 'Recarregar link de +351 912 345 678' }).press('Enter')
  const link = 'https://wa.me/351912345678?text=Oi%20%26%20tchau'
  await expect(page.locator('.zz-result-link')).toHaveText(link)
  await expect(page.locator('#result')).toBeFocused()
  await expect(phone(page)).toHaveValue('912 345 678')
  await expect(page.locator('.zz-textarea')).toHaveValue('Oi & tchau')
  await expect(page.locator('.zz-history-display')).toHaveText([
    '+55 (11) 91234-5678',
    '+351 912 345 678',
  ])

  await page.getByRole('button', { name: 'QR Code' }).click()
  await expect(page.getByRole('button', { name: 'Baixar PNG' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.locator('.zz-textarea').fill('Outra')
  await expect(page.locator('.zz-result')).toBeHidden()
})

test.describe('before Alpine starts', () => {
  test.use({ javaScriptEnabled: false })

  test('initially hidden elements stay hidden', async ({ page }) => {
    await page.goto('/')
    for (const selector of [
      '.zz-modal-overlay',
      '.zz-dropdown',
      '.zz-paste-btn',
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
