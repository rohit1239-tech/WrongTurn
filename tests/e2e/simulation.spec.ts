import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { lineMap } from '../../src/engine/fixtures/testSupport.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const time = (page: Page) => field(page, 'Simulated elapsed time')
const metric = (page: Page, name: string) =>
  page
    .locator('.sim-metric')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('dd')
async function setup(page: Page, demo = 'campus') {
  await page.goto('/')
  if (demo !== 'campus') await field(page, 'Demo map').selectOption(demo)
  await button(page, 'Simulate').click()
  await expect(page.getByRole('main', { name: 'Simulation workspace' })).toBeVisible()
  await expect(page.getByText('Editing locked')).toBeVisible()
}
async function freezeClock(page: Page) {
  // Install after the initial React Flow fit. No test API or fake data in production.
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'))
}
async function fixedWalk(page: Page, population: number) {
  await field(page, 'Custom population').fill(String(population))
  await field(page, 'Walking speed (m/s)').fill('1')
  await field(page, 'Speed variation (%)').fill('0')
  await field(page, 'Distribution').selectOption('together')
  await button(page, '20×').click()
  await freezeClock(page)
  await button(page, 'Run simulation').click()
  await expect(
    page.getByRole('status', { name: '', exact: true }).filter({ hasText: 'Running' }),
  ).toBeVisible()
}
async function results(page: Page) {
  const download = page.waitForEvent('download')
  await button(page, 'Export results JSON').click()
  const file = await download
  return JSON.parse(await readFile(await file.path(), 'utf8'))
}

