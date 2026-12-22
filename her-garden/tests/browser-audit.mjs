import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const resultDir = 'test-results'
await mkdir(resultDir, { recursive: true })
const failures = []
let debugPage = null

async function saveCanvasFrame(page, filePath) {
  const frame = await page.locator('canvas').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (!gl) return { dataUrl: canvas.toDataURL('image/png'), samples: [], sampleCount: 0, visibleSamples: 0, width: canvas.width, height: canvas.height, glError: -1 }
    gl.finish()
    const width = canvas.width
    const height = canvas.height
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const samples = []
    let visibleSamples = 0
    const grid = 32
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const x = Math.min(width - 1, Math.floor((gx + 0.5) * width / grid))
        const y = Math.min(height - 1, Math.floor((gy + 0.5) * height / grid))
        const offset = (y * width + x) * 4
        const rgba = [pixels[offset], pixels[offset + 1], pixels[offset + 2], pixels[offset + 3]]
        samples.push(...rgba)
        if (rgba[0] + rgba[1] + rgba[2] > 36) visibleSamples++
      }
    }
    return {
      dataUrl: canvas.toDataURL('image/png'),
      samples,
      sampleCount: grid * grid,
      visibleSamples,
      width,
      height,
      glError: gl.getError(),
    }
  })
  assert.ok(frame.dataUrl.startsWith('data:image/png;base64,'), 'Canvas did not produce a PNG frame')
  await writeFile(filePath, Buffer.from(frame.dataUrl.slice(frame.dataUrl.indexOf(',') + 1), 'base64'))
  return frame
}

