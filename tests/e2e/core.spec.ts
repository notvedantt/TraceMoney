import { expect, test } from '@playwright/test'

test('signup requests confirmation when no session is returned', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Sign Up' }).click()
  await page.locator('[name=fullName]').fill('Demo User')
  await page.locator('[name=email]').fill('demo@example.test')
  await page.locator('[name=password]').fill('fixture-only')
  await page.getByRole('button', { name: 'Create Account' }).click()
  await expect(page.getByRole('status')).toContainText('confirm your email')
})

for (const width of [320, 768, 1366]) {
  test('expense lifecycle at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const fits = async () => {
      await expect.poll(() => page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('main')].every(el =>
          el.scrollWidth <= el.clientWidth + 1)), { timeout: 2000, message: page.url() }).toBe(true)
    }
    const navigate = async (label: string) => {
      if (width < 768) await page.getByRole('button', { name: 'Open menu' }).click()
      await page.getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: label, exact: true }).click()
      await expect(page).toHaveURL('/' + label.toLowerCase())
      await fits()
    }

    await page.goto('/')
    await fits()
    await page.getByRole('link', { name: 'Sign in' }).click()
    await page.locator('[name=email]').fill('demo@example.test')
    const password = page.locator('[name=password]')
    await password.fill('fixture-only')
    await page.getByRole('button', { name: 'Show password' }).click()
    await expect(password).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: 'Hide password' }).click()
    await page.locator('[type=submit]').click()
    await expect(page).toHaveURL('/dashboard')
    await fits()

    await navigate('Transactions')
    await page.getByRole('button', { name: 'Add transaction', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Merchant or payer').fill('Test Café')
    await dialog.locator('[name=amount]').fill('120.25')
    await dialog.locator('[name=category]').selectOption('1')
    await dialog.getByText('Save transaction').click()
    const merchant = page.getByRole('button', { name: 'Test Café' })
    await expect(merchant).toBeVisible()
    await fits()

    await navigate('Dashboard')
    await expect(page.getByText('One budget exceeded')).toBeVisible()
    await navigate('Budgets')
    await expect(page.getByText('₹20.25 over budget')).toBeVisible()
    await navigate('Analytics')
    await expect(page.getByRole('heading', { name: '₹120.25' })).toBeVisible()
    await navigate('Transactions')
    await merchant.click()
    await dialog.locator('[name=amount]').fill('75.50')
    await dialog.getByText('Save transaction').click()
    await expect(dialog).toBeHidden()
    const download = page.waitForEvent('download')
    await page.getByText('Export CSV').click()
    const file = await download
    const { readFile } = await import('node:fs/promises')
    expect(await readFile(await file.path(), 'utf8')).toContain('"Test Café",debit,75.50,"Food"')
    await navigate('Budgets')
    await expect(page.getByText('₹24.50 left')).toBeVisible()
    await navigate('Transactions')
    await merchant.click()
    page.once('dialog', prompt => prompt.accept())
    await dialog.getByText('Delete').click()
    await expect(page.getByText('No transactions found.')).toBeVisible()
    await navigate('Dashboard')
    await expect(page.getByText('No expenses recorded')).toBeVisible()
    if (width < 768) await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/login')
    await page.goto('/profile')
    await expect(page).toHaveURL('/login')
  })
}
