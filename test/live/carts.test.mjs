import test from 'node:test'
import assert from 'node:assert/strict'
import { cartHandler } from '../../nuxt/server/live/carts.js'
import { fakeHub, client, errorsTo } from './fake-hub.mjs'

const UUID = '0f1a1b1c-0000-4000-8000-000000000001'
// Drupal's answer for the room's cart, which is a cart until it is bought.
const drupal = (state = 'draft') => {
  const order = { state }
  return {
    order,
    orderForToken: async (url, uuid, token) =>
      token === 'owner-cart' && order.state ? { id: uuid, number: '21', state: order.state } : null,
  }
}
const { orderForToken } = drupal()
const setup = () => {
  const hub = fakeHub()
  const { order, orderForToken } = drupal()
  const { handler, rooms } = cartHandler({
    orderForToken,
    drupalUrl: 'http://drupal',
    rand: () => 0.1,
    checkMs: 1,
  })
  return { hub, handler, rooms, order }
}
const open = async ({ hub, handler }, owner) => {
  await hub.enter(handler, 'cart:new', owner)
  await handler.message(hub, 'cart:new', owner, 'open', { token: 'owner-cart', order: UUID })
  return hub.sent.find((m) => m.to === owner.id && m.type === 'room').payload.code
}

test('the owner opens a room and the code admits a guest, who gets the token once', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  assert.equal(code.length, 6)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  const guest = client('g')
  await s.hub.enter(s.handler, `cart:${code}`, guest)
  const handed = s.hub.sent.filter((m) => m.type === 'token')
  assert.deepEqual(
    handed.map((m) => [m.to, m.payload.token]),
    [
      ['o', 'owner-cart'],
      ['g', 'owner-cart'],
    ]
  )
  assert.equal(handed[1].payload.owner, 'o')
  const members = s.hub.sent.filter((m) => m.type === 'members').pop().payload.members
  assert.deepEqual(
    members.map((m) => [m.id, m.owner]),
    [
      ['o', true],
      ['g', false],
    ]
  )
  // The token is never broadcast.
  assert.ok(s.hub.sent.filter((m) => m.type === 'token').every((m) => !m.to.startsWith('*')))
})

test('a dead code is refused, an empty token opens nothing, and a stranger cannot speak', async () => {
  const s = setup()
  await s.hub.enter(s.handler, 'cart:ZZZZZZ', client('x'))
  assert.deepEqual(errorsTo(s.hub, 'x'), ['That room has ended.'])
  const nobody = client('n')
  await s.hub.enter(s.handler, 'cart:new', nobody)
  await s.handler.message(s.hub, 'cart:new', nobody, 'open', { token: '' })
  assert.deepEqual(errorsTo(s.hub, 'n'), ['No cart to share.'])
  const code = await open(s, client('o'))
  await s.handler.message(s.hub, `cart:${code}`, client('s'), 'changed', {
    what: { verb: 'added', title: 'Hat' },
  })
  assert.equal(s.hub.sent.filter((m) => m.type === 'changed').length, 0)
  assert.deepEqual(errorsTo(s.hub, 's'), ['Join the room first.'])
})

test('changes name who did it and a placement closes the room', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  const guest = client('g')
  await s.hub.enter(s.handler, `cart:${code}`, guest)
  await s.handler.message(s.hub, `cart:${code}`, guest, 'changed', {
    what: { verb: 'added', title: 'Knit Hat' },
  })
  const changed = s.hub.sent.find((m) => m.type === 'changed')
  assert.deepEqual(changed.payload, {
    by: 'g',
    byName: 'g',
    what: { verb: 'added', title: 'Knit Hat' },
  })
  // A verb off the list and a long title are bounded.
  await s.handler.message(s.hub, `cart:${code}`, guest, 'changed', {
    what: { verb: 'hacked', title: 'x'.repeat(300) },
  })
  const bounded = s.hub.sent.filter((m) => m.type === 'changed').pop().payload.what
  assert.equal(bounded.verb, 'changed')
  assert.equal(bounded.title.length, 120)
  // A placement the room's token did not make is refused; the owner's closes it.
  await s.handler.message(s.hub, `cart:${code}`, guest, 'placed', { uuid: 'not-a-uuid' })
  assert.deepEqual(errorsTo(s.hub, 'g'), ['No such order.'])
  assert.ok(s.rooms.get(code))
  s.order.state = 'fulfillment'
  await s.handler.message(s.hub, `cart:${code}`, owner, 'placed', { uuid: UUID })
  const closed = s.hub.sent.find((m) => m.type === 'closed')
  assert.deepEqual(closed.payload, { uuid: UUID, number: '21', by: 'o', byName: 'o' })
  assert.equal(s.rooms.get(code), undefined)
  await s.hub.enter(s.handler, `cart:${code}`, client('late'))
  assert.deepEqual(errorsTo(s.hub, 'late'), ['That room has ended.'])
})

