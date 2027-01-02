import { test, expect, type Locator, type Page } from './test'

const phone = (page: Page): Locator => page.getByLabel('Número de telefone')
const message = (page: Page): Locator => page.getByLabel('Mensagem', { exact: true })
const country = (page: Page): Locator => page.locator('.zz-country-btn')
const link = (page: Page): Locator => page.locator('.zz-result-link')
const error = (page: Page): Locator => page.locator('.zz-error')
const generate = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Gerar link' }).click()

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('generates a link for Brazil', async ({ page }) => {
  await phone(page).fill('11912345678')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/5511912345678')
})

test('generates a link for a country picked in the list', async ({ page }) => {
  await country(page).click()
  await page.getByRole('option', { name: 'Portugal' }).click()
  await phone(page).fill('912345678')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/351912345678')
})

test('switches country when a number with country code is pasted', async ({ page }) => {
  await phone(page).fill('+1 202 555 0123')
  await expect(country(page)).toContainText('+1')
  await expect(phone(page)).toHaveValue('202 555 012 3')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/12025550123')
})

for (const typed of ['+351912345678', '00351912345678']) {
  test(`switches country while typing ${typed}`, async ({ page }) => {
    await phone(page).pressSequentially(typed)
    await expect(country(page)).toContainText('+351')
    await generate(page)
    await expect(link(page)).toHaveText('https://wa.me/351912345678')
  })
}

test('keeps an incomplete country code and refuses to generate', async ({ page }) => {
  await phone(page).pressSequentially('+35')
  await expect(phone(page)).toHaveValue('+35')
  await expect(error(page)).toBeHidden()
  await generate(page)
  await expect(error(page)).toHaveText('Número incompleto. Confira o DDD e o número.')
  await expect(link(page)).toBeHidden()
})

for (const [text, message] of [
  ['+49 1512 3456789', 'Código de país não disponível.'],
  ['+55 11 91234-5678 / 11 98765-4321', 'Número longo demais. Confira o número.'],
]) {
  test(`refuses ${text}`, async ({ page }) => {
    await phone(page).fill(text)
    await expect(phone(page)).toHaveValue(text)
    await expect(error(page)).toHaveText(message)
    await generate(page)
    await expect(error(page)).toHaveText(message)
    await expect(link(page)).toBeHidden()
  })
}

test('picking a country clears an unknown country code', async ({ page }) => {
  await phone(page).fill('+49 1512 3456789')
  await country(page).click()
  await page.getByRole('option', { name: 'Portugal' }).click()
  await expect(phone(page)).toHaveValue('')
  await expect(error(page)).toBeHidden()
})

test('the clear button removes an unknown country code', async ({ page }) => {
  await phone(page).fill('+49 1512 3456789')
  await page.getByRole('button', { name: 'Limpar', exact: true }).first().click()
  await expect(phone(page)).toHaveValue('')
})

