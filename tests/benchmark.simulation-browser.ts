import { cpus, release } from 'node:os'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { simulationFixture } from './simulationFixture.ts'

// Optional local observation only. No timing gate or instrumentation ships with the app.
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const browser = await chromium.launch().catch(async (error) => {
  await server.close()
  throw error
})
const viewport = { width: 1366, height: 768 }

function summary(ms: number[]) {
  const sorted = ms.toSorted((a, b) => a - b)
  return {
    medianMs: sorted[Math.floor(ms.length / 2)],
    p95Ms: sorted[Math.ceil(ms.length * 0.95) - 1],
  }
}

async function measure(fixture: 'campus' | 'synthetic', population: number, seconds: number) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  })
  await page.goto(server.resolvedUrls!.local[0]!)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  if (fixture === 'synthetic') {
    await page.getByLabel('Map file').setInputFiles({
      name: 'benchmark.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(simulationFixture())),
    })
    await page.waitForFunction(
      () =>
        document.querySelector<HTMLInputElement>('[aria-label="Project name"]')?.value ===
        'crowd-benchmark',
    )
  }
  await click('Simulate')
  await click(String(population))
  await page.getByLabel('Distribution').selectOption('together')
  await click('1×')
  await click('Run simulation')
  await page.waitForFunction(
    (n) => document.querySelector('.sim-counts .walking dd')?.textContent === String(n),
    population,
  )
  const result = await page.evaluate(async (duration) => {
    const layer = document.querySelector<HTMLCanvasElement>('.crowd-layer')!
    const ctx = layer.getContext('2d')!
    const original = ctx.clearRect.bind(ctx)
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
    const samples: number[] = []
    const pauseMs: number[] = []
    await frame()
    await frame()
    ctx.clearRect = (...args) => {
      samples.push(performance.now())
      original(...args)
    }
    // Record actual overlay clears, independent of headless presentation or vsync.
    await new Promise((resolve) => setTimeout(resolve, duration))
    ctx.clearRect = original
    const play = document.querySelector<HTMLButtonElement>('header .sim-play')!
    const phase = document.querySelector('.sim-phase')!
    if (!phase.classList.contains('running') || samples.length < 2) throw Error('No running sample')
    for (let i = 0; i < 20; i++) {
      await frame()
      const start = performance.now()
      play.click()
      await frame()
      if (!phase.classList.contains('paused')) throw Error('Pause did not update the controls')
      pauseMs.push(performance.now() - start)
      play.click()
      await frame()
      await frame()
    }
    return {
      spanMs: samples.at(-1)! - samples[0]!,
      pauseMs,
      intervals: samples.slice(1).map((t, i) => t - samples[i]!),
    }
  }, seconds * 1000)
  await page.close()
  const round = (n: number) => Number(n.toFixed(2))
  const intervals = result.intervals.map(round),
    pause = result.pauseMs.map(round)
  return {
    fixture,
    population,
    seconds,
    spanMs: round(result.spanMs),
    drawIntervals: intervals.length,
    drawsPerSecond: round((1000 * intervals.length) / result.spanMs),
    cadence: summary(intervals),
    pause: summary(pause),
    pauseMs: pause,
    intervalsMs: intervals,
  }
}

try {
  console.log(
    'Headless Chromium, Canvas 2D draw intervals and click-to-next-frame pause latency (ms)',
  )
  console.log(
    JSON.stringify({
      node: process.version,
      os: process.platform,
      release: release(),
      arch: process.arch,
      cpu: cpus()[0]?.model,
      browser: browser.version(),
      viewport,
      dpr: 1,
    }),
  )
  for (const [fixture, population, seconds] of [
    ['campus', 100, 10],
    ['campus', 500, 10],
    ['synthetic', 500, 30],
  ] as const) {
    console.log(JSON.stringify(await measure(fixture, population, seconds)))
  }
} finally {
  await browser.close()
  await server.close()
}
