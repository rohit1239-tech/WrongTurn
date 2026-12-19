import { test, expect } from '@playwright/test'

for (const width of [390, 1440]) {
  test('workspace loads without errors at ' + width + 'px', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByText('WrongTurn', { exact: true })).toBeVisible()
    await expect(page.getByRole('main', { name: 'Navigation workspace' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Unit test the real world.' })).toBeVisible()
    await expect(page.getByRole('img', { name: /Sample route/ })).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Planned capabilities' }).getByRole('listitem'),
    ).toHaveCount(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    expect(errors).toEqual([])
  })
}