test('a placement the token does not own is refused', async () => {
  const hub = fakeHub()
  const { handler, rooms } = cartHandler({
    orderForToken: async (url, uuid) => (uuid === UUID ? { id: uuid, state: 'draft' } : null),
    drupalUrl: 'http://drupal',
    rand: () => 0.1,
    checkMs: 1,
  })
  const owner = client('o')
  const code = await open({ hub, handler }, owner)
  await hub.enter(handler, `cart:${code}`, owner)
  await handler.message(hub, `cart:${code}`, owner, 'placed', { uuid: UUID.replace(/1$/, '2') })
  assert.deepEqual(errorsTo(hub, 'o'), ['That order is not this cart.'])
  assert.ok(rooms.get(code))
})

test('a cart that is not bought yet does not close its room', async () => {
  const hub = fakeHub()
  const { handler, rooms } = cartHandler({
    orderForToken: async (url, uuid) => ({ id: uuid, number: null, state: 'draft' }),
    drupalUrl: 'http://drupal',
    rand: () => 0.1,
    checkMs: 1,
  })
  const owner = client('o')
  const code = await open({ hub, handler }, owner)
  await hub.enter(handler, `cart:${code}`, owner)
  await handler.message(hub, `cart:${code}`, owner, 'placed', { uuid: UUID })
  assert.deepEqual(errorsTo(hub, 'o'), ['That order is not placed.'])
  assert.ok(rooms.get(code))
})

test('leaving updates the members and an empty room is forgotten', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  const guest = client('g')
  await s.hub.enter(s.handler, `cart:${code}`, guest)
  await s.hub.exit(s.handler, `cart:${code}`, owner)
  assert.deepEqual(
    s.hub.sent
      .filter((m) => m.type === 'members')
      .pop()
      .payload.members.map((m) => m.id),
    ['g']
  )
  assert.ok(s.rooms.get(code))
  await s.hub.exit(s.handler, `cart:${code}`, guest)
  assert.equal(s.rooms.get(code), undefined)
})

test('an order placed from two phones at once closes the room once', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  const guest = client('g')
  await s.hub.enter(s.handler, `cart:${code}`, guest)
  s.order.state = 'fulfillment'
  await Promise.all([
    s.handler.message(s.hub, `cart:${code}`, owner, 'placed', { uuid: UUID }),
    s.handler.message(s.hub, `cart:${code}`, guest, 'placed', { uuid: UUID }),
  ])
  assert.equal(s.hub.sent.filter((m) => m.type === 'closed').length, 1)
})

test('with no source given, a room code does not come from Math.random', async () => {
  const random = Math.random
  Math.random = () => {
    throw new Error('Math.random')
  }
  try {
    const hub = fakeHub()
    const { handler } = cartHandler({ orderForToken, drupalUrl: 'http://drupal' })
    assert.equal((await open({ hub, handler }, client('o'))).length, 6)
  } finally {
    Math.random = random
  }
})

test('a room nobody joins is forgotten, and one somebody joined is kept', async () => {
  const timers = []
  const hub = fakeHub()
  const { handler, rooms } = cartHandler({
    orderForToken,
    drupalUrl: 'http://drupal',
    rand: (() => {
      let n = 0
      return () => ((n++ % 7) + 0.5) / 32
    })(),
    setTimer: (fn) => timers.push(fn),
  })
  const lost = await open({ hub, handler }, client('a'))
  const owner = client('o')
  const kept = await open({ hub, handler }, owner)
  await hub.enter(handler, `cart:${kept}`, owner)
  assert.notEqual(lost, kept)
  for (const fn of timers) fn()
  assert.equal(rooms.get(lost), undefined)
  assert.ok(rooms.get(kept))
})

