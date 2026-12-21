import test from 'node:test'
import assert from 'node:assert/strict'
import { compareProperties, mavenConflicts } from './javaBuild.js'
import { previewSpringCron } from '../services/devToolApi.js'

test('Maven tree follows branches and classifiers, ignoring duplicate markers', () => {
  const report = mavenConflicts([
    '\x1b[32m[INFO]\x1b[0m app:orders:jar:1',
    '[INFO] +- app:client:jar:2:compile',
    '[INFO] |  +- (lib:common:jar:1:compile - omitted for duplicate)',
    '[INFO] |  \\- (lib:model:jar:tests:1:test - omitted for conflict with 2)',
    '[INFO] \\- lib:model:jar:tests:2:test',
    '[INFO] app:second:jar:1',
    '[INFO] \\- (lib:model:jar:4:compile - omitted for conflict with 5)',
  ].join('\r\n'))
  assert.equal(report.dependencies, 5)
  assert.equal(report.conflicts.length, 2)
  assert.deepEqual(report.conflicts[0], {
    module: 'app:orders:jar:1', artifact: 'lib:model:jar:tests', scope: 'test',
    version: '1', selected: '2', via: ['app:client:jar:2:compile'],
  })
  assert.deepEqual(report.conflicts[1].via, [])
  assert.equal(report.conflicts[1].module, 'app:second:jar:1')
  assert.throws(() => mavenConflicts('BUILD SUCCESS'), /dependency:tree/)
})

test('properties compare logical keys, escaped values and last definitions without returning values', () => {
  const result = compareProperties(
    '# comment\r\nuser\\ key : a\\\r\n  b\r\nport=80\r\nport=81\r\nremoved:true\r\npassword=secret',
    '! comment\nuser\\u0020key ab\nport=81\nadded=yes\npassword=test\npassword=private')
  assert.deepEqual(result, {
    added: ['added'], removed: ['removed'], changed: ['password'],
    originalDuplicates: [{ key: 'port', line: 5 }], updatedDuplicates: [{ key: 'password', line: 6 }],
  })
  assert.throws(() => compareProperties('', 'bad=\\u000Z'), /Updated.*line 1/)
  assert.deepEqual(compareProperties('a\\:b=v', '').removed, ['a:b'])
})

test('only cron preview sends a request with the chosen clock settings', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [] }))
  mavenConflicts('+- app:client:jar:1:compile')
  compareProperties('token=secret', '')
  await previewSpringCron('@daily', 'UTC', '2026-01-01T12:00', 3)
  assert.equal(fetch.mock.calls.length, 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/java/cron'))
  assert.deepEqual(JSON.parse(options.body), { expression: '@daily', zoneId: 'UTC', start: '2026-01-01T12:00', count: 3 })
})
