/**
 * Loads the page again when one of its scripts is gone.
 *
 * A page that was open before a deploy asks for scripts the new build doesn't
 * have, and the part they draw stays empty. The reload brings the new build,
 * at the address the visitor was going to. The cart is still there.
 *
 * A page with `data-keep-page` in it stays as it is: the checkout has what the
 * visitor typed, and then the order. A note that doesn't show is a small loss.
 */
const KEY = 'stale-reload'
// A second failure this soon, in ms, is not one that a reload fixes.
const WAIT = 10000

/**
 * @param {Event} event - An `error` event, from the window or an element.
 * @param {string} base - Where the build's files are.
 * @returns {boolean} Whether a script of the build failed to load.
 */
export const isMissingScript = ({ target }, base) =>
  !!target &&
  target.tagName === 'SCRIPT' &&
  new URL(target.src, window.location).pathname.startsWith(base)

export default ({ base }) => {
  const files = `${base.replace(/\/$/, '')}/_nuxt/`
  // Captured: an element's `error` event does not bubble.
  window.addEventListener(
    'error',
    (event) => {
      if (!isMissingScript(event, files) || !navigator.onLine) return
      if (document.querySelector('[data-keep-page]')) return
      try {
        if (Date.now() - Number(sessionStorage.getItem(KEY)) < WAIT) return
        sessionStorage.setItem(KEY, Date.now())
      } catch (error) {
        // With no storage there is no telling whether it did so already.
        return
      }
      window.location.reload()
    },
    true
  )
}
