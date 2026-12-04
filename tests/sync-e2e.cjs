// Two-device end-to-end test of Dropbox sync, built around the evening check-in.
// Dropbox is replaced by an in-memory fake (Playwright request routing) that honours
// conditional uploads; everything else is the real app on the Vite dev server.
//
//   npx vite --port 5199 --strictPort &      # dev build: needs window.__ht
//   node tests/sync-e2e.cjs                  # Playwright must be resolvable
//
// Two browser contexts = two devices with their own IndexedDB/localStorage.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5199/'

const remote = { bytes: null, rev: null, n: 0, uploads: 0, offline: false }
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'dropbox-api-result',
}
async function fakeDropbox(route) {
  const req = route.request()
  const url = req.url()
  if (remote.offline && req.method() !== 'OPTIONS') return route.abort('internetdisconnected')
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
  if (url.endsWith('/oauth2/token'))
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ access_token: 'fake', expires_in: 14400 }) })
  if (url.endsWith('/files/get_metadata')) {
    if (!remote.bytes) return route.fulfill({ status: 409, headers: cors, body: '{}' })
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ rev: remote.rev }) })
  }
  if (url.endsWith('/files/download')) {
    if (!remote.bytes) return route.fulfill({ status: 409, headers: cors, body: '{}' })
    return route.fulfill({ status: 200, headers: { ...cors, 'dropbox-api-result': JSON.stringify({ rev: remote.rev }) }, body: remote.bytes })
  }
  if (url.endsWith('/files/upload')) {
    const arg = JSON.parse(req.headers()['dropbox-api-arg'])
    if (arg.path !== '/health.db') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"rev":"photo"}' })
    // Honour Dropbox's update-mode semantics, so a rev-guarded upload is testable.
    const mode = arg.mode
    if (remote.offline) return route.abort('internetdisconnected')
    if (mode === 'add' && remote.bytes) return route.fulfill({ status: 409, headers: cors, contentType: 'application/json', body: JSON.stringify({ error_summary: 'path/conflict/file/..' }) })
    if (mode && typeof mode === 'object' && mode['.tag'] === 'update' && mode.update !== remote.rev) {
      return route.fulfill({ status: 409, headers: cors, contentType: 'application/json', body: JSON.stringify({ error_summary: 'path/conflict/file/..' }) })
    }
    remote.bytes = req.postDataBuffer()
    remote.rev = `rev${++remote.n}`
    remote.uploads++
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ rev: remote.rev }) })
  }
  if (url.endsWith('/users/get_current_account'))
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"name":{"display_name":"Test"}}' })
  return route.fulfill({ status: 404, headers: cors, body: 'unmocked ' + url })
}

