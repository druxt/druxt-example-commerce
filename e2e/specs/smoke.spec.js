const { test, expect } = require('@playwright/test')

// The smoke spec: what a customer sees and does, and nothing about how the
// shop is built. It finds things by their headings, names and words, so it
// reads the same shop whichever Nuxt renders it. A port of the shop to
// another Druxt line is done when this file, unchanged, passes on it.

let errors

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
})

// A page that throws still paints what the server sent, and then does nothing.
test.afterEach(() => {
  expect(errors).toEqual([])
})

const heading = (page, name, level = 1) => page.getByRole('heading', { level, name, exact: true })

test('the front page is the one laid out in Drupal', async ({ page }) => {
  await page.goto('/')
  await expect(heading(page, 'Explore the Commerce Kickstart demo.')).toBeVisible()
  // The layout's rows below the banner: products, and the blog's posts.
  await expect(heading(page, 'New products', 2)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dining Armchair in Pink' }).first()).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Top Tips for Building a Reading Habit/ }).first()
  ).toBeVisible()
})

test('the catalogue opens a product', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Catalogue', exact: true }).first().click()
  await expect(page).toHaveURL(/\/catalogue$/)
  await expect(heading(page, 'Catalogue')).toBeVisible()

  await page.getByRole('link', { name: 'Black Headphones' }).first().click()
  await expect(page).toHaveURL(/\/products\/black-headphones$/)
  await expect(heading(page, 'Black Headphones')).toBeVisible()
})

test('a filter narrows the catalogue', async ({ page }) => {
  await page.goto('/catalogue')
  const book = page.getByRole('link', { name: /Frankenstein/ })
  const headphones = page.getByRole('link', { name: 'Black Headphones' })
  await expect(headphones.first()).toBeVisible()
  // The box is in the page before the shop's script has taken it over, and a
  // tick before that filters nothing: try until it does.
  await expect(async () => {
    const books = page.getByRole('checkbox', { name: /^Books/ })
    await books.uncheck()
    await books.check()
    await expect(headphones).toHaveCount(0, { timeout: 2000 })
  }).toPass({ timeout: 30000 })
  await expect(book.first()).toBeVisible()
})

test('a product goes in the cart', async ({ page }) => {
  await page.goto('/products/black-headphones')
  await expect(heading(page, 'Black Headphones')).toBeVisible()
  await page
    .getByRole('button', { name: /add to cart/i })
    .first()
    .click()
  // The drawer opens once Drupal has the product. Leaving before that would
  // cut the request off.
  await expect(
    page
      .getByRole('dialog', { name: 'Cart' })
      .getByRole('link', { name: 'Black Headphones' })
      .first()
  ).toBeVisible()
  await page.goto('/cart')
  await expect(heading(page, 'Your cart')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Black Headphones' }).first()).toBeVisible()
  await expect(page.getByText('$49.99').first()).toBeVisible()
})

test('the blog opens a post', async ({ page }) => {
  await page.goto('/blog')
  await expect(heading(page, 'Blog')).toBeVisible()
  await page
    .getByRole('link', { name: /Our Favs This Month/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/blog\/lifestyle\/our-favs-month$/)
  await expect(heading(page, 'Our Favs This Month')).toBeVisible()
})

test('a page is whole before any script runs', async ({ page }) => {
  // What a crawler and a reader with scripts off both get.
  const response = await page.request.get('/blog')
  expect(response.status()).toBe(200)
  const html = await response.text()
  expect(html).toMatch(/<h1[^>]*>\s*Blog\s*</)
  // A post from Drupal too, as the heading is there with no posts at all.
  expect(html).toMatch(/<a [^>]*href="\/blog\/lifestyle\/our-favs-month"/)
})

test('two windows share a cart', async ({ page, context }) => {
  await page.goto('/products/black-headphones')
  await page
    .getByRole('button', { name: /add to cart/i })
    .first()
    .click()
  const cart = page.getByRole('dialog', { name: 'Cart' })
  await cart.getByRole('button', { name: 'Shop together' }).click()
  // Where only this computer can open the shop, it offers a window. Anywhere
  // else, it gives the link to send.
  const offer = cart.getByRole('link', { name: 'Open a second window' })
  const link = cart.getByLabel('Room link')
  await expect(offer.or(link)).toBeVisible()
  let guest
  if (await offer.isVisible()) {
    const second = context.waitForEvent('page')
    await offer.click()
    guest = await second
  } else {
    guest = await context.newPage()
    await guest.goto(await link.inputValue())
  }
  await expect(guest.getByText(/You are in .+'s cart/)).toBeVisible()
  await expect(guest.getByRole('link', { name: 'Black Headphones' }).first()).toBeVisible()
  await expect(cart.getByText(/^\s*You and .+/)).toBeVisible()
  // What the guest changes, the first window shows with no reload.
  await guest
    .getByRole('button', { name: /Increase quantity/ })
    .first()
    .click()
  await expect(cart.getByText('$99.98').first()).toBeVisible()
})
