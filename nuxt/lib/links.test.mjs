import test from 'node:test'
import assert from 'node:assert/strict'
import links from './links.js'

const to = (field) => links.linkTo(field, 'https://drupal.example')

test("a link to a page goes through the shop's router", () => {
  const page = { to: { path: '/catalogue' } }
  assert.deepEqual(to({ uri: 'internal:/products', resolvable_uri: '/catalogue' }), page)
  // Drupal before 11.4 sends no resolvable_uri.
  assert.deepEqual(to({ uri: 'internal:/catalogue' }), page)
  assert.deepEqual(to({ uri: 'entity:node/1' }), { to: { path: '/node/1' } })
  assert.deepEqual(to({ uri: 'https://drupal.example/catalogue' }), page)
})

test('a web, mail or phone address is a plain link', () => {
  for (const uri of ['https://druxtjs.org', 'mailto:ada@example.com', 'tel:+61399999999']) {
    assert.deepEqual(to({ uri }), { href: uri })
  }
})

test('anything else is no link', () => {
  for (const field of [undefined, {}, { uri: 'route:<nolink>' }, { uri: 'foo:bar' }]) {
    assert.equal(to(field), undefined)
  }
})
