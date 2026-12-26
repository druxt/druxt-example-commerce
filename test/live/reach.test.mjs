import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const { onlyHere } = require('../../nuxt/lib/reach.js')

test('a computer’s own names, and a preview in the browser, are only here', () => {
  for (const host of [
    'localhost',
    'shop.localhost',
    '127.0.0.1',
    '[::1]',
    'abc123--3000--e0c1d2f3.local.webcontainer.io',
  ])
    assert.equal(onlyHere(host), true, host)
})

test('a phone can open any other address', () => {
  for (const host of [
    'commerce.demo.druxtjs.org',
    '192.168.1.20',
    'localhost.example.com',
    'webcontainer.io.example.com',
    'name-3000.app.github.dev',
  ])
    assert.equal(onlyHere(host), false, host)
})
