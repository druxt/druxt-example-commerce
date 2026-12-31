import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '~/store/cart')
      return next(new URL('../../nuxt/store/cart.js', import.meta.url).href, context)
    return next(specifier, context)
  },
})
const { default: plugin, tokenFor } = await import('../../nuxt/plugins/cart-token.client.js')

const HEADER = 'Commerce-Cart-Token'
const kept = {
  commerceCartToken: 'cart-token',
  commerceOrderTokens: JSON.stringify({ 'order-1': 'order-token' }),
}
const storage = {
  getItem: (key) => kept[key] || null,
  setItem: (key, value) => (kept[key] = value),
}
globalThis.window = { localStorage: storage, sessionStorage: { getItem: () => null } }

/** What a request goes out with, once the plugin has seen it. */
const send = (config) => {
  let seen
  const axios = { interceptors: { request: { use: (fn) => (seen = fn) } } }
  plugin({ $druxt: { axios } })
  return seen(config).headers || {}
}

test("a cart is asked for with this browser's token", () => {
  assert.equal(send({ url: '/jsonapi/carts' })[HEADER], 'cart-token')
  assert.equal(send({ url: '/jsonapi/carts?include=order_items' })[HEADER], 'cart-token')
})

test('an order is asked for with the token it was placed with', () => {
  assert.equal(send({ url: '/jsonapi/checkout/order-1' })[HEADER], 'order-token')
})

test('a request that names its token keeps it', () => {
  const headers = { [HEADER]: 'its-own', Accept: 'application/vnd.api+json' }
  assert.deepEqual(send({ url: '/jsonapi/checkout/order-1', headers }), headers)
})

test('no other request gets a token, and no other origin', () => {
  for (const url of [
    '/jsonapi/products/physical',
    '/jsonapi/carts-of-others',
    'https://other.example/jsonapi/carts',
    '//other.example/jsonapi/carts',
    undefined,
  ]) {
    assert.equal(tokenFor(url), '', String(url))
    assert.equal(send({ url })[HEADER], undefined, String(url))
  }
})
