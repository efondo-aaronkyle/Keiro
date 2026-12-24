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

    // Verify desktop dashboard-01 sidebar has zero internal horizontal scroll AND collapses to centered icon rail
    await page.setViewportSize({ width: 1440, height: 900 })
    const sidebarHasHorizontalScroll = await page.evaluate(() => {
      const el = document.querySelector('[data-sidebar="content"]')
      return el ? el.scrollWidth > el.clientWidth + 1 : false
    })
    expect(sidebarHasHorizontalScroll, 'Sidebar content must not have horizontal scrollbar').toBe(false)

    const toggleBtn = page.getByRole('main').getByRole('button', { name: 'Toggle Sidebar' })
    await toggleBtn.click()

    const sidebarWrapper = page.locator('[data-slot="sidebar"][data-state="collapsed"][data-collapsible="icon"]')
    await expect(sidebarWrapper).toBeVisible()

    // Wait for 200ms CSS width transition to settle before measuring center alignment
    await page.waitForTimeout(260)

    const sidebarInner = page.locator('[data-sidebar="sidebar"]').first()
    const sidebarBox = await sidebarInner.boundingBox()
    const logoLink = sidebarInner.locator('a[href="/"]').first()
    const logoBox = await logoLink.boundingBox()
    const dtrLink = sidebarInner.locator('a[href="/dtr"]').first()
    const dtrBox = await dtrLink.boundingBox()
    expect(sidebarBox).not.toBeNull()
    expect(logoBox).not.toBeNull()
    expect(dtrBox).not.toBeNull()
    if (sidebarBox && logoBox && dtrBox) {
      const sidebarCenterX = sidebarBox.x + sidebarBox.width / 2
      const logoCenterX = logoBox.x + logoBox.width / 2
      const dtrCenterX = dtrBox.x + dtrBox.width / 2
      expect(Math.abs(sidebarCenterX - logoCenterX)).toBeLessThanOrEqual(3)
      expect(Math.abs(sidebarCenterX - dtrCenterX)).toBeLessThanOrEqual(3)
    }

    const collapsedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    )
    expect(collapsedOverflow).toBe(false)
  })
})
