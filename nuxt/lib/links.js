const { getLinkUrl, resolveLink } = require('druxt')

/**
 * How a Drupal link field is followed: `to` for the shop's router, `href` for a
 * web, mail or phone address elsewhere.
 *
 * @param {object} field - The link field.
 * @param {string} baseUrl - Drupal's base URL.
 * @returns {object|undefined} `{ to }` or `{ href }`, or nothing to link to.
 */
const linkTo = (field, baseUrl) => {
  const link = resolveLink(getLinkUrl(field), { baseUrl })
  return link.to || /^(https?|mailto|tel):/i.test(link.href) ? link : undefined
}

module.exports = { linkTo }
