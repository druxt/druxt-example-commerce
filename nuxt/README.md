# The shop

The Nuxt app of the [Commerce example](../README.md).

```bash
npm install

# With recorded responses in place of Drupal, on http://localhost:3000
npm run dev:mock

# With the Drupal that BASE_URL names in ../.env
npm run dev
```

`npm run serve` is what the live shop runs. It waits for the Drupal that
`DRUPAL_URL` names, generates the site from it, and serves the files with
Drupal's paths on the same address.

| Path                | What it has                                                    |
| ------------------- | -------------------------------------------------------------- |
| `components/druxt/` | The components Druxt picks by name for what Drupal sends       |
| `components/`       | The shop's own parts, such as the cart and the product card    |
| `pages/`            | The catalogue, cart, checkout and order pages                  |
| `store/`            | The cart and the catalogue                                     |
| `server/`           | The production server, with the live socket in `server/live/`  |
| `mock/`             | What the recorded Drupal answers for this shop                 |
| `vendor/`           | The live updates module, a copy until it is on npm             |

Druxt draws every other path, from Drupal's own routes. The
[theming guide](https://druxtjs.org/how-to/theming) says how it names a
component.
