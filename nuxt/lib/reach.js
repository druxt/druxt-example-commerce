// The names a computer has for itself, and StackBlitz's previews, whose server
// runs inside the visitor's own browser.
const HERE = /^(localhost|127(\.\d+){3}|\[::1\]|.+\.localhost|.+\.webcontainer\.io)$/

/**
 * Whether only this browser, or this computer, can open the shop's address. A
 * link to it, or a QR code of one, is no use on somebody's phone.
 *
 * @param {string} hostname - The address's host, as `window.location` has it.
 * @returns {boolean} True when nothing else can open it.
 */
const onlyHere = (hostname) => HERE.test(hostname)

module.exports = { onlyHere }
