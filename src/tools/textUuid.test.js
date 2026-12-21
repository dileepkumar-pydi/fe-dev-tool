import assert from 'node:assert/strict'
import test from 'node:test'
import { generateUuidBatch, transformText } from '../services/devToolApi.js'
import { formatUuidBatch } from './uuidExport.js'

test('batch generation uses one request and formatting keeps the same IDs', async (t) => {
  const data = ['123e4567-e89b-42d3-a456-426614174000', '123e4567-e89b-42d3-a456-426614174001']
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  const response = await generateUuidBatch(2)
  assert.equal(fetch.mock.calls.length, 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/uuid/batch?count=2'))
  assert.equal(options.method, 'POST')
  const json = formatUuidBatch(response.data, { uppercase: true, compact: true, json: true })
  assert.deepEqual(JSON.parse(json), ['123E4567E89B42D3A456426614174000', '123E4567E89B42D3A456426614174001'])
  assert.equal(formatUuidBatch(response.data, {}), data.join('\n'))
})

test('text actions send only the fields used by each endpoint', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}))
  const value = ' A\na'
  const settings = { unique: true, ignoreCase: true, sort: 'desc' }
  for (const [action, path, body] of [
    ['lines', 'lines', { value, ...settings }],
    ['snake', 'case', { value, targetCase: 'snake' }],
    ['slug', 'slug', { value }],
  ]) {
    await transformText(value, action, settings)
    const [url, options] = fetch.mock.calls.at(-1).arguments
    assert.ok(url.endsWith('/api/text/' + path))
    assert.deepEqual(JSON.parse(options.body), body)
  }
})
