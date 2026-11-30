// The DIP/ISP/LSP demo endpoints use the abstractions they are given.
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import './setup'

import { createApp } from '../src/app'
import { UserRepositoryInMemory, OrderRepositoryInMemory } from '../src/repositories'
import type { HomeDependencies } from '../src/controllers/HomeController'

const calls: string[] = []
const spyTransfer = (name: string) => ({ transfer: (amount: number) => (calls.push(`${name}:${amount}`), true) })

const home: HomeDependencies = {
    payment: { amount: 5, pay: () => 42 },
    sms: { handleSMS: () => true },
    email: { handleEmail: () => true },
    push: { handlePushNotification: () => false },
    transfers: { paypal: spyTransfer('paypal'), stripe: spyTransfer('stripe') },
}

let server: Server
let base: string
const post = (path: string, body: unknown = {}) =>
    fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

before(() => {
    server = createApp({ users: new UserRepositoryInMemory(), orders: new OrderRepositoryInMemory(), home }).listen(0)
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => server.close())

describe('POST /transfer/:platform', () => {
    it('uses the implementation named by the platform', async () => {
        calls.length = 0
        assert.equal((await post('/transfer/stripe', { amount: 10 })).status, 200)
        assert.equal((await post('/transfer/paypal', { amount: 20 })).status, 200)
        assert.deepEqual(calls, ['stripe:10', 'paypal:20'])
    })

    it('answers 404 for an unknown platform and does not transfer', async () => {
        calls.length = 0
        for (const platform of ['bitcoin', 'constructor', '__proto__']) {
            assert.equal((await post(`/transfer/${platform}`, { amount: 1 })).status, 404, platform)
        }
        assert.deepEqual(calls, [])
    })
})

describe('injected payment and notification handlers', () => {
    it('POST /pay charges the injected payment', async () => {
        const body = await (await post('/pay')).json()
        assert.deepEqual(body, { success: true, amount: 42 })
    })

    it('POST /notification/send reports the injected handlers', async () => {
        const body = await (await post('/notification/send')).json()
        assert.deepEqual(body, { success: true, sent: false })
    })
})