test('configuration, locked editor commands, reset and return preserve the edited map and undo history', async ({
  page,
}) => {
  await page.goto('/')
  await field(page, 'Find element').selectOption('egate')
  await field(page, 'Distance (m)').fill('20')
  await field(page, 'Distance (m)').press('Enter')
  await expect(page.getByText('Saved locally')).toBeAttached()
  const stored = () => page.evaluate(() => localStorage.getItem('wrongturn.editor.v1'))
  const before = await stored()
  await button(page, 'Simulate').click()
  await expect(field(page, 'Custom population')).toHaveValue('100')
  await field(page, 'Custom population').fill('501')
  await expect(button(page, 'Run simulation')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('1 to 500')
  await button(page, '10').click()
  await field(page, 'Walking speed (m/s)').fill('0')
  await expect(button(page, 'Run simulation')).toBeDisabled()
  await field(page, 'Walking speed (m/s)').fill('1.2')
  await button(page, 'Generate new seed').click()
  const seed = await field(page, 'Random seed').inputValue()
  expect(seed).not.toBe('42')
  await button(page, 'Run simulation').click()
  await expect(field(page, 'Map file')).toHaveCount(0)
  await expect(field(page, 'Demo map')).toHaveCount(0)
  for (const key of ['Control+z', 'Control+y', 'Delete', 'c']) await page.keyboard.press(key)
  await expect(page.locator('.tool-hint')).toHaveCount(0)
  await button(page, 'Reset simulation').click()
  await expect(time(page)).toHaveText('00:00.0')
  await expect(field(page, 'Random seed')).toHaveValue(seed)
  await expect(field(page, 'Custom population')).toHaveValue('10')
  await expect(page.getByText('Simulation reset')).toBeVisible()
  await expect(page.getByText('Simulation started')).toHaveCount(0)
  await button(page, 'Exit simulation').click()
  await expect(field(page, 'Distance (m)')).toHaveValue('20')
  expect(await stored()).toBe(before)
  await button(page, 'Undo').click()
  await field(page, 'Find element').selectOption('egate')
  await expect(field(page, 'Distance (m)')).toHaveValue('12')
})

test('500 visitors, playback changes, impact derivation, result download and seeded replay', async ({
  page,
}) => {
  await setup(page)
  await button(page, '500').click()
  await field(page, 'Distribution').selectOption('random')
  await field(page, 'Arrival window (s)').fill('4')
  await field(page, 'Random seed').fill('7341')
  await freezeClock(page)
  await button(page, 'Run simulation').click()
  await page.clock.runFor(1100)
  await button(page, 'Pause').click()
  const paused = await time(page).innerText()
  expect(paused).toMatch(/^00:02\./)
  const frozen = await metric(page, 'Total walking').innerText()
  await page.clock.runFor(15000)
  await expect(time(page)).toHaveText(paused)
  await expect(metric(page, 'Total walking')).toHaveText(frozen)
  await button(page, 'Resume').click()
  await button(page, '20×').click()
  await page.clock.runFor(5000)
  await expect(page.getByText('Run summary')).toBeVisible()
  await expect(metric(page, 'Arrived')).toHaveText('500')
  await expect(metric(page, 'Failed')).toHaveText('0')
  await expect(metric(page, 'Total walking')).toHaveText('52,000 m')
  await expect(page.getByText('10 km', { exact: true })).toBeVisible()
  await page.locator('.impact summary').click()
  await expect(metric(page, 'Shortest total')).toHaveText('42,000 m')
  await expect(metric(page, 'Avoidable · extra / actual')).toHaveText('19.23%')
  await expect(metric(page, 'Detour · extra / shortest')).toHaveText('23.81%')
  const saved = await results(page)
  expect(saved).toMatchObject({
    schemaVersion: 1,
    config: { population: 500, seed: 7341 },
    map: { activeDestination: 'auditorium' },
    summary: {
      successPercent: 100,
      successful: { extraM: 10000, optimalM: 42000, actualM: 52000 },
    },
    failures: [],
  })
  await button(page, 'Replay').click()
  await page.clock.runFor(5000)
  expect(await results(page)).toEqual(saved)
  await button(page, 'Run with new seed').click()
  await page.clock.runFor(5000)
  expect((await results(page)).config.seed).not.toBe(7341)
})

test('no loop event until the visitor returns to Library after 40 metres', async ({ page }) => {
  await setup(page, 'loop')
  await fixedWalk(page, 1)
  await page.clock.runFor(1920)
  await expect(metric(page, 'Loops')).toHaveText('0')
  await expect(page.getByText('Loop detected')).toHaveCount(0)
  await button(page, 'Visitors').click()
  await page.getByRole('button', { name: /Visitor 001/ }).click()
  await expect(metric(page, 'Corridor')).toContainText('cafe')
  await expect(page.getByText('Loop detected')).toHaveCount(0)
  await page.clock.runFor(200)
  await expect(time(page)).toHaveText('00:40.0')
  await expect(page.getByText('Library → Canteen → Library')).toBeVisible()
  await expect(metric(page, 'Walked')).toHaveText('40 m')
  await button(page, 'Clear visitor selection').click()
  await expect(metric(page, 'Loops')).toHaveText('1')
  await expect(metric(page, 'Failed')).toHaveText('1')
  const saved = await results(page)
  expect(saved.failures).toEqual([
    expect.objectContaining({
      visitorId: 1,
      atS: 40,
      status: 'loop-detected',
      cycle: { nodeIds: ['library', 'canteen', 'library'], corridorIds: ['cafe', 'cafe'] },
    }),
  ])
  await button(page, 'Events').click()
  await page.getByRole('button', { name: /Loop detected/ }).click()
  await expect(page.locator('.visitor-trace')).toContainText('canteen')
})

test('both exhibition entrances physically reach the closed sign and report partial distances', async ({
  page,
}) => {
  await setup(page, 'exhibition')
  await expect(field(page, 'Entrance').locator('option')).toHaveCount(3)
  await fixedWalk(page, 10)
  await page.clock.runFor(350)
  await expect(metric(page, 'Blocked')).toHaveText('5')
  await expect(metric(page, 'Walking')).toHaveText('5')
  await page.clock.runFor(350)
  await expect(metric(page, 'Blocked')).toHaveText('10')
  await expect(metric(page, 'Failed walks')).toHaveText('70 m')
  const saved = await results(page)
  expect(saved.summary.successful).toBeNull()
  expect(saved.failures[0]).toMatchObject({
    atS: 4,
    entranceId: 'E1',
    nodeId: 'A',
    corridorId: 'AD',
    signId: 'sA',
  })
  expect(saved.failures[9]).toMatchObject({ atS: 10, entranceId: 'E2' })
  await button(page, 'Inspect failures').click()
  await expect(page.getByText('Sign sA · corridor AD')).toBeVisible()
  await expect(metric(page, 'Location')).toHaveText('Lobby')
})

test('a mixed population follows the same sign even with a step-free alternative', async ({
  page,
}) => {
  await setup(page, 'access')
  await button(page, 'Mixed').click()
  await field(page, 'Step-free share (%)').fill('30')
  await fixedWalk(page, 10)
  await page.clock.runFor(1200)
  await expect(metric(page, 'Accessibility')).toHaveText('3')
  await expect(page.locator('.sim-statistics .sim-note')).toBeInViewport({ ratio: 1 })
  await expect(metric(page, 'Arrived')).toHaveText('7')
  await expect(metric(page, 'Total walking')).toHaveText('170 m')
  await button(page, 'Inspect failures').click()
  await expect(metric(page, 'Shortest route')).toHaveText('35 m')
  await expect(metric(page, 'Walked')).toHaveText('10 m')
  await expect(page.getByText('Corridor flight does not support step-free travel.')).toBeVisible()
})

test('real rAF moves a marker, and selecting it after pause opens its live route history', async ({
  page,
}) => {
  await setup(page)
  await field(page, 'Custom population').fill('1')
  await button(page, 'Run simulation').click()
  const layer = page.locator('.crowd-layer')
  const frame = () => layer.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const before = await frame()
  await expect.poll(async () => (await frame()) !== before).toBe(true)
  await expect(time(page)).not.toHaveText('00:00.0')
  await button(page, 'Pause').click()
  const point = await layer.evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas
    const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
    const box = canvas.getBoundingClientRect()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 200 && data[i + 2]! > 200) {
        return {
          x: box.x + (((i / 4) % width) * box.width) / width,
          y: box.y + (Math.floor(i / 4 / width) * box.height) / height,
        }
      }
    }
    throw new Error('Expected a visible visitor')
  })
  await page.mouse.click(point.x, point.y)
  await expect(page.locator('.visitor-details')).toContainText('Visitor 001')
  await expect(metric(page, 'Walked')).not.toHaveText('0 m')
  await expect(metric(page, 'Shortest route')).toHaveText('84 m')
})