function changedFrameRatio(before, after) {
  assert.equal(before.samples.length, after.samples.length, 'WebGL frame sizes differ')
  let changed = 0
  for (let i = 0; i < before.samples.length; i += 4) {
    const distance =
      Math.abs(before.samples[i] - after.samples[i]) +
      Math.abs(before.samples[i + 1] - after.samples[i + 1]) +
      Math.abs(before.samples[i + 2] - after.samples[i + 2])
    if (distance > 48) changed++
  }
  return changed / before.sampleCount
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
  debugPage = desktop
  await collectErrors(desktop, 'desktop')
  const response = await desktop.goto('http://127.0.0.1:4173/?q=low&capture=1&spawn=signpost', { waitUntil: 'domcontentloaded', timeout: 60000 })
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
  const desktopStartupFrame = await saveCanvasFrame(desktop, `${resultDir}/desktop-startup.png`)
  console.log('Desktop WebGL startup rendered with visible pixels.')
  assert.ok(desktopStartupFrame.visibleSamples > 30, `Desktop WebGL canvas looks blank: ${desktopStartupFrame.visibleSamples}/${desktopStartupFrame.sampleCount} visible samples`)
  assert.ok(desktopStartup.hasUI, `Desktop React UI did not mount. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(desktopStartup.canvas?.webgl, `Desktop WebGL did not initialise. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(desktopStartup.hintText.length > 0, `Garden start controls never appeared. Diagnostics: ${JSON.stringify(desktopStartup)} Errors: ${failures.join(' | ')}`)
  await desktop.waitForTimeout(1200)

  // Verify that the visitor-facing atmosphere control changes the live scene through all three modes.
  await desktop.getByRole('button', { name: 'Set atmosphere to Sunset' }).click()
  await desktop.waitForFunction(() => window.__GARDEN_ATMOSPHERE_DEBUG__?.mode === 'sunset' &&
    window.__GARDEN_ATMOSPHERE_DEBUG__?.dusk > 0.2, { timeout: 5000 })
  await desktop.getByRole('button', { name: 'Set atmosphere to Night' }).click()
  await desktop.waitForFunction(() => window.__GARDEN_ATMOSPHERE_DEBUG__?.mode === 'night' &&
    window.__GARDEN_ATMOSPHERE_DEBUG__?.night > 0.2, { timeout: 5000 })
  await desktop.getByRole('button', { name: 'Set atmosphere to Day' }).click()
  await desktop.waitForFunction(() => window.__GARDEN_ATMOSPHERE_DEBUG__?.mode === 'day' &&
    window.__GARDEN_ATMOSPHERE_DEBUG__?.night < 0.8, { timeout: 5000 })

  // The reference keeps a quick garden selector and a return route in the lower UI.
  await desktop.getByRole('button', { name: 'Gardens' }).click()
  await desktop.waitForSelector('#garden-quick-menu', { state: 'visible', timeout: 3000 })
  await assertNoOverlap(desktop, '.garden-quick-menu', '.move-pad', 'desktop garden quick menu')
  await desktop.getByRole('button', { name: 'Gardens' }).click()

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

  const desktopWalkFrame = desktopStartupFrame
  await assertNoOverlap(desktop, '.bar .brand', '.bar nav', 'desktop header')

  // Read the actual projected Pink Rose arrow centre and click its rendered position.
  await desktop.waitForFunction(() => window.__GARDEN_SIGN_POSITIONS__?.pinkRose, { timeout: 7000 })
  console.log('Projected signboard positions are ready.')
  const signPoint = await desktop.evaluate(() => window.__GARDEN_SIGN_POSITIONS__.pinkRose)
  assert.ok(signPoint.x > 0 && signPoint.x < 1440 && signPoint.y > 0 && signPoint.y < 900,
    `Pink Rose sign is outside the viewport: ${JSON.stringify(signPoint)}`)
  await desktop.mouse.move(signPoint.x, signPoint.y)
  await desktop.waitForTimeout(250)
  const signCursor = await desktop.evaluate(() => document.body.style.cursor)
  assert.equal(signCursor, 'pointer', `The signboard is not receiving pointer hover at its projected position (cursor: ${signCursor || 'default'})`)
  await desktop.mouse.click(signPoint.x, signPoint.y)
  await desktop.waitForFunction(() => window.__GARDEN_SIGN_CLICK__ === 'pinkRose', { timeout: 5000 })
  await desktop.waitForFunction(() => window.__GARDEN_CAMERA_DEBUG__?.stage === 'motion-complete', { timeout: 8000 })
  await desktop.waitForSelector('.garden-arrival', { timeout: 3000 })
  console.log('Signboard click completed the garden arrival transition.')
  const arrival = await desktop.locator('.garden-arrival').innerText()
  assert.match(arrival, /Now exploring/)
  await desktop.waitForTimeout(250)
  const desktopTeleportFrame = await saveCanvasFrame(desktop, `${resultDir}/desktop-sign-teleport.png`)
  const teleportChange = changedFrameRatio(desktopWalkFrame, desktopTeleportFrame)
  assert.ok(teleportChange > 0.2, `Signboard did not visibly change the camera view enough: ${Math.round(teleportChange * 100)}% changed pixels`)

  assert.ok(teleportChange > 0.2, `Signboard did not visibly change the camera view enough: ${Math.round(teleportChange * 100)}% changed pixels`)

  // Verify the arrival action returns the visitor to the central signpost.
  await desktop.getByRole('button', { name: 'Back to signpost' }).click()
  await desktop.waitForFunction(() => window.__GARDEN_CAMERA_DEBUG__?.stage === 'motion-complete' &&
    Math.abs(window.__GARDEN_CAMERA_DEBUG__?.actor?.x ?? 999) < 1 &&
    Math.abs((window.__GARDEN_CAMERA_DEBUG__?.actor?.z ?? 999) - 20) < 1, { timeout: 8000 })
  assert.equal(await desktop.locator('.garden-arrival').count(), 0, 'Arrival banner remained visible after returning to the signpost')

  // Verify the keyboard really moves the player in world coordinates.
  const beforeKeyboardMove = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  await desktop.keyboard.down('w')
  await desktop.waitForTimeout(450)
  await desktop.keyboard.up('w')
  const afterForwardMove = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  assert.ok(beforeKeyboardMove && afterForwardMove, 'Camera debug state missing during keyboard movement')
  assert.ok(afterForwardMove.z < beforeKeyboardMove.z - 0.2, `W did not move forward: before=${JSON.stringify(beforeKeyboardMove)} after=${JSON.stringify(afterForwardMove)}`)
  await desktop.keyboard.down('a')
  await desktop.waitForTimeout(450)
  await desktop.keyboard.up('a')
  const afterLeftMove = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  assert.ok(afterLeftMove.x < afterForwardMove.x - 0.2, `A did not move left: before=${JSON.stringify(afterForwardMove)} after=${JSON.stringify(afterLeftMove)}`)

  // Mouse-wheel scrolling should walk forward/backward in the live garden.
  await desktop.mouse.wheel(0, -120)
  await desktop.waitForTimeout(450)
  const afterScrollWalk = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  assert.ok(afterScrollWalk.z < afterLeftMove.z - 0.2, `Scroll-to-walk did not move forward: before=${JSON.stringify(afterLeftMove)} after=${JSON.stringify(afterScrollWalk)}`)

  // Check the aerial map toggle AND wait for the renderer's camera state to change.
  await desktop.getByRole('button', { name: 'Open aerial map' }).click()
  await desktop.waitForSelector('.map-controls', { state: 'visible', timeout: 5000 })
  await desktop.waitForFunction(() => window.__GARDEN_CAMERA_DEBUG__?.actor?.viewMode === 'top', { timeout: 6000 })
  await desktop.waitForTimeout(300)
  await assertNoOverlap(desktop, '.move-pad', '.map-controls', 'desktop aerial controls')
  const desktopAerialFrame = await saveCanvasFrame(desktop, `${resultDir}/desktop-aerial.png`)
  assert.ok(desktopAerialFrame.visibleSamples > 30, 'Desktop aerial mode produced a blank canvas')
  const aerialChange = changedFrameRatio(desktopTeleportFrame, desktopAerialFrame)
  assert.ok(aerialChange > 0.2, `Desktop aerial view did not visibly change from walking view: ${Math.round(aerialChange * 100)}% changed pixels`)

  // Exercise zoom, rotation and pan and verify the live map camera state changes.
  const mapBeforeZoom = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.map)
  await desktop.getByRole('button', { name: 'Zoom in' }).click()
  await desktop.waitForFunction((height) => window.__GARDEN_CAMERA_DEBUG__?.map?.height < height,
    mapBeforeZoom.height, { timeout: 3000 })
  const mapBeforeRotate = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.map)
  await desktop.getByRole('button', { name: 'Rotate map right' }).click()
  await desktop.waitForFunction((rotation) => window.__GARDEN_CAMERA_DEBUG__?.map?.rotation > rotation,
    mapBeforeRotate.rotation, { timeout: 3000 })
  const mapBeforePan = await desktop.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.map)
  const canvasBox = await desktop.locator('canvas').boundingBox()
  const panX = canvasBox.x + canvasBox.width * 0.52
  const panY = canvasBox.y + canvasBox.height * 0.52
  await desktop.mouse.move(panX, panY)
  await desktop.mouse.down()
  await desktop.mouse.move(panX + 48, panY + 24, { steps: 8 })
  await desktop.mouse.up()
  await desktop.waitForFunction((before) => {
    const after = window.__GARDEN_CAMERA_DEBUG__?.map
    return after && (Math.abs(after.x - before.x) > 0.2 || Math.abs(after.z - before.z) > 0.2)
  }, mapBeforePan, { timeout: 4000 })
  await desktop.close()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  debugPage = mobile
  await collectErrors(mobile, 'mobile')
  const mobileResponse = await mobile.goto('http://127.0.0.1:4173/?q=low&capture=1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  assert.ok(mobileResponse?.ok(), `Mobile page did not load: ${mobileResponse?.status()}`)
  await mobile.waitForSelector('canvas', { timeout: 30000 })
  console.log('Desktop walk, teleport and aerial checks passed; starting mobile checks.')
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
  const mobileStartupFrame = await saveCanvasFrame(mobile, `${resultDir}/mobile-startup.png`)
  console.log('Mobile WebGL startup captured.')
  assert.ok(mobileStartupFrame.visibleSamples > 30, `Mobile WebGL canvas looks blank: ${mobileStartupFrame.visibleSamples}/${mobileStartupFrame.sampleCount} visible samples`)
  assert.ok(mobileStartup.hasUI, `Mobile React UI did not mount. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(mobileStartup.canvas?.webgl, `Mobile WebGL did not initialise. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  assert.ok(mobileStartup.hintText.length > 0, `Mobile garden start controls never appeared. Diagnostics: ${JSON.stringify(mobileStartup)} Errors: ${failures.join(' | ')}`)
  await mobile.waitForTimeout(1200)
  const mobileWalkFrame = await saveCanvasFrame(mobile, `${resultDir}/mobile-walk.png`)
  await assertNoOverlap(mobile, '.bar .brand', '.bar nav', 'mobile header')

  // Move with the real on-screen joystick and verify the actor position updates.
  const mobileActorBefore = await mobile.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  const joystickBox = await mobile.locator('.move-pad').boundingBox()
  assert.ok(joystickBox, 'Mobile joystick is missing')
  const stickX = joystickBox.x + joystickBox.width / 2
  const stickY = joystickBox.y + joystickBox.height / 2
  await mobile.mouse.move(stickX, stickY)
  await mobile.mouse.down()
  await mobile.mouse.move(stickX + 30, stickY, { steps: 5 })
  await mobile.waitForTimeout(450)
  await mobile.mouse.up()
  const mobileActorAfter = await mobile.evaluate(() => window.__GARDEN_CAMERA_DEBUG__?.actor)
  assert.ok(mobileActorBefore && mobileActorAfter, 'Mobile camera debug state missing')
  assert.ok(mobileActorAfter.x > mobileActorBefore.x + 0.15, `Mobile joystick did not move the player right: before=${JSON.stringify(mobileActorBefore)} after=${JSON.stringify(mobileActorAfter)}`)

  await mobile.getByRole('button', { name: 'Open aerial map' }).click()
  await mobile.waitForSelector('.map-controls', { state: 'visible', timeout: 5000 })
  await mobile.waitForFunction(() => window.__GARDEN_CAMERA_DEBUG__?.actor?.viewMode === 'top', { timeout: 6000 })
  await mobile.waitForTimeout(300)
  await assertNoOverlap(mobile, '.move-pad', '.map-controls', 'mobile aerial controls')
  await assertNoOverlap(mobile, '.scroll-hint', '.move-pad', 'mobile instruction hint')
  const mobileAerialFrame = await saveCanvasFrame(mobile, `${resultDir}/mobile-aerial.png`)
  assert.ok(mobileAerialFrame.visibleSamples > 30, 'Mobile aerial mode produced a blank canvas')
  const mobileAerialChange = changedFrameRatio(mobileWalkFrame, mobileAerialFrame)
  assert.ok(mobileAerialChange > 0.2, `Mobile aerial view did not visibly change from walking view: ${Math.round(mobileAerialChange * 100)}% changed pixels`)
  await mobile.close()

  // A tablet-sized viewport must retain a readable header and working map controls.
  const tablet = await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  debugPage = tablet
  await collectErrors(tablet, 'tablet')
  const tabletResponse = await tablet.goto('http://127.0.0.1:4173/?q=low&capture=1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  assert.ok(tabletResponse?.ok(), `Tablet page did not load: ${tabletResponse?.status()}`)
  await tablet.waitForSelector('canvas', { timeout: 30000 })
  await tablet.waitForTimeout(5000)
  await assertNoOverlap(tablet, '.bar .brand', '.bar nav', 'tablet header')
  await tablet.getByRole('button', { name: 'Open aerial map' }).click()
  await tablet.waitForSelector('.map-controls', { state: 'visible', timeout: 5000 })
  await assertNoOverlap(tablet, '.move-pad', '.map-controls', 'tablet aerial controls')
  await tablet.close()

  assert.deepEqual(failures, [], `Browser logged rendering or network errors:\n${failures.join('\n')}`)
  await writeFile(`${resultDir}/browser-audit.json`, JSON.stringify({
    result: 'passed',
    canvas,
    desktop: { visibleStartupSamples: desktopStartupFrame.visibleSamples, sampleCount: desktopStartupFrame.sampleCount, teleportChangedRatio: teleportChange, aerialVisibleSamples: desktopAerialFrame.visibleSamples },
    mobile: { visibleStartupSamples: mobileStartupFrame.visibleSamples, sampleCount: mobileStartupFrame.sampleCount, aerialVisibleSamples: mobileAerialFrame.visibleSamples },
    checks: ['WebGL context and visible desktop pixels', 'desktop header spacing', 'signboard camera teleport visibly changes the scene', 'desktop aerial controls, camera framing, pan, zoom and rotation', 'WebGL context and visible mobile pixels', 'mobile header spacing', 'mobile joystick movement and visible aerial camera framing', 'mobile hint spacing', 'tablet header and aerial control spacing', 'return-to-signpost transition', 'separate day, sunset and night controls', 'garden shortcut menu', 'browser console and network'],
  }, null, 2))
  console.log('Browser audit passed.')
} catch (error) {
  await writeFile(`${resultDir}/browser-audit-failure.txt`, String(error?.stack || error))
  if (debugPage) {
    try {
      const diagnostics = await debugPage.evaluate(() => ({
        camera: window.__GARDEN_CAMERA_DEBUG__ || null,
        signClick: window.__GARDEN_SIGN_CLICK__ || null,
        arrivalText: document.querySelector('.garden-arrival')?.innerText || null,
        hintText: document.querySelector('.scroll-hint')?.textContent || null,
      }))
      await writeFile(`${resultDir}/failure-state.json`, JSON.stringify(diagnostics, null, 2))
      await saveCanvasFrame(debugPage, `${resultDir}/failure-view.png`)
    } catch (captureError) {
      await writeFile(`${resultDir}/failure-capture-error.txt`, String(captureError?.stack || captureError))
    }
  }
  throw error
} finally {
  await browser.close()
}
