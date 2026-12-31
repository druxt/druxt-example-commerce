// Commerce answers for a cart or an order only with the token it was made
// with. The store sends it with each of its own requests. A request made any
// other way, such as Raw JSON:API in the page's notes, gets this browser's own
// here: its cart's, or the one it placed the order with. The token goes to this
// origin alone.
import { cartToken, orderToken } from '~/store/cart'

const HEADER = 'Commerce-Cart-Token'
const PATH = /^\/jsonapi\/(?:carts(?=[/?]|$)|checkout\/([\w-]+))/

/** The token for a request, or nothing for one that needs none. */
export const tokenFor = (url) => {
  const [path, order] = PATH.exec(url || '') || []
  if (!path) return ''
  return order ? orderToken(order) : cartToken()
}

export default ({ $druxt }) => {
  $druxt.axios.interceptors.request.use((config) => {
    const token = tokenFor(config.url)
    if (token && !(config.headers || {})[HEADER]) config.headers = { ...config.headers, [HEADER]: token }
    return config
  })
}
