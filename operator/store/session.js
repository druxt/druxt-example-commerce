// The demo session this console holds. Opened on the hub with the operator's
// token, kept in sessionStorage so a reload keeps the code, ended on the hub.
const KEY = 'operatorSession'

const stored = {
  get: () => {
    try {
      return window.sessionStorage.getItem(KEY) || ''
    } catch (e) {
      return ''
    }
  },
  set: (code) => {
    try {
      if (code) window.sessionStorage.setItem(KEY, code)
      else window.sessionStorage.removeItem(KEY)
    } catch (e) {
      // No storage: a reload starts a new session.
    }
  },
}

export const state = () => ({
  code: '',
  openedAt: 0,
  visitors: 0,
  orders: [],
  attached: '',
})

export const mutations = {
  opened(state, { code, openedAt }) {
    state.code = code
    state.openedAt = openedAt
    state.visitors = 0
    state.orders = []
  },
  attached(state, code) {
    state.attached = code
  },
  visitors(state, n) {
    state.visitors = n
  },
  orders(state, list) {
    // The hub's list comes newest last; the board shows newest first. An
    // order the board already marks new stays marked.
    const known = new Map(state.orders.map((o) => [o.uuid, o]))
    state.orders = [...list].reverse().map((o) => {
      const was = known.get(o.uuid) || {}
      return { ...o, isNew: !!was.isNew, placedAt: was.placedAt }
    })
  },
  placed(state, order) {
    if (!state.orders.find((o) => o.uuid === order.uuid)) {
      state.orders = [{ ...order, isNew: true, placedAt: Date.now() }, ...state.orders]
    }
  },
  moved(state, { uuid, state: next, number, shipment, shipmentId }) {
    const known = state.orders.find((o) => o.uuid === uuid)
    const extra = shipment !== undefined ? { shipment, shipmentId } : {}
    if (known)
      state.orders = state.orders.map((o) =>
        o.uuid === uuid ? { ...o, state: next, ...extra } : o
      )
    else
      state.orders = [
        { uuid, number, state: next, isNew: true, placedAt: Date.now(), ...extra },
        ...state.orders,
      ]
  },
  shipped(state, { uuid, shipment }) {
    state.orders = state.orders.map((o) => (o.uuid === uuid ? { ...o, shipment } : o))
  },
  settle(state, uuid) {
    state.orders = state.orders.map((o) => (o.uuid === uuid ? { ...o, isNew: false } : o))
  },
  ended(state) {
    state.code = ''
    state.openedAt = 0
    state.visitors = 0
    state.orders = []
    state.attached = ''
  },
}

const RETRY = 10000

// The attached room's socket listeners, removed when the console leaves it.
let listeners = []
const stopListening = () => {
  listeners.forEach((off) => off())
  listeners = []
}

// The end the hub has not answered: its promise, and how to give it up.
let ending = null
// Names each session asked for, across reloads too.
let asked = Date.now()

const bearer = (auth) =>
  String((auth.strategy.token && auth.strategy.token.get()) || '').replace(/^Bearer\s+/i, '')

