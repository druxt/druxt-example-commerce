/**
 * Gives Nuxt's badge the address to open, and the loading page Nuxt's mark.
 *
 * Nuxt listens on a port of its own behind the loading page, and its badge
 * would give that one. The page asks for the mark before it passes visitors
 * on, as another site may have taken the port.
 *
 * @param {object} [options] - Where the demo runs, which a test replaces.
 * @param {string} [options.url] - The address to open, when it is not Nuxt's.
 * @param {string} [options.mark] - This launch's mark, from scripts/start.mjs.
 */
module.exports = function BadgeModule({
  url = process.env.DEMO_URL,
  mark = process.env.DEMO_MARK,
} = {}) {
  const { nuxt, options } = this
  if (options.dev && url) nuxt.hook('listen', (server, listener) => void (listener.url = url))
  if (options.dev && mark) {
    // Ahead of everything else Nuxt answers with, its loading screen included.
    nuxt.hook('render:setupMiddleware', (app) => {
      app.use((request, response, next) => {
        if (request.headers['x-demo-mark'] === 'ask') response.setHeader('X-Demo-Mark', mark)
        next()
      })
    })
  }
}
