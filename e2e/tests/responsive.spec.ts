import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'Desktop', width: 1440, height: 900, expectMobileNav: false },
  { name: 'iPad', width: 820, height: 1180, expectMobileNav: false },
  { name: 'Mobile', width: 390, height: 844, expectMobileNav: true },
] as const

test.describe('Multi-Viewport Responsive Craft', () => {
  test('renders cleanly with zero horizontal overflow across Desktop, iPad, and Mobile', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-vp-${Date.now()}@keiro.local`

    await page.goto('/login')
    await page.getByRole('button', { name: 'Register' }).click()
    await page.getByLabel('Full Name').fill('Viewport Intern')
    await page.getByLabel('Email').fill(uniqueEmail)
    await page.getByLabel('Password', { exact: true }).fill('StrongPass123!')
    await page.getByLabel('Confirm Password').fill('StrongPass123!')
    await page.getByRole('button', { name: 'Create Account' }).click()

    await expect(page.getByRole('heading', { name: /Welcome back, Viewport Intern/i })).toBeVisible()

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      )
      expect(hasOverflow, `${vp.name} (${vp.width}px) should have zero horizontal overflow`).toBe(
        false,
      )

      const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' })
      if (vp.expectMobileNav) {
        await expect(mobileNav).toBeVisible()
      } else {
        await expect(mobileNav).toBeHidden()
      }
    }
  })
})
