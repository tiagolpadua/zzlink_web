import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from './test'

const WIDTH = 320

// Lists what goes past the screen or cuts its own text
function overflows(page: Page): Promise<string[]> {
  return page.evaluate((width) => {
    const found: string[] = []
    if (document.documentElement.scrollWidth > width) found.push('page')
    for (const element of document.querySelectorAll<HTMLElement>(
      'header *, button, input, textarea, canvas, .zz-card, .zz-card *, .zz-modal, .zz-modal *',
    )) {
      if (!element.checkVisibility() || element instanceof SVGElement) continue
      const box = element.getBoundingClientRect()
      const isOutside = box.left < 0 || box.right > width + 0.5
      const isCut =
        element.matches('button, .zz-modal, .zz-history-display') &&
        element.scrollWidth > element.clientWidth
      if (isOutside || isCut) found.push(element.className || element.tagName)
    }
    return [...new Set(found)]
  }, WIDTH)
}

async function generate(page: Page): Promise<void> {
  await page.getByLabel('Número de telefone').fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result')).toBeVisible()
}

async function fillHistory(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: String(i),
      // The last one has no message
      link: `https://wa.me/55119123456${String(i + 10)}${i < 19 ? `?text=${'a'.repeat(300)}` : ''}`,
      display: `+55 (11) 91234-56${String(i + 10)}`,
      ts: i,
    }))
    localStorage.setItem('zzlink_history', JSON.stringify(items))
  })
}

test.use({ viewport: { width: WIDTH, height: 640 }, contextOptions: { reducedMotion: 'reduce' } })

test('the page fits at the start and with the country list open', async ({ page }) => {
  await page.goto('/')
  expect(await overflows(page)).toEqual([])
  await page.locator('.zz-country-btn').click()
  await expect(page.getByRole('option', { name: 'Brasil' })).toBeFocused()
  expect(await overflows(page)).toEqual([])
})

test('the page fits with a long message and a full history', async ({ page }) => {
  await fillHistory(page)
  await page.goto('/')
  await expect(page.locator('.zz-history-item')).toHaveCount(20)
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.getByLabel('Mensagem', { exact: true }).fill('mensagem '.repeat(55))
  await generate(page)
  expect(await overflows(page)).toEqual([])
})

test('reloading the last recent link shows the result', async ({ page }) => {
  await fillHistory(page)
  await page.goto('/')
  await page
    .getByRole('button', { name: /^Recarregar/ })
    .last()
    .click()
  await expect(page.locator('#result')).toBeFocused()
  const header = await page.locator('.zz-header').boundingBox()
  const result = await page.locator('#result').boundingBox()
  // The header is sticky and would cover the result
  expect(result?.y).toBeGreaterThanOrEqual(header?.height ?? Infinity)
  await expect(page.locator('.zz-result-header')).toBeInViewport({ ratio: 1 })
  expect(await overflows(page)).toEqual([])
})

test('closing the message field does not push the result under the header', async ({ page }) => {
  await fillHistory(page)
  await page.goto('/')
  // Older Safari does not correct the scroll when something above changes its height
  await page.evaluate(() => {
    document.documentElement.style.setProperty('overflow-anchor', 'none')
    document.body.style.setProperty('overflow-anchor', 'none')
  })
  const recent = page.getByRole('button', { name: /^Recarregar/ })
  await recent.first().click()
  await expect(page.locator('.zz-textarea')).toBeVisible()
  await recent.last().click()
  await expect(page.locator('.zz-textarea')).toBeHidden()
  await expect(page.locator('#result')).toBeFocused()
  const header = await page.locator('.zz-header').boundingBox()
  const result = await page.locator('#result').boundingBox()
  expect(result?.y).toBeGreaterThanOrEqual(header?.height ?? Infinity)
})

test('the QR modal fits and the download keeps its size', async ({ page }) => {
  await page.goto('/')
  await generate(page)
  await page.getByRole('button', { name: 'QR Code' }).click()
  const download = page.getByRole('button', { name: 'Baixar PNG' })
  await expect(download).toBeEnabled()
  expect(await overflows(page)).toEqual([])
  const canvas = await page.locator('#qr-container').boundingBox()
  expect(canvas?.height).toBe(canvas?.width)

  const event = page.waitForEvent('download')
  await download.click()
  const file = await event
  const png = await readFile(await file.path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([240, 240])
})

for (const width of [320, 360]) {
  test(`the whole number shows in the field at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 })
    await page.goto('/')
    await generate(page)
    const hidden = await page
      .getByLabel('Número de telefone')
      .evaluate((input) => input.scrollWidth - input.clientWidth)
    expect(hidden).toBe(0)
  })

  test(`the paste button is easy to touch and clear of the example at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 })
    await page.goto('/')
    const pasteButton = page.getByRole('button', { name: 'Colar número' })
    await expect(pasteButton).toBeVisible()
    const reached = await pasteButton.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      return [
        [-21, 0],
        [21, 0],
        [0, -21],
        [0, 21],
      ].map(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('button') === element)
    })
    expect(reached).toEqual([true, true, true, true])
    const hidden = await page.getByLabel('Número de telefone').evaluate((element) => {
      const input = element as HTMLInputElement
      input.value = input.placeholder
      return input.scrollWidth - input.clientWidth
    })
    expect(hidden).toBe(0)
  })
}

test('the phone stays beside the country at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  const country = await page.locator('.zz-country-btn').boundingBox()
  const phone = await page.getByLabel('Número de telefone').boundingBox()
  expect(phone?.y).toBe(country?.y)
})

test('the whole QR modal is reachable on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 })
  await page.goto('/')
  await generate(page)
  await page.getByRole('button', { name: 'QR Code' }).click()
  const close = await page.getByRole('button', { name: 'Fechar' }).boundingBox()
  expect(close?.y).toBeGreaterThanOrEqual(0)
  const download = page.getByRole('button', { name: 'Baixar PNG' })
  await expect(download).toBeEnabled()
  await download.scrollIntoViewIfNeeded()
  await expect(download).toBeInViewport({ ratio: 1 })
})
