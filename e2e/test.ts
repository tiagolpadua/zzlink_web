import { test as base } from '@playwright/test'

export { expect, type Locator, type Page } from '@playwright/test'

// Every test fails if the security policy blocks something or an Alpine expression breaks:
// neither would show up otherwise, because the page keeps working in part.
// Other console errors are left out, since some tests block a file on purpose.
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => {
        errors.push(error.message)
      })
      page.on('console', (message) => {
        if (/Content Security Policy|Alpine/.test(message.text())) errors.push(message.text())
      })
      await use(errors)
      base.expect(errors).toEqual([])
    },
    { auto: true },
  ],
})
