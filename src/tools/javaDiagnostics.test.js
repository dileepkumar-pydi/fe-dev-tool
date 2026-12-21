import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeTrace, analyzeThreads } from './javaDiagnostics.js'
import { generateJavaRecord } from '../services/devToolApi.js'

test('finds module-qualified application frames and ignores suppressed branches', () => {
  const trace = [
    'Exception in thread "main" java.lang.RuntimeException: wrap',
    '    at com.shop.Controller.call(Controller.java:3)',
    '    Suppressed: java.io.IOException: closing',
    '        at com.shop.Close.run(Close.java:2)',
    '    Caused by: java.lang.IllegalArgumentException: ignored',
    'Caused by: java.lang.IllegalStateException: failure',
    '    at java.base/java.util.Map.of(Map.java:12)',
    '    at app/com.shop.Order.run(Order.java:77)',
    '    ... 1 more',
  ].join('\r\n')
  const causes = analyzeTrace(trace, 'com.shop.')
  assert.equal(causes.length, 2)
  assert.equal(causes[0].label, 'java.lang.IllegalStateException: failure')
  assert.equal(causes[0].location, 'app/com.shop.Order.run(Order.java:77)')
  assert.equal(causes[1].frames.length, 1)
  assert.equal(analyzeTrace(trace, 'com.shopping')[0].location, undefined)
})

test('groups identical stacks and resolves later monitor owners without conflating different locks', () => {
  const dump = ['0x1', '0x1', '0x2'].map((id, index) =>
    '"worker-' + index + '" #1\n java.lang.Thread.State: BLOCKED (on object monitor)\n' +
    ' at app.A.run(A.java:5)\n - waiting to lock <' + id + '>\n').join('\n')
  const result = analyzeThreads(dump +
    '"writer" #4\n java.lang.Thread.State: RUNNABLE\n at app.B.run(B.java:7)\n - locked <0x1>\n' +
    '"idle" #5\n java.lang.Thread.State: WAITING\n - waiting on <0x2>\n - locked <0x2>')
  assert.equal(result.total, 5)
  assert.equal(result.counts.BLOCKED, 3)
  assert.equal(result.groups.length, 4)
  assert.equal(result.groups[0].owner, 'writer')
  assert.deepEqual(result.groups[0].names, ['worker-0', 'worker-1'])
  assert.equal(result.groups[1].owner, undefined)
})

test('rejects invalid and oversized diagnostics', () => {
  assert.throws(() => analyzeThreads('no data'), /jstack/)
  assert.throws(() => analyzeTrace('no data'), /exception/)
  assert.throws(() => analyzeTrace('x'.repeat(2_000_001)), /smaller/)
})

test('only generation posts the sample and record name to the API', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { result: 'ok' } }))
  analyzeTrace('java.io.IOException: timeout')
  analyzeThreads('"main" #1\n java.lang.Thread.State: RUNNABLE')
  assert.equal(fetch.mock.calls.length, 0)
  await generateJavaRecord('{"id":1}', 'UserDto')
  const [url, options] = fetch.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/java/record'))
  assert.deepEqual(JSON.parse(options.body), { value: '{"id":1}', name: 'UserDto' })
})
