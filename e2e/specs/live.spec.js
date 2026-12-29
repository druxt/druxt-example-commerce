const { test, expect } = require('@playwright/test')

// What the live socket does when an editor saves a block: it takes the old copy
// out of Druxt's store, and the open page has to show the new one.
test('an open page shows a change to its Layout Builder block', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'Explore the Commerce Kickstart demo.' })
  ).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.route(/\/jsonapi\/block_content\/cklb_hero/, async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replaceAll(
      'Explore the Commerce Kickstart demo.',
      'Changed in Drupal.'
    )
    await route.fulfill({ response, body })
  })
  await page.evaluate(() => {
    window.$nuxt.$store.commit('druxt/flushCollection', { type: 'block_content--cklb_hero' })
  })
  await expect(page.getByRole('heading', { name: 'Changed in Drupal.' })).toBeVisible()
})