test('selection uses the reversed parallel SVG curve across zoom, pan, resize and fit', async ({
  page,
}) => {
  const map = lineMap(2)
  const gate = map.corridors[0]!
  const fixture = {
    ...map,
    nodes: map.nodes.map((n, i) => ({ ...n, x: i * 360, y: 0 })),
    corridors: [
      { ...gate, a: '1', b: '0', lengthM: 40 },
      { ...gate, id: 'shortcut', lengthM: 5 },
    ],
  }
  await page.goto('/')
  await field(page, 'Map file').setInputFiles({
    name: 'two.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  })
  await expect(field(page, 'Project name')).toHaveValue('line')
  await button(page, 'Simulate').click()
  await fixedWalk(page, 1)
  await page.clock.runFor(512)
  await button(page, 'Pause').click()
  await page.clock.resume()
  const path = page.locator('.react-flow__edge[data-id="e0"] .react-flow__edge-path')
  const check = async () => {
    // ~9.92 m from b on the 40 m link. The independent browser path length
    // and screen matrix include curve offset, viewport translation and zoom.
    const point = await path.evaluate((edge: SVGPathElement) => {
      const p = edge
        .getPointAtLength(edge.getTotalLength() * (1 - 9.92 / 40))
        .matrixTransform(edge.getScreenCTM()!)
      return { x: p.x, y: p.y }
    })
    await page.mouse.click(point.x, point.y)
    await expect(metric(page, 'Corridor')).toContainText('e0')
    await expect(metric(page, 'Shortest route')).toHaveText('5 m')
    await button(page, 'Clear visitor selection').click()
  }
  await check()
  await button(page, 'Zoom out').click()
  const beforePan = (await path.boundingBox())!
  const box = (await page.locator('.canvas').boundingBox())!
  await page.mouse.move(box.x + 100, box.y + 150)
  await page.mouse.down()
  await page.mouse.move(box.x + 155, box.y + 175, { steps: 6 })
  await page.mouse.up()
  // React Flow's drag handler suppresses the click following a pan until the next
  // timer turn. Start a separate gesture after it releases that capture.
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const afterPan = (await path.boundingBox())!
  expect(afterPan.x - beforePan.x).toBeCloseTo(55, 1)
  expect(afterPan.y - beforePan.y).toBeCloseTo(25, 1)
  await check()
  await page.setViewportSize({ width: 1100, height: 780 })
  await button(page, 'Fit view').click()
  await check()
})

test('portrait reduced-motion settings drawer, visitor list, results and editor return', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setup(page)
  const drawer = page.getByRole('dialog')
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: '50', exact: true }).click()
  await drawer.getByRole('button', { name: 'Close simulation panel' }).click()
  await button(page, '20×').click()
  await freezeClock(page)
  await button(page, 'Run simulation').click()
  await page.clock.runFor(200)
  await button(page, 'Pause').click()
  await button(page, 'Visitors').click()
  await page.getByRole('button', { name: /Visitor 001/ }).press('Enter')
  await expect(drawer).toContainText('Visitor 001')
  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible()
  await button(page, 'Resume').click()
  await page.clock.runFor(7000)
  await button(page, 'Visitor').click()
  await button(page, 'Clear visitor selection').click()
  await expect(drawer).toContainText('50 of 50 visitors')
  await expect(drawer.getByRole('button', { name: 'Export results JSON' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await button(page, 'Close simulation panel').click()
  await button(page, 'Exit simulation').click()
  await expect(field(page, 'Project name')).toHaveValue('University Campus')
})

test('a draft cannot start until an entrance and destination exist', async ({ page }) => {
  await setup(page, 'blank')
  await expect(button(page, 'Run simulation')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('Add an entrance')
  await button(page, 'Exit simulation').click()
  await expect(page.getByText('Start your map')).toBeVisible()
})

test('coincident mixed walkers show one total badge, never two overprinted counts', async ({
  page,
}) => {
  await setup(page)
  await button(page, 'Mixed').click()
  await fixedWalk(page, 500)
  await page.locator('.crowd-layer').evaluate((layer: HTMLCanvasElement) => {
    const ctx = layer.getContext('2d')!
    const draw = ctx.fillText.bind(ctx)
    const clear = ctx.clearRect.bind(ctx)
    ctx.clearRect = (...args) => {
      layer.dataset.drawn = ''
      clear(...args)
    }
    ctx.fillText = (...args) => {
      layer.dataset.drawn += args[0]
      draw(...args)
    }
  })
  await page.clock.runFor(1200)
  await expect(page.locator('.crowd-layer')).toHaveAttribute('data-drawn', '› 500')
  await expect(metric(page, 'Walking')).toHaveText('500')
  await button(page, 'Visitors').click()
  await field(page, 'Visitor range').selectOption({ label: '497–500 of 500' })
  await page.getByRole('button', { name: /Visitor 500/ }).press('Enter')
  await expect(page.locator('.visitor-details')).toContainText('Visitor 500')
  await expect(metric(page, 'Corridor')).toContainText('cafe')
  await button(page, 'Clear visitor selection').click()
  await button(page, 'Previous visitors').click()
  await expect(field(page, 'Visitor range')).toHaveValue('61')
})

test('background time is discarded and a late frame cannot jump across a route', async ({
  page,
}) => {
  await setup(page)
  await fixedWalk(page, 1)
  await page.clock.runFor(250)
  const hidden = async (value: boolean) =>
    page.evaluate((v) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: v })
      document.dispatchEvent(new Event('visibilitychange'))
    }, value)
  await hidden(true)
  const before = await time(page).innerText()
  await page.clock.runFor(20000)
  await expect(time(page)).toHaveText(before)
  await hidden(false)
  await page.clock.runFor(200)
  await page.clock.fastForward(30000)
  await button(page, 'Pause').click()
  // First two segments cost at most 9 s at 20×, the stall at most 5 s.
  const seconds = Number((await time(page).innerText()).split(':')[1])
  expect(seconds).toBeGreaterThan(7)
  expect(seconds).toBeLessThanOrEqual(14)
  await expect(metric(page, 'Walking')).toHaveText('1')
})

