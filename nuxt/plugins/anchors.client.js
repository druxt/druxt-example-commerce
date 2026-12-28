/**
 * Keeps what a #link goes to clear of the bar and the header. Nuxt scrolls
 * there itself, and leaves out the page's `scroll-padding-top`.
 */
export default ({ app: { router } }) => {
  const scroll = router.options.scrollBehavior
  router.options.scrollBehavior = async (...args) => {
    const position = await scroll(...args)
    if (!position || !position.selector) return position
    const { scrollPaddingTop } = window.getComputedStyle(document.documentElement)
    return { ...position, offset: { x: 0, y: parseFloat(scrollPaddingTop) || 0 } }
  }
}
