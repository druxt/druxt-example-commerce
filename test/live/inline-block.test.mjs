import assert from 'node:assert/strict'
import fs from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// The components' own imports, as Nuxt resolves them.
const PARAMS =
  'data:text/javascript,export class DrupalJsonApiParams { addFilter() { return this } addInclude() { return this } }'
const LINKS = 'data:text/javascript,export const linkTo = () => undefined'
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'drupal-jsonapi-params') return { url: PARAMS, shortCircuit: true }
    if (specifier === '~/lib/links') return { url: LINKS, shortCircuit: true }
    if (specifier === '~/mixins/inlineBlock')
      return next(new URL('../../nuxt/mixins/inlineBlock.js', import.meta.url).href, context)
    return next(specifier, context)
  },
  load(url, context, next) {
    if (!url.endsWith('.vue')) return next(url, context)
    const [, source] = fs.readFileSync(new URL(url), 'utf8').match(/<script>([\s\S]*)<\/script>/)
    return { format: 'module', source, shortCircuit: true }
  },
})
const { default: inlineBlock } = await import('../../nuxt/mixins/inlineBlock.js')
const { default: products } =
  await import('../../nuxt/components/druxt/layout-builder/InlineBlockCklbProducts.vue')

/** A block on an open page, whose fetches end as `outcomes` says, in order. */
const openBlock = (outcomes) => {
  const vm = {
    ...inlineBlock.methods,
    held: true,
    $fetchState: { error: null },
    fetches: 0,
    async $fetch() {
      const { held = true, error = null } = outcomes[vm.fetches++] || {}
      vm.held = held
      vm.$fetchState.error = error
    },
    flush() {
      vm.held = false
      inlineBlock.watch.held.call(vm, false)
    },
  }
  return vm
}

/** Lets `ms` pass, a second at a time, with the promises in between. */
const pass = async (t, ms) => {
  for (let i = 0; i <= ms; i += 1000) {
    await new Promise((resolve) => setImmediate(resolve))
    if (i < ms) t.mock.timers.tick(1000)
  }
}

test('a flushed block is read again, once when that works', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const vm = openBlock([{}])
  vm.flush()
  await pass(t, 20000)
  assert.equal(vm.fetches, 1)
})

test('a block that could not be read again is tried until it is', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const vm = openBlock([{ held: false }, {}])
  vm.flush()
  await pass(t, 20000)
  assert.equal(vm.fetches, 2)
  assert.equal(vm.held, true)
})

test('what a block refers to is tried again too', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const vm = openBlock([{ error: new Error('502') }, {}])
  vm.flush()
  await pass(t, 20000)
  assert.equal(vm.fetches, 2)
})

test('a block is not asked for without end', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const vm = openBlock(Array(20).fill({ held: false }))
  vm.flush()
  await pass(t, 60000)
  assert.equal(vm.fetches, 3)
})

test('a block that has left the page is not tried again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const vm = openBlock([{ held: false }])
  vm.flush()
  await pass(t, 0)
  vm._isDestroyed = true
  await pass(t, 20000)
  assert.equal(vm.fetches, 1)
})

/** The products block's own fetch, on a block that refers to `refs`. */
const readProducts = async (vm, refs) => {
  const block = {
    attributes: { drupal_internal__id: 7 },
    relationships: { cklb_products: { data: refs } },
  }
  Object.assign(vm, {
    blockId: 7,
    request: { type: 'block_content--cklb_products' },
    $store: {
      dispatch: async (action, { type }) => ({
        data: type.startsWith('block_content') ? [block] : refs.map((ref) => ({ ...ref })),
      }),
    },
  })
  await products.fetch.call(vm)
}

test('a products block that refers to none any more shows none', async () => {
  const vm = products.data()
  await readProducts(vm, [{ type: 'product--physical', id: 'a' }])
  assert.deepEqual(
    vm.products.map(({ id }) => id),
    ['a']
  )
  await readProducts(vm, [])
  assert.deepEqual(vm.products, [])
})

test('a block that can be read again has no error left', async () => {
  const vm = { ...products.data(), blockError: new Error('502') }
  await readProducts(vm, [])
  assert.equal(vm.blockError, undefined)
})