test('an unsigned but reachable entrance fails immediately without using the shortest route', async ({
  page,
}) => {
  await page.goto('/')
  await field(page, 'Find element').selectOption('nentrance')
  await button(page, 'Remove sign').click()
  await button(page, 'Simulate').click()
  await field(page, 'Distribution').selectOption('together')
  await button(page, 'Run simulation').click()
  await expect(metric(page, 'Missing signs')).toHaveText('100')
  await expect(metric(page, 'Total walking')).toHaveText('0 m')
  await expect(time(page)).toHaveText('00:00.0')
  await button(page, 'Inspect failures').click()
  await expect(metric(page, 'Location')).toHaveText('Main Gate')
  await expect(metric(page, 'Shortest route')).toHaveText('84 m')
})

test('a file read started before switching modes cannot replace the frozen map', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate(() => {
    const read = File.prototype.text
    File.prototype.text = function () {
      return new Promise<string>((resolve) => {
        window.addEventListener('finish-read', () => resolve(read.call(this)), { once: true })
      })
    }
  })
  await field(page, 'Map file').setInputFiles({
    name: 'late.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(lineMap(2))),
  })
  await button(page, 'Simulate').click()
  await button(page, 'Run simulation').click()
  await page.evaluate(() => window.dispatchEvent(new Event('finish-read')))
  await button(page, 'Pause').click()
  await expect(page.locator('.sim-project')).toHaveText('University Campus')
  await button(page, 'Exit simulation').click()
  await expect(field(page, 'Project name')).toHaveValue('University Campus')
  await expect(page.locator('.react-flow__node')).toHaveCount(9)
})

