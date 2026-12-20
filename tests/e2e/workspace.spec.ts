import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const element = (page: Page, name: RegExp) => page.getByRole('group', { name })
const canvas = (page: Page) => page.getByRole('region', { name: 'Interactive map' })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const outcome = (page: Page) =>
  page.getByRole('region', { name: 'Navigation diagnostics' }).getByRole('status')

for (const [width, height] of [
  [1920, 1080],
  [1366, 768],
  [1024, 768],
  [390, 844],
] as const) {
  test('campus loads without clipping at ' + width, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('main', { name: 'Navigation workspace' })).toBeVisible()
    await expect(field(page, 'Project name')).toHaveValue('University Campus')
    await expect(outcome(page)).toHaveText('Arrived')
    await expect(element(page, /Main Gate, entrance/)).toBeVisible()
    await expect(element(page, /Auditorium, destination/)).toBeVisible()
    await expect(page.getByText('Saved locally')).toBeAttached()
    const bounds = (await canvas(page).boundingBox())!
    for (const name of ['Main Gate', 'Auditorium', 'Academic Block', 'Student Hub']) {
      const label = canvas(page).getByText(name, { exact: true })
      await expect(label).toBeVisible()
      await expect(async () => {
        const box = (await label.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(bounds.x)
        expect(box.y).toBeGreaterThanOrEqual(bounds.y)
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width)
        expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height)
        expect(await label.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true)
      }).toPass({ timeout: 5000 })
    }
    const dims = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ])
    expect(dims).toEqual([width, height])
    if (width < 1141) {
      await button(page, 'Open tools').click()
      await expect(button(page, 'Waypoint')).toBeVisible()
      await button(page, 'Close tools').click()
    }
    if (width < 931) {
      await button(page, 'Open inspector').click()
      await expect(field(page, 'Starting entrance')).toBeVisible()
      await button(page, 'Close inspector').click()
    }
    expect(errors).toEqual([])
  })
}

test('place, rename, connect, change metres and block a signed corridor', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Waypoint').click()
  await canvas(page).click({ position: { x: 95, y: 112 } })
  const name = field(page, 'Node name')
  await name.fill('Visitor desk')
  await name.press('Enter')
  const desk = element(page, /Visitor desk, waypoint/)
  await expect(desk).toBeVisible()
  await button(page, 'Corridor C').click()
  await element(page, /Main Gate, entrance/).click()
  await desk.click()
  const length = field(page, 'Distance (m)')
  await expect(length).toHaveValue('10')
  await length.fill('8.25')
  await length.press('Enter')
  await expect(canvas(page).getByText('8.25 m')).toBeVisible()
  await element(page, /Main Gate, entrance/).click()
  await field(page, 'Outgoing corridor').selectOption('corridor-11')
  await expect(outcome(page)).toHaveText('Dead end')
  await canvas(page).getByText('8.25 m').click()
  await page.getByRole('switch', { name: 'Blocked' }).check()
  await expect(outcome(page)).toHaveText('Blocked corridor')
  await button(page, 'Validate map').click()
  const issue = page.getByRole('button', { name: /Blocked corridor.*Standard/ })
  await issue.click()
  await expect(length).toHaveValue('8.25')
  await expect(page.getByRole('switch', { name: 'Blocked' })).toBeChecked()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(outcome(page)).toHaveText('Blocked corridor')
  await expect(desk).toBeVisible()
})

test('loop witness, manual sign correction, undo and redo', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Infinite Loop').click()
  await expect(outcome(page)).toHaveText('Loop detected')
  await expect(element(page, /Canteen, waypoint, navigation failure/)).toBeVisible()
  await expect(element(page, /Library, junction, navigation failure/)).toBeVisible()
  await expect(element(page, /Corridor cafe, 15 metres, navigation failure/)).toBeAttached()
  await button(page, 'Validate map').click()
  await page.getByRole('button', { name: /Loop detected.*Standard/ }).click()
  await expect(field(page, 'Node name')).toHaveValue('Canteen')
  await field(page, 'Outgoing corridor').selectOption('walk')
  await expect(outcome(page)).toHaveText('Arrived')
  await expect(page.getByText('No navigation issues')).toBeVisible()
  await expect(element(page, /navigation failure/)).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(outcome(page)).toHaveText('Loop detected')
  await page.keyboard.press('Control+Shift+z')
  await expect(outcome(page)).toHaveText('Arrived')
})

test('export and reimport actual JSON, rejecting malformed replacement', async ({ page }) => {
  await page.goto('/')
  await field(page, 'Demo map').selectOption('exhibition')
  const downloading = page.waitForEvent('download')
  await button(page, 'Export JSON').click()
  const download = await downloading
  const bytes = await readFile(await download.path())
  expect(JSON.parse(bytes.toString())).toMatchObject({
    schemaVersion: 1,
    mapId: 'hall-demo',
    activeDestination: 'D',
  })
  await button(page, 'New blank map').click()
  await expect(outcome(page)).toHaveText('Incomplete map')
  const file = field(page, 'Map file')
  await file.setInputFiles({ name: 'map.json', mimeType: 'application/json', buffer: bytes })
  await expect(field(page, 'Project name')).toHaveValue('Blocked Exhibition')
  await expect(outcome(page)).toHaveText('Blocked corridor')
  await file.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion":42}'),
  })
  await expect(page.getByRole('alert')).toContainText('Import failed')
  await expect(outcome(page)).toHaveText('Blocked corridor')
  await expect(field(page, 'Project name')).toHaveValue('Blocked Exhibition')
})

