// config.js, isAdmin.js and accessController.js read process.env when they are
// first required. Load them fresh under a given environment so each test can
// pick its own READ_ONLY / NON_LOCAL_READ_ONLY / ACCESS_TOKEN / DATA_ROOT.
const path = require('path')

const APP = path.join(__dirname, '..')
const MANAGED = ['NODE_ENV', 'DATA_ROOT', 'READ_ONLY', 'NON_LOCAL_READ_ONLY',
  'ENABLE_HIDDEN_FILES', 'HIDE_DISK_SIZE', 'ACCESS_TOKEN', 'TRUSTED_PROXY']

function load (relPath, env = {}) {
  for (const key of MANAGED) delete process.env[key]
  Object.assign(process.env, env)
  for (const id of Object.keys(require.cache)) {
    if (id.startsWith(APP + path.sep) && !id.includes('node_modules')) {
      delete require.cache[id]
    }
  }
  return require(path.join(APP, relPath))
}

// minimal express-like req/res
function makeReq ({ remoteAddress = '127.0.0.1', headers = {} } = {}) {
  return { headers, socket: { remoteAddress } }
}

function run (middleware, req) {
  const result = { nextCalled: false, status: null, body: null }
  const res = {
    status (code) { result.status = code; return this },
    send (body) { result.body = body; return this }
  }
  middleware(req, res, () => { result.nextCalled = true })
  return result
}

module.exports = { load, makeReq, run }
