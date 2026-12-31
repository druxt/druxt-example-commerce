const { test, expect } = require('@playwright/test')

const steps = require('../../nuxt/guide.json')

// What every Druxt example has around it, on this shop: the bar, the guide,
// the notes and the components' code. The smoke spec is the shop itself.

const HEADPHONES = '/products/black-headphones'

let said

test.beforeEach(({ page }) => {
  said = []
  page.on('pageerror', (error) => said.push(String(error)))
  page.on('console', (message) => {
    // Vue says so on the console, and nowhere else, when the page it draws is
    // not the page that the server sent.
    if (/\[Vue warn\]|hydration/i.test(message.text())) said.push(message.text())
  })
})

test.afterEach(() => {
  expect(said).toEqual([])
})

const bar = (page) => page.locator('.druxt-example-bar')
const note = (page) => page.locator('.druxt-example-note').first()
const tryIt = (page) => bar(page).getByRole('button', { name: 'Try it' })
const panel = (page, name) => page.getByRole('complementary', { name, exact: true })

/** Opens a page, once the shop's script has taken it over. */
const open = async (page, path) => {
  await page.goto(path)
  await page.waitForFunction(() => window.$nuxt && window.$nuxt._isMounted)
}

const addToCart = async (page) => {
  await open(page, HEADPHONES)
  await page
    .getByRole('button', { name: /add to cart/i })
    .first()
    .click()
  const cart = page.getByRole('dialog', { name: 'Cart' })
  await expect(cart.getByRole('link', { name: 'Black Headphones' }).first()).toBeVisible()
  return cart
}

for (const width of [320, 390, 768, 985, 1280, 1600]) {
  test(`the bar is one row with nothing cut off at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, '/catalogue')
    await expect(tryIt(page)).toBeVisible()
    const { height } = await bar(page).boundingBox()
    expect(height).toBeLessThan(60)
    const cut = await bar(page).evaluate((el) => {
      const shown = [...el.querySelectorAll('a, button, summary')].filter((one) =>
        one.checkVisibility()
      )
      return shown.filter((one) => one.getBoundingClientRect().right > window.innerWidth).length
    })
    expect(cut).toBe(0)
    // The shop's own header sticks under it, its top edge behind the bar.
    await page.evaluate(() => window.scrollTo(0, 600))
    await expect
      .poll(async () => Math.round((await page.locator('header').first().boundingBox()).y))
      .toBe(Math.round(height) - 8)
  })
}

for (const [width, height, stays] of [
  [1280, 800, true],
  [390, 800, true],
  // As a desktop zoomed in to 400% has it.
  [320, 180, false],
]) {
  test(`the header ${stays ? 'stays' : 'goes'} with the cart at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await open(page, '/blog/lifestyle/our-favs-month')
    const cart = page.getByRole('button', { name: /^Cart/ }).first()
    await page.evaluate(() => window.scrollTo(0, 600))
    if (!stays) return expect(cart).not.toBeInViewport()
    await expect(cart).toBeInViewport()
    // A link into the page stops below it.
    const under = await page.locator('header').first().boundingBox()
    await page.evaluate(() => {
      document.querySelector('main p').id = 'here'
      window.location.hash = 'here'
    })
    await expect
      .poll(async () => (await page.locator('#here').boundingBox()).y)
      .toBeGreaterThanOrEqual(under.y + under.height)
    await cart.click()
    await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible()
  })
}

test('a new visitor can buy at once: the guide waits to be asked for', async ({ page }) => {
  const cart = await addToCart(page)
  await expect(panel(page, 'Try it')).toBeHidden()
  await cart.getByRole('link', { name: 'Checkout' }).click()
  await expect(page).toHaveURL(/\/checkout$/)
})