test('a room tells who joins which cart it is, and does not open without one', async () => {
  const s = setup()
  const code = await open(s, client('o'))
  await s.hub.enter(s.handler, `cart:${code}`, client('g'))
  assert.equal(s.hub.sent.find((m) => m.to === 'g' && m.type === 'token').payload.order, UUID)
  for (const order of ['not-a-uuid', undefined]) {
    await s.handler.message(s.hub, 'cart:new', client('n'), 'open', { token: 'owner-cart', order })
  }
  assert.deepEqual(errorsTo(s.hub, 'n'), ['No cart to share.', 'No cart to share.'])
  assert.equal(s.rooms.size, 1)
})

test('a cart bought unheard admits nobody, and closes the room for those in it', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  s.order.state = 'fulfillment'
  await s.hub.enter(s.handler, `cart:${code}`, client('late'))
  assert.equal(s.hub.sent.filter((m) => m.to === 'late' && m.type === 'token').length, 0)
  assert.deepEqual(errorsTo(s.hub, 'late'), ['That room has ended.'])
  const closed = s.hub.sent.filter((m) => m.type === 'closed')
  assert.deepEqual(
    closed.map((m) => m.payload.uuid),
    [UUID]
  )
  assert.equal(s.rooms.get(code), undefined)
})

test('a cart that Drupal does not answer for is not handed over, and its room stays', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  s.order.state = ''
  await s.hub.enter(s.handler, `cart:${code}`, client('g'))
  assert.equal(s.hub.sent.filter((m) => m.to === 'g' && m.type === 'token').length, 0)
  assert.deepEqual(errorsTo(s.hub, 'g'), ['The cart could not be checked. Try again in a moment.'])
  assert.ok(s.rooms.get(code))
})

test('a visitor who leaves during the check is not told the token', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  const guest = client('g')
  const entering = s.hub.enter(s.handler, `cart:${code}`, guest)
  await s.hub.exit(s.handler, `cart:${code}`, guest)
  await entering
  assert.equal(s.hub.sent.filter((m) => m.to === 'g').length, 0)
})

test('who the room let in before stays in it while Drupal does not answer', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  s.order.state = ''
  // A page that loads again is the same client, still in the channel.
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  assert.equal(s.hub.sent.filter((m) => m.to === 'o' && m.type === 'token').length, 2)
  assert.deepEqual(errorsTo(s.hub, 'o'), [])
  // Once Drupal answers that the cart was bought, that goes for them too.
  s.order.state = 'fulfillment'
  await s.hub.enter(s.handler, `cart:${code}`, owner)
  assert.deepEqual(errorsTo(s.hub, 'o'), ['That room has ended.'])
})

test('each join is told to the room by who joined, one who was in it already too', async () => {
  const s = setup()
  const owner = client('o')
  const code = await open(s, owner)
  const guest = client('g')
  for (const who of [owner, guest, guest]) await s.hub.enter(s.handler, `cart:${code}`, who)
  await s.hub.exit(s.handler, `cart:${code}`, guest)
  const told = s.hub.sent.filter((m) => m.type === 'members').map((m) => m.payload.joined)
  assert.deepEqual(told, ['o', 'g', 'g', undefined])
})

test('a join that was given up on does not answer the next one', async () => {
  const hub = fakeHub()
  const answers = []
  const { handler } = cartHandler({
    orderForToken: () => new Promise((resolve) => answers.push(resolve)),
    drupalUrl: 'http://drupal',
    rand: () => 0.1,
    checks: 1,
  })
  const owner = client('o')
  const code = await open({ hub, handler }, owner)
  hub.join(owner, `cart:${code}`)
  const guest = client('g')
  const first = hub.enter(handler, `cart:${code}`, guest)
  await hub.exit(handler, `cart:${code}`, guest)
  const second = hub.enter(handler, `cart:${code}`, guest)
  answers[0](null)
  await first
  assert.deepEqual(errorsTo(hub, 'g'), [])
  answers[1]({ id: UUID, state: 'draft' })
  await second
  assert.equal(hub.sent.filter((m) => m.to === 'g' && m.type === 'token').length, 1)
})
