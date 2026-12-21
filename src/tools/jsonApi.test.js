import test from 'node:test'
import assert from 'node:assert/strict'
import { runJsonTool } from '../services/devToolApi.js'

test('JSON tools send raw input and use the pointer-specific request shape', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { result: 'ok' } }))
  for (const action of ['sort-keys', 'to-jsonl', 'from-jsonl', 'to-yaml', 'from-yaml', 'path']) {
    const value = '1\n2'
    const response = await runJsonTool(action, value, '/0')
    const [url, options] = fetch.mock.calls.at(-1).arguments
    assert.ok(url.endsWith('/api/json/' + action))
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), action === 'path' ? { json: value, path: '/0' } : { value })
    assert.equal(response.data.result, 'ok')
  }
})

test('JSON Lines reports the backend line number', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ status: { description: 'Invalid JSON on line 2.' } }, { status: 400 }))
  await assert.rejects(runJsonTool('from-jsonl', 'true\n{'), /line 2/)
})
