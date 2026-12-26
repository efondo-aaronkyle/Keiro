import { expect, test } from '@playwright/test'

test.describe('Authentication & Command Palette', () => {
  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill('nobody@keiro.local')
    await page.getByLabel('Password').fill('WrongPassword123!')
    await page.locator('form').getByRole('button', { name: 'Sign In' }).click()

    await expect(page.getByRole('alert')).toContainText('credentials')
  })

  test('registers a new intern, uses Ctrl+K navigation, and logs out cleanly', async ({ page }) => {
    const uniqueEmail = `e2e-auth-${Date.now()}@keiro.local`

    await page.goto('/login')
    await page.getByRole('button', { name: 'Register' }).click()
    await page.getByLabel('Full Name').fill('Playwright Intern')
    await page.getByLabel('Email').fill(uniqueEmail)
    await page.getByLabel('Password', { exact: true }).fill('StrongPass123!')
    await page.getByLabel('Confirm Password').fill('StrongPass123!')
    await page.getByRole('button', { name: 'Create Account' }).click()

    await expect(page.getByRole('heading', { name: /Welcome back, Playwright Intern/i })).toBeVisible()

    // Open Command Palette via keyboard shortcut and run Quick Action (New Task)
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: 'Quick command palette' })).toBeVisible()
    await page.getByRole('button', { name: /New Task/i }).click()
    await expect(page.getByRole('dialog', { name: 'New Task' })).toBeVisible()
    await page.keyboard.press('Escape')

    // Open Command Palette to start a New Note and apply a starter template
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: 'Quick command palette' })).toBeVisible()
    await page.getByRole('button', { name: /New Note/i }).click()
    await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible()
    await page.getByRole('button', { name: 'Meeting Notes', exact: true }).click()
    await expect(page.getByPlaceholder(/Write in Markdown/i)).toHaveValue(/## Topics Discussed/)

    // Open Command Palette via keyboard shortcut and jump to Settings
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: 'Quick command palette' })).toBeVisible()
    await page.getByRole('button', { name: /Go to Internship Settings/i }).click()
    await expect(page.getByRole('heading', { name: 'Internship Settings' })).toBeVisible()

    // Logout and verify redirect to /login
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login/)
  })
})
