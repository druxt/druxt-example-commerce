/**
 * The guide's steps and the notes name files and lines of the shop. One that
 * has moved sends a first-time reader nowhere, so each is checked against the
 * shop as it is.
 */

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const shop = join(dirname(fileURLToPath(import.meta.url)), '../nuxt')
const read = (file) => readFileSync(join(shop, file), 'utf8')
const steps = JSON.parse(read('guide.json'))

for (const step of steps) {
  test(`the step "${step.title}" names what is there`, () => {
    assert.ok(step.body)
    assert.ok(step.go, 'its link has words')
    assert.ok(Boolean(step.to) !== Boolean(step.href), 'it has one link')
    assert.equal(read(step.file).split(step.find).length, 2, 'its line is in the file once')
    if (step.change)
      assert.ok(!read(step.file).includes(step.change), 'the change is still to make')
  })
}

const vueFiles = (dir) =>
  readdirSync(join(shop, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) return vueFiles(path)
    return path.endsWith('.vue') ? [path] : []
  })

test('every note names a file of the shop', () => {
  const named = ['components', 'pages']
    .flatMap(vueFiles)
    .flatMap((file) => read(file).match(/<DruxtExampleNote[^>]*>/g) || [])
    .map((note) => (/\sfile="([^"]+)"/.exec(note) || [])[1])
  assert.equal(named.length, 8)
  for (const file of named) assert.ok(file && existsSync(join(shop, file)), String(file))
})
