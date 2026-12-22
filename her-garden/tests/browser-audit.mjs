import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const resultDir = 'test-results'
await mkdir(resultDir, { recursive: true })
const failures = []

async function saveCanvasFrame(page, filePath) {
  const dataUrl = await page.locator('canvas').evaluate((canvas) => canvas.toDataURL('image/png'))
  assert.ok(dataUrl.startsWith('data:image/png;base64,'), 'Canvas did not produce a PNG frame')
  await writeFile(filePath, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'))
}
const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=swiftshader',
  ],
})

async function collectErrors(page, label) {
  page.on('pageerror', (error) => failures.push(`[${label}] pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`[${label}] console: ${message.text()}`)
  })
  page.on('requestfailed', (request) => {
    const url = request.url()
    if (!url.includes('favicon')) failures.push(`[${label}] request failed: ${url} · ${request.failure()?.errorText}`)
  })
}

async function assertNoOverlap(page, firstSelector, secondSelector, label) {
  const boxes = await page.evaluate(([a, b]) => {
    const read = (selector) => {
      const element = document.querySelector(selector)
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }
    }
    return [read(a), read(b)]
  }, [firstSelector, secondSelector])
  assert.ok(boxes[0] && boxes[1], `${label}: missing interface element`)
  const overlaps = boxes[0].left < boxes[1].right &&
    boxes[0].right > boxes[1].left &&
    boxes[0].top < boxes[1].bottom &&
    boxes[0].bottom > boxes[1].top
  assert.equal(overlaps, false, `${label}: interface controls overlap: ${JSON.stringify(boxes)}`)
}

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await collectErrors(desktop, 'desktop')
  const response = await desktop.goto('http://127.0.0.1:4173/?q=low&capture=1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  assert.ok(response?.ok(), `Desktop page did not load: ${response?.status()}`)
  await desktop.waitForSelector('canvas', { timeout: 30000 })
  // Capture the actual first render and React/WebGL diagnostics before asserting UI readiness.
  await desktop.waitForTimeout(8000)
  const desktopStartup = await desktop.evaluate(() => {
    const root = document.querySelector('#root')
    const canvas = document.querySelector('canvas')
    const hint = document.querySelector('.scroll-hint')
    const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl')
    return {
      rootText: root?.innerText || '',
      rootHtml: root?.innerHTML?.slice(0, 5000) || '',
      hasUI: !!document.querySelector('.ui'),
      hasHeader: !!document.querySelector('.bar'),
      hintText: hint?.textContent || '',
      canvas: canvas ? {
        width: canvas.width, height: canvas.height,
        cssWidth: canvas.getBoundingClientRect().width,
        cssHeight: canvas.getBoundingClientRect().height,
        webgl: !!gl,
        renderer: gl ? gl.getParameter(gl.RENDERER) : null,
        glError: gl ? gl.getError() : null,
      } : null,
    }
  })
  await writeFile(`${resultDir}/desktop-startup-diagnostics.json`, JSON.stringify({
    ...desktopStartup,
    browserErrors: failures.slice(),
  }, null, 2))
  await saveCanvasFrame(desktop, `${resultDir}/desktop-startup.png`)
  assert.ok(desktopStartup.hasUI, `Desktop React UI did not mount. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(desktopStartup.canvas?.webgl, `Desktop WebGL did not initialise. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(desktopStartup.hintText.length > 0, `Garden start controls never appeared. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  await desktop.waitForTimeout(1200)

  const canvas = await desktop.locator('canvas').evaluate((element) => {
    const gl = element.getContext('webgl2') || element.getContext('webgl')
    return {
      width: element.width,
      height: element.height,
      hasWebGL: !!gl,
      renderer: gl ? gl.getParameter(gl.RENDERER) : null,
    }
  })
  assert.ok(canvas.hasWebGL, 'Desktop canvas did not create a WebGL context')
  assert.ok(canvas.width >= 1000 && canvas.height >= 600, 'Desktop WebGL drawing buffer is unexpectedly small')

  await saveCanvasFrame(desktop, `${resultDir}/desktop-walk.png`)
  await assertNoOverlap(desktop, '.bar .brand', '.bar nav', 'desktop header')

  // The five in-world arrows must be clickable and teleport to a named garden.
  await desktop.mouse.click(720, 334)
  await desktop.waitForSelector('.garden-arrival', { timeout: 7000 })
  const arrival = await desktop.locator('.garden-arrival').innerText()
  assert.match(arrival, /Now exploring/)
  await saveCanvasFrame(desktop, `${resultDir}/desktop-sign-teleport.png`)

  // Check the aerial map toggle and its controls on desktop.
  await desktop.getByRole('button', { name: 'Open aerial map' }).click()
  await desktop.waitForSelector('.map-controls', { state: 'visible', timeout: 5000 })
  await assertNoOverlap(desktop, '.move-pad', '.map-controls', 'desktop aerial controls')
  await saveCanvasFrame(desktop, `${resultDir}/desktop-aerial.png`)
  await desktop.close()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  await collectErrors(mobile, 'mobile')
  const mobileResponse = await mobile.goto('http://127.0.0.1:4173/?q=low', { waitUntil: 'domcontentloaded', timeout: 60000 })
  assert.ok(mobileResponse?.ok(), `Mobile page did not load: ${mobileResponse?.status()}`)
  await mobile.waitForSelector('canvas', { timeout: 30000 })
  await mobile.waitForTimeout(8000)
  const mobileStartup = await mobile.evaluate(() => {
    const root = document.querySelector('#root')
    const canvas = document.querySelector('canvas')
    const hint = document.querySelector('.scroll-hint')
    const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl')
    return {
      rootText: root?.innerText || '',
      rootHtml: root?.innerHTML?.slice(0, 5000) || '',
      hasUI: !!document.querySelector('.ui'),
      hasHeader: !!document.querySelector('.bar'),
      hintText: hint?.textContent || '',
      canvas: canvas ? {
        width: canvas.width, height: canvas.height,
        cssWidth: canvas.getBoundingClientRect().width,
        cssHeight: canvas.getBoundingClientRect().height,
        webgl: !!gl,
        renderer: gl ? gl.getParameter(gl.RENDERER) : null,
        glError: gl ? gl.getError() : null,
      } : null,
    }
  })
  await writeFile(`${resultDir}/mobile-startup-diagnostics.json`, JSON.stringify({
    ...mobileStartup,
    browserErrors: failures.slice(),
  }, null, 2))
  await saveCanvasFrame(mobile, `${resultDir}/mobile-startup.png`)
  assert.ok(mobileStartup.hasUI, `Mobile React UI did not mount. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(mobileStartup.canvas?.webgl, `Mobile WebGL did not initialise. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(mobileStartup.hintText.length > 0, `Mobile garden start controls never appeared. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  await mobile.waitForTimeout(1200)
  await saveCanvasFrame(mobile, `${resultDir}/mobile-walk.png`)
  await assertNoOverlap(mobile, '.bar .brand', '.bar nav', 'mobile header')

  await mobile.getByRole('button', { name: 'Open aerial map' }).click()
  await mobile.waitForSelector('.map-controls', { state: 'visible', timeout: 5000 })
  await assertNoOverlap(mobile, '.move-pad', '.map-controls', 'mobile aerial controls')
  await assertNoOverlap(mobile, '.scroll-hint', '.move-pad', 'mobile instruction hint')
  await saveCanvasFrame(mobile, `${resultDir}/mobile-aerial.png`)
  await mobile.close()

  assert.deepEqual(failures, [], `Browser logged rendering or network errors:\n${failures.join('\n')}`)
  await writeFile(`${resultDir}/browser-audit.json`, JSON.stringify({
    result: 'passed',
    canvas,
    checks: ['webgl context', 'desktop header spacing', 'clickable signpost teleport', 'desktop aerial controls', 'mobile header spacing', 'mobile aerial controls', 'mobile hint spacing', 'browser console and network'],
  }, null, 2))
  console.log('Browser audit passed.')
} catch (error) {
  await writeFile(`${resultDir}/browser-audit-failure.txt`, String(error?.stack || error))
  throw error
} finally {
  await browser.close()
}
