/**
 * Browser smoke test of the production build, in the three ways browsers can run it:
 *   modern      - today's browsers
 *   legacy      - browsers without import.meta.resolve (Chrome < 105, iOS < 16.4) get the
 *                 SystemJS build; forced here by stripping the page's module scripts
 *   chrome-105  - browsers that pass the modern check but lack newer methods (Chrome 105-109),
 *                 simulated by deleting them before the app starts
 * Each run signs in as the local dev admin, visits every route and fails on an empty page,
 * a console error, an uncaught exception or a Content-Security-Policy violation.
 *
 * Needs the Firebase emulators (the build is made in development mode, so it talks to them) and
 * Google Chrome (CHROME_PATH to override). Usage: pnpm test:browser
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const ROUTES = ['/', '/classes', '/families', '/interests', '/staff', '/committees', '/games', '/feedback', '/privacy', '/terms', '/profile/', '/profile/edit', '/admin/', '/admin/parents', '/admin/students', '/admin/logs', '/admin/feedback', '/admin/staff-update', '/admin/print/', '/update/not-a-real-token']
const REDIRECTS = { '/admin/': '/admin/parents' }
// The fake update link is refused by the server: that error is the expected result
const EXPECTED_ERRORS = { '/update/not-a-real-token': /Failed to load parent data: 400|status of 400/ }

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function devAdminCredentials () {
  const source = fs.readFileSync(path.join(root, 'scripts', 'autoSetupAdmin.js'), 'utf8')
  return {
    email: source.match(/ADMIN_EMAIL = '([^']+)'/)[1],
    password: source.match(/ADMIN_PASSWORD = '([^']+)'/)[1],
  }
}

async function checkEmulators () {
  for (const [name, url] of [['Auth', 'http://127.0.0.1:9099/'], ['Firestore', 'http://127.0.0.1:8080/']]) {
    try {
      await fetch(url)
    } catch {
      throw new Error(`The ${name} emulator is not running (${url})`)
    }
  }
}

/** Test pages next to index.html: the same app, forced onto the legacy build or missing methods */
function writeVariants (outDir) {
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
  // Served at /<name>.html: put the router back at / before the app reads the location
  const atRoot = 'history.replaceState(null, "", "/");'
  const legacy = html
    .replaceAll(/<script type="module"[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll(/<link rel="modulepreload"[^>]*>/g, '')
    .replaceAll(' nomodule', '')
    .replace('<head>', `<head><script>${atRoot}</script>`)
  const chrome105 = html.replace('<head>', `<head><script>${atRoot}delete Array.prototype.toSorted;delete Array.prototype.toReversed;delete Array.prototype.toSpliced</script>`)
  if (!legacy.includes('vite-legacy-entry')) {
    throw new Error('No legacy entry in index.html: is @vitejs/plugin-legacy still configured?')
  }
  fs.writeFileSync(path.join(outDir, 'legacy-test.html'), legacy)
  fs.writeFileSync(path.join(outDir, 'chrome-105-test.html'), chrome105)
}

/** Minimal Chrome DevTools Protocol client over the WebSocket built into Node */
class Browser {
  static async launch () {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'b2-smoke-chrome-'))
    const process_ = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })
    const portFile = path.join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 80 && !fs.existsSync(portFile); i++) {
      await sleep(250)
    }
    if (!fs.existsSync(portFile)) {
      process_.kill()
      throw new Error(`Chrome did not start (${CHROME}); set CHROME_PATH`)
    }
    const port = fs.readFileSync(portFile, 'utf8').split('\n', 1)[0]
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
    const browser = new Browser(process_, profile)
    await browser.connect(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
    return browser
  }

  constructor (process_, profile) {
    this.process = process_
    this.profile = profile
    this.nextId = 0
    this.pending = new Map()
    this.exceptions = []
  }

  async connect (url) {
    this.socket = new WebSocket(url)
    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve)
      this.socket.addEventListener('error', reject)
    })
    this.socket.addEventListener('message', event => {
      const message = JSON.parse(event.data)
      if (message.id && this.pending.has(message.id)) {
        this.pending.get(message.id)(message)
        this.pending.delete(message.id)
      } else if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails
        this.exceptions.push((details.exception?.description || details.text).split('\n', 1)[0])
      }
    })
    await this.send('Runtime.enable')
    await this.send('Page.enable')
  }

  send (method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId
      // A dead Chrome never answers: fail instead of hanging
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Chrome did not answer ${method} within 60 s`))
      }, 60_000)
      this.pending.set(id, message => {
        clearTimeout(timer)
        resolve(message)
      })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate (expression) {
    const { result } = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text)
    }
    return result.result.value
  }

  /** Opens a URL and waits for the app's router to be ready */
  async open (url) {
    this.exceptions = []
    await this.send('Page.navigate', { url })
    for (let i = 0; i < 100; i++) {
      await sleep(200)
      const ready = await this.evaluate('!!document.querySelector("#app")?.__vue_app__?.config.globalProperties.$router?.currentRoute.value.matched.length').catch(() => false)
      if (ready) {
        return
      }
    }
    throw new Error(`The app did not start at ${url}`)
  }

  async close () {
    this.socket?.close()
    if (this.process.exitCode === null) {
      const exited = new Promise(resolve => this.process.once('exit', resolve))
      this.process.kill()
      await Promise.race([exited, sleep(5000)])
    }
    // Chrome's helper processes can still be writing to the profile for a moment
    fs.rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

/** Runs in the page once: collects console errors and CSP violations for the routes visited after it */
function watchPage () {
  window.__smoke = { errors: [], violations: [] }
  const original = console.error
  console.error = (...args) => {
    window.__smoke.errors.push(args.map(String).join(' ').slice(0, 300))
    original(...args)
  }
  document.addEventListener('securitypolicyviolation', event => window.__smoke.violations.push(`${event.effectiveDirective} blocked ${event.blockedURI}`))
}

/** Runs in the page: goes to one route through the app's router, waits for it to settle */
async function visitRoute (route) {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const { errors } = window.__smoke
  const start = errors.length
  const router = document.querySelector('#app').__vue_app__.config.globalProperties.$router
  try {
    await router.push(route)
  } catch (error) {
    errors.push(`navigation: ${error.message}`)
  }
  // Wait for the page to render and settle: text present and unchanged for 600 ms (6 s at most)
  let length = -1
  let stable = 0
  for (let i = 0; i < 30 && stable < 3; i++) {
    await wait(200)
    // innerText, not textContent: only what is visible counts as rendered
    // eslint-disable-next-line unicorn/prefer-dom-node-text-content
    const now = (document.querySelector('main') || document.body).innerText.length
    stable = now > 0 && now === length ? stable + 1 : 0
    length = now
  }
  return { route, at: router.currentRoute.value.path, length, errors: errors.slice(start) }
}

async function runMode (browser, baseUrl, mode) {
  const page = { 'modern': '/', 'legacy': '/legacy-test.html', 'chrome-105': '/chrome-105-test.html' }[mode]
  await browser.open(baseUrl + page)
  const build = await browser.evaluate(String.raw`({
    system: typeof System !== 'undefined',
    toSorted: typeof [].toSorted === 'function',
    legacyFiles: performance.getEntriesByType('resource').filter(e => /-legacy-.*\.js$/.test(e.name)).length,
    modernFiles: performance.getEntriesByType('resource').filter(e => /\/assets\/.*\.js$/.test(e.name) && !/-legacy-/.test(e.name)).length,
  })`)
  await browser.evaluate(`(${watchPage})()`)
  const results = []
  for (const route of ROUTES) {
    try {
      results.push(await browser.evaluate(`(${visitRoute})(${JSON.stringify(route)})`))
    } catch (error) {
      results.push({ route, at: '?', length: 0, errors: [error.message] })
    }
  }
  const { violations } = await browser.evaluate('window.__smoke')

  const failures = []
  if (mode === 'legacy' && (!build.system || build.modernFiles > 0)) {
    failures.push(`expected the legacy build only, got ${build.legacyFiles} legacy and ${build.modernFiles} modern files`)
  }
  if (mode !== 'legacy' && (build.system || build.legacyFiles > 0)) {
    failures.push(`expected the modern build only, got ${build.legacyFiles} legacy files`)
  }
  if (mode === 'chrome-105' && !build.toSorted) {
    failures.push('Array.prototype.toSorted is not polyfilled')
  }
  for (const { route, at, length, errors } of results) {
    const expectedAt = REDIRECTS[route] || route
    const unexpected = errors.filter(error => !EXPECTED_ERRORS[route]?.test(error))
    if (at !== expectedAt) {
      failures.push(`${route}: ended at ${at}, expected ${expectedAt}`)
    }
    if (length === 0) {
      failures.push(`${route}: nothing rendered`)
    }
    for (const error of unexpected) {
      failures.push(`${route}: ${error}`)
    }
  }
  for (const violation of violations) {
    failures.push(`Content-Security-Policy: ${violation}`)
  }
  for (const exception of browser.exceptions) {
    failures.push(`uncaught: ${exception}`)
  }
  return { results, failures }
}

async function main () {
  await checkEmulators()
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2-smoke-dist-'))
  let server
  let browser
  try {
    console.log('Building (development mode, against the emulators)…')
    process.env.NODE_ENV = 'development'
    await build({ root, mode: 'development', logLevel: 'error', build: { outDir, emptyOutDir: true } })
    writeVariants(outDir)
    server = await preview({ root, mode: 'development', logLevel: 'error', build: { outDir }, preview: { port: 4180, strictPort: false, open: false } })
    const baseUrl = server.resolvedUrls.local[0].replace(/\/$/, '')

    browser = await Browser.launch()
    await browser.open(`${baseUrl}/auth`)
    const { email, password } = devAdminCredentials()
    const signedIn = await browser.evaluate(`(async () => {
      const auth = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('auth')
      await auth.login(${JSON.stringify(email)}, ${JSON.stringify(password)})
      return auth.isAuthenticated && auth.isAdmin
    })()`)
    if (!signedIn) {
      throw new Error('Could not sign in as the dev admin: run node scripts/autoSetupAdmin.js')
    }

    const runs = {}
    for (const mode of ['modern', 'legacy', 'chrome-105']) {
      process.stdout.write(`Running ${mode}… `)
      runs[mode] = await runMode(browser, baseUrl, mode)
      console.log(runs[mode].failures.length === 0 ? 'ok' : `${runs[mode].failures.length} failure(s)`)
    }

    console.log(`\n${'route'.padEnd(26)}${Object.keys(runs).map(mode => mode.padStart(12)).join('')}   (characters rendered)`)
    for (const [i, route] of ROUTES.entries()) {
      console.log(route.padEnd(26) + Object.values(runs).map(run => String(run.results[i].length).padStart(12)).join(''))
    }
    const failed = Object.entries(runs).filter(([, run]) => run.failures.length > 0)
    for (const [mode, run] of failed) {
      console.log(`\n✖ ${mode}:\n  ${run.failures.join('\n  ')}`)
    }
    if (failed.length > 0) {
      process.exitCode = 1
    } else {
      console.log('\n✔ All routes render in the modern, legacy and Chrome 105 runs')
    }
  } finally {
    // Each step on its own: a failed cleanup must not leave the preview server keeping Node alive
    await browser?.close().catch(error => console.warn(`Could not clean up Chrome: ${error.message}`))
    await server?.close()
    fs.rmSync(outDir, { recursive: true, force: true })
  }
}

try {
  await main()
} catch (error) {
  console.error(`✖ ${error.message}`)
  process.exitCode = 1
}