test('the paste button fills in the number and gives way to the clear button', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const pasteButton = page.getByRole('button', { name: 'Colar número' })
  const clearButton = page.locator('.zz-clear-btn')
  // The clipboard is shared with the tests that run at the same time: try again if one wrote to it
  await expect(async () => {
    await page.reload()
    await expect(clearButton).toBeHidden()
    await page.evaluate(() => navigator.clipboard.writeText('+351 912 345 678'))
    await pasteButton.click()
    await expect(phone(page)).toHaveValue('912 345 678', { timeout: 1000 })
  }).toPass()
  await expect(country(page)).toContainText('+351')
  await expect(link(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Gerar link' })).toBeFocused()
  await expect(pasteButton).toBeHidden()
  await page.waitForTimeout(600) // right after a paste, the clear button ignores a second press
  await clearButton.click()
  await expect(pasteButton).toBeVisible()
  await expect(clearButton).toBeHidden()
})

// The paste and the clear buttons take each other's place, under the same finger
async function pressTwice(page: Page, button: Locator): Promise<void> {
  await expect(button).toBeVisible()
  const box = await button.boundingBox()
  if (!box) throw new Error('The button is hidden')
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.click(x, y)
  await page.waitForTimeout(120)
  await page.mouse.click(x, y)
}

async function copyNumber(page: Page, delay = 0): Promise<void> {
  await page.evaluate((ms) => {
    navigator.clipboard.readText = (): Promise<string> =>
      new Promise((resolve) => {
        setTimeout(() => {
          resolve('11912345678')
        }, ms)
      })
  }, delay)
}

test.describe('the paste button under an impatient user', () => {
  test('a double press on paste does not clear the fields', async ({ page }) => {
    await copyNumber(page)
    await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
    await message(page).fill('Oi')
    await pressTwice(page, page.getByRole('button', { name: 'Colar número' }))
    await expect(phone(page)).toHaveValue('(11) 91234-5678')
    await expect(message(page)).toHaveValue('Oi')
  })

  test('a double press on clear does not paste', async ({ page }) => {
    await copyNumber(page)
    await phone(page).fill('21987654321')
    await pressTwice(page, page.locator('.zz-clear-btn'))
    await page.waitForTimeout(100) // a paste would take a moment to show up
    await expect(phone(page)).toHaveValue('')
  })

  test('a slow paste does not interrupt the message', async ({ page }) => {
    await copyNumber(page, 400)
    await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
    await page.getByRole('button', { name: 'Colar número' }).click()
    await message(page).focus()
    await expect(phone(page)).toHaveValue('(11) 91234-5678')
    await page.waitForTimeout(100) // the focus would move right after the number shows up
    await expect(message(page)).toBeFocused()
  })
})

const TOO_LONG = 'Número longo demais. Confira o número.'

async function moveCaret(page: Page, position: number): Promise<void> {
  await phone(page).evaluate((element, index) => {
    ;(element as HTMLInputElement).setSelectionRange(index, index)
  }, position)
}

async function paste(page: Page, text: string): Promise<void> {
  // The only way to insert text at the caret, as a paste does, without the shared clipboard
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  await page.evaluate((value) => document.execCommand('insertText', false, value), text)
}

test.describe('editing a number that is already there', () => {
  for (const [number, prefix, expected] of [
    ['11912345678', '+55', '5511912345678'],
    ['21912345678', '+55', '5521912345678'],
    ['11912345678', '0055', '5511912345678'],
    ['11912345678', '55', '5511912345678'],
    ['912345678', '+351', '351912345678'],
  ]) {
    test(`typing ${prefix} before ${number}`, async ({ page }) => {
      await phone(page).pressSequentially(number)
      await moveCaret(page, 0)
      await page.keyboard.type(prefix)
      await page.keyboard.press('Enter')
      await expect(link(page)).toHaveText(`https://wa.me/${expected}`)
    })
  }

  test('replacing the country code', async ({ page }) => {
    await phone(page).fill('+49 7400 123456')
    await moveCaret(page, 3)
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('44')
    await expect(phone(page)).toHaveValue('+44 7400 123456')
    await phone(page).blur()
    await expect(country(page)).toContainText('+44')
    await generate(page)
    await expect(link(page)).toHaveText('https://wa.me/447400123456')
  })

  test('removing the + does not cut the number', async ({ page }) => {
    await phone(page).fill('+49 1512 3456789')
    await moveCaret(page, 1)
    await page.keyboard.press('Backspace')
    await expect(error(page)).toHaveText(TOO_LONG)
    await generate(page)
    await expect(link(page)).toBeHidden()
  })

  test('correcting a digit in the middle keeps the last one', async ({ page }) => {
    await phone(page).pressSequentially('+5511912345678')
    await moveCaret(page, 7) // (11) 91|234-5678
    await page.keyboard.type('9')
    await expect(error(page)).toHaveText(TOO_LONG)
    await page.keyboard.press('Delete')
    await expect(error(page)).toBeHidden()
    await generate(page)
    await expect(link(page)).toHaveText('https://wa.me/5511919345678')
  })

  test('typing one digit too many after a country code', async ({ page }) => {
    await phone(page).pressSequentially('+55119123456789')
    await expect(error(page)).toHaveText(TOO_LONG)
    await generate(page)
    await expect(link(page)).toBeHidden()
  })

  test('pasting another number after it', async ({ page }) => {
    await phone(page).pressSequentially('11912345678')
    await paste(page, '+1 202 555 0123')
    await expect(error(page)).toHaveText('Número inválido. Confira o número.')
    await generate(page)
    await expect(link(page)).toBeHidden()
  })

  test('pasting over an area code 55 number', async ({ page }) => {
    await phone(page).pressSequentially('55991234567')
    await phone(page).selectText()
    await paste(page, '55 11 3333-4444')
    await generate(page)
    await expect(link(page)).toHaveText('https://wa.me/551133334444')
  })

  test('backspace moves past the punctuation', async ({ page }) => {
    await phone(page).pressSequentially('11912345678')
    await moveCaret(page, 5) // (11) |91234-5678
    for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace')
    await expect(phone(page)).toHaveValue('(91) 2345-678')
  })
})
