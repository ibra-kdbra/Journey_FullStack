const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const { load } = require('./helpers')

const ROOT = '/data'
const CloudPath = () => load('models/CloudPath.js', { DATA_ROOT: ROOT, NODE_ENV: 'development' })

// DATA_ROOT is only honoured when NODE_ENV=development; otherwise it is /data.
test('a plain path is joined under the data root', () => {
  const p = new (CloudPath())('/photos/a.png')
  assert.equal(p.virtual, '/photos/a.png')
  assert.equal(p.system, path.join(ROOT, 'photos/a.png'))
})

test('a path without a leading slash is treated as absolute under the root', () => {
  const p = new (CloudPath())('photos/a.png')
  assert.equal(p.virtual, '/photos/a.png')
  assert.equal(p.system, path.join(ROOT, 'photos/a.png'))
})

for (const attack of [
  '../etc/passwd',
  '/../etc/passwd',
  '../../../../etc/passwd',
  '/photos/../../etc/passwd',
  'photos/../../../etc/shadow',
  '/..'
]) {
  test(`traversal ${JSON.stringify(attack)} cannot escape the data root`, () => {
    const p = new (CloudPath())(attack)
    assert.ok(
      p.system === ROOT || p.system.startsWith(ROOT + path.sep),
      `${p.system} escaped ${ROOT}`
    )
    assert.ok(p.virtual.startsWith('/'))
    assert.ok(!p.virtual.split('/').includes('..'))
  })
}

test('SYSTEM paths are mapped back to a virtual path', () => {
  const p = new (CloudPath())('/data/photos/a.png', 'SYSTEM')
  assert.equal(p.system, '/data/photos/a.png')
  assert.equal(p.virtual, '/photos/a.png')
})

test('production ignores the DATA_ROOT env var and always uses /data', () => {
  const C = load('models/CloudPath.js', { DATA_ROOT: '/home/user' })
  assert.equal(new C('/x').system, '/data/x')
})