const SETTINGS = JSON.stringify({ dropboxAppKey: 'k', dropboxRefreshToken: 'r', syncEnabled: true, anthropicKey: 'x' })
async function device(browser, name) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } })
  await ctx.route(/dropboxapi\.com/, fakeDropbox)
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem('ht.settings.v1')) localStorage.setItem('ht.settings.v1', s)
  }, SETTINGS)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message))
  page.on('console', (m) => m.type() === 'error' && console.log(`[${name} console]`, m.text()))
  return { ctx, page, name }
}
async function open(d) {
  await d.page.goto(BASE)
  await d.page.waitForFunction(() => !!window.__ht)
  await d.page.waitForTimeout(1500) // initial pullIfNewer
}
const q = (d, sql) => d.page.evaluate((s) => window.__ht.all(s), sql)
const waitPush = async (d) => {
  const before = remote.uploads
  // Backgrounding flushes the debounced push, as on the phone.
  await d.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  for (let i = 0; i < 50 && remote.uploads === before; i++) await d.page.waitForTimeout(100)
  await d.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  })
  if (remote.uploads === before) throw new Error(`${d.name}: no upload happened`)
}
const results = []
function check(label, ok, detail = '') {
  results.push({ label, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`)
}
async function gotoLog(d) {
  await d.page.getByRole('button', { name: 'Log', exact: true }).click()
  await d.page.locator('#evening-checkin').scrollIntoViewIfNeeded()
}
async function gotoSettings(d) {
  await d.page.getByRole('button', { name: 'Settings', exact: true }).click()
}

;(async () => {
  const browser = await chromium.launch()
  const A = await device(browser, 'phone')
  const B = await device(browser, 'laptop')

  // --- 1. Phone: fresh DB seeds Dropbox, fills the check-in in the real UI ---
  await open(A)
  check('phone seeded Dropbox on first open', remote.uploads >= 1, `uploads=${remote.uploads}`)
  await gotoLog(A)
  const card = A.page.locator('#evening-checkin')
  await card.getByRole('button', { name: '6h', exact: true }).click()
  await card.getByRole('button', { name: 'Half an hour more' }).click()
  await card.getByRole('button', { name: /Facilitation skills/ }).click()
  await card.getByLabel('Facilitation skills minutes').fill('60')
  await card.getByRole('button', { name: /Meditation/ }).click()
  await card.getByLabel('Meditation minutes').fill('20')
  await card.locator('#growth-note').fill('Held the room calmly')
  await card.getByRole('button', { name: /Save check-in|Save changes/ }).click()
  await A.page.waitForTimeout(300)
  // Settings: add a practice and rename one
  await gotoSettings(A)
  await A.page.getByPlaceholder('Add a practice, e.g. Voice training').fill('Voice training')
  await A.page.getByRole('button', { name: 'Add', exact: true }).click()
  await A.page.getByRole('button', { name: 'Reflection', exact: true }).click()
  const ren = A.page.locator('li input.field')
  await ren.fill('Journaling')
  await ren.press('Enter')
  await A.page.waitForTimeout(300)
  await waitPush(A)
  const aRow = await q(A, "SELECT work_min, practices, note FROM growth_checkins")
  const aMed = await q(A, "SELECT value FROM tracks WHERE name='meditation'")
  console.log('phone row:', JSON.stringify(aRow), 'meditation track:', JSON.stringify(aMed))

  // --- 2. Laptop opens fresh: pulls the phone's DB ---
  await open(B)
  const bRow = await q(B, "SELECT work_min, practices, note, updated_at FROM growth_checkins")
  check('laptop pulled the check-in row (hours, practices, note)', JSON.stringify(bRow.map((r) => r.slice(0, 3))) === JSON.stringify(aRow), JSON.stringify(bRow))
  const bMed = await q(B, "SELECT value FROM tracks WHERE name='meditation'")
  check('laptop pulled the mirrored Meditation minutes', JSON.stringify(bMed) === JSON.stringify(aMed), JSON.stringify(bMed))
  const bList = await q(B, "SELECT value FROM meta WHERE key='growth_practices'")
  const list = bList[0] ? JSON.parse(bList[0][0]) : []
  check('laptop pulled the practice list (added + renamed)', list.some((p) => p.label === 'Voice training') && list.some((p) => p.key === 'reflection' && p.label === 'Journaling'), list.map((p) => p.label).join(', '))
  // UI on the laptop
  await gotoLog(B)
  const bCard = B.page.locator('#evening-checkin')
  const bText = await bCard.innerText()
  check('laptop card shows 6,5/6.5 h, note, ✓ checked in', /6[.,]5 h/.test(bText) && bText.includes('✓ checked in') && (await bCard.locator('#growth-note').inputValue()) === 'Held the room calmly')
  check('laptop card lists Journaling and Voice training', bText.includes('Journaling') && bText.includes('Voice training'))
  check('laptop card has Facilitation 60 min', (await bCard.getByLabel('Facilitation skills minutes').inputValue()) === '60')
  await gotoSettings(B)
  const sText = await B.page.locator('body').innerText()
  check('laptop Settings shows the synced list', sText.includes('Voice training') && sText.includes('Journaling'))

  // --- 3. Laptop edits, phone reopens and gets it back ---
  await gotoLog(B)
  await bCard.getByRole('button', { name: '8h', exact: true }).click()
  await bCard.getByRole('button', { name: /Save check-in|Save changes/ }).click()
  await B.page.waitForTimeout(300)
  await waitPush(B)
  await A.page.reload()
  await A.page.waitForFunction(() => !!window.__ht)
  await A.page.waitForTimeout(1500)
  const aRow2 = await q(A, "SELECT work_min FROM growth_checkins")
  check('phone gets the laptop edit (8 h) on reopen', aRow2[0] && aRow2[0][0] === 480, JSON.stringify(aRow2))
  const uniq = await q(A, "SELECT COUNT(*) FROM growth_checkins")
  check('still one check-in row for the day', uniq[0][0] === 1)

  // --- 4. Both open at once: phone saves a check-in, laptop (not reopened) then logs something else ---
  // Phone: clear and re-save with a different note, pushes.
  await gotoLog(A)
  const aCard = A.page.locator('#evening-checkin')
  await aCard.locator('#growth-note').fill('Phone note, saved at 21:05')
  await aCard.getByRole('button', { name: /Save check-in|Save changes/ }).click()
  await A.page.waitForTimeout(300)
  await waitPush(A)
  // Laptop has been open the whole time and has not pulled since; it writes something unrelated.
  await B.page.evaluate(() => window.__ht.run("INSERT INTO tracks(id,date,name,category,value,unit) VALUES ('lap1', date('now'), 'biking','activity',30,'min')"))
  await waitPush(B)
  // Phone reopens later.
  await A.page.reload()
  await A.page.waitForFunction(() => !!window.__ht)
  await A.page.waitForTimeout(1500)
  const note = await q(A, "SELECT note FROM growth_checkins")
  const bike = await q(A, "SELECT COUNT(*) FROM tracks WHERE id='lap1'")
  check('concurrent edits: laptop biking arrives on phone', bike[0][0] === 1)
  check('concurrent edits: phone check-in note survives laptop push', note[0] && note[0][0] === 'Phone note, saved at 21:05', JSON.stringify(note))

  // Laptop's Log page (open the whole time) shows the phone's note after its merge
  const bNote = await B.page.locator('#evening-checkin #growth-note').inputValue()
  check('laptop Log card refreshed to the phone note after merging', bNote === 'Phone note, saved at 21:05', bNote)
  const bBike = await q(B, "SELECT COUNT(*) FROM tracks WHERE id='lap1'")
  check('laptop kept its own biking', bBike[0][0] === 1)

  // --- 5. Deletion propagates and is not resurrected ---
  await B.page.evaluate(() => window.__ht.run("DELETE FROM tracks WHERE id='lap1'"))
  await waitPush(B)
  await A.page.evaluate(() => window.__ht.run("UPDATE growth_checkins SET note='phone edit after laptop delete', updated_at='2099-01-01T00:00:00Z'"))
  await waitPush(A)
  const aBike2 = await q(A, "SELECT COUNT(*) FROM tracks WHERE id='lap1'")
  check('deleted on laptop → deleted on phone after merge', aBike2[0][0] === 0)
  await B.page.reload(); await B.page.waitForFunction(() => !!window.__ht); await B.page.waitForTimeout(1500)
  const bBike2 = await q(B, "SELECT COUNT(*) FROM tracks WHERE id='lap1'")
  const bNote2 = await q(B, "SELECT note FROM growth_checkins")
  check('...and stays deleted on laptop, phone edit arrives', bBike2[0][0] === 0 && bNote2[0][0] === 'phone edit after laptop delete', JSON.stringify(bNote2))

  // --- 6. Same check-in edited on both: later save wins ---
  await A.page.evaluate(() => window.__ht.run("UPDATE growth_checkins SET work_min=60, updated_at='2099-02-01T00:00:00Z'"))
  await B.page.evaluate(() => window.__ht.run("UPDATE growth_checkins SET work_min=120, updated_at='2099-03-01T00:00:00Z'"))
  await waitPush(A)
  await waitPush(B)
  await A.page.reload(); await A.page.waitForFunction(() => !!window.__ht); await A.page.waitForTimeout(1500)
  const a6 = await q(A, "SELECT work_min FROM growth_checkins")
  const b6 = await q(B, "SELECT work_min FROM growth_checkins")
  check('both edited the same check-in: later one (2 h) wins on both', a6[0][0] === 120 && b6[0][0] === 120, JSON.stringify([a6, b6]))

  // --- 7. Phone saves offline; laptop syncs meanwhile; phone back online keeps its save ---
  remote.offline = true
  await A.page.evaluate(() => window.__ht.run("INSERT INTO growth_checkins(id,date,work_min,practices,note,updated_at) VALUES ('off1','2026-11-01',300,NULL,'saved offline','2099-04-01T00:00:00Z')"))
  await A.page.waitForTimeout(3500) // debounced push fails
  remote.offline = false
  await B.page.evaluate(() => window.__ht.run("INSERT INTO tracks(id,date,name,category,value,unit) VALUES ('lap2','2026-11-01','biking','activity',40,'min')"))
  await waitPush(B)
  await A.page.reload(); await A.page.waitForFunction(() => !!window.__ht); await A.page.waitForTimeout(2500)
  const a7 = await q(A, "SELECT (SELECT COUNT(*) FROM growth_checkins WHERE id='off1'), (SELECT COUNT(*) FROM tracks WHERE id='lap2')")
  check('offline save survives reopening after the laptop synced', a7[0][0] === 1 && a7[0][1] === 1, JSON.stringify(a7))
  await B.page.reload(); await B.page.waitForFunction(() => !!window.__ht); await B.page.waitForTimeout(1500)
  const b7 = await q(B, "SELECT COUNT(*) FROM growth_checkins WHERE id='off1'")
  check('...and reaches the laptop', b7[0][0] === 1)

  // --- 8. Practice list edited on both devices: the later setting wins, nothing breaks ---
  await gotoSettings(B)
  await B.page.getByPlaceholder('Add a practice, e.g. Voice training').fill('Sauna')
  await B.page.getByRole('button', { name: 'Add', exact: true }).click()
  await waitPush(B)
  await A.page.reload(); await A.page.waitForFunction(() => !!window.__ht); await A.page.waitForTimeout(1500)
  await gotoSettings(A)
  check('practice added on laptop shows in phone Settings', (await A.page.locator('body').innerText()).includes('Sauna'))

  await browser.close()
  const failed = results.filter((r) => !r.ok).length
  console.log(`\n${results.length - failed}/${results.length} passed`)
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(2)
})
