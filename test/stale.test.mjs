/** Tests for the plugin that loads a page again when a deploy took its scripts. */

import assert from 'node:assert/strict'
import test from 'node:test'

import plugin from '../nuxt/plugins/stale.client.js'

/** A page with the plugin on it, that counts how often it is loaded again. */
const open = ({ keep = false, onLine = true } = {}) => {
  const kept = {}
  let fail
  const page = { loads: 0 }
  const location = { href: 'http://shop/cart', reload: () => page.loads++ }
  location.toString = () => location.href
  const define = (name, value) =>
    Object.defineProperty(globalThis, name, { value, configurable: true })
  define('window', { location, addEventListener: (type, fn) => (fail = fn) })
  define('navigator', { onLine })
  define('document', { querySelector: () => (keep ? {} : null) })
  define('sessionStorage', {
    getItem: (key) => kept[key] || null,
    setItem: (key, value) => (kept[key] = value),
  })
  plugin({ base: '/' })
  page.fail = (src, tagName = 'SCRIPT') => fail({ target: { tagName, src } })
  return page
}

test('a missing script of the build loads the page again, once', () => {
  const page = open()
  page.fail('http://shop/_nuxt/abc.js')
  page.fail('http://shop/_nuxt/def.js')
  assert.equal(page.loads, 1)
})

test('nothing else that fails does', () => {
  const page = open()
  page.fail('http://elsewhere/widget.js')
  page.fail('http://shop/_nuxt/hat.webp', 'IMG')
  assert.equal(page.loads, 0)
})

test('a page that has the visitor’s own work stays, and so does one with no network', () => {
  for (const options of [{ keep: true }, { onLine: false }]) {
    const page = open(options)
    page.fail('http://shop/_nuxt/abc.js')
    assert.equal(page.loads, 0)
  }
})