export const actions = {
  // Ask the hub for a session; the answer is its code.
  open({ commit, dispatch }) {
    const sockets = this.$sockets
    const token = bearer(this.$auth)
    const id = ++asked
    return new Promise((resolve, reject) => {
      let waiting = true
      const done = () => {
        waiting = false
        clearTimeout(timer)
        offError()
        sockets.leave('session:new')
      }
      const offSession = sockets.on('session', (m) => {
        if (m.channel !== 'session:new' || m.payload.id !== id) return
        offSession()
        // Nobody has the link to a session that comes too late, so it ends.
        if (!waiting) {
          sockets.send('end', `orders:${m.payload.code}`)
          sockets.send('leave', `orders:${m.payload.code}`)
          return
        }
        done()
        commit('opened', { code: m.payload.code, openedAt: Date.now() })
        stored.set(m.payload.code)
        // The hub puts the console in the session's room. Signed out before
        // the answer, it leaves, and the next sign-in attaches.
        if (!this.$auth.loggedIn) {
          sockets.send('leave', `orders:${m.payload.code}`)
          return resolve()
        }
        dispatch('attach').then(resolve)
      })
      const offError = sockets.on('error', (m) => {
        if (m.channel !== 'session:new') return
        done()
        reject(new Error(m.payload.message))
      })
      // A message sent while the socket is down is dropped, so stop waiting.
      const timer = setTimeout(() => {
        done()
        reject(new Error('The live hub did not answer. Try again.'))
      }, 10000)
      sockets.join('session:new')
      sockets.send('open', 'session:new', { token, id })
    })
  },

  // Join the session's console room and claim it, and listen to it. Once per
  // code: a reload reads the code back from storage first.
  attach({ state, commit }) {
    const code = state.code || stored.get()
    if (!code || state.attached === code) return
    if (!state.code) commit('opened', { code, openedAt: Date.now() })
    commit('attached', code)
    const sockets = this.$sockets
    const channel = `orders:${code}`
    let retry = null
    const claim = () => {
      clearTimeout(retry)
      sockets.send('claim', channel, { token: bearer(this.$auth) })
    }
    stopListening()
    const on = (type, fn) =>
      listeners.push(sockets.on(type, (m) => m.channel === channel && fn(m.payload)))
    on('orders', (p) => commit('orders', p.orders))
    on('counts', (p) => commit('visitors', p.visitors))
    on('order:placed', (p) => commit('placed', p))
    on('order:state', (p) => commit('moved', p))
    on('ended', () => {
      stopListening()
      commit('ended')
      stored.set('')
    })
    on('error', (p) => {
      if (/ended/.test(p.message)) {
        stopListening()
        commit('ended')
        stored.set('')
        return
      }
      // Drupal can be away for a moment, and the hub then refuses the claim.
      clearTimeout(retry)
      retry = setTimeout(claim, RETRY)
    })
    listeners.push(() => clearTimeout(retry))
    listeners.push(sockets.on('hello', claim))
    sockets.join(channel)
    claim()
  },

  // Leave the room without ending the session: a sign-out, or a reload that
  // the next sign-in re-attaches. A leave that is lost with its socket needs
  // no retry: the hub asks a socket that comes back to claim again.
  detach({ state, commit }) {
    if (ending) ending.giveUp('This console signed out')
    stopListening()
    const code = state.attached || stored.get()
    if (code) {
      this.$sockets.leave(`orders:${code}`)
      this.$sockets.send('leave', `orders:${code}`)
    }
    commit('attached', '')
  },

  // The hub ends a session for a console that holds it, and says when it has.
  // One that does not claims it and asks again. Without an answer the code
  // stays, and End can be tried again.
  end({ state, commit }) {
    if (!state.code) return
    // Pressed again before the answer, it waits on the same one.
    if (ending) return ending.promise
    const sockets = this.$sockets
    const channel = `orders:${state.code}`
    const mine = (ending = {})
    mine.promise = new Promise((resolve, reject) => {
      const offs = []
      const done = () => {
        clearTimeout(timer)
        offs.forEach((off) => off())
        ending = null
      }
      const giveUp = (mine.giveUp = (why) => {
        done()
        reject(new Error(`${why}, so the session is still open. Try again.`))
      })
      const on = (type, fn) =>
        offs.push(sockets.on(type, (m) => m.channel === channel && fn(m.payload)))
      on('orders', () => sockets.send('end', channel, {}))
      on('error', (p) => {
        done()
        if (/ended/.test(p.message)) resolve()
        else reject(new Error(p.message))
      })
      on('ended', () => {
        done()
        sockets.leave(channel)
        stopListening()
        commit('ended')
        stored.set('')
        resolve()
      })
      const timer = setTimeout(() => giveUp('The live hub did not answer'), 10000)
      if (!sockets.send('end', channel, {})) return giveUp('The live hub is not connected')
      sockets.send('claim', channel, { token: bearer(this.$auth) })
    })
    return mine.promise
  },
}
