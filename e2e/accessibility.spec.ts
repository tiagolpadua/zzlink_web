import AxeBuilder from '@axe-core/playwright'
import { lowContrastTexts } from './contrast'
import { test, expect, type Locator, type Page } from './test'

const phone = (page: Page): Locator => page.getByLabel('Número de telefone')
const country = (page: Page): Locator => page.locator('.zz-country-btn')
const generate = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Gerar link' }).click()

async function createLink(page: Page): Promise<void> {
  await phone(page).fill('11912345678')
  await generate(page)
  await expect(page.locator('.zz-result')).toBeVisible()
}

// Measures the final state, not a frame in the middle of an animation
async function expectNoViolations(page: Page): Promise<void> {
  await page.mouse.move(0, 0) // the pointer would show hover colours instead
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    await Promise.allSettled(finite.map((animation) => animation.finished))
  })
  expect(await lowContrastTexts(page)).toEqual([])
  const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
  const found = violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))
  expect(found).toEqual([])
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test.describe('no violations', () => {
  test('at the start', async ({ page }) => {
    await expectNoViolations(page)
  })

  test('with the country list open', async ({ page }) => {
    await country(page).click()
    await expect(page.getByRole('listbox')).toBeVisible()
    await expectNoViolations(page)
  })

  test('with an invalid number', async ({ page }) => {
    await generate(page)
    await expect(page.locator('.zz-error')).toBeVisible()
    await expectNoViolations(page)
  })

  test('with a result and a message', async ({ page }) => {
    await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
    await createLink(page)
    await expectNoViolations(page)
  })

  test('right after copying', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await createLink(page)
    await page.locator('.zz-btn-copy').click()
    await expect(page.locator('.zz-btn-copy')).toHaveText('Copiado!')
    await expectNoViolations(page)
  })

  test('when copying fails', async ({ page }) => {
    await page.evaluate(() => {
      navigator.clipboard.writeText = (): Promise<void> => Promise.reject(new Error('denied'))
    })
    await createLink(page)
    await page.locator('.zz-btn-copy').click()
    await expect(page.locator('.zz-toast--error')).toBeVisible()
    await expectNoViolations(page)
  })

  test('with the QR modal open', async ({ page }) => {
    await createLink(page)
    await page.getByRole('button', { name: 'QR Code' }).click()
    await expect(page.getByRole('button', { name: 'Baixar PNG' })).toBeEnabled()
    await expectNoViolations(page)
  })
})
