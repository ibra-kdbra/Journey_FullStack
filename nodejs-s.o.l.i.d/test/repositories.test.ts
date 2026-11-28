// The in-memory repositories are what the app is wired to in tests, so they
// must honour the same contract as the Sequelize ones.
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import './setup'
import { UserRepositoryInMemory, OrderRepositoryInMemory } from '../src/repositories'

describe('UserRepositoryInMemory', () => {
    const users = new UserRepositoryInMemory()
    beforeEach(() => users.clear())

    it('assigns ids and finds users by id and email', async () => {
        const a = await users.create({ name: 'A', email: 'a@x.io', password: 'h' })
        const b = await users.create({ name: 'B', email: 'b@x.io', password: 'h' })
        assert.deepEqual([a.id, b.id], [1, 2])
        assert.equal((await users.findById(2))?.name, 'B')
        assert.equal((await users.findByEmail('a@x.io'))?.id, 1)
        assert.equal(await users.findById(99), null)
        assert.equal((await users.findAll()).length, 2)
    })

    it('returns login credentials only for known emails', async () => {
        await users.create({ name: 'A', email: 'a@x.io', password: 'hash' })
        assert.deepEqual(await users.findCredentialsByEmail('a@x.io'), { id: 1, password: 'hash' })
        assert.equal(await users.findCredentialsByEmail('nobody@x.io'), null)
    })

    it('updates and deletes', async () => {
        await users.create({ name: 'A', email: 'a@x.io', password: 'h' })
        assert.equal((await users.update(1, { name: 'Z' }))?.name, 'Z')
        assert.equal(await users.update(9, { name: 'Z' }), null)
        assert.equal(await users.delete(1), true)
        assert.equal(await users.delete(1), false)
    })
})

describe('OrderRepositoryInMemory', () => {
    const orders = new OrderRepositoryInMemory()
    beforeEach(() => orders.clear())

    it('lists orders per user', async () => {
        await orders.create({ userId: 1, product: 'p', quantity: 1, price: 2 })
        await orders.create({ userId: 2, product: 'q', quantity: 1, price: 3 })
        assert.equal((await orders.findByUserId(1)).length, 1)
        assert.equal((await orders.findAll()).length, 2)
        assert.equal((await orders.findByUserId(3)).length, 0)
    })
})