for (const width of [390, 1280]) {
  test(`the name in the bar lists the other examples at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, '/catalogue')
    const name = bar(page).locator('summary', { hasText: 'Commerce' })
    await name.click()
    const umami = bar(page).getByRole('link', { name: /Umami/ })
    await expect(umami).toHaveAttribute('href', 'https://umami.demo.druxtjs.org')
    await expect(bar(page).getByRole('link', { name: /All examples/ })).toBeVisible()
    await expect(bar(page).locator('[aria-current="true"]')).toContainText('Commerce')
    await page.keyboard.press('Escape')
    await expect(umami).toBeHidden()
    await expect(name).toBeFocused()
  })
}

test('a note shows its own page again, after another page', async ({ page }) => {
  const raw = note(page).getByRole('button', { name: 'Raw JSON:API' })
  // The article asked for. A page on its way out can take its open note with
  // it, so each try is short.
  const asked = async () => {
    if ((await raw.getAttribute('aria-expanded')) !== 'true') await raw.click({ timeout: 1000 })
    await expect(note(page)).toContainText('200', { timeout: 1000 })
    return (await note(page).innerText()).match(/node\/article\/[\w-]+/)[0]
  }
  let own
  await open(page, '/blog/lifestyle/our-favs-month')
  await expect(async () => {
    own = await asked()
  }).toPass({ timeout: 15000 })
  await page.locator('section:has(#keep-reading) a[href^="/blog/"]').first().click()
  await expect(page).not.toHaveURL(/our-favs-month$/)
  await expect(async () => expect(await asked()).not.toBe(own)).toPass({ timeout: 15000 })
  await page.goBack()
  await expect(page).toHaveURL(/our-favs-month$/)
  await expect(async () => expect(await asked()).toBe(own)).toPass({ timeout: 15000 })
})

test('one button hides the notes on every page', async ({ page }) => {
  await open(page, '/catalogue')
  await expect(note(page)).toBeVisible()
  await bar(page).getByRole('button', { name: 'Notes', exact: true }).click()
  await expect(note(page)).toBeHidden()
  await open(page, '/blog')
  await expect(note(page)).toBeHidden()
})

test('a part of the page gives its component and its code', async ({ page }) => {
  await open(page, HEADPHONES)
  await bar(page).getByRole('button', { name: 'Components', exact: true }).click()
  // Pointing at the product names what drew it, and each name opens its code.
  await page.getByRole('heading', { level: 1, name: 'Black Headphones' }).hover()
  await page.locator('.druxt-example-part__name', { hasText: 'DruxtEntity' }).first().click()
  const code = page.locator('.druxt-example-panel--code')
  await expect(code).toContainText('components/druxt/entity/product/physical/Full.vue')
  await expect(code).toContainText('Add to cart')
})

test('Try it lists its steps, and each one opens', async ({ page }) => {
  await open(page, '/catalogue')
  const guide = panel(page, 'Try it')
  await expect(guide).toBeHidden()
  await tryIt(page).click()
  await expect(guide.locator('.druxt-example-steps > li')).toHaveCount(steps.length)
  for (const { title, file } of steps) {
    const step = guide.getByRole('button', { name: title })
    if ((await step.getAttribute('aria-expanded')) !== 'true') await step.click()
    await expect(guide).toContainText(file)
  }
  await guide.getByRole('button', { name: 'Close' }).click()
  await expect(guide).toBeHidden()
})

test('Try it makes way for the cart, and comes back after it', async ({ page }) => {
  await open(page, '/catalogue')
  await tryIt(page).click()
  await expect(panel(page, 'Try it')).toBeVisible()
  // The panel is under the header, so its Cart button can be pressed.
  await page.getByRole('button', { name: /^Cart/ }).first().click()
  const cart = page.getByRole('dialog', { name: 'Cart' })
  await expect(cart).toBeVisible()
  await expect(panel(page, 'Try it')).toBeHidden()
  await cart.getByRole('button', { name: 'Close' }).click()
  await expect(cart).toBeHidden()
  await expect(panel(page, 'Try it')).toBeVisible()
})

test('an order shows its own answer, and nobody else gets it', async ({
  page,
  browser,
  baseURL,
}) => {
  const cart = await addToCart(page)
  await expect(cart).toContainText('$49.99')
  await open(page, '/checkout')
  await page.getByLabel('Email address').fill('ada@example.com')
  await page.getByRole('button', { name: 'Continue to address' }).click()
  const address = {
    'First name': 'Ada',
    'Last name': 'Shopper',
    'Street address': '1 High St',
    Suburb: 'Melbourne',
    State: 'VIC',
    Postcode: '3000',
  }
  for (const [name, value] of Object.entries(address)) await page.getByLabel(name).fill(value)
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await page.getByRole('button', { name: /^Pay / }).click()
  await expect(page.getByRole('heading', { name: /Order .*placed/ })).toBeVisible()

  // Its own visitor reads it, as Drupal sent it, with no token in sight.
  const asked = page.waitForRequest((request) => /\/jsonapi\/checkout\//.test(request.url()))
  await note(page).getByRole('button', { name: 'Raw JSON:API' }).click()
  const request = await asked
  const token = (await request.allHeaders())['commerce-cart-token']
  expect(token).toBeTruthy()
  await expect(note(page)).toContainText('200')
  await expect(note(page)).toContainText('ada@example.com')
  // A new tab could not send the token.
  await expect(note(page).getByRole('link', { name: /new tab/ })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(token)

  // On a phone too, where its long lines scroll and the page does not.
  await page.setViewportSize({ width: 390, height: 800 })
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(await over()).toBe(0)

  // Another visitor has the address of it, and gets nothing.
  const url = new URL(request.url())
  const id = url.pathname.split('/').pop()
  const other = await browser.newContext({ baseURL })
  const theirs = await other.newPage()
  await open(theirs, `/order/${id}`)
  await expect(theirs.getByText('This order is not yours to see.')).toBeVisible()
  await expect(theirs.locator('body')).not.toContainText('ada@example.com')
  const refused = await theirs.request.get(url.pathname + url.search)
  expect(refused.status()).toBe(403)
  expect(await refused.text()).not.toContain('ada@example.com')
  await other.close()
})