test('drag from palette, move at another zoom, undo once, and delete with confirmation', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Zoom in').click()
  await button(page, 'Stairs').dragTo(canvas(page), { targetPosition: { x: 150, y: 105 } })
  const stairs = element(page, /Stairs 10, stairs/)
  await expect(stairs).toBeVisible()
  const start = (await stairs.boundingBox())!
  const box = (await canvas(page).boundingBox())!
  expect(Math.abs(start.x + start.width / 2 - box.x - 150)).toBeLessThan(2)
  expect(Math.abs(start.y + start.height / 2 - box.y - 105)).toBeLessThan(2)
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(start.x + 85, start.y + 85, { steps: 10 })
  await page.mouse.up()
  await expect
    .poll(async () => {
      const moved = (await stairs.boundingBox())!
      return Math.hypot(
        moved.x + moved.width / 2 - start.x - 85,
        moved.y + moved.height / 2 - start.y - 85,
      )
    })
    .toBeLessThan(2)
  await button(page, 'Undo').click()
  await expect.poll(async () => (await stairs.boundingBox())!.x).toBeCloseTo(start.x, 0)
  await stairs.click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.keyboard.press('Delete')
  await expect(stairs).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(stairs).toBeVisible()
})

test('drag connection handles and keep parallel corridors selectable', async ({ page }) => {
  await page.goto('/')
  const a = element(page, /Main Gate, entrance/)
  const b = element(page, /West Junction, junction/)
  await a.hover()
  await a
    .locator('.react-flow__handle-right')
    .dragTo(b.locator('.react-flow__handle-left'), { steps: 12 })
  await expect(field(page, 'Distance (m)')).toHaveValue('10')
  await expect(element(page, /Corridor corridor-11/)).toBeAttached()
  await expect(element(page, /Corridor gate/)).toBeAttached()
  await expect(page.getByText('82 m', { exact: true })).toBeVisible()
})

test('keyboard placement, grid snapping, multi-selection and cancelled replacement', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(field(page, 'Project name')).toBeFocused()
  await button(page, 'Snap to grid').click()
  await button(page, 'Elevator').press('Enter')
  await button(page, 'Place near center').press('Enter')
  await expect(field(page, 'Node name')).toHaveValue('Elevator 10')
  expect(Number(await field(page, 'X').inputValue()) % 20).toEqual(0)
  expect(Number(await field(page, 'Y').inputValue()) % 20).toEqual(0)
  await element(page, /Main Gate, entrance/).click({ modifiers: ['Control'] })
  await expect(page.getByRole('heading', { name: '2 selected' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(field(page, 'Starting entrance')).toBeVisible()
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'New blank map').click()
  await expect(element(page, /Elevator 10, elevator/)).toHaveCount(1)
  await button(page, 'Collapse diagnostics').click()
  await expect(button(page, 'Expand diagnostics')).toHaveAttribute('aria-expanded', 'false')
})

test('profiles, route layers and finding an alternate entrance', async ({ page }) => {
  await page.goto('/')
  await field(page, 'Demo map').selectOption('access')
  await expect(outcome(page)).toHaveText('Inaccessible route')
  await field(page, 'Traversal profile').selectOption('standard')
  await expect(outcome(page)).toHaveText('Arrived')
  await page.getByRole('switch', { name: 'Physical shortest' }).uncheck()
  await expect(canvas(page).locator('.link.physical')).toHaveCount(0)
  await field(page, 'Demo map').selectOption('exhibition')
  await field(page, 'Starting entrance').selectOption('E2')
  await expect(outcome(page)).toHaveText('Blocked corridor')
  await expect(page.getByRole('button', { name: 'East gate', exact: true })).toBeVisible()
  await button(page, 'Validate map').click()
  await page.getByRole('button', { name: /East gate.*Step-free/ }).click()
  await expect(page.getByRole('switch', { name: 'Blocked' })).toBeChecked()
  await button(page, 'Clear selection').click()
  await expect(field(page, 'Traversal profile')).toHaveValue('stepFree')
  await expect(field(page, 'Starting entrance')).toHaveValue('E2')
})

test('a portrait placement keeps its coordinates when reopened on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await button(page, 'Open tools').click()
  await button(page, 'Waypoint').click()
  const box = (await canvas(page).boundingBox())!
  await canvas(page).click({ position: { x: 65, y: 145 } })
  const waypoint = element(page, /Waypoint 10, waypoint/)
  const placed = (await waypoint.boundingBox())!
  expect(Math.abs(placed.x + placed.width / 2 - box.x - 65)).toBeLessThan(2)
  expect(Math.abs(placed.y + placed.height / 2 - box.y - 145)).toBeLessThan(2)
  await button(page, 'Open inspector').click()
  const x = await field(page, 'X').inputValue()
  const y = await field(page, 'Y').inputValue()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.reload()
  await field(page, 'Find element').selectOption('nwaypoint-10')
  await expect(field(page, 'X')).toHaveValue(x)
  await expect(field(page, 'Y')).toHaveValue(y)
})
