// What `npm run dev:mock` starts: the recording the shop runs on, and what the
// shop is told about the Drupal it reads.
export const shop = {
  // A Commerce Kickstart shop, as it installs.
  preset: 'commerce',
  // What the shop's own Drupal answers differently from that.
  overlays: ['mock/overlays/shop.json.gz'],
  // The cart, the checkout and the payment, which a recording cannot answer.
  extension: 'mock/extension.mjs',
  // Every address, as in nuxt.config.js, so a container's forwarded port
  // reaches the shop.
  host: '0.0.0.0',
  env: ({ mock, url }) => ({
    // What nuxt.config.js reads: the Drupal that was named, or the mock.
    BASE_URL: url,
    // The bar over the shop says which it is.
    DRUPAL_RECORDED: mock ? 'true' : '',
  }),
}