test('different failures at the same junction have distinct, selectable badges', async ({
  page,
}) => {
  const map = lineMap(3)
  const fixture = {
    ...map,
    nodes: map.nodes.map((n, i) => ({ ...n, x: i * 220 })),
    corridors: map.corridors.map((c, i) => ({ ...c, stepFree: i !== 0 })),
    signs: map.signs.map((s) => ({ ...s, corridorId: 'e0' })),
  }
  await page.goto('/')
  await field(page, 'Map file').setInputFiles({
    name: 'mixed-loop.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  })
  await expect(field(page, 'Project name')).toHaveValue('line')
  await button(page, 'Simulate').click()
  await button(page, 'Mixed').click()
  await field(page, 'Step-free share (%)').fill('30')
  const layer = page.locator('.crowd-layer')
  await layer.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!
    const draw = ctx.fillText.bind(ctx)
    ctx.fillText = (text, x, y, ...rest) => {
      if (text === '! 3' || text === '! 7') {
        const box = canvas.getBoundingClientRect()
        canvas.dataset['badge' + text.slice(2)] = JSON.stringify({ x: x + box.x, y: y + box.y })
      }
      draw(text, x, y, ...rest)
    }
  })
  await fixedWalk(page, 10)
  await page.clock.runFor(300)
  await expect(metric(page, 'Loops')).toHaveText('7')
  await expect(metric(page, 'Accessibility')).toHaveText('3')
  const clickBadge = async (count: number) => {
    const { x, y } = JSON.parse((await layer.getAttribute('data-badge' + count))!)
    await page.mouse.click(x, y)
  }
  await clickBadge(3)
  await expect(metric(page, 'Profile')).toHaveText('Step-free')
  await expect(metric(page, 'Walked')).toHaveText('0 m')
  await clickBadge(7)
  await expect(metric(page, 'Profile')).toHaveText('Standard')
  await expect(metric(page, 'Walked')).toHaveText('2 m')
  await expect(page.locator('.visitor-failure')).toContainText('Point 0 → Point 1 → Point 0')
})
