/**
 * Tests for `npm run dev:mock`: what the shop asks of the start-up scripts it
 * shares with the other Druxt examples. The scripts have tests of their own,
 * in the package's repository.
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

import { start } from '@druxt/example-tools/start'

import { shop } from './shop.mjs'

/** Starts the shop with nothing really run, and says what it was started with. */
const started = async (env, argv = []) => {
  const seen = {}
  await start(shop, argv, {
    env,
    log: () => {},
    running: async () => '',
    spare: async (port) => port,
    hold: async ({ host, port }) => {
      seen.site = { host, port }
      return { say: () => {}, watch: () => {} }
    },
    ready: async () => {},
    together: () => ({ add: () => {} }),
    command: (name, args) => [name, args],
    run: (name, args, extra) => (seen[name] = { args, env: extra }),
  })
  return { ...seen, mock: seen['decoupled-drupal-mock'] }
}
const DRUPAL = { DRUXT_BASE_URL: 'http://drupal' }

test('with nothing asked, the shop is where nuxt.config.js puts it, on every address', async () => {
  const config = readFileSync(new URL('../nuxt.config.js', import.meta.url), 'utf8')
  const { site } = await started({})
  assert.deepEqual(site, { host: '0.0.0.0', port: 3000 })
  assert.ok(config.includes(`host: process.env.HOST || '${site.host}'`))
  assert.ok(config.includes(`port: process.env.PORT || ${site.port}`))
})

test('the port and the host that are asked for win', async () => {
  const { site } = await started({ PORT: '4000', HOST: '127.0.0.1' })
  assert.deepEqual(site, { host: '127.0.0.1', port: 4000 })
})

test('the mock has the shop over its preset, and says no more than it has to', async () => {
  const { args } = (await started({})).mock
  assert.deepEqual(args.slice(0, 2), ['serve', 'commerce'])
  assert.ok(args.includes('--quiet'))
  for (const option of ['--overlay', '--extension']) {
    const file = args[args.indexOf(option) + 1]
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${option} ${file}`)
  }
})

test('the shop is told whether its Drupal is recorded, and where it is', async () => {
  const mock = (await started({})).nuxt.env
  assert.equal(mock.DRUPAL_RECORDED, 'true')
  assert.equal(mock.BASE_URL, 'http://127.0.0.1:3005')
  const real = await started(DRUPAL)
  assert.equal(real.nuxt.env.DRUPAL_RECORDED, '')
  assert.equal(real.nuxt.env.BASE_URL, 'http://drupal')
  assert.equal(real.mock, undefined)
})
