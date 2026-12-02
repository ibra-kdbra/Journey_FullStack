const test = require('node:test')
const assert = require('node:assert/strict')
const { load, makeReq, run } = require('./helpers')

const controller = (env) => load('middleware/accessController.js', env)
const LAN = '192.168.1.20'
const PUBLIC = '203.0.113.7'

test('READ_ONLY=true denies writes from a local address', () => {
  const r = run(controller({ READ_ONLY: 'true', NON_LOCAL_READ_ONLY: 'false' }), makeReq({ remoteAddress: LAN }))
  assert.equal(r.nextCalled, false)
  assert.equal(r.status, 403)
  assert.equal(r.body.success, false)
})

test('READ_ONLY=false and NON_LOCAL_READ_ONLY=false allows everyone', () => {
  const mw = controller({ READ_ONLY: 'false', NON_LOCAL_READ_ONLY: 'false' })
  assert.equal(run(mw, makeReq({ remoteAddress: PUBLIC })).nextCalled, true)
})

test('NON_LOCAL_READ_ONLY=true allows private and denies public addresses', () => {
  const mw = controller({ READ_ONLY: 'false', NON_LOCAL_READ_ONLY: 'true' })
  assert.equal(run(mw, makeReq({ remoteAddress: LAN })).nextCalled, true)
  assert.equal(run(mw, makeReq({ remoteAddress: '::ffff:10.0.0.5' })).nextCalled, true)
  const denied = run(mw, makeReq({ remoteAddress: PUBLIC }))
  assert.equal(denied.nextCalled, false)
  assert.equal(denied.status, 403)
})

test('with no environment flags set (both default to false) nothing is denied', () => {
  // unset env means READ_ONLY and NON_LOCAL_READ_ONLY are both false
  assert.equal(run(controller({}), makeReq({ remoteAddress: PUBLIC })).nextCalled, true)
})

test('a spoofed X-Forwarded-For is ignored unless TRUSTED_PROXY=true', () => {
  const mw = controller({ READ_ONLY: 'false', NON_LOCAL_READ_ONLY: 'true' })
  const r = run(mw, makeReq({ remoteAddress: PUBLIC, headers: { 'x-forwarded-for': '192.168.1.1' } }))
  assert.equal(r.nextCalled, false)
  assert.equal(r.status, 403)
})

test('with TRUSTED_PROXY=true the last X-Forwarded-For entry is used', () => {
  const mw = controller({ READ_ONLY: 'false', NON_LOCAL_READ_ONLY: 'true', TRUSTED_PROXY: 'true' })
  // client sends a fake private address first; our proxy appends the real one
  const spoofed = run(mw, makeReq({ remoteAddress: '172.18.0.2', headers: { 'x-forwarded-for': '192.168.1.1, 203.0.113.7' } }))
  assert.equal(spoofed.nextCalled, false)
  const local = run(mw, makeReq({ remoteAddress: '172.18.0.2', headers: { 'x-forwarded-for': '203.0.113.7, 192.168.1.9' } }))
  assert.equal(local.nextCalled, true)
})

test('a correct Access_Token cookie bypasses read-only', () => {
  const mw = controller({ READ_ONLY: 'true', NON_LOCAL_READ_ONLY: 'true', ACCESS_TOKEN: 's3cret-token' })
  const ok = run(mw, makeReq({ remoteAddress: PUBLIC, headers: { cookie: 'Access_Token=s3cret-token' } }))
  assert.equal(ok.nextCalled, true)
})

test('a wrong, empty or missing token does not bypass read-only', () => {
  const mw = controller({ READ_ONLY: 'true', ACCESS_TOKEN: 's3cret-token' })
  for (const cookie of ['Access_Token=nope', 'Access_Token=', 'other=s3cret-token', undefined]) {
    const r = run(mw, makeReq({ remoteAddress: LAN, headers: { cookie } }))
    assert.equal(r.nextCalled, false, `cookie ${cookie}`)
    assert.equal(r.status, 403)
  }
})

test('when ACCESS_TOKEN is unset an empty token cookie is not accepted', () => {
  const mw = controller({ READ_ONLY: 'true' })
  const r = run(mw, makeReq({ remoteAddress: LAN, headers: { cookie: 'Access_Token=' } }))
  assert.equal(r.nextCalled, false)
})

test('development mode skips the check', () => {
  const mw = controller({ NODE_ENV: 'development', DATA_ROOT: '/tmp', READ_ONLY: 'true' })
  assert.equal(run(mw, makeReq({ remoteAddress: PUBLIC })).nextCalled, true)
})

test('getClientIp strips the IPv4-mapped IPv6 prefix and handles missing sockets', () => {
  const { getClientIp } = controller({})
  assert.equal(getClientIp(makeReq({ remoteAddress: '::ffff:1.2.3.4' })), '1.2.3.4')
  assert.equal(getClientIp({ headers: {} }), '')
})

test('isIpPrivate classifies RFC1918, loopback and link-local ranges', () => {
  const { isIpPrivate } = controller({})
  for (const ip of ['10.0.0.1', '192.168.0.1', '172.16.0.1', '172.31.255.255', '127.0.0.1', '169.254.1.1']) {
    assert.equal(isIpPrivate(ip), true, ip)
  }
  for (const ip of ['8.8.8.8', '172.15.0.1', '172.32.0.1', '203.0.113.7', '', '10.0.0', '192.169.0.1']) {
    assert.equal(isIpPrivate(ip), false, ip)
  }
})
