// Run only against the loopback preview. No real accounts or vehicle numbers.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'

const origin = 'http://127.0.0.1:5196'
let browser
before(async () => {
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
})

async function preview(t, width) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    // Parking slots must stay in IST even when the driver is elsewhere.
    timezoneId: 'America/Los_Angeles',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true })
  const field = (name) => page.getByRole('combobox', { name, exact: true })
  await page.goto(origin)
  await link('Sign in to book').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  return { page, button, link, field }
}

test('My bookings opens after signing in from booking history', async (t) => {
  const { page, button, link } = await preview(t, 320)
  await button('My bookings').click()
  await link('Sign in to view bookings').click()
  await button('Your account').waitFor()
  await page.getByRole('heading', { name: 'My bookings' }).waitFor()
  await page.locator('article, .empty h2').first().waitFor()
})

for (const [entry, width] of [
  ['Sign in', 1440],
  ['Sign in to book', 390],
]) {
  test(entry + ' preserves the selected bay and time at ' + width + 'px', async (t) => {
    const { page, button, link, field } = await preview(t, width)
    assert.equal(await field('Location').locator('option').count(), 16)
    assert.deepEqual(await field('Duration').locator('option').allTextContents(), [
      '1 hour',
      '2 hours',
    ])
    assert.equal(await page.locator('.space').count(), 16)
    await field('Location').selectOption('surat-chauta')
    await button('Bike').click()
    await field('Duration').selectOption('1')
    await field('Date').selectOption({ index: 2 })
    await field('Arrival time').selectOption({ index: 47 })
    const start = await field('Arrival time').inputValue()
    await link('Sign in to book').waitFor()
    await button('Expand parking map').click()
    const choice = page.getByRole('dialog').locator('.space:enabled').last()
    const bay = await choice.innerText()
    assert.match(bay, /^[CD]0[1-8]$/)
    await choice.click()
    await link(entry).click()
    await button('Your account').waitFor()
    await page.waitForFunction((id) => document.querySelector('.pass b')?.textContent === id, bay)
    assert.equal(await field('Location').inputValue(), 'surat-chauta')
    assert.equal(await field('Duration').inputValue(), '1')
    assert.equal(await field('Arrival time').inputValue(), start)
    assert.equal(await button('Bike').getAttribute('aria-pressed'), 'true')
    assert.match(await page.locator('.meta').innerText(), /11:30 PM.*12:30 AM.*\+1 day/)
  })
}

test('booking persists after reload and can be cancelled on mobile', async (t) => {
  const { page, button, link, field } = await preview(t, 390)
  await link('Sign in').click()
  await button('Your account').waitFor()
  await field('Date').selectOption({ index: 2 })
  await page.locator('.space.selected').waitFor()
  const plate = 'TEST' + randomUUID().slice(0, 8).toUpperCase()
  await page.getByLabel('Fictional vehicle number').fill(plate)
  const created = page.waitForResponse(
    (r) => r.url() === origin + '/api/bookings' && r.request().method() === 'POST',
  )
  await button('Book bay').click()
  const response = await created
  assert.equal(response.status(), 201)
  const { id } = await response.json()
  const row = page.locator('article').filter({ hasText: plate })
  const cancel = row.getByRole('button', { name: 'Cancel booking' })
  let cancelled = false
  try {
    await cancel.waitFor()
    await page.reload()
    await button('My bookings').click()
    await cancel.click()
    await button('Keep booking').click()
    await cancel.click()
    await button('Yes, cancel').click()
    await row.getByText('Cancelled', { exact: true }).waitFor()
    cancelled = true
    await button('Your account').click()
    await link('Sign out').click()
    await link('Sign in').waitFor()
    await button('My bookings').click()
    await link('Sign in to view bookings').waitFor()
    assert.equal(await row.count(), 0)
  } finally {
    if (!cancelled) {
      await page.request.post(origin + '/api/bookings/' + id + '/cancel', {
        headers: { origin, 'X-Parkside': 'booking-demo' },
        data: {},
      })
    }
  }
})

test('the assistant cites a readable policy and payments handle duplicate delivery and refunds', async (t) => {
  const { page, button } = await preview(t, 390)
  await button('Policy assistant').click()
  await button('Can I cancel a booking?').click()
  const citation = page.getByRole('link', { name: /Refund policy · Cancellation rules/ })
  const href = await citation.getAttribute('href')
  assert.equal(href, '/api/policies/refund')
  const policy = await page.request.get(origin + href)
  assert.equal(policy.status(), 200)
  assert.ok((await policy.text()).includes('Cancellation rules and refund eligibility'))
  await button('Close').click()
  await button('Payments').click()
  await page.getByText('Duplicate', { exact: true }).click()
  await button('Simulate ₹20 payment').click()
  await page.getByText(/Repeated event ignored/).waitFor()
  assert.equal(await page.getByText('Payment confirmed.', { exact: true }).count(), 1)
  await button('Simulate refund').click()
  await page.getByText('Refunded', { exact: true }).waitFor()
})
