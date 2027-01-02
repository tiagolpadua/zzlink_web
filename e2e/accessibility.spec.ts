import AxeBuilder from '@axe-core/playwright'
import { lowContrastTexts } from './contrast'
import { test, expect, type Locator, type Page } from './test'

const phone = (page: Page): Locator => page.getByLabel('Número de telefone')
const country = (page: Page): Locator => page.locator('.zz-country-btn')
const option = (page: Page, name: string): Locator => page.getByRole('option', { name })
const generate = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Gerar link' }).click()

async function createLink(page: Page): Promise<void> {
  await phone(page).fill('11912345678')
  await generate(page)
  await expect(page.locator('.zz-result')).toBeVisible()
}

// Measures the final state, not a frame in the middle of an animation
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    await Promise.allSettled(finite.map((animation) => animation.finished))
  })
}

async function expectNoViolations(page: Page): Promise<void> {
  await page.mouse.move(0, 0) // the pointer would show hover colours instead
  await settle(page)
  expect(await lowContrastTexts(page)).toEqual([])
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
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

test('the error belongs to the phone field', async ({ page }) => {
  await expect(phone(page)).toHaveAttribute('aria-invalid', 'false')
  await expect(phone(page)).toHaveAccessibleDescription('')
  await generate(page)
  await expect(phone(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(phone(page)).toHaveAccessibleDescription(
    'Número incompleto. Confira o DDD e o número.',
  )
  await phone(page).fill('11')
  await expect(phone(page)).toHaveAttribute('aria-invalid', 'false')
  await expect(phone(page)).toHaveAccessibleDescription('')
})

test('the message has a label', async ({ page }) => {
  const toggle = page.locator('.zz-msg-toggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await page.getByLabel('Mensagem', { exact: true }).fill('Oi')
})

test('history buttons name their number', async ({ page }) => {
  await createLink(page)
  const item = page.locator('.zz-history-item')
  await expect(
    item.getByRole('button', { name: 'Recarregar link de +55 (11) 91234-5678' }),
  ).toBeVisible()
  await expect(item.getByRole('button')).toHaveCount(2)
  await item.getByRole('button', { name: 'Excluir link de +55 (11) 91234-5678' }).click()
  await expect(item).toHaveCount(0)
})

test('reduced motion turns animations off', async ({ page }) => {
  const animation = (): Promise<string> =>
    page.locator('.zz-result-pulse').evaluate((e) => getComputedStyle(e).animationName)
  await createLink(page)
  expect(await animation()).toBe('zzPulse')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await animation()).toBe('none')
})

test.describe('country list with the keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await country(page).focus()
    await page.keyboard.press('Enter')
    await expect(option(page, 'Brasil')).toBeFocused()
  })

  test('arrows, Home and End move through the countries', async ({ page }) => {
    const steps = [
      ['ArrowUp', 'Brasil'],
      ['ArrowDown', 'Estados Unidos'],
      ['End', 'Reino Unido'],
      ['ArrowDown', 'Reino Unido'],
      ['ArrowUp', 'Colômbia'],
      ['Home', 'Brasil'],
    ]
    for (const [key, name] of steps) {
      await page.keyboard.press(key)
      await expect(option(page, name)).toBeFocused()
    }
  })

  for (const key of ['Enter', 'Space']) {
    test(`${key} chooses a country`, async ({ page }) => {
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press(key)
      await expect(page.getByRole('listbox')).toBeHidden()
      await expect(country(page)).toHaveAccessibleName('País: Estados Unidos, +1')
      await expect(country(page)).toBeFocused()
    })
  }

  test('Escape closes the list and keeps the country', async ({ page }) => {
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(country(page)).toHaveAccessibleName('País: Brasil, +55')
    await expect(country(page)).toBeFocused()
  })

  test('Tab closes the list and goes on to the phone', async ({ page }) => {
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(phone(page)).toBeFocused()
  })

  test('clicking the phone closes the list and keeps the focus there', async ({ page }) => {
    await phone(page).click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await page.waitForTimeout(100) // a late refocus would steal it
    await expect(phone(page)).toBeFocused()
  })
})

test('announces that the link is ready', async ({ page }) => {
  // Screen readers only announce changes in a region that was already on the page
  const status = page.getByRole('status').filter({ visible: true }).first()
  await expect(status).toBeAttached()
  await expect(status).toHaveText('')
  await createLink(page)
  await expect(status).toHaveText('Link pronto para +55 (11) 91234-5678')
})

test('announces the number that was pasted', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.readText = (): Promise<string> => Promise.resolve('+351 912345678')
  })
  await page.getByRole('button', { name: 'Colar número' }).click()
  await expect(page.getByRole('status').filter({ visible: true }).first()).toHaveText(
    'Número colado: +351 912 345 678',
  )
})

test('choosing the current country again keeps the number', async ({ page }) => {
  await phone(page).fill('11912345678')
  await country(page).click()
  await option(page, 'Brasil').click()
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(phone(page)).toHaveValue('(11) 91234-5678')
})

test('deleting from the history keeps the focus nearby', async ({ page }) => {
  for (const number of ['11912345678', '21912345678']) {
    await phone(page).fill(number)
    await generate(page)
  }
  await page.getByRole('button', { name: 'Excluir link de +55 (21)' }).press('Enter')
  const last = page.getByRole('button', { name: 'Excluir link de +55 (11)' })
  await expect(last).toBeFocused()
  await last.press('Enter')
  await expect(page.getByRole('heading', { name: 'Links recentes' })).toBeFocused()

  await generate(page)
  const clear = page.locator('.zz-history-clear')
  await expect(clear).toBeVisible()
  await clear.press('Enter')
  await expect(page.getByText('Nenhum link ainda')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Links recentes' })).toBeFocused()
})

test('a history item keeps the contrast under the pointer', async ({ page }) => {
  await createLink(page)
  await page.locator('.zz-history-display').hover()
  await settle(page)
  expect(await lowContrastTexts(page)).toEqual([])
})
