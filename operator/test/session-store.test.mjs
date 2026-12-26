import test from 'node:test'
import assert from 'node:assert/strict'
import { state as initial, mutations, actions } from '../store/session.js'

// The session's store on a socket that only records.
const console_ = (open, loggedIn = true) => {
  const state = { ...initial(), attached: 'SESS22', code: 'SESS22' }
  const commit = (type, payload) => mutations[type](state, payload)
  const sent = []
  const handlers = {}
  const $sockets = {
    open,
    on: (type, fn) => {
      handlers[type] = [...(handlers[type] || []), fn]
      return () => (handlers[type] = handlers[type].filter((f) => f !== fn))
    },
    join() {},
    leave() {},
    send: (type, channel) => $sockets.open && !!sent.push([type, channel]),
  }
  const app = { $sockets, $auth: { loggedIn, strategy: { token: { get: () => 'Bearer t' } } } }
  const run = (action) =>
    actions[action].call(app, { commit, state, dispatch: async (name) => run(name) })
  const hear = (type, channel, payload = {}) =>
    (handlers[type] || []).forEach((fn) => fn({ type, channel, payload }))
  return { run, sent, state, $sockets, hear, back: () => hear('hello') }
}

test('signing out leaves the orders', () => {
  const c = console_(true)
  c.run('detach')
  assert.deepEqual(c.sent, [['leave', 'orders:SESS22']])
  c.back()
  assert.equal(c.sent.length, 1)
})

test('signed in again, the console claims the orders each time the socket is back', () => {
  const c = console_(false)
  c.run('detach')
  c.run('attach')
  c.$sockets.open = true
  c.back()
  c.back()
  assert.deepEqual(c.sent, [
    ['claim', 'orders:SESS22'],
    ['claim', 'orders:SESS22'],
  ])
})

test('a refused claim is made again while the console is attached', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const c = console_(true)
  c.state.attached = ''
  c.run('attach')
  const claims = () => c.sent.filter(([type]) => type === 'claim').length
  const refuse = () =>
    c.hear('error', 'orders:SESS22', { message: 'Only an operator can watch a session.' })
  refuse()
  assert.equal(claims(), 1)
  t.mock.timers.tick(10000)
  assert.equal(claims(), 2)
  refuse()
  c.run('detach')
  t.mock.timers.tick(10000)
  assert.equal(claims(), 2)
})

test('a session that opens after the operator signed out is not attached', async () => {
  const c = console_(true, false)
  c.state.attached = ''
  const opening = c.run('open')
  c.hear('session', 'session:new', { code: 'SESS33' })
  await opening
  assert.equal(c.state.code, 'SESS33')
  assert.equal(c.state.attached, '')
  // The hub put this console in the session's room, so it leaves it.
  assert.deepEqual(c.sent.pop(), ['leave', 'orders:SESS33'])
})

test('ending a session asks at once, and again when a claim is answered', async () => {
  const c = console_(true)
  const ending = c.run('end')
  assert.deepEqual(c.sent, [
    ['end', 'orders:SESS22'],
    ['claim', 'orders:SESS22'],
  ])
  c.hear('orders', 'orders:SESS22', { orders: [] })
  assert.deepEqual(c.sent[2], ['end', 'orders:SESS22'])
  c.hear('ended', 'orders:SESS22')
  await ending
  assert.equal(c.state.code, '')
})

test('ending a session on a closed socket fails at once, and nothing ends it later', async (t) => {
  // No time passes, so only the console itself can settle it.
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const c = console_(false)
  await assert.rejects(c.run('end'), /still open/)
  c.$sockets.open = true
  c.hear('orders', 'orders:SESS22', { orders: [] })
  assert.deepEqual(c.sent, [])
  assert.equal(c.state.code, 'SESS22')
})

test('signing out gives up an end the hub has not answered', async (t) => {
  // No time passes, so only the console itself can settle it.
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const c = console_(true)
  const ending = c.run('end')
  c.run('detach')
  await assert.rejects(ending, /still open/)
  c.run('attach')
  c.sent.length = 0
  c.hear('orders', 'orders:SESS22', { orders: [] })
  assert.deepEqual(c.sent, [])
  assert.equal(c.state.code, 'SESS22')
})

test('a claim the hub refuses keeps the session and says why', async () => {
  const c = console_(true)
  const ending = c.run('end')
  c.hear('error', 'orders:SESS22', { message: 'Only an operator can watch a session.' })
  await assert.rejects(ending, /Only an operator/)
  assert.equal(c.state.code, 'SESS22')
})
